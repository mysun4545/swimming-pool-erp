/**
 * 수영장 인사 ERP - REST API (Apps Script 웹 앱)
 *
 *  주소 그대로 열기          → API 안내 페이지 (Resources · Routes · Try it, 이 파일 안에 HTML 포함)
 *  주소?path=/pools          → JSON 데이터
 *
 *  GET  ?path=/pools                       수영장 전체 (공공데이터, 읽기 전용)
 *  GET  ?path=/pools&시도=서울특별시          칸 값으로 거르기
 *  GET  ?path=/pools/3400000-CDFH...       수영장 1곳
 *  GET  ?path=/pools/3400000-CDFH.../staff 그 수영장에 배정된 직원
 *  GET  ?path=/staff&q=안전요원              검색
 *  GET  ?path=/alerts                      인원 부족 · 비영업 배정 · 자격 만료
 *  GET  ?path=/stats                       대시보드용 집계
 *  POST ?path=/staff                       직원 추가        (본문 JSON)
 *  POST ?path=/staff/E001  {"_method":"PATCH", ...}   직원 일부 수정
 *  POST ?path=/staff/E001  {"_method":"PUT", ...}     직원 전체 수정
 *  POST ?path=/staff/E001  {"_method":"DELETE"}       직원 삭제
 */

const API_TITLE = 'Swimming Pool HR ERP API';
const API_DESC = '전국 수영장 공공데이터를 활용한 수영장 인사(근무 배치) ERP의 REST API';
const API_NOTICE = '수영장 정보는 행정안전부 공공데이터(생활_수영장업)이고, 직접 등록한 수영장은 별도 시트(등록수영장)에 저장됩니다. 직원·근무조·자격증은 가상 데이터입니다.';

// 리소스 ↔ 시트. 시트를 새로 만들면 여기에 한 줄 추가하면 됩니다.
//  - pools: 공공데이터 시트(읽기 전용) + 직접 등록 시트(추가·수정·삭제 가능)를 합쳐서 보여줍니다.
//    직접 등록한 수영장을 따로 두는 이유: fetchAllPools로 공공데이터를 새로 받아도 지워지지 않게.
const RESOURCES = {
  pools: { sheet: '수영장', writeSheet: '등록수영장', key: '시설ID', idPrefix: 'MY-', label: '수영장 (공공데이터 + 직접 등록)' },
  staff: { sheet: '직원', writeSheet: '직원', key: '직원ID', idPrefix: 'E', label: '직원 (인사 모듈)' }
};
const POOL_COLUMNS = ['시설ID', '관리번호', '사업장명', '시도', '시군구', '도로명주소', '우편번호', '개방자치단체코드',
  '영업상태코드', '영업상태명', '공사립구분명', '지도자수', '전화번호', '인허가일자', '최종수집일'];
const STATUS_NAMES = { '01': '영업/정상', '02': '휴업', '03': '폐업', '04': '취소/말소/만료/정지/중지', '05': '제외/삭제/전출', '06': '기타' };
const NUMBER_COLUMNS = ['지도자수'];
const OPEN_STATUS = '01';        // 영업/정상
const CERT_WARN_DAYS = 30;       // 자격 만료 몇 일 전부터 경고할지

/* =============== 입구 =============== */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.path) return indexPage_();
  return json_(safe_(() => routeGet_(p.path, p)));
}

function doPost(e) {
  const p = (e && e.parameter) || {};
  let body = {};
  try {
    body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
  } catch (err) {
    return json_({ ok: false, error: '본문이 올바른 JSON이 아니에요.' });
  }
  const path = p.path || body.path || '';
  const method = String(body._method || 'POST').toUpperCase();
  delete body._method; delete body.path;
  return json_(safe_(() => routeWrite_(method, path, body)));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function safe_(fn) {
  try { return fn(); } catch (err) { return { ok: false, error: String(err.message || err) }; }
}

function splitPath_(path) {
  return String(path).split('/').filter(Boolean).map(decodeURIComponent);
}

/* =============== GET =============== */

function routeGet_(path, p) {
  const [name, id, sub] = splitPath_(path);

  if (name === 'alerts') return { ok: true, path: '/alerts', data: buildAlerts_() };
  if (name === 'stats') return { ok: true, path: '/stats', data: buildStats_() };

  const r = RESOURCES[name];
  if (!r) return notFound_(path);
  const table = getTable_(name);

  if (!id) return listResult_('/' + name, table, p);

  const item = table.rows.find(row => String(row[r.key]) === id);
  if (!item) return { ok: false, error: name + '에 ' + id + ' 이(가) 없어요.' };
  if (!sub) return { ok: true, path: '/' + name + '/' + id, data: item };

  // /pools/{시설ID}/staff
  if (name === 'pools' && sub === 'staff') {
    const staff = getTable_('staff');
    staff.rows = staff.rows.filter(s => s['담당시설ID'] === id);
    return listResult_('/pools/' + id + '/staff', staff, p);
  }
  return notFound_(path);
}

function notFound_(path) {
  return { ok: false, error: '없는 경로예요: ' + path, resources: Object.keys(RESOURCES).map(k => '/' + k).concat(['/alerts', '/stats']) };
}

// 목록 + 필터(칸=값) + 검색(q) + 페이지(limit, offset)
function listResult_(path, table, p) {
  let data = table.rows;
  Object.keys(p).forEach(k => {
    if (table.columns.indexOf(k) >= 0 && p[k] !== '') data = data.filter(row => String(row[k]) === String(p[k]));
  });
  if (p.q) {
    const q = String(p.q).toLowerCase();
    data = data.filter(row => Object.keys(row).some(k => String(row[k]).toLowerCase().indexOf(q) >= 0));
  }
  const total = data.length;
  const offset = Math.max(Number(p.offset) || 0, 0);
  const limit = Math.max(Number(p.limit) || 0, 0);
  if (offset || limit) data = data.slice(offset, limit ? offset + limit : undefined);
  return { ok: true, path: path, total: total, offset: offset, limit: limit, columns: table.columns, data: data };
}

/* =============== POST / PUT / PATCH / DELETE =============== */

function routeWrite_(method, path, body) {
  const [name, id] = splitPath_(path);
  const r = RESOURCES[name];
  if (!r) return notFound_(path);

  // 공공데이터 수영장은 고칠 수 없어요 (직접 등록한 수영장만)
  if (name === 'pools' && id && readSheet_(r.sheet).rows.some(p => p['시설ID'] === id)) {
    return { ok: false, error: '공공데이터 수영장은 수정·삭제할 수 없어요. 직접 등록한 수영장만 바꿀 수 있어요.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getWriteSheet_(name);
    const values = sh.getDataRange().getDisplayValues();
    const columns = values[0];
    const keyCol = columns.indexOf(r.key);
    const rowIndex = id ? values.findIndex((row, i) => i > 0 && row[keyCol] === id) : -1; // 0부터 (제목 줄 포함)

    if (method === 'POST' && !id) {
      const newId = nextId_(values.slice(1).map(row => row[keyCol]), r.idPrefix);
      if (values.some((row, i) => i > 0 && row[keyCol] === newId)) return { ok: false, error: newId + ' 은(는) 이미 있어요.' };
      const record = normalize_(name, Object.assign({}, body, { [r.key]: newId }));
      const check = validate_(name, record);
      if (check) return { ok: false, error: check };
      sh.appendRow(columns.map(c => toCell_(record[c])));
      return { ok: true, method: 'POST', path: '/' + name + '/' + newId, data: pick_(columns, record) };
    }

    if (!id) return { ok: false, error: method + '는 /' + name + '/아이디 형태로 보내 주세요.' };
    if (rowIndex < 1) return { ok: false, error: name + '에 ' + id + ' 이(가) 없어요.' };
    const current = {};
    columns.forEach((c, i) => current[c] = values[rowIndex][i]);

    if (method === 'DELETE') {
      if (name === 'pools') {
        const assigned = getTable_('staff').rows.filter(s => s['담당시설ID'] === id);
        if (assigned.length) return { ok: false, error: '이 수영장에 배정된 직원이 ' + assigned.length + '명 있어요. 직원을 다른 곳으로 옮긴 뒤 삭제해 주세요.' };
      }
      sh.deleteRow(rowIndex + 1);
      return { ok: true, method: 'DELETE', path: '/' + name + '/' + id, data: current };
    }

    if (method === 'PATCH' || method === 'PUT') {
      const record = normalize_(name, method === 'PUT'
        ? Object.assign({}, body, { [r.key]: id })
        : Object.assign({}, current, body, { [r.key]: id }));
      const check = validate_(name, record);
      if (check) return { ok: false, error: check };
      sh.getRange(rowIndex + 1, 1, 1, columns.length).setValues([columns.map(c => toCell_(record[c]))]);
      return { ok: true, method: method, path: '/' + name + '/' + id, before: current, data: pick_(columns, record) };
    }

    return { ok: false, error: '지원하지 않는 방식이에요: ' + method };
  } finally {
    lock.releaseLock();
  }
}

// 저장 전에 값 정리 (수영장: 영업상태명 맞추기, 등록일 넣기)
function normalize_(name, rec) {
  if (name === 'pools') {
    rec['영업상태코드'] = rec['영업상태코드'] || '01';
    rec['영업상태명'] = STATUS_NAMES[rec['영업상태코드']] || rec['영업상태명'] || '';
    rec['공사립구분명'] = rec['공사립구분명'] || '사립';
    rec['지도자수'] = rec['지도자수'] === '' || rec['지도자수'] === undefined ? 0 : Number(rec['지도자수']);
    rec['최종수집일'] = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  }
  return rec;
}

function validate_(name, rec) {
  if (name === 'pools') {
    if (!String(rec['사업장명'] || '').trim()) return '사업장명을 넣어 주세요.';
    if (!String(rec['시도'] || '').trim()) return '시도를 골라 주세요.';
    if (!STATUS_NAMES[rec['영업상태코드']]) return '영업상태코드는 01~06 중 하나예요.';
    if (!(Number.isInteger(rec['지도자수']) && rec['지도자수'] >= 0)) return '지도자수는 0 이상의 정수로 넣어 주세요.';
    if (['사립', '공립'].indexOf(rec['공사립구분명']) < 0) return '공사립구분명은 사립 또는 공립이에요.';
    if (rec['인허가일자'] && !/^\d{4}-\d{2}-\d{2}$/.test(rec['인허가일자'])) return '인허가일자는 2026-01-31 형식으로 넣어 주세요.';
    return '';
  }
  if (name !== 'staff') return '';
  if (!rec['이름']) return '이름을 넣어 주세요.';
  const roles = ['안전요원', '강사', '데스크'];
  if (rec['역할'] && roles.indexOf(rec['역할']) < 0) return '역할은 ' + roles.join(', ') + ' 중 하나예요.';
  const shifts = ['오전', '오후', '주말'];
  if (rec['근무조'] && shifts.indexOf(rec['근무조']) < 0) return '근무조는 ' + shifts.join(', ') + ' 중 하나예요.';
  const states = ['재직', '휴직', '퇴사'];
  if (rec['재직상태'] && states.indexOf(rec['재직상태']) < 0) return '재직상태는 ' + states.join(', ') + ' 중 하나예요.';
  if (rec['자격만료일'] && !/^\d{4}-\d{2}-\d{2}$/.test(rec['자격만료일'])) return '자격만료일은 2027-01-31 형식으로 넣어 주세요.';
  if (rec['담당시설ID']) {
    const pools = getTable_('pools').rows;
    if (!pools.some(pl => pl['시설ID'] === rec['담당시설ID'])) return '담당시설ID ' + rec['담당시설ID'] + ' 인 수영장이 없어요.';
  }
  return '';
}

function nextId_(ids, prefix) {
  const max = ids.reduce((m, v) => Math.max(m, Number(String(v).replace(/\D/g, '')) || 0), 0);
  return prefix + String(max + 1).padStart(3, '0');
}

function toCell_(v) {
  if (v === undefined || v === null) return '';
  const s = String(v);
  // 날짜(2026-01-31)나 0으로 시작하는 숫자(우편번호 04524, 코드 01)가 시트에서 바뀌지 않게 글자로 저장
  return /^\d{4}-\d{2}-\d{2}$/.test(s) || /^0\d+$/.test(s) ? "'" + s : v;
}

function pick_(columns, rec) {
  const o = {};
  columns.forEach(c => o[c] = rec[c] === undefined ? '' : rec[c]);
  return o;
}

/* =============== 계산 리소스 =============== */

function buildAlerts_() {
  const pools = getTable_('pools').rows;
  const staff = getTable_('staff').rows;
  const poolById = {};
  pools.forEach(p => poolById[p['시설ID']] = p);
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const warnDate = Utilities.formatDate(new Date(Date.now() + CERT_WARN_DAYS * 864e5), 'Asia/Seoul', 'yyyy-MM-dd');
  const alerts = [];

  // 1) 인원 부족: 직원이 배정된 영업중 수영장 중, 재직 인원 < max(지도자수, 1)
  const working = {};
  staff.filter(s => s['재직상태'] === '재직').forEach(s => working[s['담당시설ID']] = (working[s['담당시설ID']] || 0) + 1);
  Object.keys(working).forEach(id => {
    const p = poolById[id];
    if (!p || p['영업상태코드'] !== OPEN_STATUS) return;
    const need = Math.max(Number(p['지도자수']) || 0, 1);
    if (working[id] < need) {
      alerts.push({ type: '인원부족', level: '경고', 시설ID: id, 사업장명: p['사업장명'], 필요인원: need, 재직인원: working[id], message: p['사업장명'] + ': 필요 ' + need + '명 중 ' + working[id] + '명 재직' });
    }
  });

  staff.forEach(s => {
    const p = poolById[s['담당시설ID']];
    // 2) 영업중이 아닌 수영장에 배정
    if (p && p['영업상태코드'] !== OPEN_STATUS && s['재직상태'] !== '퇴사') {
      alerts.push({ type: '비영업배정', level: '확인', 직원ID: s['직원ID'], 이름: s['이름'], 시설ID: p['시설ID'], 사업장명: p['사업장명'], message: s['이름'] + ' → ' + p['사업장명'] + ' (' + p['영업상태명'] + ')' });
    }
    // 3) 자격 만료 / 임박
    const exp = s['자격만료일'];
    if (exp && s['재직상태'] !== '퇴사') {
      if (exp < today) alerts.push({ type: '자격만료', level: '경고', 직원ID: s['직원ID'], 이름: s['이름'], 자격증: s['자격증'], 자격만료일: exp, message: s['이름'] + ' ' + s['자격증'] + ' 만료 (' + exp + ')' });
      else if (exp <= warnDate) alerts.push({ type: '자격임박', level: '주의', 직원ID: s['직원ID'], 이름: s['이름'], 자격증: s['자격증'], 자격만료일: exp, message: s['이름'] + ' ' + s['자격증'] + ' 만료 예정 (' + exp + ')' });
    }
  });
  return alerts;
}

function buildStats_() {
  const pools = getTable_('pools').rows;
  const staff = getTable_('staff').rows;
  const count = (rows, col) => rows.reduce((m, r) => (m[r[col]] = (m[r[col]] || 0) + 1, m), {});
  const open = pools.filter(p => p['영업상태코드'] === OPEN_STATUS);
  return {
    수영장수: pools.length,
    영업중수영장수: open.length,
    영업상태별: count(pools, '영업상태명'),
    시도별영업중: count(open, '시도'),
    직원수: staff.length,
    역할별: count(staff, '역할'),
    근무조별: count(staff, '근무조'),
    재직상태별: count(staff, '재직상태'),
    직원배정수영장수: Object.keys(count(staff, '담당시설ID')).length,
    알림수: buildAlerts_().length
  };
}

/* =============== 시트 읽기 =============== */

function readSheet_(sheetName) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 1) return { columns: [], rows: [] };
  const values = sh.getDataRange().getDisplayValues();
  const columns = values[0].filter(String);
  const rows = values.slice(1).filter(row => row.some(v => v !== '')).map(row => {
    const o = {};
    columns.forEach((c, i) => o[c] = NUMBER_COLUMNS.indexOf(c) >= 0 ? (Number(row[i]) || 0) : row[i]);
    return o;
  });
  return { columns: columns, rows: rows };
}

// 리소스 하나의 전체 표. 수영장은 공공데이터 + 직접 등록을 합치고 '출처' 칸을 붙입니다.
function getTable_(name) {
  const r = RESOURCES[name];
  if (name !== 'pools') return readSheet_(r.sheet);
  const pub = readSheet_(r.sheet);
  const mine = readSheet_(r.writeSheet);
  const columns = (pub.columns.length ? pub.columns : POOL_COLUMNS).concat(['출처']);
  const rows = pub.rows.map(p => Object.assign(p, { 출처: '공공데이터' }))
    .concat(mine.rows.map(p => Object.assign(p, { 출처: '직접등록' })));
  return { columns: columns, rows: rows };
}

// 쓰기용 시트 (없으면 제목 줄과 함께 새로 만들기)
function getWriteSheet_(name) {
  const r = RESOURCES[name];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(r.writeSheet);
  if (!sh) {
    sh = ss.insertSheet(r.writeSheet);
    const headers = name === 'pools' ? POOL_COLUMNS : ['직원ID', '이름', '역할', '담당시설ID', '근무조', '재직상태', '자격증', '자격만료일'];
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#e8eef7');
    sh.setFrozenRows(1);
  }
  return sh;
}

/* =============== 안내 페이지 =============== */

function indexPage_() {
  const counts = {};
  Object.keys(RESOURCES).forEach(k => counts[k] = getTable_(k).rows.length);
  // 예시 경로에는 "직원이 배정된 영업중 수영장"을 써서, 눌렀을 때 직원 목록이 실제로 나오게 합니다.
  const pools = getTable_('pools').rows;
  const staffRows = getTable_('staff').rows;
  const openIds = {};
  pools.forEach(p => { if (p['영업상태코드'] === OPEN_STATUS) openIds[p['시설ID']] = true; });
  const assigned = staffRows.find(s => openIds[s['담당시설ID']]);
  const fallback = pools.find(p => p['영업상태코드'] === OPEN_STATUS);
  const poolId = assigned ? assigned['담당시설ID'] : (fallback ? fallback['시설ID'] : '시설ID');
  const staffId = staffRows.length ? staffRows[0]['직원ID'] : 'E001';

  const info = {
    title: API_TITLE,
    desc: API_DESC,
    notice: API_NOTICE,
    base: ScriptApp.getService().getUrl(),
    resources: Object.keys(RESOURCES).map(k => ({ path: '/' + k, count: counts[k], label: RESOURCES[k].label }))
      .concat([
        { path: '/alerts', count: buildAlerts_().length, label: '알림 (인원 부족 · 비영업 배정 · 자격 만료, 계산값)' },
        { path: '/stats', count: '', label: '대시보드용 집계 (계산값)' }
      ]),
    routes: [
      ['GET', '/pools', '수영장 전체 목록 (공공데이터 + 직접 등록, 출처 칸으로 구분)'],
      ['GET', '/pools/' + poolId, '수영장 1곳의 상세 정보 (시설ID로 조회)'],
      ['GET', '/pools/' + poolId + '/staff', '그 수영장에 배정된 직원 목록'],
      ['GET', '/pools?시도=서울특별시&영업상태코드=01', '조건으로 거르기: 서울에 있는 영업중 수영장만'],
      ['GET', '/staff?역할=안전요원', '조건으로 거르기: 역할이 안전요원인 직원만'],
      ['GET', '/staff/' + staffId, '직원 1명의 상세 정보 (직원ID로 조회)'],
      ['GET', '/alerts', '자동 알림: 인원 부족 수영장, 영업중이 아닌 곳에 배정된 직원, 자격 만료·임박 직원'],
      ['GET', '/stats', '대시보드용 숫자 모음: 영업상태별·시도별 수영장 수, 역할·근무조별 직원 수'],
      ['POST', '/pools', '수영장 직접 등록 (시설ID는 MY-001처럼 자동으로 매겨짐)',
        '{"사업장명":"우리동네 수영장","시도":"서울특별시","시군구":"마포구","도로명주소":"서울특별시 마포구 …","영업상태코드":"01","공사립구분명":"사립","지도자수":2}'],
      ['PATCH', '/pools/MY-001', '직접 등록한 수영장 일부 수정 (공공데이터 수영장은 수정 불가)',
        '{"_method":"PATCH","지도자수":3}'],
      ['DELETE', '/pools/MY-001', '직접 등록한 수영장 삭제 (배정된 직원이 있으면 거절)',
        '{"_method":"DELETE"}'],
      ['POST', '/staff', '직원 새로 추가 (직원ID는 자동으로 매겨짐)',
        '{"이름":"홍길동","역할":"안전요원","담당시설ID":"' + poolId + '","근무조":"오전","재직상태":"재직"}'],
      ['PUT', '/staff/' + staffId, '직원 정보 전체 바꾸기 (보내지 않은 칸은 비워짐)',
        '{"_method":"PUT","이름":"홍길동","역할":"강사","담당시설ID":"' + poolId + '","근무조":"오후","재직상태":"재직"}'],
      ['PATCH', '/staff/' + staffId, '직원 정보 일부만 바꾸기 (보낸 칸만 바뀜)',
        '{"_method":"PATCH","근무조":"주말"}'],
      ['DELETE', '/staff/' + staffId, '직원 삭제 (시트에서 그 줄이 지워짐)',
        '{"_method":"DELETE"}']
    ]
  };
  const html = PAGE_HTML.replace('__INFO__', JSON.stringify(info).replace(/</g, '\\u003c'));
  return HtmlService.createHtmlOutput(html).setTitle(API_TITLE).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// 안내 페이지 HTML (Index.html 파일 없이 이 안에 들어 있어요)
const PAGE_HTML = `<!DOCTYPE html>
<html lang="ko">
<head>
<base target="_top">
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif; color: #1f2328; background: #fff; }
  main { max-width: 960px; margin: 0 auto; padding: 48px 24px 64px; }
  h1 { font-size: 30px; margin: 0 0 6px; }
  .desc { color: #57606a; margin: 0 0 18px; font-size: 14px; }
  .notice { background: #fff8e6; border: 1px solid #f2e2b3; border-radius: 6px; padding: 10px 14px; font-size: 13px; color: #6b5200; margin-bottom: 36px; }
  h2 { font-size: 20px; margin: 36px 0 12px; padding-bottom: 8px; border-bottom: 1px solid #e5e7eb; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { padding: 9px 8px; border-bottom: 1px solid #eef0f2; vertical-align: top; }
  td.path { width: 34%; }
  td.count { width: 12%; color: #57606a; }
  td.method { width: 11%; font-weight: 700; font-size: 13px; }
  td.route { width: 40%; word-break: break-all; }
  td.rdesc { color: #57606a; font-size: 13px; line-height: 1.5; }
  td.rdesc code.body { display: block; margin-top: 4px; background: #f3f4f6; border-radius: 4px; padding: 4px 6px; font-size: 11.5px; color: #1f2328; word-break: break-all; }
  a { color: #0969da; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .GET { color: #1a7f37; } .POST { color: #0969da; } .PUT { color: #9a6700; } .PATCH { color: #9a6700; } .DELETE { color: #cf222e; }
  .note { font-size: 13px; color: #57606a; margin-top: 12px; line-height: 1.6; }
  code, pre, input { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .note code { background: #f3f4f6; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
  .try { display: flex; gap: 8px; margin-bottom: 10px; }
  .try input { flex: 1; border: 1px solid #d0d7de; border-radius: 6px; padding: 8px 10px; font-size: 13px; }
  pre { background: #f6f8fa; border-radius: 6px; padding: 14px; font-size: 12.5px; overflow: auto; margin: 0 0 12px; white-space: pre; }
  #result { max-height: 420px; }
  button { background: #1f2328; color: #fff; border: 0; border-radius: 6px; padding: 8px 14px; font-size: 13px; cursor: pointer; }
  button:hover { background: #3a4049; }
</style>
</head>
<body>
<main>
  <h1 id="title"></h1>
  <p class="desc" id="desc"></p>
  <div class="notice" id="notice"></div>

  <h2>Resources</h2>
  <table id="resources"></table>

  <h2>Routes</h2>
  <table id="routes"></table>
  <p class="note">
    모든 요청은 <code>?path=경로</code>로 보냅니다. 예: <code>…/exec?path=/pools/아이디</code><br>
    PUT, PATCH, DELETE는 POST로 보내고 본문에 <code>"_method"</code>를 적습니다. 예: <code>{"_method":"PATCH","근무조":"주말"}</code><br>
    브라우저(React)에서 POST할 때는 <code>Content-Type: text/plain</code>으로 보내면 CORS 문제 없이 동작합니다.
  </p>

  <h2>Try it</h2>
  <div class="try">
    <input id="tryPath" value="/stats">
    <button id="run">Run script</button>
  </div>
  <pre id="code"></pre>
  <pre id="result">{}</pre>
</main>

<script>
  const INFO = __INFO__;

  function url(path) {
    const [p, q] = path.split('?');
    return INFO.base + '?path=' + encodeURI(p) + (q ? '&' + q : '');
  }
  function cell(tr, text, cls, href) {
    const td = document.createElement('td');
    if (cls) td.className = cls;
    if (href) { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.textContent = text; td.appendChild(a); }
    else td.textContent = text;
    tr.appendChild(td);
  }

  document.getElementById('title').textContent = INFO.title;
  document.getElementById('desc').textContent = INFO.desc;
  document.getElementById('notice').textContent = INFO.notice;

  const res = document.getElementById('resources');
  INFO.resources.forEach(r => {
    const tr = document.createElement('tr');
    cell(tr, r.path, 'path', url(r.path));
    cell(tr, r.count === '' ? '' : String(r.count), 'count');
    cell(tr, r.label);
    res.appendChild(tr);
  });

  const routes = document.getElementById('routes');
  INFO.routes.forEach(([m, p, desc, body]) => {
    const tr = document.createElement('tr');
    cell(tr, m, 'method ' + m);
    cell(tr, p, 'route', m === 'GET' ? url(p) : null);
    const td = document.createElement('td');
    td.className = 'rdesc';
    td.textContent = desc || '';
    if (body) {
      const c = document.createElement('code');
      c.className = 'body';
      c.textContent = '본문: ' + body;
      td.appendChild(c);
    }
    tr.appendChild(td);
    routes.appendChild(tr);
  });

  const input = document.getElementById('tryPath');
  const code = document.getElementById('code');
  const out = document.getElementById('result');
  function showCode() {
    code.textContent = "fetch('" + url(input.value.trim()) + "')\\n  .then(res => res.json())\\n  .then(json => console.log(json))";
  }
  input.addEventListener('input', showCode);
  showCode();

  document.getElementById('run').onclick = () => {
    out.textContent = '불러오는 중…';
    fetch(url(input.value.trim()))
      .then(r => r.json())
      .then(json => {
        let text = JSON.stringify(json, null, 2);
        if (text.length > 20000) text = text.slice(0, 20000) + '\\n… (너무 길어서 생략, 전체는 링크로 확인)';
        out.textContent = text;
      })
      .catch(err => out.textContent = '오류: ' + err.message);
  };
</script>
</body>
</html>
`;

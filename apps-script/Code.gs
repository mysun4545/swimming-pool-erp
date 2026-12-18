/**
 * 수영장 인사 ERP - 1단계: 공공데이터 수집 + 시트 준비
 *
 * 사용 순서
 *  1) 프로젝트 설정(톱니바퀴) → 스크립트 속성 → SERVICE_KEY 에 "Decoding 인증키" 저장
 *  2) setupSheets      : '수영장', '직원' 시트 만들기
 *  3) testOnePage      : 5건만 받아서 로그로 확인 (트래픽 아끼기)
 *  4) fetchAllPools    : 전국 수영장 전체 수집 → '수영장' 시트에 저장
 *  5) makeSampleStaff  : 가상 직원 데이터 만들기 (처음 한 번만)
 */

// ▼ 호출 주소: data.go.kr에서 실제로 호출해 본 주소(물음표 ? 앞부분)로 바꿔 주세요.
const BASE_URL = 'https://apis.data.go.kr/1741000/swimming_pools/info';
const ROWS_PER_PAGE = 100; // API 최대값

const POOL_SHEET = '수영장';
const STAFF_SHEET = '직원';

const POOL_HEADERS = [
  '시설ID', '관리번호', '사업장명', '시도', '시군구', '도로명주소', '우편번호', '개방자치단체코드',
  '영업상태코드', '영업상태명', '공사립구분명', '지도자수', '전화번호', '인허가일자', '최종수집일'
];
const STAFF_HEADERS = [
  '직원ID', '이름', '역할', '담당시설ID', '근무조', '재직상태', '자격증', '자격만료일'
];

/* ---------------- 1. 시트 준비 ---------------- */

function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  prepareSheet_(ss, POOL_SHEET, POOL_HEADERS);
  prepareSheet_(ss, STAFF_SHEET, STAFF_HEADERS);
  notify_('시트 준비 완료! 다음은 testOnePage를 실행하세요.');
}

function prepareSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  // 제목 줄은 항상 최신 칸 구성으로 다시 써요 (칸이 바뀌어도 어긋나지 않게)
  sh.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontWeight('bold').setBackground('#e8eef7');
  sh.setFrozenRows(1);
  return sh;
}

/* ---------------- 2. API 호출 ---------------- */

function getServiceKey_() {
  const key = PropertiesService.getScriptProperties().getProperty('SERVICE_KEY');
  if (!key) throw new Error('스크립트 속성에 SERVICE_KEY(Decoding 키)를 먼저 저장하세요.');
  return key;
}

function fetchPage_(pageNo, numOfRows, extraParams) {
  const params = Object.assign({
    serviceKey: getServiceKey_(),
    pageNo: pageNo,
    numOfRows: numOfRows,
    returnType: 'json'
  }, extraParams || {});
  const query = Object.keys(params)
    .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(params[k]))
    .join('&');
  const res = UrlFetchApp.fetch(BASE_URL + '?' + query, { muteHttpExceptions: true });
  const text = res.getContentText();
  if (res.getResponseCode() !== 200) {
    throw new Error('API 오류 (' + res.getResponseCode() + '): ' + text.slice(0, 300));
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch (e) {
    throw new Error('JSON이 아닌 응답이 왔어요. 키나 주소를 확인하세요: ' + text.slice(0, 300));
  }
  return { items: findItems_(json), totalCount: Number(findKey_(json, 'totalCount')) || 0, raw: json };
}

// 응답 구조가 달라도 MNG_NO가 들어 있는 배열을 찾아냅니다.
function findItems_(obj) {
  if (Array.isArray(obj)) {
    if (obj.length && obj[0] && typeof obj[0] === 'object' && 'MNG_NO' in obj[0]) return obj;
    for (const v of obj) { const r = findItems_(v); if (r) return r; }
  } else if (obj && typeof obj === 'object') {
    if ('MNG_NO' in obj) return [obj]; // 결과가 1건일 때
    for (const k in obj) { const r = findItems_(obj[k]); if (r) return r; }
  }
  return null;
}

function findKey_(obj, key) {
  if (obj && typeof obj === 'object') {
    if (key in obj) return obj[key];
    for (const k in obj) { const r = findKey_(obj[k], key); if (r !== undefined) return r; }
  }
  return undefined;
}

/* ---------------- 3. 테스트 (5건만) ---------------- */

function testOnePage() {
  const page = fetchPage_(1, 5);
  Logger.log('전체 건수: ' + page.totalCount);
  if (!page.items) {
    Logger.log('항목을 못 찾았어요. 원본 응답: ' + JSON.stringify(page.raw).slice(0, 1000));
    return;
  }
  page.items.forEach(it => Logger.log(toPoolRow_(it, '').join(' | ')));
}

/* ---------------- 4. 전체 수집 ---------------- */

const MAX_PAGES = 40; // 최대 페이지 (트래픽 보호)

function fetchAllPools() {
  const today = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const found = {};   // 관리번호 → 시트 한 줄
  let calls = 0;

  // 조건 하나로 끝까지 페이지를 넘기며 모으기
  function collect(extraParams, label) {
    for (let p = 1; p <= MAX_PAGES; p++) {
      const page = fetchPage_(p, ROWS_PER_PAGE, extraParams);
      calls++;
      const items = page.items || [];
      let added = 0;
      items.forEach(it => {
        const key = makePoolId_(it);
        if (key && !found[key]) { found[key] = toPoolRow_(it, today); added++; }
      });
      Logger.log('[' + label + '] ' + p + '페이지: ' + items.length + '건 받음, 새로 추가 ' + added +
                 '건 (API가 알려준 전체 ' + page.totalCount + '건)');
      if (items.length < ROWS_PER_PAGE) break;   // 마지막 페이지
      Utilities.sleep(150);
    }
  }

  collect({}, '전체');

  const rows = Object.keys(found).map(k => found[k]);
  // 인허가일자 최신순 정렬
  const dateCol = POOL_HEADERS.indexOf('인허가일자');
  rows.sort((a, b) => String(b[dateCol]).localeCompare(String(a[dateCol])));

  const sh = prepareSheet_(SpreadsheetApp.getActiveSpreadsheet(), POOL_SHEET, POOL_HEADERS);
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, POOL_HEADERS.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, POOL_HEADERS.length).setValues(rows);

  // 영업상태별 개수 요약
  const st = POOL_HEADERS.indexOf('영업상태명');
  const summary = {};
  rows.forEach(r => summary[r[st]] = (summary[r[st]] || 0) + 1);
  Logger.log('저장 완료: ' + rows.length + '건 / API 호출 ' + calls + '번 / 상태별 ' + JSON.stringify(summary));
}

// 관리번호는 지자체마다 따로 매겨져서 지역이 다르면 같은 번호가 나올 수 있어요.
// 그래서 "개방자치단체코드-관리번호"를 합쳐 전국에서 하나뿐인 시설ID로 씁니다.
function makePoolId_(it) {
  return String(it.OPN_ATMY_GRP_CD || '') + '-' + String(it.MNG_NO || '');
}

function toPoolRow_(it, today) {
  const addr = it.ROAD_NM_ADDR || it.LOTNO_ADDR || '';
  const parts = addr.trim().split(/\s+/); // "경기도 화성시 동탄구 ..." → ["경기도", "화성시", ...]
  return [
    makePoolId_(it),
    String(it.MNG_NO || ''),
    it.BPLC_NM || '',
    parts[0] || '미확인',  // 시도
    parts[1] || '',        // 시군구
    addr,
    "'" + (it.ROAD_NM_ZIP || it.LCTN_ZIP || ''), // 0으로 시작하는 우편번호 보호
    String(it.OPN_ATMY_GRP_CD || ''),
    "'" + (it.SALS_STTS_CD || ''), // 01이 1로 바뀌지 않게 텍스트로 저장
    it.SALS_STTS_NM || '',
    it.PBP_SE_NM || '',
    Number(it.LDER_CNT) || 0,
    it.TELNO || '',
    it.LCPMT_YMD || '',
    today
  ];
}

/* ---------------- 5. 가상 직원 만들기 (처음 한 번만) ---------------- */

function makeSampleStaff() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const poolSh = ss.getSheetByName(POOL_SHEET);
  const staffSh = prepareSheet_(ss, STAFF_SHEET, STAFF_HEADERS);
  if (staffSh.getLastRow() > 1) {
    notify_('직원 시트에 이미 데이터가 있어서 만들지 않았어요.');
    return;
  }

  const pools = poolSh.getRange(2, 1, poolSh.getLastRow() - 1, POOL_HEADERS.length).getValues();
  const st = POOL_HEADERS.indexOf('영업상태코드');
  const open = pools.filter(r => String(r[st]) === '01');
  const closed = pools.filter(r => String(r[st]) !== '01');

  // 영업중 수영장 12곳 + 폐업·휴업 1곳(경고 시연용)
  const targets = shuffle_(open).slice(0, 12).concat(shuffle_(closed).slice(0, 1));

  const lastNames = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임'];
  const firstNames = ['민준', '서연', '도윤', '지우', '하준', '서윤', '은우', '지민', '예준', '수아', '시우', '하린'];
  const roles = ['안전요원', '강사', '강사', '데스크'];
  const shifts = ['오전', '오후', '주말'];
  const certs = { '안전요원': '인명구조요원', '강사': '생활스포츠지도사(수영)', '데스크': '' };

  const rows = [];
  let id = 1;
  targets.forEach(pool => {
    const count = 1 + Math.floor(Math.random() * 3); // 수영장당 1~3명 (부족한 곳이 생기도록)
    for (let i = 0; i < count; i++) {
      const role = roles[Math.floor(Math.random() * roles.length)];
      const expiry = new Date();
      expiry.setDate(expiry.getDate() + Math.floor(Math.random() * 400) - 30); // 일부는 만료·임박
      rows.push([
        'E' + String(id++).padStart(3, '0'),
        lastNames[Math.floor(Math.random() * lastNames.length)] +
          firstNames[Math.floor(Math.random() * firstNames.length)],
        role,
        pool[0],
        shifts[Math.floor(Math.random() * shifts.length)],
        Math.random() < 0.9 ? '재직' : '휴직',
        certs[role],
        certs[role] ? Utilities.formatDate(expiry, 'Asia/Seoul', 'yyyy-MM-dd') : ''
      ]);
    }
  });

  staffSh.getRange(2, 1, rows.length, STAFF_HEADERS.length).setValues(rows);
  notify_('가상 직원 ' + rows.length + '명을 만들었어요. 이름은 모두 가상입니다.');
}

function shuffle_(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 시트 오른쪽 아래에 잠깐 뜨는 알림 + 실행 로그 (확인 버튼을 누를 필요 없음)
function notify_(msg) {
  Logger.log(msg);
  SpreadsheetApp.getActiveSpreadsheet().toast(msg, '수영장 ERP', 5);
}

import { useMemo, useState } from 'react';
import Pagination from './Pagination.jsx';
import PoolForm from './PoolForm.jsx';
import { addPool, updatePool, deletePool } from '../api.js';
import { needOf, workingByPool, downloadCsv } from '../utils.js';

export default function PoolTable({ pools, staff, onChanged }) {
  const [q, setQ] = useState('');
  const [sido, setSido] = useState('');
  const [status, setStatus] = useState('');
  const [source, setSource] = useState('');
  const [onlyAssigned, setOnlyAssigned] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20); // 기본 20개씩
  const [editing, setEditing] = useState(null); // null: 닫힘, {}: 등록, {시설ID…}: 수정
  const [notice, setNotice] = useState('');

  const working = useMemo(() => workingByPool(staff), [staff]);
  const assigned = useMemo(() => new Set(staff.map((s) => s['담당시설ID'])), [staff]);
  const sidos = useMemo(() => [...new Set(pools.map((p) => p['시도']))].sort(), [pools]);
  const statuses = useMemo(() => [...new Set(pools.map((p) => p['영업상태명']))].sort(), [pools]);

  // 직접 등록한 수영장을 맨 위에, 나머지는 받은 순서대로
  const rows = useMemo(() => pools
    .filter((p) =>
      (!sido || p['시도'] === sido) &&
      (!status || p['영업상태명'] === status) &&
      (!source || p['출처'] === source) &&
      (!onlyAssigned || assigned.has(p['시설ID'])) &&
      (!q || `${p['사업장명']} ${p['도로명주소']} ${p['전화번호']}`.includes(q)))
    .sort((a, b) => (b['출처'] === '직접등록') - (a['출처'] === '직접등록')),
  [pools, sido, status, source, onlyAssigned, q, assigned]);

  const shown = rows.slice(page * pageSize, (page + 1) * pageSize);
  const reset = (fn) => (e) => { fn(e.target.type === 'checkbox' ? e.target.checked : e.target.value); setPage(0); };

  async function save(form) {
    const { 시설ID, 출처, 영업상태명, 최종수집일, ...fields } = form;
    if (시설ID) await updatePool(시설ID, fields);
    else await addPool(fields);
    await onChanged();
    setEditing(null);
    setNotice(시설ID ? `${form['사업장명']} 정보를 시트에 저장했어요.` : `${form['사업장명']}을(를) 등록했어요. 목록 맨 위에 보여요.`);
  }

  async function remove(p) {
    if (!window.confirm(`${p['사업장명']}(${p['시설ID']})을(를) 삭제할까요? 시트에서도 지워집니다.`)) return;
    try {
      await deletePool(p['시설ID']);
      await onChanged();
      setNotice(`${p['사업장명']}을(를) 삭제했어요.`);
    } catch (e) {
      setNotice('삭제 실패: ' + e.message);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <input className="search" value={q} onChange={reset(setQ)} placeholder="수영장 이름, 주소, 전화번호로 검색" />
        <select value={sido} onChange={reset(setSido)}><option value="">시도 전체</option>{sidos.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={status} onChange={reset(setStatus)}><option value="">영업상태 전체</option>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={source} onChange={reset(setSource)}>
          <option value="">출처 전체</option><option>공공데이터</option><option>직접등록</option>
        </select>
        <label className="check"><input type="checkbox" checked={onlyAssigned} onChange={reset(setOnlyAssigned)} /> 직원 배정된 곳만</label>
        <button className="btn" onClick={() => downloadCsv('수영장.csv', Object.keys(pools[0] || {}), rows)}>엑셀(CSV) 내보내기</button>
        <button className="btn primary" onClick={() => setEditing({})}>+ 수영장 등록</button>
      </div>

      {notice && <div className="notice">{notice}</div>}

      <div className="table-wrap">
        <table className="pool-table">
          <colgroup>
            <col className="c-name" /><col className="c-region" /><col className="c-status" /><col className="c-type" />
            <col className="c-leader" /><col className="c-staff" /><col className="c-tel" /><col className="c-date" /><col className="c-act" />
          </colgroup>
          <thead>
            <tr>
              <th>사업장명</th><th>지역</th><th>영업상태</th><th className="center">공사립</th><th className="center">지도자수</th>
              <th className="center" title="재직: 이 수영장에 배정된 재직 직원 수 / 필요: max(지도자수, 1)">재직 / 필요 <span className="help">?</span></th>
              <th>전화번호</th><th>인허가일자</th><th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const has = assigned.has(p['시설ID']);
              const w = working[p['시설ID']] || 0;
              const need = needOf(p);
              const mine = p['출처'] === '직접등록';
              return (
                <tr key={p['시설ID']} className={mine ? 'mine' : ''}>
                  <td className="name-cell">
                    <b>{p['사업장명']}</b>{mine && <span className="badge accent">직접등록</span>}
                    <div className="muted small addr">{p['도로명주소'] || '주소 없음'}</div>
                  </td>
                  <td>{p['시도']}<div className="muted small">{p['시군구']}</div></td>
                  <td><span className={`state ${p['영업상태코드'] === '01' ? '재직' : '퇴사'}`}>{p['영업상태명']}</span></td>
                  <td className="center">{p['공사립구분명']}</td>
                  <td className="center">{p['지도자수']}</td>
                  <td className="center">
                    {has
                      ? <span className={`badge ${w < need ? 'danger' : 'ok'}`} title={w < need ? `${need - w}명 부족` : '인원 충분'}>{w} / {need}</span>
                      : <span className="badge info" title={`아직 배정된 직원이 없어요 (필요 ${need}명)`}>미배정</span>}
                  </td>
                  <td>{p['전화번호'] || <span className="muted">-</span>}</td>
                  <td>{p['인허가일자'] || <span className="muted">-</span>}</td>
                  <td>
                    {mine && (
                      <div className="row-actions">
                        <button className="btn small" onClick={() => setEditing(p)}>수정</button>
                        <button className="btn small ghost-danger" onClick={() => remove(p)}>삭제</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan="9" className="empty small">조건에 맞는 수영장이 없어요.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={rows.length} pageSize={pageSize} onChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(0); }} />

      {editing && <PoolForm initial={editing['시설ID'] ? editing : null} pools={pools} onSave={save} onCancel={() => setEditing(null)} />}
    </div>
  );
}

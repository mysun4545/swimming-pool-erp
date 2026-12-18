import { useMemo, useState } from 'react';
import StaffForm from './StaffForm.jsx';
import Pagination from './Pagination.jsx';
import { addStaff, updateStaff, deleteStaff } from '../api.js';
import { ROLES, SHIFTS, STATES, OPEN, downloadCsv } from '../utils.js';

const COLUMNS = ['직원ID', '이름', '역할', '담당시설ID', '근무조', '재직상태', '자격증', '자격만료일'];

function certBadge(date) {
  if (!date) return null;
  const days = Math.floor((new Date(date) - new Date(new Date().toDateString())) / 864e5);
  if (days < 0) return <span className="badge danger">만료</span>;
  if (days <= 30) return <span className="badge warn">D-{days}</span>;
  return null;
}

export default function StaffTable({ pools, staff, onChanged }) {
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ 역할: '', 근무조: '', 재직상태: '' });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20); // 기본 20개씩
  const [editing, setEditing] = useState(null); // null: 닫힘, {}: 추가, {직원ID…}: 수정
  const [notice, setNotice] = useState('');

  const poolById = useMemo(() => Object.fromEntries(pools.map((p) => [p['시설ID'], p])), [pools]);

  const rows = useMemo(() => staff.filter((s) => {
    if (Object.entries(filters).some(([k, v]) => v && s[k] !== v)) return false;
    if (!q) return true;
    const pool = poolById[s['담당시설ID']];
    return `${Object.values(s).join(' ')} ${pool?.['사업장명'] || ''} ${pool?.['시도'] || ''}`.includes(q);
  }), [staff, filters, q, poolById]);

  const shown = rows.slice(page * pageSize, (page + 1) * pageSize);
  const setFilter = (k) => (e) => { setFilters({ ...filters, [k]: e.target.value }); setPage(0); };

  async function save(form) {
    const { 직원ID, ...fields } = form;
    if (직원ID) await updateStaff(직원ID, fields);
    else await addStaff(fields);
    await onChanged();
    setEditing(null);
    setNotice(직원ID ? `${form['이름']} 정보를 시트에 저장했어요.` : `${form['이름']}을(를) 추가했어요.`);
  }

  async function remove(s) {
    if (!window.confirm(`${s['이름']}(${s['직원ID']})을(를) 삭제할까요? 시트에서도 지워집니다.`)) return;
    try {
      await deleteStaff(s['직원ID']);
      await onChanged();
      setNotice(`${s['이름']}을(를) 삭제했어요.`);
    } catch (e) {
      setNotice('삭제 실패: ' + e.message);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <input className="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="이름, 수영장, 지역으로 검색" />
        <select value={filters['역할']} onChange={setFilter('역할')}><option value="">역할 전체</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
        <select value={filters['근무조']} onChange={setFilter('근무조')}><option value="">근무조 전체</option>{SHIFTS.map((r) => <option key={r}>{r}</option>)}</select>
        <select value={filters['재직상태']} onChange={setFilter('재직상태')}><option value="">재직상태 전체</option>{STATES.map((r) => <option key={r}>{r}</option>)}</select>
        <button className="btn" onClick={() => downloadCsv('직원.csv', COLUMNS, rows)}>엑셀(CSV) 내보내기</button>
        <button className="btn primary" onClick={() => setEditing({})}>+ 직원 추가</button>
      </div>

      {notice && <div className="notice">{notice}</div>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>직원ID</th><th>이름</th><th>역할</th><th>담당 수영장</th><th>근무조</th><th>재직상태</th><th>자격증</th><th>자격만료일</th><th></th></tr>
          </thead>
          <tbody>
            {shown.map((s) => {
              const pool = poolById[s['담당시설ID']];
              const closed = pool && pool['영업상태코드'] !== OPEN;
              return (
                <tr key={s['직원ID']}>
                  <td className="mono">{s['직원ID']}</td>
                  <td><b>{s['이름']}</b></td>
                  <td>{s['역할']}</td>
                  <td>
                    {pool ? pool['사업장명'] : <span className="muted">{s['담당시설ID'] || '-'}</span>}
                    {pool && <div className="muted small">{pool['시도']} {pool['시군구']}</div>}
                    {closed && <span className="badge info">{pool['영업상태명']}</span>}
                  </td>
                  <td>{s['근무조']}</td>
                  <td><span className={`state ${s['재직상태']}`}>{s['재직상태']}</span></td>
                  <td>{s['자격증'] || <span className="muted">-</span>}</td>
                  <td>{s['자격만료일'] || <span className="muted">-</span>} {certBadge(s['자격만료일'])}</td>
                  <td>
                    <div className="row-actions">
                      <button className="btn small" onClick={() => setEditing(s)}>수정</button>
                      <button className="btn small ghost-danger" onClick={() => remove(s)}>삭제</button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && <tr><td colSpan="9" className="empty small">조건에 맞는 직원이 없어요.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={rows.length} pageSize={pageSize} onChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(0); }} />

      {editing && <StaffForm initial={editing['직원ID'] ? editing : null} pools={pools} onSave={save} onCancel={() => setEditing(null)} />}
    </div>
  );
}

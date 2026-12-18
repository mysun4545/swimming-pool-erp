import { useMemo, useState } from 'react';
import { ROLES, SHIFTS, STATES, OPEN } from '../utils.js';

const EMPTY = { 이름: '', 역할: '안전요원', 담당시설ID: '', 근무조: '오전', 재직상태: '재직', 자격증: '', 자격만료일: '' };

export default function StaffForm({ initial, pools, onSave, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...(initial || {}) });
  const [poolQuery, setPoolQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isEdit = Boolean(initial?.['직원ID']);

  const poolById = useMemo(() => Object.fromEntries(pools.map((p) => [p['시설ID'], p])), [pools]);
  const selected = poolById[form['담당시설ID']];

  // 수영장 검색: 영업중 수영장에서 이름·지역으로 찾기
  const matches = useMemo(() => {
    const q = poolQuery.trim();
    if (!q) return [];
    return pools
      .filter((p) => p['영업상태코드'] === OPEN)
      .filter((p) => `${p['사업장명']} ${p['시도']} ${p['시군구']}`.includes(q))
      .slice(0, 8);
  }, [pools, poolQuery]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!form['이름'].trim()) return setError('이름을 넣어 주세요.');
    if (!form['담당시설ID']) return setError('담당 수영장을 골라 주세요.');
    setSaving(true);
    setError('');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3>{isEdit ? `직원 수정 · ${initial['직원ID']}` : '직원 추가'}</h3>

        <label>이름
          <input value={form['이름']} onChange={set('이름')} placeholder="홍길동" />
        </label>

        <div className="row3">
          <label>역할
            <select value={form['역할']} onChange={set('역할')}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <label>근무조
            <select value={form['근무조']} onChange={set('근무조')}>{SHIFTS.map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <label>재직상태
            <select value={form['재직상태']} onChange={set('재직상태')}>{STATES.map((r) => <option key={r}>{r}</option>)}</select>
          </label>
        </div>

        <label>담당 수영장
          <div className="selected-pool">
            {selected ? `${selected['사업장명']} · ${selected['시도']} ${selected['시군구']} (${selected['영업상태명']})` : '선택 안 됨'}
          </div>
          <input value={poolQuery} onChange={(e) => setPoolQuery(e.target.value)} placeholder="수영장 이름이나 지역으로 검색 (영업중만)" />
          {matches.length > 0 && (
            <ul className="picker">
              {matches.map((p) => (
                <li key={p['시설ID']} onClick={() => { setForm({ ...form, 담당시설ID: p['시설ID'] }); setPoolQuery(''); }}>
                  <b>{p['사업장명']}</b> <span>{p['시도']} {p['시군구']} · 지도자 {p['지도자수']}명</span>
                </li>
              ))}
            </ul>
          )}
        </label>

        <div className="row2">
          <label>자격증
            <input value={form['자격증']} onChange={set('자격증')} placeholder="인명구조요원" />
          </label>
          <label>자격만료일
            <input type="date" value={form['자격만료일']} onChange={set('자격만료일')} />
          </label>
        </div>

        {error && <div className="error small">{error}</div>}
        <div className="actions">
          <button type="button" className="btn" onClick={onCancel}>취소</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? '저장 중…' : '시트에 저장'}</button>
        </div>
      </form>
    </div>
  );
}

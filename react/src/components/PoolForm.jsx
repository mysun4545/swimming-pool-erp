import { useMemo, useState } from 'react';
import { SIDO_LIST, STATUS_OPTIONS } from '../utils.js';

const EMPTY = {
  사업장명: '', 시도: '', 시군구: '', 도로명주소: '', 우편번호: '', 전화번호: '',
  영업상태코드: '01', 공사립구분명: '사립', 지도자수: 1, 인허가일자: '',
};

export default function PoolForm({ initial, pools, onSave, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...(initial || {}) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isEdit = Boolean(initial?.['시설ID']);

  // 데이터에 있는 시도 + 기본 목록
  const sidos = useMemo(() => [...new Set([...SIDO_LIST, ...pools.map((p) => p['시도'])])].filter(Boolean).sort(), [pools]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!form['사업장명'].trim()) return setError('사업장명을 넣어 주세요.');
    if (!form['시도']) return setError('시도를 골라 주세요.');
    const leaders = Number(form['지도자수']);
    if (!Number.isInteger(leaders) || leaders < 0) return setError('지도자수는 0 이상의 정수로 넣어 주세요.');
    setSaving(true);
    setError('');
    try {
      await onSave({ ...form, 지도자수: leaders });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3>{isEdit ? `수영장 수정 · ${initial['시설ID']}` : '수영장 등록'}</h3>
        <p className="muted small" style={{ margin: 0 }}>
          직접 등록한 수영장은 시트의 "등록수영장" 탭에 따로 저장돼서, 공공데이터를 새로 받아도 지워지지 않아요.
        </p>

        <label>사업장명
          <input value={form['사업장명']} onChange={set('사업장명')} placeholder="우리동네 수영장" />
        </label>

        <div className="row2">
          <label>시도
            <select value={form['시도']} onChange={set('시도')}>
              <option value="">선택</option>
              {sidos.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>시군구
            <input value={form['시군구']} onChange={set('시군구')} placeholder="마포구" />
          </label>
        </div>

        <label>도로명주소
          <input value={form['도로명주소']} onChange={set('도로명주소')} placeholder="서울특별시 마포구 월드컵로 240" />
        </label>

        <div className="row2">
          <label>우편번호
            <input value={form['우편번호']} onChange={set('우편번호')} placeholder="03932" />
          </label>
          <label>전화번호
            <input value={form['전화번호']} onChange={set('전화번호')} placeholder="02-123-4567" />
          </label>
        </div>

        <div className="row3">
          <label>영업상태
            <select value={form['영업상태코드']} onChange={set('영업상태코드')}>
              {STATUS_OPTIONS.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          <label>공사립
            <select value={form['공사립구분명']} onChange={set('공사립구분명')}>
              <option>사립</option><option>공립</option>
            </select>
          </label>
          <label>지도자수
            <input type="number" min="0" step="1" value={form['지도자수']} onChange={set('지도자수')} />
          </label>
        </div>

        <label>인허가일자
          <input type="date" value={form['인허가일자']} onChange={set('인허가일자')} />
        </label>

        {error && <div className="error small">{error}</div>}
        <div className="actions">
          <button type="button" className="btn" onClick={onCancel}>취소</button>
          <button type="submit" className="btn primary" disabled={saving}>{saving ? '저장 중…' : '시트에 저장'}</button>
        </div>
      </form>
    </div>
  );
}

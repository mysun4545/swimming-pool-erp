import { useEffect, useState, useCallback } from 'react';
import { getPools, getStaff, getAlerts } from './api.js';
import Dashboard from './components/Dashboard.jsx';
import StaffTable from './components/StaffTable.jsx';
import PoolTable from './components/PoolTable.jsx';

const TABS = [
  { id: 'dashboard', label: '대시보드' },
  { id: 'staff', label: '직원 관리' },
  { id: 'pools', label: '수영장 목록' },
];

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [pools, setPools] = useState([]);
  const [staff, setStaff] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadedAt, setLoadedAt] = useState('');

  // 처음에 전체를 한 번에 받기
  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [p, s, a] = await Promise.all([getPools(), getStaff(), getAlerts()]);
      setPools(p);
      setStaff(s);
      setAlerts(a);
      setLoadedAt(new Date().toLocaleTimeString('ko-KR'));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // 직원을 고친 뒤에는 직원·알림만 다시 받기 (수영장은 그대로)
  const reloadStaff = useCallback(async () => {
    const [s, a] = await Promise.all([getStaff(), getAlerts()]);
    setStaff(s);
    setAlerts(a);
    setLoadedAt(new Date().toLocaleTimeString('ko-KR'));
  }, []);

  // 수영장을 등록·수정·삭제한 뒤에는 수영장·알림 다시 받기
  const reloadPools = useCallback(async () => {
    const [p, a] = await Promise.all([getPools(), getAlerts()]);
    setPools(p);
    setAlerts(a);
    setLoadedAt(new Date().toLocaleTimeString('ko-KR'));
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const collectedAt = pools.find((p) => p['출처'] !== '직접등록')?.['최종수집일'];

  return (
    <div className="app">
      <header className="topbar">
        <div>
          <h1>수영장 인사 ERP</h1>
          <p className="sub">
            수영장 {pools.length.toLocaleString()}곳 (공공데이터 {pools.filter((p) => p['출처'] !== '직접등록').length.toLocaleString()} · 직접등록 {pools.filter((p) => p['출처'] === '직접등록').length})
            {collectedAt && ` · 데이터 기준 ${collectedAt}`}
            {loadedAt && ` · 불러온 시각 ${loadedAt}`}
          </p>
        </div>
        <button className="btn" onClick={loadAll} disabled={loading}>
          {loading ? '불러오는 중…' : '새로고침'}
        </button>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'staff' && staff.length > 0 && <span className="count">{staff.length}</span>}
          </button>
        ))}
      </nav>

      <main>
        {error && <div className="error">오류: {error}</div>}
        {loading && !pools.length ? (
          <div className="empty">데이터를 불러오는 중이에요…</div>
        ) : (
          <>
            {tab === 'dashboard' && <Dashboard pools={pools} staff={staff} alerts={alerts} onGoStaff={() => setTab('staff')} />}
            {tab === 'staff' && <StaffTable pools={pools} staff={staff} onChanged={reloadStaff} />}
            {tab === 'pools' && <PoolTable pools={pools} staff={staff} onChanged={reloadPools} />}
          </>
        )}
      </main>
    </div>
  );
}

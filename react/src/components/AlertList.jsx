const TONE = { 경고: 'danger', 주의: 'warn', 확인: 'info' };

export default function AlertList({ alerts, onGoStaff }) {
  return (
    <div className="panel">
      <h3>알림 <small>{alerts.length}건</small></h3>
      {alerts.length === 0 ? (
        <div className="empty small">확인할 알림이 없어요.</div>
      ) : (
        <ul className="alerts">
          {alerts.map((a, i) => (
            <li key={i}>
              <span className={`badge ${TONE[a.level] || ''}`}>{a.type}</span>
              <span className="msg">{a.message}</span>
            </li>
          ))}
        </ul>
      )}
      {alerts.length > 0 && <button className="btn small link" onClick={onGoStaff}>직원 관리에서 고치기 →</button>}
    </div>
  );
}

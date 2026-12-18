export default function KpiCards({ items }) {
  return (
    <div className="kpis">
      {items.map((k) => (
        <div key={k.label} className={`kpi ${k.tone || ''}`}>
          <span>{k.label}</span>
          <b>{k.value}</b>
          {k.sub && <small>{k.sub}</small>}
        </div>
      ))}
    </div>
  );
}

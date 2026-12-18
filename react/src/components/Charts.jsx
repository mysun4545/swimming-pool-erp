import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid,
} from 'recharts';

const C = { need: '#c9d3e0', working: '#2f6fde', short: '#e5484d', a: '#2f6fde', b: '#14a38b', c: '#f5a524' };

// 수영장별 필요 인원 vs 재직 인원
export function StaffingChart({ data }) {
  return (
    <div className="panel">
      <h3>수영장별 근무 인원 <small>필요 인원 = max(지도자수, 1)</small></h3>
      {data.length === 0 ? <div className="empty small">배치된 직원이 없어요.</div> : (
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" angle={-35} textAnchor="end" interval={0} height={70} tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend verticalAlign="top" height={28} />
            <Bar isAnimationActive={false} dataKey="필요" fill={C.need} radius={[4, 4, 0, 0]} />
            <Bar isAnimationActive={false} dataKey="재직" fill={C.working} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// 근무조별 재직 인원 (역할로 쌓기)
export function ShiftChart({ data }) {
  return (
    <div className="panel">
      <h3>근무조별 재직 인원</h3>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="근무조" tick={{ fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Legend verticalAlign="top" height={28} />
          <Bar isAnimationActive={false} dataKey="안전요원" stackId="a" fill={C.a} />
          <Bar isAnimationActive={false} dataKey="강사" stackId="a" fill={C.b} />
          <Bar isAnimationActive={false} dataKey="데스크" stackId="a" fill={C.c} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 시도별 영업중 수영장 수 (공공데이터)
export function SidoChart({ data }) {
  return (
    <div className="panel">
      <h3>시도별 영업중 수영장 <small>공공데이터</small></h3>
      <ResponsiveContainer width="100%" height={Math.max(data.length * 22, 200)}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
          <YAxis type="category" dataKey="시도" width={64} interval={0} tick={{ fontSize: 12 }} />
          <Tooltip />
          <Bar isAnimationActive={false} dataKey="수영장" fill={C.b} radius={[0, 4, 4, 0]} label={{ position: 'right', fontSize: 11, fill: '#6a7385' }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

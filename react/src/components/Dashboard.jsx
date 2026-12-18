import { useMemo } from 'react';
import KpiCards from './KpiCards.jsx';
import AlertList from './AlertList.jsx';
import { StaffingChart, ShiftChart, SidoChart } from './Charts.jsx';
import { OPEN, ROLES, SHIFTS, needOf, workingByPool, countBy, shortSido } from '../utils.js';

const short = (n) => (n.length > 10 ? n.slice(0, 10) + '…' : n);

export default function Dashboard({ pools, staff, alerts, onGoStaff }) {
  const view = useMemo(() => {
    const poolById = Object.fromEntries(pools.map((p) => [p['시설ID'], p]));
    const working = workingByPool(staff);
    const workingStaff = staff.filter((s) => s['재직상태'] === '재직');
    const assignedIds = [...new Set(staff.map((s) => s['담당시설ID']))].filter((id) => poolById[id]);

    const staffing = assignedIds
      .map((id) => ({ name: short(poolById[id]['사업장명']), 필요: needOf(poolById[id]), 재직: working[id] || 0, open: poolById[id]['영업상태코드'] === OPEN }))
      .filter((d) => d.open)
      .sort((a, b) => (a.재직 - a.필요) - (b.재직 - b.필요))
      .slice(0, 15);

    const shifts = SHIFTS.map((sh) => {
      const row = { 근무조: sh };
      ROLES.forEach((r) => { row[r] = workingStaff.filter((s) => s['근무조'] === sh && s['역할'] === r).length; });
      return row;
    });

    const sido = Object.entries(countBy(pools.filter((p) => p['영업상태코드'] === OPEN), '시도'))
      .map(([k, v]) => ({ 시도: shortSido(k), 수영장: v }))
      .sort((a, b) => b.수영장 - a.수영장);

    const shortCount = alerts.filter((a) => a.type === '인원부족').length;
    const certCount = alerts.filter((a) => a.type === '자격만료' || a.type === '자격임박').length;

    return {
      kpis: [
        { label: '재직 직원', value: `${workingStaff.length}명`, sub: `전체 ${staff.length}명` },
        { label: '배치된 수영장', value: `${assignedIds.length}곳`, sub: `영업중 ${pools.filter((p) => p['영업상태코드'] === OPEN).length.toLocaleString()}곳 중` },
        { label: '인원 부족 수영장', value: `${shortCount}곳`, tone: shortCount ? 'danger' : '' },
        { label: '자격 만료·임박', value: `${certCount}명`, tone: certCount ? 'warn' : '', sub: '30일 이내 포함' },
      ],
      staffing, shifts, sido,
    };
  }, [pools, staff, alerts]);

  return (
    <div className="dashboard">
      <KpiCards items={view.kpis} />
      <div className="grid two">
        <StaffingChart data={view.staffing} />
        <AlertList alerts={alerts} onGoStaff={onGoStaff} />
      </div>
      <div className="grid two">
        <ShiftChart data={view.shifts} />
        <SidoChart data={view.sido} />
      </div>
    </div>
  );
}

export const OPEN = '01'; // 영업/정상
export const ROLES = ['안전요원', '강사', '데스크'];
export const SHIFTS = ['오전', '오후', '주말'];
export const STATES = ['재직', '휴직', '퇴사'];

// 수영장별 필요 인원: 지도자수가 0이어도 최소 1명
export const needOf = (pool) => Math.max(Number(pool['지도자수']) || 0, 1);

// 수영장별 재직 인원 수
export function workingByPool(staff) {
  const m = {};
  staff.filter((s) => s['재직상태'] === '재직').forEach((s) => {
    m[s['담당시설ID']] = (m[s['담당시설ID']] || 0) + 1;
  });
  return m;
}

export function countBy(rows, key) {
  const m = {};
  rows.forEach((r) => { m[r[key]] = (m[r[key]] || 0) + 1; });
  return m;
}

// 시도 이름 줄이기 (차트 라벨용)
export function shortSido(name) {
  const map = {
    서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', 광주광역시: '광주',
    대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', 경기도: '경기', 강원특별자치도: '강원',
    충청북도: '충북', 충청남도: '충남', 전북특별자치도: '전북', 전라남도: '전남', 경상북도: '경북',
    경상남도: '경남', 제주특별자치도: '제주', 전남광주통합특별시: '전남광주',
  };
  return map[name] || name;
}

// 표 데이터를 엑셀에서 열 수 있는 CSV로 내려받기
export function downloadCsv(filename, columns, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [columns.map(esc).join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const SIDO_LIST = [
  '서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시',
  '경기도', '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전라남도', '경상북도', '경상남도',
  '제주특별자치도', '전남광주통합특별시',
];
export const STATUS_OPTIONS = [
  { code: '01', name: '영업/정상' },
  { code: '02', name: '휴업' },
  { code: '03', name: '폐업' },
];

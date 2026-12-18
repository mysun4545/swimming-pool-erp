// Apps Script 웹 앱과 통신하는 함수 모음
const BASE = import.meta.env.VITE_API_URL;

function url(path) {
  if (!BASE) throw new Error('.env 파일에 VITE_API_URL(Apps Script 배포 주소)을 넣어 주세요.');
  return `${BASE}?path=${encodeURI(path)}`;
}

async function request(path, options) {
  const res = await fetch(url(path), options);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || '요청이 실패했어요.');
  return json;
}

// 조회 (doGet)
export const getPools = () => request('/pools').then((r) => r.data);
export const getStaff = () => request('/staff').then((r) => r.data);
export const getAlerts = () => request('/alerts').then((r) => r.data);

// 수정 (doPost) — CORS 사전 요청을 피하려고 text/plain 으로 보냅니다.
function send(path, body) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  }).then((r) => r.data);
}

export const addStaff = (staff) => send('/staff', staff);
export const updateStaff = (id, changes) => send(`/staff/${id}`, { _method: 'PATCH', ...changes });
export const deleteStaff = (id) => send(`/staff/${id}`, { _method: 'DELETE' });

// 수영장 직접 등록 (공공데이터 수영장은 수정·삭제 불가)
export const addPool = (pool) => send('/pools', pool);
export const updatePool = (id, changes) => send(`/pools/${id}`, { _method: 'PATCH', ...changes });
export const deletePool = (id) => send(`/pools/${id}`, { _method: 'DELETE' });

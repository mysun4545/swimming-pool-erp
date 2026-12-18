# 수영장 인사 ERP (React)

공공데이터(행정안전부 생활_수영장업) + Google Sheets + Apps Script API를 쓰는 미니 ERP 대시보드입니다.

## 실행 방법
1. Node.js(18 이상)를 설치합니다.
2. `.env.example` 파일 이름을 `.env`로 바꾸고, `VITE_API_URL`에 Apps Script 웹 앱 배포 주소(`…/exec`)를 넣습니다.
3. 이 폴더에서 터미널을 열고:
   ```
   npm install
   npm run dev
   ```
4. 터미널에 나온 주소(보통 http://localhost:5173)를 브라우저로 엽니다.

## 화면
- **대시보드**: KPI 카드(재직 직원, 배치된 수영장, 인원 부족, 자격 만료·임박), 수영장별 근무 인원 차트, 근무조별 인원 차트, 시도별 영업중 수영장 차트, 알림 목록
- **직원 관리**: 검색·필터, 직원 추가/수정/삭제 → doPost로 시트에 저장 → 다시 불러와 바로 반영, CSV 내보내기
- **수영장 목록**: 1,909곳 전체를 한 번에 받아 50건씩 표시, 시도·영업상태 필터, 직원 배정된 곳만 보기, CSV 내보내기

## 컴포넌트 구성
| 파일 | 역할 |
|---|---|
| `src/api.js` | Apps Script API 호출 (조회 doGet, 수정 doPost) |
| `src/App.jsx` | 데이터 상태 관리(useState·useEffect), 탭 |
| `components/Dashboard.jsx` | 대시보드 (KPI + 차트 + 알림) |
| `components/KpiCards.jsx` | KPI 카드 |
| `components/Charts.jsx` | Recharts 차트 3종 |
| `components/AlertList.jsx` | 알림 목록 |
| `components/StaffTable.jsx` | 직원 목록 표 + 삭제 |
| `components/StaffForm.jsx` | 직원 추가·수정 폼 |
| `components/PoolTable.jsx` | 수영장 목록 표 |
| `components/Pagination.jsx` | 50건씩 페이지 넘기기 |

## 인원 부족 기준
수영장별 필요 인원 = max(지도자수, 1). 지도자수가 0으로 등록된 수영장도 최소 1명은 필요하다고 봅니다.

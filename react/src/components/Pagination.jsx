const SIZES = [10, 20, 50];

export default function Pagination({ page, total, pageSize, onChange, onPageSizeChange }) {
  // 페이지를 넘기면 표 맨 위(검색창)로 스크롤
  const go = (next) => {
    onChange(next);
    const top = document.querySelector('.toolbar') || document.body;
    top.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pages = Math.max(Math.ceil(total / pageSize), 1);
  const from = total ? page * pageSize + 1 : 0;
  const to = Math.min((page + 1) * pageSize, total);
  return (
    <div className="pager">
      <div>
        <span>{total.toLocaleString()}건 중 {from}–{to}</span>
        {onPageSizeChange && (
          <select className="size" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
            {SIZES.map((n) => <option key={n} value={n}>{n}개씩 보기</option>)}
          </select>
        )}
      </div>
      <div>
        <button className="btn small" disabled={page === 0} onClick={() => go(page - 1)}>이전</button>
        <span className="page-no">{page + 1} / {pages}</span>
        <button className="btn small" disabled={page + 1 >= pages} onClick={() => go(page + 1)}>다음</button>
      </div>
    </div>
  );
}

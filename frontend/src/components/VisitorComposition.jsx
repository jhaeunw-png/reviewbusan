import { useEffect, useState } from 'react';
import { getDashboardSummary } from '../api/dashboard';
import { Card } from './Dashboard';
import LoadingIndicator from './LoadingIndicator';
import './VisitorComposition.css';

const types = [ ['현지인', '#8591ff'], ['외지인', '#39b6c3'], ['외국인', '#f5a15f'] ];
const number = new Intl.NumberFormat('ko-KR');
export default function VisitorComposition({ year, sggCd }) {
  const [result, setResult] = useState(null);
  const [hovered, setHovered] = useState(null);
  const key = JSON.stringify([year, sggCd]);
  useEffect(() => {
    if (!year || !sggCd) return;
    const controller = new AbortController();
    Promise.all(types.map(([visitor, color]) => getDashboardSummary({ year, sggCd, visitor }, controller.signal)
      .then(data => ({ name: visitor, color, count: data.comparisons?.visitor_count?.current_total ?? data.metrics.visitor_count ?? data.metrics.coverage.visitors.observed_total }))
    )).then(rows => {
      if (!controller.signal.aborted) setResult({ key, rows });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ key, error: error.message });
    });
    return () => controller.abort();
  }, [year, sggCd, key]);
  const current = result?.key === key ? result : null;
  const rows = current?.rows ?? [];
  const total = rows.reduce((sum, row) => sum + Number(row.count ?? 0), 0);
  const active = rows.find(row => row.name === hovered);
  const circumference = 2 * Math.PI * 68;
  return <div className="diagnosis-composition-panel"><Card title="방문자 구성">
    {!current ? <LoadingIndicator className="visitor-composition-loading" label="방문자 구성을 불러오는 중입니다." />
      : current.error ? <p role="alert">{current.error}</p>
        : !total ? <div className="visitor-composition-empty">조회된 방문자 데이터가 없습니다.</div>
          : <>
            <svg className="visitor-composition-donut" viewBox="0 0 220 210" aria-label="현지인, 외지인, 외국인 방문 비율">
              {rows.map((row, index) => {
                const length = Number(row.count ?? 0) / total * circumference;
                const start = rows.slice(0, index).reduce((sum, item) => sum + Number(item.count ?? 0), 0) / total * circumference;
                const description = `${row.name}: ${row.count == null ? '자료 없음' : number.format(row.count) + '명'}, ${(Number(row.count ?? 0) / total * 100).toFixed(1)}%`;
                return <circle key={row.name} cx="110" cy="100" r="68" fill="none" stroke={row.color}
                  strokeWidth={active?.name === row.name ? 29 : 24} strokeDasharray={`${length} ${circumference}`} strokeDashoffset={-start}
                  transform="rotate(-90 110 100)" tabIndex={row.count > 0 ? 0 : undefined} aria-label={description}
                  onMouseEnter={() => setHovered(row.name)} onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(row.name)} onBlur={() => setHovered(null)}><title>{description}</title></circle>;
              })}
              <text x="110" y="84" textAnchor="middle" className="visitor-composition-label">{active?.name ?? '전체 방문자'}</text>
              <text x="110" y="111" textAnchor="middle" className="visitor-composition-value">{active ? `${(Number(active.count ?? 0) / total * 100).toFixed(1)}%` : '100%'}</text>
              <text x="110" y="134" textAnchor="middle" className="visitor-composition-count">{number.format(active ? active.count ?? 0 : total)}명</text>
            </svg>
            <div className="visitor-composition-legend">{rows.map(row => <div key={row.name}
              onMouseEnter={() => setHovered(row.name)} onMouseLeave={() => setHovered(null)}>
              <span><i style={{ background: row.color }}/>{row.name}</span>
              <strong>{row.count == null ? '자료 없음' : `${(row.count / total * 100).toFixed(1)}%`}</strong>
            </div>)}</div>
          </>}
  </Card></div>;
}

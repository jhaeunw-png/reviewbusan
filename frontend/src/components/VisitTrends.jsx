import { lazy, Suspense, useState } from 'react';
import LoadingIndicator from './LoadingIndicator';
import { Card } from './Dashboard';
import useVisitTrends from '../hooks/useVisitTrends';
import './VisitTrends.css';

const MonthlyChart = lazy(() => import('./MonthlyTrendChart'));

export default function VisitTrends({ year, availableYears = [], sggCd, visitor, chartHeight }) {
  const [metric, setMetric] = useState('spend_amt');
  const earliest = availableYears.length ? Math.min(...availableYears.map(Number)) : Number(year);
  const startYear = year === 'all' ? 'all' : year ? String(Math.max(earliest, Number(year) - 4)) : '';
  const { data, loading, error, retry } = useVisitTrends({ year, startYear, sggCd, visitor, breakdown: metric === 'visitor_count' });
  const title = year === 'all' ? '전체 기간 방문·소비 추이' : year ? `${startYear === year ? year : `${startYear}–${year}`} 방문·소비 추이` : '방문·소비 추이';

  return <Card title={title}
    action={<div className="visit-trend-controls">
      <div className="segmented visit-trend-toggle" role="group" aria-label="추이 지표 선택">
      {[['visitor_count', '방문자'], ['spend_amt', '관광소비']].map(([value, label]) =>
        <button key={value} className={metric === value ? 'selected' : ''} aria-pressed={metric === value} onClick={() => setMetric(value)}>{label}</button>)}
      </div>
    </div>}>
    <div className="visit-trend-body" style={{ '--trend-height': `${chartHeight ?? 300}px` }} aria-busy={loading}>
      {loading || !year ? <LoadingIndicator className="loading-indicator-chart" label="추이를 불러오는 중입니다." />
        : error ? <div className="visit-trend-message" role="alert">{error}<button onClick={retry}>다시 시도</button></div>
          : data && <Suspense fallback={<LoadingIndicator className="loading-indicator-chart" label="그래프를 불러오는 중입니다." />}><MonthlyChart points={data.points} series={data.series} metric={metric} height={chartHeight} /></Suspense>}
    </div>
  </Card>;
}

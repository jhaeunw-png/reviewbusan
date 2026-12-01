import { lazy, Suspense } from 'react';
import LoadingIndicator from './LoadingIndicator';
import useTourismClusters from '../hooks/useTourismClusters';
import './TourismScatter.css';

const TourismScatterChart = lazy(() => import('./TourismScatterChart'));

export default function TourismScatter({ year, startYear = year, visitor = '전체' }) {
  const result = useTourismClusters(year, 5, startYear, visitor);
  return <TourismScatterView year={year} result={result} />;
}

export function TourismScatterView({ year, result, chartHeight = 360 }) {
  const { data, loading, error, retry } = result;
  return <div className="tourism-scatter" aria-busy={loading} style={{ '--scatter-height': `${chartHeight}px` }}>
    {(loading || !year) && <LoadingIndicator className="tourism-scatter-loading" label="관광 군집을 분석하는 중입니다." />}
    {error && <div className="tourism-scatter-error" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
    {data && <>
      <Suspense fallback={<LoadingIndicator className="tourism-scatter-loading" label="그래프를 불러오는 중입니다." />}>
        <TourismScatterChart data={data} height={chartHeight} />
      </Suspense>
    </>}
  </div>;
}

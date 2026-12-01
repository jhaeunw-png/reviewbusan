import { lazy, Suspense } from 'react';
import LoadingIndicator from './LoadingIndicator';
import './ClusterHeatmap.css';

const ClusterHeatmapChart = lazy(() => import('./ClusterHeatmapChart'));

export default function ClusterHeatmap({ result, year, chartHeight }) {
  const { data, loading, error, retry } = result;
  return <div className="cluster-heatmap" aria-busy={loading} style={{ '--heatmap-height': `${chartHeight ?? 440}px` }}>
    {(loading || !year) && <LoadingIndicator className="cluster-heatmap-loading" label="군집별 관광 특성을 불러오는 중입니다." />}
    {error && <div className="cluster-heatmap-error" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
    {data && <Suspense fallback={<LoadingIndicator className="cluster-heatmap-loading" label="히트맵을 불러오는 중입니다." />}>
      <ClusterHeatmapChart data={data} height={chartHeight} />
    </Suspense>}
  </div>;
}

import { lazy, Suspense } from 'react';
import LoadingIndicator from './LoadingIndicator';
import districts from '../data/busanDistricts.json';
import useRegionComparison from '../hooks/useRegionComparison';
import './RegionComparison.css';

const RegionComparisonChart = lazy(() => import('./RegionComparisonChart'));

export default function RegionComparison({ year, region, sggCd, visitor }) {
  const code = sggCd || districts.find(district => district.name === region)?.code;
  const { data, loading, error, retry } = useRegionComparison({ year, sggCd: code, visitor });
  const selectedName = data?.selected.sgg_nm || region;

  return <div className="region-comparison" aria-busy={loading}>
    <div className="region-comparison-legend"><span><i />{selectedName}</span><span><i />부산 평균 (0%)</span></div>
    {loading && <LoadingIndicator className="loading-indicator-comparison" label="지역 지표를 불러오는 중입니다." />}
    {error && <div className="region-comparison-message" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
    {data && <Suspense fallback={<LoadingIndicator className="loading-indicator-comparison" label="그래프를 불러오는 중입니다." />}>
      <RegionComparisonChart data={data} selectedName={selectedName} />
    </Suspense>}
  </div>;
}

import districts from '../data/busanDistricts.json';
import useRegionComparison from '../hooks/useRegionComparison';
import './RegionComparison.css';

const metrics = [
  ['visitor_count', '방문자', '명'], ['spend_amt', '관광소비', '원'],
  ['tourism_resource_count', '관광자원', '개소'], ['restaurant_count', '음식점', '개소'],
  ['stay_count', '숙박', '개소'], ['transport_use_count', '대중교통', '명'],
];
const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

function display(value, unit) {
  if (value == null) return '자료 없음';
  return unit === '원' ? `${number.format(value / 100000000)}억원` : `${number.format(value)}${unit}`;
}

export default function RegionComparison({ year, region, sggCd, visitor }) {
  const code = sggCd || districts.find(district => district.name === region)?.code;
  const { data, loading, error, retry } = useRegionComparison({ year, sggCd: code, visitor });
  const selectedName = data?.selected.sgg_nm || region;

  return <div className="region-comparison" aria-busy={loading}>
    <div className="region-comparison-legend"><span><i />{selectedName}</span><span><i />부산 평균</span></div>
    {loading && <p className="region-comparison-message" role="status">지역 지표를 불러오는 중입니다.</p>}
    {error && <div className="region-comparison-message" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
    {data && metrics.map(([metric, label, unit]) => {
      const selected = data.selected[metric];
      const average = data.busan_average[metric];
      const max = Math.max(selected || 0, average || 0);
      const gap = data.gap_pct[metric];
      const percent = value => max && value != null ? value / max * 100 : 0;
      return <div className="region-comparison-row" key={metric}>
        <span className="region-comparison-label">{label}</span>
        <div className="region-comparison-bars" role="img" aria-label={`${label}, ${selectedName} ${display(selected, unit)}, 부산 평균 ${display(average, unit)}`}>
          <div className="region-comparison-track" title={`${selectedName}: ${display(selected, unit)}`}><i style={{ width: `${percent(selected)}%` }} /></div>
          <div className="region-comparison-track average" title={`부산 평균: ${display(average, unit)}`}><i style={{ width: `${percent(average)}%` }} /></div>
        </div>
        <span className={`region-comparison-gap ${gap < 0 ? 'negative' : gap > 0 ? 'positive' : ''}`}
          title={`부산 평균 대비 차이 · 평균 산출 ${data.average_sample_size[metric]}개 구군`}>
          {gap == null ? '—' : `${gap > 0 ? '+' : ''}${number.format(gap)}%`}
        </span>
      </div>;
    })}
    {data && <small className="region-comparison-caption">선택 지역과 부산 구·군 평균 비교 · 시설 수는 현재 기준</small>}
  </div>;
}

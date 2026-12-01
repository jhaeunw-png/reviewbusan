import BusanMap from './BusanMap';
import LoadingIndicator from './LoadingIndicator';
import useDistrictVisitors from '../hooks/useDistrictVisitors';
import './OverviewMap.css';

const start = [224, 232, 255], end = [113, 134, 232];
const number = new Intl.NumberFormat('ko-KR');

export default function OverviewMap({ year, visitor, region, onRegion }) {
  const { data, loading, error, retry } = useDistrictVisitors({ year, visitor });
  const rows = (data?.districts ?? []).map(row => ({
    ...row, count: row.visitor_count ?? row.coverage?.visitors?.observed_total ?? null,
  }));
  const values = rows.filter(row => row.count != null).map(row => Number(row.count));
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 0;
  const regionColors = {}, regionDescriptions = {};
  for (const row of rows) {
    const ratio = max === min ? 0.5 : (Number(row.count) - min) / (max - min);
    regionColors[row.sgg_cd] = row.count == null ? '#edf0f5'
      : `rgb(${start.map((channel, index) => Math.round(channel + (end[index] - channel) * ratio)).join(', ')})`;
    regionDescriptions[row.sgg_cd] = `${row.sgg_nm} · ${year === 'all' ? '전체 기간' : year + '년'} ${visitor} 방문 수: ${row.count == null ? '자료 없음' : number.format(row.count) + '명'}`;
  }
  return <div className="overview-map" aria-busy={loading}>
    <BusanMap selectedRegion={region} onSelect={onRegion} regionColors={regionColors} viewBox="28 -4 776 744"
      regionDescriptions={regionDescriptions} defaultColor="#edf0f5"
      legend={data ? { lowLabel: '방문 적음', highLabel: '방문 많음', startColor: '#e0e8ff', endColor: '#7186e8' } : undefined} />
    {(loading || !year) && <div className="overview-map-loading"><LoadingIndicator label="구·군별 방문 현황을 불러오는 중입니다." /></div>}
    {error && <div className="overview-map-error" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
  </div>;
}

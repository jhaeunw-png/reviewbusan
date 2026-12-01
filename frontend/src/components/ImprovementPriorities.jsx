import districts from '../data/busanDistricts.json';
import { spendingToEokWon } from '../utils/spending';
import useRegionComparison from '../hooks/useRegionComparison';
import LoadingIndicator from './LoadingIndicator';
import './ImprovementPriorities.css';

const metrics = {
  visitor_count: ['방문자', '명'], spend_amt: ['관광소비', '원'],
  tourism_resource_count: ['관광자원', '개소'], restaurant_count: ['음식점', '개소'],
  stay_count: ['숙박', '개소'], transport_use_count: ['대중교통', '명'],
};
const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
function display(value, unit) {
  if (value == null) return '자료 없음';
  return unit === '원' ? `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 }).format(spendingToEokWon(value))}억원` : `${number.format(value)}${unit}`;
}

export default function ImprovementPriorities({ year, region, sggCd, visitor }) {
  const code = sggCd || districts.find(district => district.name === region)?.code;
  const { data, loading, error, retry } = useRegionComparison({ year, sggCd: code, visitor });
  const name = data?.selected.sgg_nm || region;
  const rows = (data?.improvement_priorities ?? [])
    .filter(row => metrics[row.metric] && row.gap_pct != null && row.gap_pct < 0)
    .toSorted((a, b) => a.gap_pct - b.gap_pct).slice(0, 4);
  return <div className="improvement-priorities" aria-busy={loading}>
    {(loading || !year) && <LoadingIndicator className="improvement-priorities-loading" label="주요 개선 지표를 불러오는 중입니다." />}
    {error && <div className="improvement-priorities-message" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
    {data && !rows.length && <div className="improvement-priorities-message">부산 평균보다 낮은 지표가 없습니다.</div>}
    {rows.map(row => {
      const [label, unit] = metrics[row.metric];
      const description = `${label} · ${name}: ${display(data.selected[row.metric], unit)} · 부산 평균: ${display(data.busan_average[row.metric], unit)} · 평균 대비 ${number.format(row.gap_pct)}%`;
      return <div className="improvement-priorities-row" key={row.metric} title={description} aria-label={description}>
        <span>{label}</span>
        <div className="improvement-priorities-track" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.abs(row.gap_pct))}%` }} /></div>
        <strong>{number.format(row.gap_pct)}%</strong>
      </div>;
    })}
  </div>;
}

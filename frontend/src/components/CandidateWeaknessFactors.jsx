import './ImprovementPriorities.css';

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const labels = {
  selected_spend_per_visit: '방문 대비 소비', stay_ratio_pct: '숙박 방문 비율',
  stay_count: '숙박업소 수', restaurant_count: '음식점 수', transport_count: '대중교통 이용',
};

export default function CandidateWeaknessFactors({ region, regions, months }) {
  const factors = [];
  const types = region.candidate_types.map(type => type.key);
  const extraMetrics = [
    ['interest_monthly', '관심 콘텐츠 조회', 'interest', types.includes('promotion')],
    ['navigation_monthly', '관광지 검색', 'navigation', types.includes('promotion')],
    ['external_ratio_pct', '외부 방문 비율', 'visitors', types.includes('interest_to_visit')],
  ];
  const metrics = [...Object.entries(labels).map(([key, label]) => [key, label, null, true]), ...extraMetrics];
  for (const [metric, label, source, relevant] of metrics) {
    const value = region.metrics[metric];
    const values = regions.filter(row => !source || row.coverage[source] >= Math.min(3, months.length))
      .map(row => row.metrics[metric]).filter(value => value != null && Number.isFinite(value));
    const reference = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    if (relevant && (!source || region.coverage[source] >= Math.min(3, months.length))
      && value != null && reference > 0 && value < reference) {
      factors.push({ metric, label, value, reference, count: values.length, gap_pct: (value / reference - 1) * 100 });
    }
  }
  const rows = factors.filter(row => row.gap_pct < 0).sort((a, b) => a.gap_pct - b.gap_pct).slice(0, 4);
  return <div className="candidate-weakness">
    <h4>부산 평균 대비 주요 취약 요인({region.sgg_nm})</h4>
    {rows.length ? <div className="improvement-priorities">
      {rows.map(row => {
        const label = labels[row.metric] ?? row.label;
        const description = `${label}: 부산 평균 대비 ${number.format(row.gap_pct)}% · 자료가 있는 ${row.count}개 구·군 산술평균`;
        return <div className="candidate-weakness-item" key={row.metric}>
          <div className="improvement-priorities-row" title={description} aria-label={description}>
            <span>{label}</span>
            <div className="improvement-priorities-track" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.abs(row.gap_pct))}%` }}/></div>
            <strong>{number.format(row.gap_pct)}%</strong>
          </div>
        </div>;
      })}
    </div> : <p className="candidate-detail-note">현재 비교 자료에서 확인된 취약 지표가 없습니다.</p>}
  </div>;
}

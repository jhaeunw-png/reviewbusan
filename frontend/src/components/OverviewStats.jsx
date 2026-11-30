import KpiIcon from './KpiIcon';
import useDashboardSummary from '../hooks/useDashboardSummary';
import './OverviewStats.css';

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const definitions = [
  { key: 'visitor_count', label: '총 방문자 수', icon: 'visitors', tone: 'blue', unit: '명', coverage: 'visitors' },
  { key: 'spend_amt', label: '총 관광소비', icon: 'spending', tone: 'purple', unit: '', coverage: 'spending' },
  { key: 'tourism_resource_count', label: '관광자원', icon: 'resources', tone: 'teal', unit: '개소', note: '등록 관광지 기준' },
  { key: 'stay_count', label: '숙박업소', icon: 'stays', tone: 'blue', unit: '개소', note: '현재 영업 시설 기준' },
  { key: 'transport_use_count', label: '대중교통 이용', icon: 'transport', tone: 'teal', unit: '명', coverage: 'transport' },
];


function formatValue(value, unit, isSpending) {
  if (value == null) return { amount: '—', unit: '' };
  // Same conversion as 03_업종별_누적_관광소비.py for tourism_category_amounts.
  if (isSpending) return { amount: new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(value / 100000000), unit: '억원' };
  let scale = '';
  if (value >= 100000000) { value /= 100000000; scale = '억'; }
  else if (value >= 10000) { value /= 10000; scale = '만'; }
  return { amount: number.format(value), unit: `${scale}${unit}` };
}

function Sparkline({ points, metric, coverage }) {
  const values = points.map(point => point[metric] ?? point.coverage?.[coverage]?.observed_total ?? null);
  const valid = values.filter(value => value != null);
  if (valid.length < 2) return null;
  const min = Math.min(...valid), range = Math.max(...valid) - min || 1;
  let connected = false;
  const path = values.map((value, index) => {
    if (value == null) { connected = false; return ''; }
    const command = connected ? 'L' : 'M';
    connected = true;
    return `${command}${3 + index / (values.length - 1) * 72},${29 - (value - min) / range * 24}`;
  }).join(' ');
  return <svg className="kpi-sparkline" viewBox="0 0 78 34" aria-hidden="true"><path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function Comparison({ data, definition, loading, error }) {
  if (!data) return <span className="kpi-status">{loading ? '불러오는 중' : error ? '조회 실패' : ''}</span>;
  if (definition.note) return <span className="kpi-status">{definition.note}</span>;
  const comparison = data.comparisons?.[definition.key];
  const growth = comparison?.change_pct ?? data.year_over_year_pct[definition.key];
  if (growth == null) return <span className="kpi-status">전년 비교 불가</span>;
  return <><span className="kpi-comparison-label">전년 대비</span><span className={`kpi-change ${growth > 0 ? 'up' : growth < 0 ? 'down' : ''}`}>
    {growth > 0 ? '+' : ''}{number.format(growth)}%
  </span></>;
}

export default function OverviewStats({ year, sggCd, visitor }) {
  const { data, loading, error, retry } = useDashboardSummary({ year, sggCd, visitor });
  return <section className="overview-stats" aria-label="관광 주요 지표" aria-busy={loading}>
    <div className="kpi-grid">
      {definitions.map(definition => {
        const { key, label, icon, tone, unit, coverage } = definition;
        const value = data?.comparisons?.[key]?.current_total ?? data?.metrics[key]
          ?? data?.metrics.coverage[coverage]?.observed_total;
        const display = formatValue(value, unit, key === 'spend_amt');
        return <article className={`kpi-card kpi-${tone}`} key={key}>
          <div className="kpi-main">
            <span className="kpi-icon" aria-hidden="true"><KpiIcon name={icon} /></span>
            <div className="kpi-content">
              <h2>{label}</h2>
              <div className="kpi-value"><strong>{display.amount}</strong><span>{display.unit}</span></div>
            </div>
          </div>
          <div className="kpi-note"><Comparison data={data} definition={definition} loading={loading} error={error}/></div>
          {coverage && data?.trendPoints && <Sparkline points={data.trendPoints} metric={key} coverage={coverage}/>}
        </article>;
      })}
    </div>
    {error && <div className="overview-stats-error" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
  </section>;
}

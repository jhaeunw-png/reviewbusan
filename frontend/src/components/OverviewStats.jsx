import { useLayoutEffect, useRef } from 'react';
import KpiIcon from './KpiIcon';
import { spendingToEokWon } from '../utils/spending';
import LoadingIndicator from './LoadingIndicator';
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
  if (isSpending) return { amount: new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 }).format(spendingToEokWon(value)), unit: '억원' };
  let scale = '';
  if (value >= 100000000) { value /= 100000000; scale = '억'; }
  else if (value >= 10000) { value /= 10000; scale = '만'; }
  return { amount: number.format(value), unit: `${scale}${unit}` };
}

function KpiValue({ amount, unit }) {
  const container = useRef(null);
  useLayoutEffect(() => {
    const element = container.current;
    const number = element.querySelector('strong');
    const fit = () => {
      number.style.fontSize = '30px';
      const available = Math.max(1, element.clientWidth - element.querySelector('span').getBoundingClientRect().width - 6);
      if (number.scrollWidth > available) {
        number.style.fontSize = `${Math.max(1, Math.floor(30 * available / number.scrollWidth))}px`;
      }
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    document.fonts.addEventListener('loadingdone', fit);
    fit();
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', fit);
    };
  }, [amount, unit]);
  return <div ref={container} className="kpi-value"><strong>{amount}</strong><span>{unit}</span></div>;
}

function Sparkline({ points, metric, coverage }) {
  const values = points.map(point => point[metric] ?? point.coverage?.[coverage]?.observed_total ?? null);
  const valid = values.filter(value => value != null);
  if (valid.length < 2) return null;
  const min = Math.min(...valid), range = Math.max(...valid) - min || 1;
  const path = values.map((value, index) => {
    if (value == null) return '';
    const command = index > 0 && values[index - 1] != null ? 'L' : 'M';
    return `${command}${3 + index / (values.length - 1) * 72},${29 - (value - min) / range * 24}`;
  }).join(' ');
  return <svg className="kpi-sparkline" viewBox="0 0 78 34" aria-hidden="true"><path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function Comparison({ data, definition, loading, error, year }) {
  if (!data) return loading ? <LoadingIndicator inline label={`${definition.label} 불러오는 중`} /> : <span className="kpi-status">{error ? '조회 실패' : ''}</span>;
  if (definition.note) return <span className="kpi-status">{definition.note}</span>;
  if (year === 'all') return <span className="kpi-status">전체 기간 누적</span>;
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
              <KpiValue amount={display.amount} unit={display.unit}/>
            </div>
          </div>
          <div className="kpi-note"><Comparison data={data} definition={definition} loading={loading} error={error} year={year}/></div>
          {coverage && data?.trendPoints && <Sparkline points={data.trendPoints} metric={key} coverage={coverage}/>}
        </article>;
      })}
    </div>
    {error && <div className="overview-stats-error" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
  </section>;
}

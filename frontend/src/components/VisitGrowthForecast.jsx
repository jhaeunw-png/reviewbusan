import { lazy, Suspense, useId, useState } from 'react';
import { Card } from './Dashboard';
import LoadingIndicator from './LoadingIndicator';
import useVisitGrowthForecast from '../hooks/useVisitGrowthForecast';
import './VisitGrowthForecast.css';

const initialValues = {};
const ForecastChart = lazy(() => import('./VisitGrowthForecastChart'));

const percent = value => `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
const amount = (value, unit, scale) => `${(value / scale).toLocaleString('ko-KR', { maximumFractionDigits: scale === 1 ? 0 : 2 })}${unit}`;

function CountInput({ value, label, max = 1e15, onChange }) {
  const [draft, setDraft] = useState(null);
  return <input className="visit-growth-count" type="number" min="0" max={max} step="1"
    aria-label={label} value={draft ?? value} onBlur={() => setDraft(null)}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
    onChange={event => {
      const text = event.target.value;
      setDraft(text);
      const next = Number(text);
      if (text !== '' && Number.isSafeInteger(next) && next >= 0 && next <= max) onChange(next);
    }}/>;
}

export default function VisitGrowthForecast({ region, sggCd }) {
  const id = useId();
  const [scenario, setScenario] = useState({ sggCd, values: initialValues, holidayValues: {} });
  const values = scenario.sggCd === sggCd ? scenario.values : initialValues;
  const holidayValues = scenario.sggCd === sggCd ? scenario.holidayValues : {};
  const { data, loading, updating, error, retry } = useVisitGrowthForecast(sggCd, values, holidayValues);
  const changed = data?.scenario_changed;
  const factors = (data?.factor_specs ?? []).filter(item => item.controllable && item.timing !== 'target_month');
  return <div className="diagnosis-forecast-panel">
    <Card title="관광 방문 성장률 예측" action={<button className="visit-growth-reset"
      onClick={() => setScenario({ sggCd, values: initialValues, holidayValues: {} })}>초기화</button>}>
      <div className="visit-growth-layout">
      <div>
      <div className="visit-growth-visual" aria-busy={loading || updating}>
        {loading ? <LoadingIndicator label="방문 성장률을 불러오는 중입니다." />
          : data ? <><Suspense fallback={<LoadingIndicator label="그래프를 불러오는 중입니다." />}>
              <ForecastChart data={data} region={region}/></Suspense>
              {updating && <span className="visit-growth-updating" role="status">시뮬레이션 계산 중…</span>}</>
            : !error && <p>예측할 구군을 선택해 주세요.</p>}
        {error && <p role="alert">{error} <button className="visit-growth-reset" onClick={retry}>다시 시도</button></p>}
      </div>
      {data && <>
        <div className="visit-growth-results" aria-busy={updating}>
          {data.forecast.map(point => <div className="visit-growth-result" key={point.period}>
            <span>{point.period.replace('-', '.')} <small>{point.horizon}개월 뒤</small></span>
            <div className="visit-growth-comparison-row"><span>기준 예측</span><strong>{percent(point.baseline)}</strong></div>
            <div className="visit-growth-comparison-row is-scenario"><span>시뮬레이션</span><strong>{percent(changed ? point.scenario : point.baseline)}</strong></div>
            <small>차이 {point.difference_pp > 0 ? '+' : ''}{point.difference_pp.toFixed(2)}%p</small>
          </div>)}
        </div>
        <p className="visit-growth-scope">외지인+외국인 · 전월 대비 · 예측 기준 {data.origin.replace('-', '.')} · 기준 예측은 입력 변경과 무관하게 고정</p>
      </>}
      </div>
      <fieldset className="visit-growth-controls">
        <legend>시뮬레이션 입력{data ? ` · ${data.origin.replace('-', '.')}` : ''}</legend>
        <div className="visit-growth-input-list">
        {factors.map(({key, label, unit, scale}) => {
          const base = data?.base_values[key] ?? 0;
          const value = values[key] ?? base;
          const ratio = key.endsWith('_ratio');
          const festival = key === 'festival_count' || key === 'festival_days';
          const min = festival ? 0 : ratio ? Math.max(0, base * .7) : Math.floor(base * .7);
          let max = ratio ? Math.min(1, Math.max(base * 1.3, .01)) : Math.max(Math.ceil(base * 1.3), scale);
          if (festival) max = Math.max(key === 'festival_count' ? 20 : 90, Math.ceil(base * 1.3), value);
          if (ratio) {
            const otherKey = key === 'outside_ratio' ? 'foreign_ratio' : 'outside_ratio';
            max = Math.min(max, 1 - (values[otherKey] ?? data.base_values[otherKey] ?? 0));
          }
          return <div className="visit-growth-factor" key={key}>
          <div className="visit-growth-factor-heading">
            <label htmlFor={`${id}-${key}`}>{label}</label>
            {festival ? <span className="visit-growth-count-wrap"><CountInput value={value} label={`${label} 직접 입력`}
              onChange={next => setScenario({ sggCd, holidayValues, values: { ...values, [key]: next } })}/><span>{unit}</span></span>
              : <output htmlFor={`${id}-${key}`}>{data ? amount(value, unit, scale) : '—'}</output>}
          </div>
          <input id={`${id}-${key}`} type="range" min={min} max={max} step={festival ? 1 : 'any'} value={value} disabled={!data}
            style={{ '--range-position': `${(value - min) / (max - min) * 100}%` }}
            aria-valuetext={amount(value, unit, scale)}
            onChange={event => setScenario({ sggCd, holidayValues, values: { ...values, [key]: ratio ? Number(Number(event.target.value).toFixed(4)) : Math.round(Number(event.target.value)) } })} />
          <div className="visit-growth-baseline">기준 {data ? amount(base, unit, scale) : '—'}</div>
        </div>; })}
        {data?.calendar?.length > 0 && <div className="visit-growth-holiday-controls">
          <div className="visit-growth-holiday-header"><span>공휴일</span><span>한국(일)</span><span>해외(일)</span></div>
          {data.calendar.map(row => {
            const days = new Date(Number(row.period.slice(0, 4)), Number(row.period.slice(5)), 0).getDate();
            return <div className="visit-growth-holiday-row" key={row.period}><span>{row.period.replace('-', '.')}</span>
              {['korean_holidays', 'foreign_holidays'].map(key => <CountInput key={key}
                label={`${row.period} ${key === 'korean_holidays' ? '한국' : '해외'} 공휴일 수`}
                value={holidayValues[row.period]?.[key] ?? row[key]} max={days * (key === 'foreign_holidays' ? 5 : 1)}
                onChange={next => setScenario({ sggCd, values, holidayValues: {
                  ...holidayValues, [row.period]: { ...holidayValues[row.period], [key]: next },
                } })}/>)}
            </div>;
          })}
        </div>}
        </div>
      </fieldset>
      </div>
      {data?.variable_importance && <details className="visit-growth-importance">
        <summary>변수 중요도 보기</summary>
        <p>학습 중요도는 분할 기여도이며 인과 효과나 입력값 변화율을 뜻하지 않습니다. 테스트 MAE 증가는 해당 변수를 섞었을 때 늘어난 예측 오차(%p)입니다. 트리의 같은 구간에서는 값을 바꿔도 예측이 유지될 수 있습니다.</p>
        <div className="visit-growth-importance-grid">{Object.entries(data.variable_importance).map(([horizon, info]) =>
          <section key={horizon}><h4>{horizon}개월 뒤</h4>
            {info.training.slice(0, 5).map(row => <div key={row.feature} className="visit-growth-importance-row">
              <span>{row.label}</span><b>{(row.value * 100).toFixed(1)}%</b></div>)}
            <div className="visit-growth-permutation-heading">테스트 MAE 증가 (%p)</div>
            {info.heldout_permutation.slice(0, 3).map(row => <div key={row.feature} className="visit-growth-importance-row">
              <span>{row.label}</span><b>{row.mae_increase_pp.toFixed(2)}</b></div>)}
          </section>)}</div>
      </details>}
    </Card>
  </div>;
}

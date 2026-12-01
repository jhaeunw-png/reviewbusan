import { lazy, Suspense, useId, useState } from 'react';
import { Card } from './Dashboard';
import LoadingIndicator from './LoadingIndicator';
import useVisitGrowthHistory from '../hooks/useVisitGrowthHistory';
import './VisitGrowthForecast.css';

const factors = [
  ['search', '지역 검색건수'],
  ['transport', '대중교통 이용인원'],
  ['spending', '관광지출액'],
  ['festival', '축제 개최일수'],
];
const initialValues = Object.fromEntries(factors.map(([key]) => [key, 0]));
const ForecastChart = lazy(() => import('./VisitGrowthForecastChart'));

export default function VisitGrowthForecast({ region, year, sggCd }) {
  const { points, loading, error } = useVisitGrowthHistory({ year, sggCd });
  const id = useId();
  const [scenario, setScenario] = useState({ region, values: initialValues });
  const values = scenario.region === region ? scenario.values : initialValues;
  return <div className="diagnosis-forecast-panel">
    <Card title="관광 방문 성장률 예측" action={<button className="visit-growth-reset"
      onClick={() => setScenario({ region, values: initialValues })}>초기화</button>}>
      <div className="visit-growth-layout">
      <div>
      <div className="visit-growth-visual" aria-busy={loading}>
        {loading ? <LoadingIndicator label="방문 성장률을 불러오는 중입니다." />
          : error ? <p role="alert">{error}</p>
            : <Suspense fallback={<LoadingIndicator label="그래프를 불러오는 중입니다." />}><ForecastChart points={points} values={values} region={region}/></Suspense>}
      </div>
      <p className="visit-growth-scope">외지인+외국인 · 전년 동월 대비 · 예측 6개월은 더미</p>
      </div>
      <fieldset className="visit-growth-controls">
        <legend>기준값 대비 증감률</legend>
        {factors.map(([key, label]) => <div className="visit-growth-factor" key={key}>
          <div className="visit-growth-factor-heading">
            <label htmlFor={`${id}-${key}`}>{label}</label>
            <output htmlFor={`${id}-${key}`}>{values[key] > 0 ? '+' : ''}{values[key]}%</output>
          </div>
          <input id={`${id}-${key}`} type="range" min="-30" max="30" step="1" value={values[key]}
            aria-valuetext={`기준값 대비 ${values[key]}퍼센트`}
            onChange={event => setScenario({ region, values: { ...values, [key]: Number(event.target.value) } })} />
        </div>)}
        <div className="visit-growth-range-labels" aria-hidden="true"><span>−30%</span><span>기준값</span><span>+30%</span></div>
      </fieldset>
      </div>
    </Card>
  </div>;
}

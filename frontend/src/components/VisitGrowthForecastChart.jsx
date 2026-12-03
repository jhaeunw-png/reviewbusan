import { useEffect, useRef, useState } from 'react';
import Plot from './PlotlyChart';

export default function VisitGrowthForecastChart({ data, region }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const history = data.history.filter(point => point.period <= data.origin);
  const anchor = history.find(point => point.period === data.origin);
  const changed = data.scenario_changed;
  const date = point => `${point.period}-01`;
  const forecastX = [`${data.origin}-01`, ...data.forecast.map(date)];
  // 시나리오를 바꿔도 축과 기준선의 화면상 위치를 유지한다.
  const fixedValues = [...history.map(point => point.growth), ...data.forecast.map(point => point.baseline)].filter(Number.isFinite);
  const lower = Math.min(0, ...fixedValues);
  const upper = Math.max(0, ...fixedValues);
  const padding = Math.max(15, (upper - lower) * .5);
  const scenarioValues = data.forecast.map(point => point.scenario).filter(Number.isFinite);
  const axisMin = Math.min(lower - padding, ...scenarioValues);
  const axisMax = Math.max(upper + padding, ...scenarioValues);
  const trace = (key, name, color, dash) => ({
    type: 'scatter', mode: 'lines+markers', name, x: forecastX,
    y: [anchor?.growth ?? null, ...data.forecast.map(point => point[key])],
    line: { color, width: 2.5, dash }, marker: { size: 5 },
    hovertemplate: `%{x|%Y년 %m월}<br>${name}: %{y:+.1f}%<extra></extra>`,
  });
  return <div ref={container} className="visit-growth-chart" role="group" aria-label={`${region} 전월 대비 방문 성장률과 3개월 예측`}>
    {width > 0 && <Plot data={[
      { type: 'scatter', mode: 'lines+markers', name: '실제 성장률', x: history.map(date), y: history.map(point => point.growth),
        connectgaps: false, line: { color: '#39b6c3', width: 2 }, marker: { size: 4 },
        hovertemplate: '%{x|%Y년 %m월}<br>실제 성장률: %{y:+.1f}%<extra></extra>' },
      trace('baseline', '기준 예측 (고정)', '#8790ee', 'dash'),
      ...(changed ? [trace('scenario', '시뮬레이션', '#f1a167', 'solid')] : []),
    ]} layout={{ width, height: 230, margin: { l: 46, r: 12, t: 32, b: 28 },
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Pretendard, sans-serif', size: 10, color: '#8b9dbd' },
      legend: { orientation: 'h', x: 1, xanchor: 'right', y: 1.04, yanchor: 'bottom' },
      xaxis: { type: 'date', tickformat: '%Y.%m', dtick: 'M2', showgrid: false, fixedrange: true },
      yaxis: { range: [axisMin, axisMax], ticksuffix: '%', tickformat: '+.0f', zerolinecolor: '#b9c6dd', gridcolor: '#e7edf8', griddash: 'dash', nticks: 5, fixedrange: true },
      hovermode: 'x unified', uirevision: `${region}:${data.origin}`,
      shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: `${data.origin}-01`, x1: date(data.forecast.at(-1)), y0: 0, y1: 1,
        fillcolor: 'rgba(133,145,255,0.07)', line: { width: 0 }, layer: 'below' }],
    }} config={{ displayModeBar: false, displaylogo: false, showTips: false, scrollZoom: false }} />}
  </div>;
}

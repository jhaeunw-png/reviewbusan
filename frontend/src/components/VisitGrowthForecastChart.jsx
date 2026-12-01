import { useEffect, useRef, useState } from 'react';
import Plot from './PlotlyChart';

export default function VisitGrowthForecastChart({ points, values, region }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const lastIndex = points.findLastIndex(point => point.growth != null);
  const history = lastIndex < 0 ? [] : points.slice(Math.max(0, lastIndex - 11), lastIndex + 1);
  const last = history.at(-1);
  const mean = history.slice(-3).reduce((sum, point) => sum + (point.growth ?? 0), 0) / Math.max(1, history.slice(-3).length);
  // UI demonstration only. These coefficients are not fitted model effects.
  const adjustment = Object.values(values).reduce((sum, value) => sum + value, 0) * 0.08;
  const forecast = last ? Array.from({ length: 6 }, (_, index) => {
    const month = new Date(Date.UTC(Number(last.period.slice(0, 4)), Number(last.period.slice(5)) + index, 1));
    return { period: month.toISOString().slice(0, 7), growth: mean * Math.pow(0.85, index + 1) + Math.sin((index + 1) * Math.PI / 3) * 2 + adjustment };
  }) : [];
  const date = point => `${point.period}-01`;
  return <div ref={container} className="visit-growth-chart" role="group" aria-label={`${region} 실제 전년 동월 대비 방문 성장률과 더미 예측`}>
    {width > 0 && <Plot data={[
      { type: 'scatter', mode: 'lines+markers', name: '실제 성장률', x: history.map(date), y: history.map(point => point.growth),
        connectgaps: false, line: { color: '#39b6c3', width: 2 }, marker: { size: 4 },
        hovertemplate: '%{x|%Y년 %m월}<br>실제 성장률: %{y:+.1f}%<extra></extra>' },
      { type: 'scatter', mode: 'lines+markers', name: '더미 예측', x: last ? [date(last), ...forecast.map(date)] : [],
        y: last ? [last.growth, ...forecast.map(point => point.growth)] : [],
        line: { color: '#8591ff', width: 2.5, dash: 'dash' }, marker: { size: 4 },
        hovertemplate: '%{x|%Y년 %m월}<br>더미 예측: %{y:+.1f}%<extra></extra>' },
    ]} layout={{ width, height: 230, margin: { l: 42, r: 8, t: 28, b: 30 },
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Pretendard, sans-serif', size: 10, color: '#8b9dbd' },
      legend: { orientation: 'h', x: 1, xanchor: 'right', y: 1.04, yanchor: 'bottom' },
      xaxis: { type: 'date', tickformat: '%Y.%m', dtick: 'M3', showgrid: false },
      yaxis: { ticksuffix: '%', tickformat: '+.0f', zerolinecolor: '#b9c6dd', gridcolor: '#e7edf8', griddash: 'dash', nticks: 5 },
      hovermode: 'closest', uirevision: `${region}:${last?.period}`,
      shapes: last ? [{ type: 'rect', xref: 'x', yref: 'paper', x0: date(last), x1: date(forecast.at(-1)), y0: 0, y1: 1,
        fillcolor: 'rgba(133,145,255,0.07)', line: { width: 0 }, layer: 'below' }] : [],
      annotations: last ? [] : [{ x: 0.5, y: 0.5, xref: 'paper', yref: 'paper', text: '전년 비교 데이터가 없습니다.', showarrow: false }],
    }} config={{ displayModeBar: false, displaylogo: false, showTips: false }} />}
  </div>;
}

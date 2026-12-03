import { useEffect, useRef, useState } from 'react';
import Plot from './PlotlyChart';
import { spendingToEokWon } from '../utils/spending';
const config = {
  displaylogo: false,
  displayModeBar: false,
  showTips: false,
  responsive: true,
  scrollZoom: false,
  modeBarButtonsToRemove: ['select2d', 'lasso2d'],
  toImageButtonOptions: { format: 'png', filename: 'busan-monthly-trend', scale: 2 },
};

export default function MonthlyTrendChart({ points, series, metric, height = 300 }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  const spending = metric === 'spend_amt';
  const label = spending ? '관광소비' : '방문자';
  const unit = spending ? '억원' : '만명';
  const format = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: spending ? 2 : 1 });
  const displayValue = point => {
    const value = spending ? point[metric] : point[metric] ?? point.coverage?.visitors?.observed_total;
    return value == null ? null : spending ? spendingToEokWon(value) : Number(value) / 10000;
  };
  const seriesValues = series?.map(item => ({ name: item.name,
    byMonth: new Map(item.points.map(point => [point.period, displayValue(point)])),
  }));
  const allValues = points.map(displayValue);
  // Each metric has its own collection period. Keep internal gaps, but omit
  // leading/trailing months without data from the plotted date range.
  const available = seriesValues ? points.map(point => seriesValues.some(item => item.byMonth.get(point.period) != null)) : allValues.map(value => value != null);
  const first = available.indexOf(true);
  const last = available.lastIndexOf(true);
  const chartPoints = first < 0 ? [] : points.slice(first, last + 1);
  const values = first < 0 ? [] : allValues.slice(first, last + 1);
  const dates = chartPoints.map(point => `${point.period}-01`);
  const hasData = first >= 0;
  const axisValues = seriesValues ? seriesValues.flatMap(item => [...item.byMonth.values()]) : allValues;
  const yMax = Math.max(1, axisValues.reduce((max, value) => Number.isFinite(value) ? Math.max(max, value) : max, 0) * 1.1);
  return <div ref={container} className="visit-trend-chart" role="group" aria-label={`${label} 월별 추이, 단위 ${unit}`}>
    <div className="visit-trend-unit" style={{ left: width < 480 ? 54 : 70 }}>단위: {unit}</div>
    {width > 0 && <Plot
      data={seriesValues ? seriesValues.map(item => {
        const color = { '전체': '#7b85fa', '현지인': '#39b6c3', '외지인': '#f5a15f', '외국인': '#a780d8' }[item.name];
        return {
          type: 'scatter', mode: 'lines+markers', name: item.name,
          x: dates, y: chartPoints.map(point => item.byMonth.get(point.period) ?? null),
          connectgaps: false, line: { color, width: item.name === '전체' ? 3 : 2 }, marker: { color, size: 4 },
          hovertemplate: `%{x|%Y년 %m월}<br>${item.name}: %{y:,.${spending ? 2 : 1}f}${unit}<extra></extra>`,
        };
      }) : [{
        type: 'scatter', mode: 'lines+markers', name: label,
        x: dates, y: values, connectgaps: false,
        line: { color: '#7b85fa', width: 3 },
        marker: { color: '#7b85fa', size: 6 },
        fill: 'tozeroy', fillcolor: 'rgba(123,133,250,0.12)',
        customdata: chartPoints.map((point, index) => [point.period.replace('-', '년 ') + '월', values[index] == null ? '자료 없음' : format.format(values[index])]),
        hovertemplate: `<b>%{customdata[0]}</b><br>${label}: %{customdata[1]}${unit}<extra></extra>`,
      }]}
      layout={{
        width, height: width < 480 ? 260 : height,
        margin: { l: width < 480 ? 54 : 70, r: 16, t: 38, b: 38 },
        paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
        font: { family: 'Pretendard, sans-serif', size: 12, color: '#8b9dbd' },
        showlegend: Boolean(series), hovermode: series ? 'x unified' : 'closest', dragmode: 'zoom',
        legend: { orientation: 'h', x: 1, xanchor: 'right', y: 1.02, yanchor: 'bottom', font: { size: 11 } },
        uirevision: `${metric}:${dates[0]}:${dates.at(-1)}`,
        xaxis: {
          type: 'date', showgrid: false, zeroline: false, fixedrange: false,
          tickformat: chartPoints.length > 12 ? '%Y' : '%Y.%m',
          dtick: chartPoints.length > 12 ? 'M12' : 'M3',
          tick0: dates[0], automargin: true,
        },
        yaxis: { range: [0, yMax], autorange: false, fixedrange: false, gridcolor: '#dce4f5', griddash: 'dash', zeroline: false, tickformat: spending ? ',.2~f' : ',.0f', exponentformat: 'none', showexponent: 'none', nticks: 4, automargin: true },
        annotations: [
          ...(!hasData ? [{ x: 0.5, y: 0.5, xref: 'paper', yref: 'paper', text: '조회된 데이터가 없습니다.', showarrow: false }] : []),
        ],
        hoverlabel: { bgcolor: '#fff', bordercolor: '#dce4f5', font: { color: '#264878', family: 'Pretendard, sans-serif' } },
      }}
      config={config}
    />}
    <div className="visit-trend-accessible"><table><caption>월별 {label}</caption>
      <thead><tr><th>연월</th>{seriesValues ? seriesValues.map(item => <th key={item.name}>{item.name} ({unit})</th>) : <th>{unit}</th>}</tr></thead>
      <tbody>{chartPoints.map((point, index) => <tr key={point.period}><td>{point.period}</td>
        {seriesValues ? seriesValues.map(item => <td key={item.name}>{item.byMonth.get(point.period) == null ? '자료 없음' : format.format(item.byMonth.get(point.period))}</td>)
          : <td>{values[index] == null ? '자료 없음' : format.format(values[index])}</td>}
      </tr>)}</tbody>
    </table></div>
  </div>;
}

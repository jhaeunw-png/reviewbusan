import { useEffect, useRef, useState } from 'react';
import Plot from './PlotlyChart';
import { spendingToEokWon } from '../utils/spending';

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const metrics = [
  ['visitor_count', '방문자', '명'], ['spend_amt', '관광소비', '원'],
  ['tourism_resource_count', '관광자원', '개소'], ['restaurant_count', '음식점', '개소'],
  ['stay_count', '숙박', '개소'], ['transport_use_count', '대중교통', '명'],
];
function display(value, unit) {
  if (value == null) return '자료 없음';
  return unit === '원' ? `${new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 3 }).format(spendingToEokWon(value))}억원` : `${number.format(value)}${unit}`;
}

export default function RegionComparisonChart({ data, selectedName }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const rows = metrics.map(([key, label, unit], index) => {
    const selected = data.selected[key], average = data.busan_average[key];
    const max = Math.max(selected || 0, average || 0);
    return { key, label, index, selected, average, gap: data.gap_pct[key],
      selectedText: display(selected, unit), averageText: display(average, unit),
      selectedPercent: selected == null ? null : max ? selected / max * 100 : 0,
      averagePercent: average == null ? null : max ? average / max * 100 : 0 };
  });
  const limit = 30;
  const traces = [{
    type: 'bar', orientation: 'h', name: selectedName,
    x: rows.map(row => row.gap), y: rows.map(row => row.index), width: 0.18,
    marker: { color: '#8591ff' },
    customdata: rows.map(row => [row.label, row.selectedText, row.averageText,
      row.gap == null ? '자료 없음' : `${row.gap > 0 ? '+' : ''}${number.format(row.gap)}%`]),
    hovertemplate: `<b>%{customdata[0]}</b><br>${selectedName}: %{customdata[1]}<br>부산 평균: %{customdata[2]}<br>평균 대비: %{customdata[3]}<extra></extra>`,
  }];
  return <div ref={container} className="region-comparison-chart" role="group" aria-label={`${selectedName}와 부산 평균 지표 비교`}>
    {width > 0 && <Plot data={traces} layout={{
      width, height: 220, margin: { l: width < 350 ? 58 : 74, r: 64, t: 2, b: 24 },
      barmode: 'overlay', barcornerradius: 3, showlegend: false,
      hovermode: 'y', hoverdistance: -1,
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Pretendard, sans-serif', size: 12, color: '#7c91b8' },
      xaxis: { range: [-limit, limit], tickvals: [-limit, 0, limit], ticksuffix: '%',
        showgrid: false, zeroline: true, zerolinecolor: '#aab8d2', zerolinewidth: 1.5,
        fixedrange: true },
      yaxis: { range: [5.5, -0.5], tickvals: rows.map(row => row.index), ticktext: rows.map(row => row.label), ticklabelstandoff: 12, showgrid: false, zeroline: false, fixedrange: true, automargin: true },
      annotations: rows.map(row => ({ x: 1, xref: 'paper', xanchor: 'left', xshift: 12,
        y: row.index, yref: 'y', showarrow: false,
        text: row.gap == null ? '—' : `${row.gap > 0 ? '+' : ''}${number.format(row.gap)}%`,
        font: { size: 10, color: row.gap < 0 ? '#ed8c91' : row.gap > 0 ? '#7e8ee4' : '#93a0ba' } })),
      hoverlabel: { bgcolor: '#fff', bordercolor: '#dce4f5', font: { family: 'Pretendard, sans-serif', color: '#264878' } },
    }} config={{ displayModeBar: false, displaylogo: false, showTips: false, scrollZoom: false, doubleClick: false }} />}
    <div className="region-comparison-accessible"><table><caption>{selectedName}와 부산 평균 비교</caption>
      <thead><tr><th>지표</th><th>{selectedName}</th><th>부산 평균</th><th>평균 대비</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.key}><th>{row.label}</th><td>{row.selectedText}</td><td>{row.averageText}</td><td>{row.gap == null ? '자료 없음' : `${number.format(row.gap)}%`}</td></tr>)}</tbody>
    </table></div>
  </div>;
}

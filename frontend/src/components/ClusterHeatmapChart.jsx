import { getClusterNames } from '../utils/clusterNames';
import { useEffect, useRef, useState } from 'react';
import Plot from './PlotlyChart';

export default function ClusterHeatmapChart({ data, height }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const features = Object.entries(data.feature_labels);
  const profiles = [...data.profiles].sort((a, b) => a.cluster - b.cluster);
  const names = getClusterNames(data);
  const clusters = profiles.map(profile => profile.cluster);
  const typeNames = profiles.map(profile => names[profile.cluster]);
  const labels = features.map(([key, label]) => key === 'visitor_count' ? `${data.filters.visitor_type} 방문 수` : label);
  const compact = width < 520;
  const narrow = width < 300;
  const shortLabels = { capital_pct: '수도권 비중', transport_count: '대중교통 이용' };
  const z = features.map(([key]) => profiles.map(profile => profile.standardized_mean[key]));
  const limit = Math.max(1, Math.ceil(Math.max(...z.flat().map(Math.abs)) * 2) / 2);
  const cellText = z.map(row => row.map(value => (Math.abs(value) < 0.005 ? 0 : value).toFixed(2)));
  const customdata = features.map(([key]) => profiles.map(profile => [
    data.points.filter(point => point.cluster === profile.cluster).length,
    data.method.feature_scopes[key],
    names[profile.cluster],
  ]));
  return <div ref={container} className="cluster-heatmap-scroll">
    {width > 0 && <Plot key={compact ? 'compact' : 'wide'} data={[{
      type: 'heatmap', x: clusters, y: labels, z,
      zmin: -limit, zmax: limit, zmid: 0,
      colorscale: [[0, '#6d9fc2'], [0.5, '#f5f5f5'], [1, '#e96659']],
      xgap: compact ? 2 : 3, ygap: compact ? 2 : 3, text: cellText, texttemplate: '%{text}', textfont: { size: compact ? 10 : 12 },
      customdata,
      hovertemplate: '<b>%{customdata[2]} · %{y}</b><br>표준화 평균: %{z:.2f}<br>소속 구·군: %{customdata[0]}개<br>지표 기준: %{customdata[1]}<extra></extra>',
      colorbar: compact
        ? { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.32, yanchor: 'top', xpad: 0, ypad: 0, title: { text: '' }, thickness: 6, len: 0.9, tickfont: { size: 9 }, outlinewidth: 0 }
        : { title: { text: '표준화 평균', side: 'right' }, thickness: 12, len: 0.9, tickfont: { size: 10 }, outlinewidth: 0 },
    }]} layout={{
      width: Math.max(230, width), height: height ?? (compact ? 420 : 440), autosize: false,
      margin: compact ? { l: narrow ? 82 : 94, r: 4, t: 4, b: 100, autoexpand: false } : { l: 138, r: 60, t: 4, b: 82, autoexpand: false },
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Pretendard, sans-serif', color: '#6f84a6', size: narrow ? 9 : compact ? 10 : 12 },
      xaxis: { tickvals: clusters, ticktext: typeNames.map(name => name.replaceAll('·', '<br>')), tickangle: 0, type: 'category', domain: [0, 1], automargin: false, scaleanchor: false, categoryorder: 'array', categoryarray: clusters, fixedrange: true, showgrid: false, zeroline: false },
      yaxis: { type: 'category', domain: [0, 1], automargin: false, scaleanchor: false, categoryorder: 'array', categoryarray: labels, tickvals: labels, ticktext: features.map(([key], index) => compact ? shortLabels[key] || labels[index] : labels[index]), autorange: 'reversed', fixedrange: true, showgrid: false, zeroline: false, ticklabelstandoff: compact ? 4 : 8 },
      hoverlabel: { bgcolor: '#fff', bordercolor: '#dce4f5', align: 'left', font: { family: 'Pretendard, sans-serif', size: 12, color: '#264878' } },
    }} config={{ displayModeBar: false, displaylogo: false, showTips: false, scrollZoom: false, doubleClick: false }} />}
    <div className="cluster-heatmap-accessible"><table><caption>군집별 지표 표준화 평균</caption>
      <thead><tr><th>지표</th>{profiles.map(profile => <th key={profile.cluster}>{names[profile.cluster]}</th>)}</tr></thead>
      <tbody>{labels.map((label, index) => <tr key={label}><th>{label}</th>{cellText[index].map((value, column) => <td key={column}>{value}</td>)}</tr>)}</tbody>
    </table></div>
  </div>;
}

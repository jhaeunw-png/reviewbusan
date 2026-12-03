import { getClusterNames } from '../utils/clusterNames';
import { useEffect, useRef, useState } from 'react';
import Plot from './PlotlyChart';
import { clusterFeatures as hoverFeatures, formatClusterFeature } from '../utils/clusterFeatures';

import { clusterColors as colors } from '../utils/clusterColors';
function hoverTemplate(visitor) {
  return `<b>%{customdata[0]}</b> · %{customdata[1]} · ${visitor}<br><br>`
    + hoverFeatures.map(([key, label], index) => {
      const scope = visitor !== '전체' && key !== 'visitor_count' ? ' (전체)' : '';
      return `${label}${scope}: %{customdata[${index + 2}]}`;
    }).join('<br>') + '<extra></extra>';
}
export default function TourismScatterChart({ data, height = 360 }) {
  const container = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const names = getClusterNames(data);
  const clusters = Array.from({ length: data.cluster_count }, (_, index) => index + 1);
  const xLimit = Math.max(1, ...data.points.map(point => Math.abs(point.pc1))) * 1.2;
  const yLimit = Math.max(1, ...data.points.map(point => Math.abs(point.pc2))) * 1.2;
  const variance = data.pca.explained_variance_ratio;
  const traces = clusters.map(cluster => {
    const rows = data.points.filter(point => point.cluster === cluster);
    return {
      type: 'scatter', mode: 'markers+text', name: names[cluster], uid: `cluster-${cluster}`,
      x: rows.map(point => point.pc1), y: rows.map(point => point.pc2),
      text: rows.map(point => point.sgg_nm), textposition: rows.map((point, index) => point.pc1 > xLimit * 0.6 ? 'middle left' : index % 2 ? 'bottom right' : 'top right'),
      textfont: { size: 10, color: '#7c8fad' },
      customdata: rows.map(point => [point.sgg_nm, names[point.cluster],
        ...hoverFeatures.map(feature => formatClusterFeature(point.features, feature))]),
      marker: { color: colors[cluster - 1], size: 9,
        line: { color: '#fff', width: 1.5 } },
      hovertemplate: hoverTemplate(data.filters.visitor_type),
    };
  });
  return <div ref={container} className="tourism-scatter-chart" role="group" aria-label="부산 구·군 주성분 1과 주성분 2 군집 분포">
    {width > 0 && <Plot data={traces} layout={{
      width, height, margin: { l: 38, r: 6, t: width < 320 ? 112 : 78, b: 36, autoexpand: false },
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Pretendard, sans-serif', size: 10, color: '#8b9dbd' },
      showlegend: true,
      uirevision: `${data.filters.start_ym}:${data.filters.end_ym}:${data.filters.visitor_type}:${data.cluster_count}`,
      legend: {
        orientation: 'h', x: 0.5, xanchor: 'center', y: 1.02, yanchor: 'bottom',
        font: { size: 10 }, itemsizing: 'constant',
        entrywidth: width < 320 ? 1 : 1 / 2, entrywidthmode: 'fraction',
        itemclick: 'toggle', itemdoubleclick: 'toggleothers',
      },
      xaxis: { title: { text: `주성분 1 (${(variance[0] * 100).toFixed(1)}%)`, standoff: 8 }, range: [-xLimit, xLimit], nticks: 5, gridcolor: '#dce4f5', griddash: 'dash', zeroline: true, zerolinecolor: '#b8c6df', fixedrange: true },
      yaxis: { title: { text: `주성분 2 (${(variance[1] * 100).toFixed(1)}%)`, standoff: 3 }, range: [-yLimit, yLimit], scaleanchor: 'x', scaleratio: 1, nticks: 5, gridcolor: '#dce4f5', griddash: 'dash', zeroline: true, zerolinecolor: '#b8c6df', fixedrange: true },
      hoverlabel: { bgcolor: '#fff', bordercolor: '#dce4f5', align: 'left', font: { family: 'Pretendard, sans-serif', color: '#264878', size: 11 } },
    }} config={{ displayModeBar: false, displaylogo: false, showTips: false, scrollZoom: false, doubleClick: false }}
    />}
    <div className="tourism-scatter-accessible"><table><caption>관광 군집 분석 결과</caption>
      <thead><tr><th>구·군</th><th>지역 유형</th><th>주성분 1</th><th>주성분 2</th></tr></thead>
      <tbody>{data.points.map(point => <tr key={point.sgg_cd}><th>{point.sgg_nm}</th><td>{names[point.cluster]}</td><td>{point.pc1.toFixed(2)}</td><td>{point.pc2.toFixed(2)}</td></tr>)}</tbody>
    </table></div>
  </div>;
}

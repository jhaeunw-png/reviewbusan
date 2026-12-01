import ClusterHeatmap from './ClusterHeatmap';
import { TourismScatterView } from './TourismScatter';
import useTourismClusters from '../hooks/useTourismClusters';
import BusanMap from './BusanMap';
import LoadingIndicator from './LoadingIndicator';
import { clusterColors } from '../utils/clusterColors';
import { clusterFeatures, formatClusterFeature } from '../utils/clusterFeatures';
import './ClusterAnalysis.css';

export default function ClusterAnalysis({ result, ...props }) {
  return result ? <ClusterAnalysisView {...props} result={result}/> : <ConnectedClusterAnalysis {...props}/>;
}

function ConnectedClusterAnalysis({ year, visitor, ...props }) {
  const result = useTourismClusters(year, 5, year, visitor);
  return <ClusterAnalysisView {...props} year={year} visitor={visitor} result={result}/>;
}

function ClusterAnalysisView({ result, year, visitor, chartHeight = 280, className = '', showMap = false, region, onRegion }) {
  const points = result.data?.points ?? [];
  const regionColors = Object.fromEntries(points.map(point => [point.sgg_cd, clusterColors[point.cluster - 1]]));
  const descriptions = Object.fromEntries(points.map(point => [point.sgg_cd, `${point.sgg_nm} · 군집 ${point.cluster}`]));
  const tooltips = Object.fromEntries(points.map(point => [point.sgg_cd, <div className="cluster-map-details" key={point.sgg_cd}>
    <strong>{point.sgg_nm} · 군집 {point.cluster} · {visitor}</strong>
    <dl>{clusterFeatures.map(feature => <div key={feature[0]}>
      <dt>{feature[1]}{visitor !== '전체' && feature[0] !== 'visitor_count' ? ' (전체)' : ''}</dt>
      <dd>{formatClusterFeature(point.features, feature)}</dd>
    </div>)}</dl>
  </div>]));
  return <section className={`card cluster-analysis${showMap ? ' cluster-analysis-with-map' : ''} ${className}`} aria-label="부산 관광 군집 분석">
    <div className="cluster-analysis-charts">
      {showMap && <section className="cluster-analysis-chart cluster-analysis-map">
        <h3>부산 관광지역 유형 지도</h3>
        <div className="cluster-analysis-map-body" style={{ '--cluster-map-height': `${chartHeight}px` }} aria-busy={result.loading}>
          {result.loading || !year ? <LoadingIndicator label="군집 지도를 불러오는 중입니다." />
            : result.error ? <div className="cluster-analysis-map-error" role="alert">{result.error}<button onClick={result.retry}>다시 시도</button></div>
              : <>
                <BusanMap selectedRegion={region} onSelect={onRegion} regionColors={regionColors} regionDescriptions={descriptions} regionTooltips={tooltips}
                  defaultColor="#edf0f5" viewBox="28 -4 776 744"/>
                <div className="cluster-analysis-map-legend">{Array.from({ length: result.data?.cluster_count ?? 0 }, (_, index) =>
                  <span key={index}><i style={{ background: clusterColors[index] }}/>군집 {index + 1}</span>)}</div>
              </>}
        </div>
      </section>}
      <section className="cluster-analysis-chart">
        <h3>부산 관광지역 군집 분포</h3>
        <TourismScatterView year={year} result={result} chartHeight={chartHeight}/>
      </section>
      <section className="cluster-analysis-chart">
        <h3>군집별 관광 특성 비교</h3>
        <ClusterHeatmap result={result} year={year} chartHeight={chartHeight}/>
      </section>
    </div>
  </section>;
}

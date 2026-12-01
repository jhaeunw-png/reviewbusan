import { describeCluster } from '../utils/clusterNames';
import { clusterColors } from '../utils/clusterColors';
import LoadingIndicator from './LoadingIndicator';
import './ClusterTypeCards.css';

export default function ClusterTypeCards({ result, visitor }) {
  if (result.loading) return <LoadingIndicator label="군집 유형을 정리하는 중입니다."/>;
  if (!result.data) return null;
  return <div className="cluster-type-grid">
    {result.data.profiles.toSorted((a, b) => a.cluster - b.cluster).map(profile => {
      const { name, description } = describeCluster(profile, visitor);
      const members = result.data.points.filter(point => point.cluster === profile.cluster);
      return <article className="cluster-type-card" key={profile.cluster} style={{ '--cluster-color': clusterColors[profile.cluster - 1] }}>
        <small>군집 {profile.cluster} · {members.length}개 구·군</small>
        <h3>{name}</h3>
        <p>{description}</p>
        <div className="cluster-type-members">{members.map(point => <span key={point.sgg_cd}>{point.sgg_nm}</span>)}</div>
      </article>;
    })}
  </div>;
}

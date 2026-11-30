import { Card } from './Dashboard';
import useVisitorRankings from '../hooks/useVisitorRankings';
import './VisitorRankings.css';

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });

export default function VisitorRankings({ year, visitor, selectedCode, onRegion }) {
  const { data, loading, error, retry } = useVisitorRankings({ year, visitor });
  const rows = (data?.rankings ?? []).filter(row => row.visitor_count != null && row.rank != null);
  const max = Math.max(0, ...rows.map(row => row.visitor_count));
  const leaders = rows.filter(row => row.visitor_count > 0).slice(0, 2);
  const share = data?.total_metric_value > 0
    ? leaders.reduce((total, row) => total + row.visitor_count, 0) / data.total_metric_value * 100 : 0;

  return <Card title="방문자 TOP 5 구·군" action={<small className="visitor-ranking-unit">단위: 만명</small>}>
    <div className="visitor-ranking" aria-busy={loading}>
      {loading && <p className="visitor-ranking-message" role="status">순위를 불러오는 중입니다.</p>}
      {error && <div className="visitor-ranking-message" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
      {!loading && !error && !rows.length && <p className="visitor-ranking-message">조회된 방문자 데이터가 없습니다.</p>}
      {rows.map(row => <button key={row.sgg_cd} className={`visitor-ranking-row${selectedCode === row.sgg_cd ? ' selected' : ''}`}
        onClick={() => onRegion?.(row.sgg_nm)} aria-pressed={selectedCode === row.sgg_cd}
        aria-label={`${row.rank}위 ${row.sgg_nm}, 방문자 ${row.visitor_count.toLocaleString('ko-KR')}명, 지역 선택`}>
        <b className={`visitor-ranking-rank${row.rank === 1 ? ' first' : ''}`}>{row.rank}</b>
        <span className="visitor-ranking-name">{row.sgg_nm}</span>
        <span className="visitor-ranking-track" aria-hidden="true"><i style={{ width: `${max ? row.visitor_count / max * 100 : 0}%` }} /></span>
        <strong>{number.format(row.visitor_count / 10000)}</strong>
      </button>)}
    </div>
    {leaders.length > 0 && <div className="visitor-ranking-highlight">
      <small>관광 집중 지역</small>
      <h3>{leaders.map(row => row.sgg_nm).join(' · ')}</h3>
      <p>상위 {leaders.length}개 지역에 전체 방문 수의 {number.format(share)}%가 집중됩니다.</p>
    </div>}
  </Card>;
}

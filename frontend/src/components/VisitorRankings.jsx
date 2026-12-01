import { Card } from './Dashboard';
import LoadingIndicator from './LoadingIndicator';
import useVisitorRankings from '../hooks/useVisitorRankings';
import './VisitorRankings.css';

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function VisitorRankings({ year, visitor, selectedCode, onRegion }) {
  const Row = onRegion ? 'button' : 'div';
  const { data, loading, error, retry } = useVisitorRankings({ year, visitor });
  const rows = (data?.rankings ?? []).filter(row => row.visitor_count != null && row.rank != null);
  const max = Math.max(0, ...rows.map(row => row.visitor_count));

  return <Card title="방문자 TOP 5 구·군" action={<small className="visitor-ranking-unit">단위: 만명</small>}>
    <div className="visitor-ranking" aria-busy={loading}>
      {loading && <LoadingIndicator label="순위를 불러오는 중입니다." />}
      {error && <div className="visitor-ranking-message" role="alert">{error}<button onClick={retry}>다시 시도</button></div>}
      {!loading && !error && !rows.length && <p className="visitor-ranking-message">조회된 방문자 데이터가 없습니다.</p>}
      {rows.map(row => <Row key={row.sgg_cd} className={`visitor-ranking-row${onRegion && selectedCode === row.sgg_cd ? ' selected' : ''}`}
        onClick={onRegion ? () => onRegion(row.sgg_nm) : undefined} aria-pressed={onRegion ? selectedCode === row.sgg_cd : undefined}
        aria-label={`${row.rank}위 ${row.sgg_nm}, 방문자 ${row.visitor_count.toLocaleString('ko-KR')}명${onRegion ? ', 지역 선택' : ''}`}>
        <b className={`visitor-ranking-rank${row.rank === 1 ? ' first' : ''}`}>{row.rank}</b>
        <span className="visitor-ranking-name">{row.sgg_nm}</span>
        <span className="visitor-ranking-track" aria-hidden="true"><i style={{ width: `${max ? row.visitor_count / max * 100 : 0}%` }} /></span>
        <strong>{number.format(row.visitor_count / 10000)}<span className="visitor-ranking-share">({data.total_metric_value > 0 ? `${percent.format(row.visitor_count / data.total_metric_value * 100)}%` : '—'})</span></strong>
      </Row>)}
    </div>
  </Card>;
}

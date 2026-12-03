import VisitTrends from '../components/VisitTrends'
import InterestWordCloud from '../components/InterestWordCloud'
import VisitorRankings from '../components/VisitorRankings'
import OverviewStats from '../components/OverviewStats'
import OverviewMap from '../components/OverviewMap'
import { useOutletContext, Link } from 'react-router-dom'
import { Card } from '../components/Dashboard'
import './Home.css'
export default function Home() {
  const { year, availableYears, visitor } = useOutletContext();
  // Overview always uses all Busan districts, independent of other pages.
  const p = { year, availableYears, visitor };
  return <>
    <OverviewStats year={year} visitor={visitor} />
    <div className="home-dashboard-grid">
      <section className="card home-overview-panel" aria-label="부산 관광 현황과 방문자 순위">
        <div className="home-map-panel">
          <Card title="부산 16개 구·군 관광 현황"><OverviewMap {...p}/></Card>
        </div>
        <div className="home-ranking-panel">
          <VisitorRankings year={year} visitor={visitor} />
        </div>
      </section>
      <InterestWordCloud year={year} audienceMode className="home-interest-panel"/>
    </div>
    <div className="home-bottom-grid">
      <div className="home-trend-panel"><VisitTrends {...p} chartHeight={220}/></div>
      <div className="home-feature-panel">
        <Card title="데이터로 연결하는 부산 관광">
          <div className="feature-message">현황을 이해하고,<br/>다음 가능성을 발견하세요.</div>
          <p>지역 진단부터 정책 제안까지<br/>관광 의사결정을 함께합니다.</p>
          <Link className="primary" to="/diagnosis">지역별 상세진단 시작</Link>
        </Card>
      </div>
    </div>
  </>;
}

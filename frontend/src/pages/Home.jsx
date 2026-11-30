import RegionComparison from '../components/RegionComparison'
import VisitorRankings from '../components/VisitorRankings'
import OverviewStats from '../components/OverviewStats'
import BusanMap from '../components/BusanMap'
import { overviewRegionColors } from '../data/mapColors'
import { useOutletContext, Link } from 'react-router-dom'
import { Card, Scatter, Bars, AiSummary, Trend, notice } from '../components/Dashboard'
export default function Home(){const p=useOutletContext();return <><OverviewStats year={p.year} sggCd={p.sggCd} visitor={p.visitor} /><div className="grid three"><Card title="부산 16개 구·군 관광 현황" subtitle="지역을 선택하면 선택 지역이 변경됩니다."><BusanMap selectedRegion={p.region} onSelect={p.onRegion} regionColors={overviewRegionColors} legend={{ lowLabel: '방문 적음', highLabel: '방문 많음', startColor: '#e0e8ff', endColor: '#7186e8' }} /></Card><Card title="관광 활성도 × 성장 잠재력" subtitle="현재 성과 너머, 새로운 가능성을 발견하세요."><Scatter {...p}/>{notice}</Card><VisitorRankings year={p.year} visitor={p.visitor} selectedCode={p.sggCd} onRegion={p.onRegion} /><Card title={`${p.region} 상세 진단`} action={<Link to="/diagnosis">자세히 보기</Link>}><RegionComparison {...p}/></Card><Card title={`${p.region} 주요 개선 과제`}><Bars {...p} weak/>{notice}</Card><AiSummary {...p}/></div><div className="grid wide"><Trend {...p}/><Card title="데이터로 연결하는 부산 관광"><div className="feature-message">현황을 이해하고,<br/>다음 가능성을 발견하세요.</div><p>지역 진단부터 정책 제안까지<br/>관광 의사결정을 함께합니다.</p><Link className="primary" to="/diagnosis">지역별 상세진단 시작</Link></Card></div></>}

import RegionComparison from '../components/RegionComparison'
import OverviewStats from '../components/OverviewStats'
import VisitGrowthForecast from '../components/VisitGrowthForecast'
import VisitorComposition from '../components/VisitorComposition'
import { useOutletContext } from 'react-router-dom'
import { Card, Bars } from '../components/Dashboard'
export default function Diagnosis() {
  const p = useOutletContext();
  return <>
    <OverviewStats year={p.year} sggCd={p.sggCd} visitor={p.visitor} />
    <div className="diagnosis-insight-grid">
      <Card title={`${p.region} vs 부산 평균`}><RegionComparison {...p}/></Card>
      <Card title="지역의 개선 과제"><Bars {...p} weak/></Card>
      <VisitorComposition year={p.year} sggCd={p.sggCd}/>
    </div>
    <VisitGrowthForecast region={p.region} year={p.year} sggCd={p.sggCd}/>
  </>;
}

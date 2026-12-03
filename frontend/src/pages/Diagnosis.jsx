import RegionComparison from '../components/RegionComparison'
import OverviewStats from '../components/OverviewStats'
import VisitGrowthForecast from '../components/VisitGrowthForecast'
import VisitorComposition from '../components/VisitorComposition'
import RegionDiagnosisAssistant from '../components/RegionDiagnosisAssistant'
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
    <RegionDiagnosisAssistant key={`${p.sggCd}:${p.year}:${p.visitor}`} region={p.region} year={p.year} sggCd={p.sggCd} visitor={p.visitor}/>
    <VisitGrowthForecast key={`db-mice-holidays-v5:${p.sggCd}`} region={p.region} sggCd={p.sggCd}/>
  </>;
}

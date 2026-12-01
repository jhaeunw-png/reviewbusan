import { useOutletContext } from 'react-router-dom';
import ClusterAnalysis from '../components/ClusterAnalysis';
import ClusterTypeCards from '../components/ClusterTypeCards';
import useTourismClusters from '../hooks/useTourismClusters';

export default function Types() {
  const p = useOutletContext();
  const result = useTourismClusters(p.year, 5, p.year, p.visitor);
  return <>
    <ClusterAnalysis year={p.year} visitor={p.visitor} chartHeight={340} showMap region={p.region} onRegion={p.onRegion} result={result}/>
    <ClusterTypeCards result={result} visitor={p.visitor}/>
  </>;
}
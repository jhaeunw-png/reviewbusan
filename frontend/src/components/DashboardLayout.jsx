import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Aside from './Aside';
import Footer from './Footer';
import PageHeading from './PageHeading';
import { pageMetadata } from '../config/navigation';
import useAvailableYears from '../hooks/useAvailableYears';
import districts from '../data/busanDistricts.json';

export default function DashboardLayout() {
  const { pathname } = useLocation();
  const page = pathname.slice(1) || 'home';

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const [collapsed, setCollapsed] = useState(false);
  const { year, setYear, years, loading: yearsLoading, error: yearsError } = useAvailableYears();
  const [region, setRegion] = useState('부산 전체');
  const [visitor, setVisitor] = useState('전체');
  const selected = region === '부산 전체' ? '영도구' : region;
  const sggCd = districts.find(district => district.name === region)?.code;

  return (
    <div className={`app ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#main">본문 바로가기</a>
      <Aside collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} />
      <div className="workspace">
        <main id="main">
          <PageHeading
            {...pageMetadata[page]}
            year={year} setYear={setYear}
            years={years} yearsLoading={yearsLoading} yearsError={yearsError}
            region={region} setRegion={setRegion}
            visitor={visitor} setVisitor={setVisitor}
          />
          {page !== "home" && (
            <div className="region-title">
              <h2>✧ {selected}</h2>
              <span className="badge">관광자원 우수·유입 부족형</span>
            </div>
          )}
          <Outlet context={{ region: selected, sggCd, year, visitor, onRegion: setRegion }} />
        </main>
        <Footer />
      </div>
    </div>
  );
}

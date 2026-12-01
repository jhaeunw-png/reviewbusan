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
  const [region, setRegion] = useState('영도구');
  const [visitor, setVisitor] = useState('전체');
  const selected = region;
  const sggCd = districts.find(district => district.name === region)?.code;

  return (
    <div className={`app ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#main">본문 바로가기</a>
      <Aside collapsed={collapsed} onToggle={() => setCollapsed(value => !value)} />
      <div className={`workspace${page === 'home' ? ' is-home' : ''}`}>
        <main id="main">
          <PageHeading
            {...pageMetadata[page]}
            title={page === 'diagnosis' ? `지역별 상세 진단(${selected})` : pageMetadata[page]?.title}
            year={year} setYear={setYear}
            years={years} yearsLoading={yearsLoading} yearsError={yearsError}
            region={region} setRegion={setRegion}
            showRegion={!['home', 'types', 'candidates'].includes(page)}
            showYear={page !== 'policy'}
            visitor={visitor} setVisitor={setVisitor}
          />
          <Outlet context={{ region: selected, sggCd, year, availableYears: years, visitor, onRegion: setRegion }} />
        </main>
        <Footer />
      </div>
    </div>
  );
}

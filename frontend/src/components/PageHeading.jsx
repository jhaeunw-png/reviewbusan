import { regions } from './Dashboard';

export default function PageHeading({ title, description, year, setYear, years, yearsLoading, yearsError, region, setRegion, visitor, setVisitor, showRegion = true, showYear = true, showAllYears = true, showVisitor = true }) {
  return (
<div className="page-heading">
            <div>
              <div className="eyebrow">RE:VIEW BUSAN · TOURISM INSIGHT</div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            <div className="filters">
              {showRegion && <label>
                구·군
                <select value={region} onChange={event => setRegion(event.target.value)}>
                  {regions.map(value => <option key={value}>{value}</option>)}
                </select>
              </label>}
              {showYear && <label>
                기준 연도
                <select value={year} onChange={e => setYear(e.target.value)} disabled={!years.length}>
                  {!years.length && <option value="">{yearsLoading ? '불러오는 중' : yearsError ? '조회 실패' : '데이터 없음'}</option>}
                  {showAllYears && years.length > 0 && <option value="all">전체</option>}
                  {years.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>}
              {showVisitor && [
                [
                  "방문자 유형",
                  visitor,
                  setVisitor,
                  ["전체", "내국인", "외지인", "외국인"],
                ],
              ].map(([label, value, setter, options]) => (
                <label key={label}>
                  {label}
                  <select
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                  >
                    {options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
  );
}

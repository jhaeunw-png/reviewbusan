import { regions } from './Dashboard';

export default function PageHeading({ title, description, year, setYear, years, yearsLoading, yearsError, region, setRegion, visitor, setVisitor }) {
  return (
<div className="page-heading">
            <div>
              <div className="eyebrow">RE:VIEW BUSAN · TOURISM INSIGHT</div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            <div className="filters">
              <label>
                기준 연도
                <select value={year} onChange={e => setYear(e.target.value)} disabled={!years.length}>
                  {!years.length && <option value="">{yearsLoading ? '불러오는 중' : yearsError ? '조회 실패' : '데이터 없음'}</option>}
                  {years.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              {[
                ["구·군", region, setRegion, ["부산 전체", ...regions]],
                [
                  "방문자 유형",
                  visitor,
                  setVisitor,
                  ["전체", "내국인", "외국인"],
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

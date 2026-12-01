import ImprovementPriorities from './ImprovementPriorities';
import RegionComparison from './RegionComparison';
import TourismScatter from './TourismScatter';
import { useState } from "react";
export const regions = [
  "강서구",
  "사상구",
  "북구",
  "금정구",
  "동래구",
  "연제구",
  "부산진구",
  "해운대구",
  "수영구",
  "남구",
  "동구",
  "중구",
  "서구",
  "사하구",
  "영도구",
  "기장군",
];
export const types = [
  "방문·소비 활성형",
  "관광자원 우수·유입 부족형",
  "체류 인프라 부족형",
  "관광 기반 보완형",
];
export function Card({ title, subtitle, children, action }) {
  return (
    <section className="card">
      <div className="card-heading">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([label, value, note]) => (
        <div className="stat" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
          <small>{note}</small>
        </div>
      ))}
    </div>
  );
}
export function Bars({ weak = false, ...props }) {
  return weak ? <ImprovementPriorities {...props} /> : <RegionComparison {...props} />;
}
export function Scatter(props) {
  return <TourismScatter {...props} />;
}
export function Ranking({ onRegion, candidate = false }) {
  return (
    <div className="ranking">
      {(candidate
        ? ["영도구", "서구", "사하구", "금정구", "동구"]
        : ["해운대구", "부산진구", "기장군", "수영구", "중구"]
      ).map((name, i) => (
        <button key={name} onClick={() => onRegion(name)}>
          <b>{i + 1}</b>
          <span>{name}</span>
          <div>
            <i style={{ width: `${100 - i * 11}%` }} />
          </div>
          <strong>
            {(candidate ? [84, 81, 74, 68, 67] : [680, 525, 420, 388, 312])[i]}
          </strong>
        </button>
      ))}
    </div>
  );
}
export function Trend({ forecast = false, year, region, visitor }) {
  const [metric, setMetric] = useState("방문자");
  return (
    <Card
      title={forecast ? `${region} 관광 성장 전망` : `2021–2025 방문·소비 추이`}
      subtitle={`${region} · ${visitor} · ${year === 'all' ? '전체 기간' : '조회 연도 ' + year}`}
      action={
        <div className="segmented">
          {["방문자", "관광소비"].map((m) => (
            <button
              className={metric === m ? "selected" : ""}
              key={m}
              onClick={() => setMetric(m)}
            >
              {m}
            </button>
          ))}
        </div>
      }
    >
      <svg
        className="trend"
        viewBox="0 0 760 260"
        role="img"
        aria-label={`${metric} 추이 차트`}
      >
        {[35, 90, 145, 200].map((y, i) => (
          <g key={y}>
            <path d={`M55 ${y}H720`} stroke="#dce4f5" strokeDasharray="5 5" />
            <text
              x="42"
              y={y + 5}
              textAnchor="end"
              fontSize="12"
              fill="#8998b8"
            >
              {(3 - i) * (metric === "방문자" ? 1500 : 5000)}
            </text>
          </g>
        ))}
        <path
          d={
            metric === "방문자"
              ? "M55 165L210 139L365 115L520 102L710 89V200H55Z"
              : "M55 177L210 155L365 128L520 88L710 62V200H55Z"
          }
          fill="#eef0ff"
        />
        <path
          d={
            metric === "방문자"
              ? "M55 165L210 139L365 115L520 102L710 89"
              : "M55 177L210 155L365 128L520 88L710 62"
          }
          fill="none"
          stroke="#7a83ff"
          strokeWidth="4"
        />
        {[2021, 2022, 2023, 2024, 2025].map((y, i) => (
          <text
            key={y}
            x={55 + i * 164}
            y="235"
            textAnchor="middle"
            fontSize="12"
            fill="#8998b8"
          >
            {forecast && i > 2 ? `${y + 2} 전망` : y}
          </text>
        ))}
        {forecast && (
          <path d="M380 80L710 30V95L380 134Z" fill="#a28af3" opacity=".2" />
        )}
      </svg>
    </Card>
  );
}
export function AiSummary({ region, policy = false }) {
  return (
    <Card
      title={policy ? "AI 정책 도우미" : "AI 지역 진단 요약"}
    >
      <div className="ai-summary">
        <span>✧</span>
        <div>
          <b>{region}, 관광자원 우수·유입 부족형</b>
          <p>
            풍부한 관광자원을 방문과 소비로 연결할 가능성을 살펴보세요. 체류
            기반과 지역 상권 연계를 함께 검토할 수 있습니다.
          </p>
        </div>
      </div>
      <div className="chips">
        {["지역의 강점", "부산 평균 비교", "비슷한 지역"].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </Card>
  );
}
export const notice = (
  <div className="callout">
    ✧ 평균 대비 부족한 지표를 확인하고
    <br />
    지역 특성에 맞는 정책으로 연결해 보세요.
  </div>
);

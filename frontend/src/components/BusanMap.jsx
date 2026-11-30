import districts from '../data/busanDistricts.json';
import './BusanMap.css';

const labelPositions = {
  '사하구': [306, 574],
  '서구': [369, 556],
  '중구': [404, 524],
  '연제구': [467, 393],
  '수영구': [532, 431],
};

/**
 * selectedRegion: district name or five-digit code.
 * regionColors: { '해운대구': '#7b87ee', '26710': '#43b6bd' }.
 * onSelect(name, code): called on click, Enter or Space.
 * Selection uses an outline so the supplied district color is preserved.
 */
export default function BusanMap({
  selectedRegion,
  onSelect,
  regionColors = {},
  defaultColor = '#c9d6ff',
  selectedColor,
  selectedBorderColor = '#344f9c',
  labelColor = '#334c7d',
  showLabels = true,
  legend,
  className = '',
}) {
  const isSelected = ({ name, code }) => selectedRegion === name || selectedRegion === code;
  const orderedDistricts = [...districts].sort((a, b) => Number(isSelected(a)) - Number(isSelected(b)));

  return (
    <div className={`busan-map ${className}`}>
      <svg viewBox="-18 -18 836 793" role="group" aria-label="부산광역시 16개 구·군 지도">
        {orderedDistricts.map((district) => {
          const { name, code, path } = district;
          const selected = isSelected(district);
          const color = regionColors[code] ?? regionColors[name] ?? defaultColor;

          return (
            <path
              key={code}
              className={`busan-map-district${selected ? ' is-selected' : ''}`}
              d={path}
              fill={selected && selectedColor ? selectedColor : color}
              fillRule="evenodd"
              stroke={selected ? selectedBorderColor : '#fff'}
              strokeWidth={selected ? 2 : 1}
              vectorEffect="non-scaling-stroke"
              role={onSelect ? 'button' : undefined}
              tabIndex={onSelect ? 0 : undefined}
              aria-label={`${name} 선택`}
              aria-pressed={onSelect ? selected : undefined}
              onClick={() => onSelect?.(name, code)}
              onKeyDown={(event) => {
                if (onSelect && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  onSelect(name, code);
                }
              }}
            >
              <title>{name}</title>
            </path>
          );
        })}
        {showLabels && districts.map((district) => {
          const [x, y] = labelPositions[district.name] ?? district.label;
          return (
            <text key={district.code} x={x} y={y} className="busan-map-label" fill={labelColor} textAnchor="middle" dominantBaseline="central" aria-hidden="true">
              {district.name}
            </text>
          );
        })}
      </svg>
      {legend && (
        <div className="busan-map-legend" aria-label={`${legend.lowLabel}부터 ${legend.highLabel}까지 색상 범례`}>
          <span className="busan-map-legend-label">
            <i style={{ backgroundColor: legend.startColor }} aria-hidden="true" />
            {legend.lowLabel}
          </span>
          <span className="busan-map-legend-scale" style={{ background: `linear-gradient(to right, ${legend.startColor}, ${legend.endColor})` }} aria-hidden="true" />
          <span>{legend.highLabel}</span>
        </div>
      )}
    </div>
  );
}

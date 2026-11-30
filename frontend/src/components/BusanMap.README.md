# BusanMap

```jsx
import BusanMap from './BusanMap';

<BusanMap
  selectedRegion={region}
  onSelect={(name, code) => setRegion(name)}
  regionColors={{ '26710': '#43b6bd', '26350': '#7b87ee' }}
  defaultColor="#c9d6ff"
/>
```

- `selectedRegion`: district name or standard five-digit code.
- `regionColors`: object keyed by name or code; code takes precedence.
- `onSelect(name, code)`: click, Enter and Space selection callback.
- `defaultColor`: fallback fill for districts with no supplied color.
- `selectedColor`: optional fill override for the selected district.
- `selectedBorderColor`: selected outline, defaults to #344f9c.
- `labelColor`: label fill, defaults to #334c7d.
- `showLabels`: defaults to true.
- `className`: optional wrapper class.

Selection preserves the supplied fill unless `selectedColor` is supplied.
Home and Types pass different palettes from `src/data/mapColors.js`.
Geometry source and license: `src/data/busan-boundaries.README.md`.

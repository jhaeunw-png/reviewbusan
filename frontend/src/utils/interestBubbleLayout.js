export const INTEREST_BUBBLE_LIMIT = 20;

// Leave the bridge and its foundations clear; all circles stay in the sea.
const bounds = { left: 16, right: 984, top: 160, bottom: 384 };
const gap = 8;

function pack(words, maximumRadius) {
  const placed = [];
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  for (const word of words) {
    const radius = maximumRadius * Math.sqrt(word.count / words[0].count);
    const left = bounds.left + radius, right = bounds.right - radius;
    const top = bounds.top + radius, bottom = bounds.bottom - radius;
    const candidates = [[centerX, centerY], [left, top], [right, top], [left, bottom], [right, bottom]];
    placed.forEach((a, index) => {
      const distance = a.radius + radius + gap;
      for (let step = 0; step < 24; step++) {
        const angle = step * Math.PI / 12;
        candidates.push([a.x + Math.cos(angle) * distance, a.y + Math.sin(angle) * distance]);
      }
      // Tangency to a circle and an edge, or to two circles, fills the gaps.
      for (const x of [left, right]) {
        const squared = distance ** 2 - (x - a.x) ** 2;
        if (squared >= 0) candidates.push([x, a.y + Math.sqrt(squared)], [x, a.y - Math.sqrt(squared)]);
      }
      for (const y of [top, bottom]) {
        const squared = distance ** 2 - (y - a.y) ** 2;
        if (squared >= 0) candidates.push([a.x + Math.sqrt(squared), y], [a.x - Math.sqrt(squared), y]);
      }
      placed.slice(index + 1).forEach(b => {
        const otherDistance = b.radius + radius + gap;
        const dx = b.x - a.x, dy = b.y - a.y;
        const separation = Math.hypot(dx, dy);
        if (!separation || separation > distance + otherDistance || separation < Math.abs(distance - otherDistance)) return;
        const along = (distance ** 2 - otherDistance ** 2 + separation ** 2) / (2 * separation);
        const across = Math.sqrt(Math.max(0, distance ** 2 - along ** 2));
        const x = a.x + dx * along / separation, y = a.y + dy * along / separation;
        candidates.push([x - dy * across / separation, y + dx * across / separation],
          [x + dy * across / separation, y - dx * across / separation]);
      });
    });
    let best = null, bestScore = Infinity;
    for (const [x, y] of candidates) {
      if (x < left - 1e-6 || x > right + 1e-6 || y < top - 1e-6 || y > bottom + 1e-6) continue;
      if (placed.some(a => Math.hypot(x - a.x, y - a.y) < a.radius + radius + gap - 1e-6)) continue;
      const score = ((x - centerX) / (bounds.right - bounds.left)) ** 2
        + ((y - centerY) / (bounds.bottom - bounds.top)) ** 2;
      if (score < bestScore) { best = { ...word, x, y, radius }; bestScore = score; }
    }
    if (!best) return null;
    placed.push(best);
  }
  return placed;
}

export function layoutInterestBubbles(words) {
  const top = words.filter(word => Number.isFinite(word.count) && word.count > 0)
    .sort((a, b) => b.count - a.count).slice(0, INTEREST_BUBBLE_LIMIT);
  if (!top.length) return [];
  // Scale every radius together, preserving area/count ratios as the set changes.
  let low = 0, high = (bounds.bottom - bounds.top) / 2;
  let result = [];
  for (let attempt = 0; attempt < 14; attempt++) {
    const size = (low + high) / 2;
    const packed = pack(top, size);
    if (packed) { low = size; result = packed; } else high = size;
  }
  return result;
}

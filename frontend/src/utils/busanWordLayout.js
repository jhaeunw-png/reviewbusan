// Read the selected illustration's real alpha, excluding its face and front fin.
export function layoutBusanWords(words, image) {
  const width = 1536, height = 1024, step = 2;
  const columns = width / step, rows = height / step;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, width, height);
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  context.ellipse(390, 455, 285, 235, 0, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.ellipse(690, 805, 110, 125, -.2, 0, Math.PI * 2);
  context.fill();
  context.globalCompositeOperation = 'source-over';
  const pixels = context.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(columns * rows);
  const occupied = new Uint8Array(mask.length);
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    mask[y * columns + x] = y * step >= 340 && x * step <= 1195
      && pixels[((y * step) * width + x * step) * 4 + 3] > 244 ? 1 : 0;
  }
  const maximum = words[0]?.count || 1;
  const placed = [];
  const anchors = [[850, 470], [930, 570], [810, 650], [1050, 470], [730, 570]];
  words.slice(0, 55).forEach((word, index) => {
    let size = index < 5 ? 64 + 36 * Math.sqrt(word.count / maximum) : 28 + 22 * Math.sqrt(word.count / maximum);
    const weight = index < 5 ? 750 : 500;
    const preferredAngle = index < 5 ? 0 : [0, 0, 0, 90, 0, -90][index % 6];
    let done = false;
    for (let attempt = 0; attempt < (index < 5 ? 12 : 4) && !done; attempt++, size *= .86) {
      const angle = index < 5 ? [preferredAngle, 0, -90][attempt % 3] : attempt > 2 ? 0 : preferredAngle;
      context.font = `${weight} ${size}px 'Pretendard Variable', sans-serif`;
      const textWidth = Math.ceil(context.measureText(word.name).width + 6);
      const textHeight = Math.ceil(size * 1.4 + 6);
      const radians = angle * Math.PI / 180;
      const sw = Math.ceil(Math.abs(textWidth * Math.cos(radians)) + Math.abs(textHeight * Math.sin(radians)));
      const sh = Math.ceil(Math.abs(textWidth * Math.sin(radians)) + Math.abs(textHeight * Math.cos(radians)));
      const sprite = document.createElement('canvas');
      sprite.width = sw; sprite.height = sh;
      const paint = sprite.getContext('2d', { willReadFrequently: true });
      paint.translate(sw / 2, sh / 2); paint.rotate(radians);
      paint.font = context.font; paint.textAlign = 'center'; paint.textBaseline = 'middle';
      paint.fillText(word.name, 0, 0);
      const ink = paint.getImageData(0, 0, sw, sh).data;
      const cells = [];
      for (let y = 0; y < sh; y += step) for (let x = 0; x < sw; x += step) {
        if (ink[(y * sw + x) * 4 + 3] > 24) cells.push([Math.floor((x - sw / 2) / step), Math.floor((y - sh / 2) / step)]);
      }
      if (!cells.length) continue;
      const [ax, ay] = anchors[index % anchors.length];
      for (let t = 0; t < (index < 5 ? 8000 : 3200) && !done; t++) {
        const phase = t * 2.399963 + index * .7;
        const radius = Math.sqrt(t) * 7;
        const cx = Math.round((ax + Math.cos(phase) * radius) / step);
        const cy = Math.round((ay + Math.sin(phase) * radius) / step);
        const fits = cells.every(([dx, dy]) => {
          const x = cx + dx, y = cy + dy;
          return x > 0 && x < columns - 1 && y > 0 && y < rows - 1 && mask[y * columns + x] && !occupied[y * columns + x];
        });
        if (!fits) continue;
        cells.forEach(([dx, dy]) => {
          for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) occupied[(cy + dy + y) * columns + cx + dx + x] = 1;
        });
        placed.push({ ...word, index, x: cx * step, y: cy * step, angle, size, weight });
        done = true;
      }
    }
  });
  return placed;
}

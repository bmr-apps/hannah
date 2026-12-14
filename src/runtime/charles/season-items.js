// 새 사이트 전용 계절 아이템(봄·여름·가을) 픽셀 그림. 킷에 없던 것을 새로 그린 것.
// 좌표는 찰스 그림과 같은 24x24 격자(바닥은 y 17~19, 손 쪽은 오른쪽 x 15~20, 옆 소품은 왼쪽 x 0~7).
// 각 픽셀: [x, y, 색, 너비(기본 1), 높이(기본 너비)]

function blobTree({ leaf, dark, light, trunk, trunkLight, fall }) {
  const px = [];
  // 줄기
  for (let y = 9; y <= 18; y++) {
    px.push([18, y, trunk], [19, y, y % 3 === 0 ? trunkLight : trunk]);
  }
  px.push([17, 12, trunk], [20, 14, trunk], [16, 11, trunk]);
  // 잎(겹친 원 세 개) — 0.5 격자
  const blobs = [[18.5, 5, 4.4], [15, 7, 3], [21.4, 7.4, 2.3]];
  const seen = new Set();
  for (let y = -0.5; y <= 11; y += 0.5) {
    for (let x = 10.5; x <= 23.5; x += 0.5) {
      let inside = false, edge = false;
      for (const [cx, cy, r] of blobs) {
        const d = Math.hypot(x + 0.25 - cx, y + 0.25 - cy);
        if (d <= r) { inside = true; if (d > r - 0.7) edge = true; }
      }
      if (!inside) continue;
      const k = `${x},${y}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const h = ((x * 7.3 + y * 13.1) * 1000) % 7;
      const c = edge ? dark : h < 1.2 ? light : leaf;
      px.push([x, y, c, 0.5]);
    }
  }
  // 떨어지는 꽃잎·잎
  for (const [x, y] of [[3, 3], [6.5, 1.5], [9, 5], [2, 9.5], [12.5, 12], [22.5, 13.5], [5.5, 14], [23, 2]]) {
    px.push([x, y, fall, 0.5], [x + 0.5, y + 0.5, fall, 0.5]);
  }
  return px;
}

function flowerField() {
  const px = [];
  for (let x = 1; x < 23; x += 0.5) {
    px.push([x, 18.5, (x * 2) % 2 ? '#4ade80' : '#86efac', 0.5, 1]);
  }
  const colors = ['#f472b6', '#c084fc', '#ffffff', '#fb7185', '#f9a8d4'];
  let i = 0;
  for (let x = 2; x <= 21; x += 2.5) {
    const c = colors[i++ % colors.length];
    const cy = 16.5 - (i % 2) * 0.5;
    px.push([x, cy + 1, '#16a34a', 0.5, 18.5 - (cy + 1)]); // 줄기
    // 십자 모양 꽃잎 + 노란 꽃술
    px.push([x, cy - 0.5, c, 0.5], [x - 0.5, cy, c, 0.5], [x + 0.5, cy, c, 0.5], [x, cy + 0.5, c, 0.5], [x, cy, '#facc15', 0.5]);
  }
  return px;
}

function butterflies() {
  const one = (ox, oy, wing, wingDark) => [
    [ox, oy, wing, 0.5], [ox + 0.5, oy, wing, 0.5], [ox, oy + 0.5, wingDark, 0.5], [ox + 0.5, oy + 0.5, wing, 0.5],
    [ox + 0.5, oy + 1, wingDark, 0.5],
    [ox + 1, oy + 0.25, '#3f3f46', 0.5, 1.25], // 몸
    [ox + 1.5, oy, wing, 0.5], [ox + 2, oy, wing, 0.5], [ox + 1.5, oy + 0.5, wing, 0.5], [ox + 2, oy + 0.5, wingDark, 0.5],
    [ox + 1.5, oy + 1, wingDark, 0.5],
    [ox + 0.5, oy - 0.5, '#3f3f46', 0.5], [ox + 1.5, oy - 0.5, '#3f3f46', 0.5], // 더듬이
  ];
  return [...one(1.5, 6.5, '#f0abfc', '#c026d3'), ...one(20.5, 2.5, '#fde047', '#f59e0b')];
}

function rainbow() {
  const colors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'];
  const px = [];
  const [cx, cy, outer, band] = [12, 15.5, 12.5, 0.75];
  for (let y = 2.5; y <= 15; y += 0.5) {
    for (let x = -0.5; x <= 24; x += 0.5) {
      const d = Math.hypot(x + 0.25 - cx, y + 0.25 - cy);
      const k = Math.floor((outer - d) / band);
      if (k >= 0 && k < colors.length) px.push([x, y, colors[k], 0.5]);
    }
  }
  // 양쪽 구름
  for (const [x, y] of [[0, 14], [0.5, 13.5], [1, 14], [1.5, 13.5], [2, 14], [21.5, 14], [22, 13.5], [22.5, 14], [23, 13.5], [23.5, 14]]) {
    px.push([x, y, '#ffffff', 1]);
  }
  return px;
}

function sea() {
  const px = [];
  const blues = ['#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7'];
  for (let x = 0; x < 24; x += 0.5) {
    const crest = 17 + (Math.sin(x * 1.3) > 0.3 ? 0 : 0.5);
    px.push([x, crest, '#e0f2fe', 0.5]);
    let row = 0;
    for (let y = crest + 0.5; y <= 20; y += 0.5) px.push([x, y, blues[Math.min(blues.length - 1, Math.floor(row++ / 2))], 0.5]);
  }
  for (const [x, y] of [[3, 18.5], [9.5, 19], [15, 18.5], [20.5, 19]]) px.push([x, y, '#ffffff', 0.5], [x + 0.5, y, '#ffffff', 0.5]);
  return px;
}

// 우산·양산: 머리 위 반원 지붕 + 오른손 쪽 손잡이. paint(x, y, d) 가 지붕 색을 정한다.
function umbrella({ paint, edge, handle = '#57534e', squash = 1.4, frill = null, tip = edge }) {
  const px = [];
  const [cx, cy, r] = [12.5, 2.5, 7];
  for (let y = -3; y <= 2.5; y += 0.5) {
    for (let x = 5; x <= 20; x += 0.5) {
      const d = Math.hypot(x + 0.25 - cx, (y + 0.25 - cy) * squash);
      if (d > r || y + 0.25 > cy) continue;
      px.push([x, y, d > r - 0.6 ? edge : paint(x, y, d), 0.5]);
    }
  }
  if (frill) {
    // 양산 가장자리 레이스(물결)
    for (let x = 5.5; x <= 19.5; x += 0.5) {
      px.push([x, 3, frill, 0.5]);
      if (Math.round(x * 2) % 3 === 0) px.push([x, 3.5, frill, 0.5]);
    }
  }
  px.push([12.25, -3.5, tip, 0.5]);
  for (let y = 2.5; y <= 13; y += 0.5) px.push([17, y, handle, 0.5]);
  px.push([16.5, 13.5, handle, 0.5], [16, 13.5, handle, 0.5], [15.75, 13, handle, 0.5]);
  return px;
}
const RAINBOW = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'];

function sunglasses() {
  const px = [];
  const lens = (x0) => {
    // 안경테 안쪽까지 꽉 찬 검은 렌즈 (킷 안경과 같은 자리: 왼쪽 x 6~10, 오른쪽 x 11~15, y 9~11)
    px.push([x0 + 1, 9, '#111111', 3, 1], [x0, 10, '#111111', 5, 1], [x0 + 1, 11, '#111111', 3, 1]);
    px.push([x0 + 1, 9.5, '#374151', 3, 0.5], [x0 + 0.5, 10, '#1f2937', 4, 1]);
    px.push([x0 + 1.25, 9.75, '#e5e7eb', 0.5]); // 반짝
  };
  lens(6);
  lens(11);
  px.push([10, 9.5, '#111111', 1.5, 0.5]); // 브리지
  return px;
}

export const SEASON_PIXELS = {
  summer_sunglasses: sunglasses(),
  spring_cherry_tree: blobTree({ leaf: '#f9a8d4', dark: '#ec4899', light: '#fdf2f8', trunk: '#7c4a2d', trunkLight: '#9a6440', fall: '#fbcfe8' }),
  spring_flower_field: flowerField(),
  spring_butterfly: butterflies(),
  summer_rainbow: rainbow(),
  summer_sea: sea(),
  summer_umbrella: umbrella({ edge: '#0369a1', paint: (x) => (Math.floor((x - 5) / 2.5) % 2 ? '#fde047' : '#38bdf8') }),
  summer_umbrella_rainbow: umbrella({ edge: '#475569', paint: (x) => RAINBOW[Math.min(5, Math.floor((x - 5) / 2.5))] }),
  summer_umbrella_dots: umbrella({ edge: '#991b1b', handle: '#7f1d1d',
    paint: (x, y) => ((Math.round(x * 2) % 5 === 0 && Math.round(y * 2) % 3 === 0) ? '#ffffff' : '#ef4444') }),
  summer_umbrella_clear: umbrella({ edge: '#7dd3fc', handle: '#94a3b8', tip: '#0284c7',
    paint: (x, y, d) => (d > 5.6 ? '#e0f2fe' : (Math.round(x * 2) % 5 === 0 ? '#bae6fd' : '#f0f9ff')) }),
  spring_parasol: umbrella({ edge: '#ec4899', handle: '#f9a8d4', tip: '#db2777', squash: 1.8, frill: '#f9a8d4',
    paint: (x, y) => ((Math.round(x * 2) % 6 === 0 && Math.round(y * 2) % 2 === 0) ? '#ffffff' : '#fbcfe8') }),
  autumn_maple_tree: blobTree({ leaf: '#f97316', dark: '#dc2626', light: '#facc15', trunk: '#6b3f22', trunkLight: '#8a5530', fall: '#ea580c' }),
};

// 찰스 그림 안에서 그려질 층(킷 SVG 의 <g class="layer-…">)
export const SEASON_LAYER = { glasses: 'layer-glasses', back: 'layer-back', grass: 'layer-grass', side: 'layer-side', hold: 'layer-hold', head: 'layer-head' };

const toRects = (px, scale) => px.map(([x, y, c, w = 1, h = w]) =>
  `<rect x="${x * scale}" y="${y * scale}" width="${w * scale}" height="${h * scale}" fill="${c}" />`).join('');

export function seasonRects(id, scale) {
  return toRects(SEASON_PIXELS[id] ?? [], scale);
}

// 상점 아이콘은 넓은 그림의 일부만 크게 보여 준다(x 범위)
const ICON_CROP = { spring_butterfly: [0, 5], spring_flower_field: [1, 9], summer_sea: [0, 6] };

export function seasonIconSvg(id) {
  const crop = ICON_CROP[id];
  const px = (SEASON_PIXELS[id] ?? []).filter(([x]) => !crop || (x >= crop[0] && x < crop[1]));
  if (!px?.length) return '';
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y, , w = 1, h = w] of px) {
    minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x + w); maxY = Math.max(maxY, y + h);
  }
  const size = Math.max(maxX - minX, maxY - minY) + 1;
  const vx = (minX + maxX) / 2 - size / 2, vy = (minY + maxY) / 2 - size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx} ${vy} ${size} ${size}" shape-rendering="crispEdges">${toRects(px, 1)}</svg>`;
}

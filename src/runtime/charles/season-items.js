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
const ICON_CROP = {
  spring_butterfly: [0, 5], spring_flower_field: [1, 9], summer_sea: [0, 6], spring_sprout_garden: [0, 8],
  summer_sand_beach: [0, 7], autumn_ginkgo_carpet: [0, 8], spring_petal_fall: [0, 10], summer_fireflies: [0, 12], autumn_leaf_fall: [0, 10],
};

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

// ── 추가 아이템(봄·여름·가을·학교 행사) ─────────────────────────────────
// 글자 그림: rows 의 각 글자가 palette 색(. 은 비움), 한 글자 = size 칸(기본 0.5)
function sprite(x0, y0, palette, rows, size = 0.5) {
  const px = [];
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (palette[ch]) px.push([x0 + i * size, y0 + j * size, palette[ch], size]);
  }));
  return px;
}
// 정해진 순서로 흩어 뿌리기(매번 같은 자리)
function scatter(n, seed, box, make) {
  const px = [];
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let i = 0; i < n; i++) {
    const x = Math.round((box[0] + rnd() * (box[2] - box[0])) * 2) / 2;
    const y = Math.round((box[1] + rnd() * (box[3] - box[1])) * 2) / 2;
    px.push(...make(x, y, i));
  }
  return px;
}
function groundBand(colors, y0 = 17.5, y1 = 20) {
  const px = [];
  for (let x = 0.5; x < 23.5; x += 0.5) {
    for (let y = y0; y <= y1; y += 0.5) px.push([x, y, colors[Math.floor((y - y0) / 0.5) % colors.length], 0.5]);
  }
  return px;
}
function line(x1, y1, x2, y2, color) {
  const px = [];
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 0.5);
  for (let i = 0; i <= n; i++) px.push([Math.round((x1 + (x2 - x1) * i / n) * 2) / 2, Math.round((y1 + (y2 - y1) * i / n) * 2) / 2, color, 0.5]);
  return px;
}
function disc(cx, cy, r, paint) {
  const px = [];
  for (let y = cy - r; y <= cy + r; y += 0.5) for (let x = cx - r; x <= cx + r; x += 0.5) {
    const d = Math.hypot(x + 0.25 - cx, y + 0.25 - cy);
    if (d <= r) px.push([x, y, paint(x, y, d), 0.5]);
  }
  return px;
}

const MORE = {
  // 🌸 봄
  spring_flower_crown: sprite(7.5, 3.5, { p: '#f472b6', y: '#facc15', w: '#ffffff', c: '#f59e0b', g: '#22c55e' }, [
    '.pp...yy...ww...pp',
    'pcpg.ycyg.wcwg.pcp',
    '.ppgggyygggwwgggpp',
    '..g...g...g...g...',
  ]),
  spring_sprout_pin: sprite(10, 1.5, { g: '#4ade80', h: '#16a34a' }, [
    'gg....gg', 'ggg..ggg', '.gggggg.', '...hh...', '...hh...', '...hh...',
  ]),
  spring_tulip_pot: sprite(15.5, 10.5, { r: '#ef4444', g: '#22c55e', o: '#c2410c', O: '#ea580c' }, [
    '..r..r..', '.rrrrrr.', '.rrrrrr.', '..rrrr..', '...gg...', 'g..gg..g', 'gg.gg.gg', '..gggg..',
    'oooooooo', '.oOOOOo.', '.oooooo.', '..oooo..',
  ]),
  spring_watering_can: sprite(14.5, 11, { a: '#0e7490', b: '#22d3ee', s: '#0891b2', d: '#93c5fd' }, [
    '....aaaa......', '...a....a...d.', '..bbbbbbbb.s..', '.bbbbbbbbbs.d.', 'bbbbbbbbbs....',
    'bbbbbbbbb.....', 'bbbbbbbbb.....', 'bbbbbbbbb.....', '.bbbbbbb......',
  ]),
  spring_kite: [
    ...line(17, 13, 19.5, 4.5, '#a8a29e'),
    ...sprite(17.5, 0, { r: '#f43f5e', y: '#fde047', t: '#60a5fa' }, [
      '...rr...', '..rrrr..', '.rrryrr.', 'rryyyyrr', '.rrryrr.', '..rrrr..', '...rr...', '....t...', '...t....', '....t...',
    ]),
  ],
  // 꿀벌: 테두리가 있는 투명한 날개 두 장 + 줄무늬 몸통
  spring_bee: [
    ...sprite(0, 6, { o: '#64748b', w: '#e0f2fe', W: '#ffffff', k: '#18181b', y: '#facc15', e: '#ffffff' }, [
      '...ooo.ooo..', '..oWwwoWwwo.', '..owwwowwwo.', '...ooo.ooo..', '.kkyykyyky..', 'kekyykyykyyk', 'kkkyykyykyy.', '.kkyykyyky..',
    ]),
    [6.5, 7.5, '#cbd5e1', 0.5], [7.5, 8.5, '#cbd5e1', 0.5], [6.5, 9.5, '#cbd5e1', 0.5], // 날갯짓 선
  ],
  spring_chick: sprite(1, 12.5, { y: '#fde047', Y: '#facc15', k: '#18181b', o: '#f97316' }, [
    '...yyyy...', '..yyyyyy..', '.oykyyyy..', 'ooyyyyyyy.', '.yyyyYYyyy', '.yyyyYYYyy', '.yyyyyyyyy',
    '..yyyyyyy.', '...yyyyy..', '....o.o...', '...oo.oo..',
  ]),
  spring_sprout_garden: [
    ...groundBand(['#92400e', '#78350f', '#a16207', '#78350f'], 18.5, 20),
    ...scatter(9, 7, [1.5, 17, 21.5, 17], (x) => sprite(x, 17, { g: '#4ade80' }, ['g.g', '.g.', '.g.'])),
  ],
  spring_petal_fall: scatter(22, 11, [0, -2, 23.5, 16], (x, y, i) =>
    [[x, y, i % 3 ? '#f9a8d4' : '#fbcfe8', 0.5], [x + 0.5, y + 0.5, '#f472b6', 0.5]]),

  // ☀️ 여름
  summer_straw_ribbon_hat: sprite(6, 2, { s: '#fcd34d', b: '#3b82f6' }, [
    '........ssssssss........',
    '.......ssssssssss.......',
    '.......ssssssssss.......',
    '.......bbbbbbbbbbbb.....',
    'sssssssssssssssssssbbsss',
    '.ssssssssssssssssssbsss.',
    '...................b....',
  ]),
  summer_swim_goggles: sprite(5, 9, { o: '#0ea5e9', l: '#67e8f9', L: '#ecfeff', s: '#0369a1' }, [
    '..oooooooo..oooooooo..',
    'ssoLlllllossoLllllloss',
    '..ollllllo..ollllllo..',
    '..oooooooo..oooooooo..',
  ]),
  summer_watermelon: sprite(15, 11.5, { r: '#f43f5e', k: '#18181b', w: '#fef3c7', g: '#16a34a' }, [
    '....rr....', '...rrrr...', '..rrkrrr..', '.rrrrrkrr.', 'rrkrrrrrrr', 'wwwwwwwwww', 'gggggggggg',
  ]),
  summer_icecream: sprite(16, 9.5, { p: '#f9a8d4', w: '#ffffff', m: '#6ee7b7', c: '#d97706', C: '#b45309' }, [
    '.pppp.', 'pppppp', 'pwpppp', 'pppppp', '.mmmm.', 'mmmmmm', 'mmmmmm', 'cccccc', 'cCcCcc', '.cCcc.',
    '.cccC.', '..cc..', '..cC..', '...c..',
  ]),
  summer_fan: sprite(15, 8.5, { r: '#ef4444', b: '#2563eb', y: '#facc15', h: '#92400e' }, [
    '...rrrr...', '.rrrrrrrr.', '.rrryrrrr.', 'rrrrrrbbbb', 'rrrrbbbbbb', '.bbbbbbyb.', '.bbbbbbbb.', '...bbbb...',
    '....hh....', '....hh....', '....hh....', '....hh....',
  ]),
  summer_bug_net: [
    ...line(16.5, 13.5, 18.5, 5.5, '#a16207'),
    ...disc(19.5, 3, 2.3, (x, y, d) => (d > 1.8 ? '#16a34a' : (Math.round(x * 2 + y * 2) % 2 ? '#f0fdf4' : '#dcfce7'))),
  ],
  summer_duck_tube: sprite(0, 12.5, { y: '#fde047', Y: '#facc15', k: '#18181b', o: '#f97316' }, [
    '........yyy...', '.......yyyyy..', '.......ykyyyoo', '...yyyyyyyyy..', '.yyyyyyyyyyyy.', 'yyyy......yyyy',
    'yyy........yyy', 'YYYY......YYYY', '.YYYYYYYYYYYY.', '...YYYYYYYY...',
  ]),
  summer_sandcastle: sprite(0.5, 12.5, { t: '#fcd34d', T: '#d97706', d: '#92400e', f: '#ef4444' }, [
    '.f.......f..', '.ff......ff.', '.t........t.', 'ttt......ttt', 'ttt.tttt.ttt', 'tttttttttttt',
    'tttttddttttt', 'ttttddddtttt', 'ttttddddtttt', 'TTTTTTTTTTTT',
  ]),
  summer_sunflower: sprite(0.5, 6, { y: '#facc15', b: '#78350f', B: '#451a03', g: '#15803d', l: '#22c55e' }, [
    '...yyyy...', '.yyyyyyyy.', 'yyybbbbyyy', 'yybbBBbbyy', 'yybBbbBbyy', 'yybbBBbbyy', 'yyybbbbyyy', '.yyyyyyyy.',
    '...yyyy...', '....gg....', '..llgg....', '.lllgg....', '....gg.ll.', '....ggllll', '....gg....', '....gg....',
    '....gg....', '....gg....', '....gg....', '....gg....', '....gg....', '....gg....', '....gg....', '....gg....',
  ]),
  summer_sand_beach: [
    ...groundBand(['#fde68a', '#fcd34d', '#fde68a', '#fbbf24', '#f59e0b']),
    ...sprite(3, 18, { s: '#fb7185' }, ['.s.', 'sss', 's.s']),
    ...sprite(19, 18.5, { w: '#fff7ed', p: '#fdba74' }, ['ww', 'pw']),
  ],
  summer_sun: [
    ...disc(3, 1, 2.2, (x, y, d) => (d > 1.7 ? '#f59e0b' : '#fde047')),
    ...[[3, -2.5], [3, 4], [-0.5, 1], [6, 1], [0.5, -1.5], [5.5, -1.5], [0.5, 3.5], [5.5, 3.5]].map(([x, y]) => [x, y, '#fbbf24', 0.5]),
  ],
  summer_fireflies: scatter(12, 29, [0.5, 0, 23, 15], (x, y) => [
    [x, y, '#facc15', 0.5], [x - 0.5, y, '#fef08a', 0.5], [x + 0.5, y, '#fef08a', 0.5], [x, y - 0.5, '#fef08a', 0.5], [x, y + 0.5, '#a3e635', 0.5],
  ]),

  // 🍁 가을
  autumn_acorn_hat: sprite(8.5, 1.5, { s: '#78350f', c: '#a16207', C: '#854d0e', b: '#713f12' }, [
    '......ss......', '......ss......', '..cccccccccc..', '.cCcCcCcCcCcc.', 'cCcCcCcCcCcCcc', 'cccccccccccccc', '.bbbbbbbbbbbb.',
  ]),
  autumn_sweet_potato: sprite(15, 11, { w: '#e5e7eb', p: '#86198f', P: '#a21caf', Y: '#fbbf24' }, [
    '..w...w.....', '.w...w......', '..pppPPYYY..', '.ppppPPYYYY.', 'ppppppPYYYY.', '.pppppPYYY..', '..pppp......',
  ]),
  autumn_ginkgo_bundle: sprite(15, 9.5, { y: '#facc15', Y: '#eab308', h: '#a16207' }, [
    '..yy..YY..', '.yyyy.YYYY', 'yyyyyyYYY.', '.yyyy.YYY.', '..y..yy...', '...yyyy...', '..yyyyyy..', '...hhh....',
    '....h.h...', '....h..h..', '...h......',
  ]),
  autumn_book: sprite(15, 11, { b: '#b91c1c', y: '#facc15', p: '#fef3c7' }, [
    'bbbbbbbbb.', 'bbbbybbbbp', 'bbbbybbbbp', 'bbyyyyybbp', 'bbbbybbbbp', 'bbbbybbbbp', 'bbbbbbbbbp', '.pppppppp.',
  ]),
  autumn_scarecrow: sprite(0, 7, { h: '#ca8a04', f: '#fde68a', k: '#18181b', m: '#ef4444', o: '#2563eb', P: '#f97316', s: '#facc15', t: '#78350f' }, [
    '...hhhhhh...', '..hhhhhhhh..', 'hhhhhhhhhhhh', '...ffffff...', '...fkffkf...', '...ffmmff...', '....ffff....',
    'ssssoooossss', 's..oooooo..s', '...oooooo...', '...oPPPPo...', '....oooo....',
    '.....tt.....', '.....tt.....', '.....tt.....', '.....tt.....', '.....tt.....', '.....tt.....', '.....tt.....',
    '.....tt.....', '.....tt.....', '.....tt.....',
  ]),
  autumn_squirrel: sprite(0.5, 13, { e: '#92400e', b: '#b45309', k: '#18181b', n: '#451a03', w: '#fde68a', T: '#d97706' }, [
    '....ee......', '...bbbb.TTT.', '..bkbbb.TTTT', '..bbbbbTTTTT', '.nbbbb.TTTTT', '..bbbbbTTTT.', '..bwwbbTTT..',
    '..bwwbbTT...', '..bbbbbbT...', '..bb..bb....',
  ]),
  autumn_ginkgo_carpet: [
    ...groundBand(['#a16207', '#854d0e'], 19, 20),
    ...scatter(16, 5, [0.5, 17, 22.5, 19], (x, y, i) => sprite(x, y, { y: i % 2 ? '#facc15' : '#eab308' }, ['y.y', 'yyy', '.y.'])),
  ],
  autumn_full_moon: [
    ...disc(3, 1, 2.6, (x, y, d) => (d > 2.1 ? '#fde68a' : '#fef9c3')),
    [2, 0, '#fde68a', 0.5], [3.5, 1.5, '#fde68a', 1], [2, 2.5, '#fde68a', 0.5],
  ],
  autumn_leaf_fall: scatter(18, 17, [0, -2, 23.5, 16], (x, y, i) => {
    const c = ['#dc2626', '#f97316', '#facc15'][i % 3];
    return [[x, y, c, 0.5], [x + 0.5, y, c, 0.5], [x, y + 0.5, c, 0.5]];
  }),

  // 🏫 학교 행사
  school_grad_cap: sprite(6.5, 1, { k: '#111827', K: '#1f2937', y: '#facc15' }, [
    '..........kk..........', '.......kkkkkkkk.......', '....kkkkkkkkkkkkkk....', 'kkkkkkkkkkkkkkkkkkkkkk',
    '....kkkkkkkkkkkkkk.y..', '.......kkkkkkkk....y..', '......KKKKKKKKKK...y..', '......KKKKKKKKKK..yyy.',
  ]),
  school_sports_flag: [
    ...line(17, 14, 17, 2.5, '#a16207'),
    [16.75, 2, '#facc15', 0.75],
    ...sprite(17.5, 2.5, { b: '#2563eb', w: '#ffffff' }, [
      'bbbbbbbbbb', 'bbbbwbbbbb', 'bbbwwwbbbb', 'bwwwwwwwbb', 'bbwwwwwbbb', 'bbwbbbwbbb', 'bbbbbbbbbb',
    ]),
  ],
  school_camp_tent: sprite(0, 9, { A: '#16a34a', a: '#15803d', d: '#14532d', r: '#78350f', w: '#ffffff', c: '#ef4444', g: '#a3e635' }, [
    '......rwwww...', '......rwcww...', '......rcccw...', '......rwcww...', '......A.......', '.....AAA......',
    '....AAaAA.....', '...AAAaaAA....', '..AAAAaaaAA...', '.AAAAAddaaAA..', 'AAAAAdddaaaAA.', 'AAAAddddaaaaAA',
    'AAAdddddaaaaaA', 'AAddddddaaaaaA', 'gggggggggggggg',
  ]),
  // 성경 완독 메달: 얼굴을 가리지 않도록 몸 오른쪽 아래 가장자리에 핀으로 단 작은 메달
  school_bible_medal: sprite(14.5, 11.5, { r: '#dc2626', b: '#2563eb', g: '#a16207', G: '#facc15', y: '#fef08a' }, [
    '.rbbr..', '.rbbr..', '..rb...', '.ggggg.', 'gGGGGGg', 'gGyyyGg', 'gGyyyGg', 'gGGGGGg', '.ggggg.',
  ]),
};
Object.assign(SEASON_PIXELS, MORE);
SEASON_LAYER.neck = 'layer-neck';
// 아이템별로 층을 바꿀 때: 메달은 손에 든 소품에 가리지 않도록 맨 위 층에 그린다
export const SEASON_ITEM_LAYER = { school_bible_medal: 'layer-banner' };

// ── 겨울 추가 아이템 ───────────────────────────────────────────────
Object.assign(SEASON_PIXELS, {
  // 방울 털 비니: 머리 윗부분을 덮는 둥근 털모자 + 골지 무늬 + 접힌 챙 + 방울
  winter_beanie: sprite(4.5, 0, { p: '#f8fafc', P: '#64748b', k: '#1e3a8a', r: '#2563eb', R: '#1e40af', w: '#e2e8f0', W: '#94a3b8' }, [
    '............PP..............',
    '...........PppP.............',
    '...........PppP.............',
    '............PP..............',
    '.........kkkrrkkk...........',
    '.......kkrrRrrRrrkk.........',
    '.....kkrrrRrrRrrRrrkk.......',
    '....krrRrrRrrRrrRrrRrrk.....',
    '...krrrRrrRrrRrrRrrRrrrk....',
    '..krrrrRrrRrrRrrRrrRrrrrk...',
    '..kwWwwWwwWwwWwwWwwWwwWwk...',
    '..kwWwwWwwWwwWwwWwwWwwWwk...',
    '..kwWwwWwwWwwWwwWwwWwwWwk...',
    '..kkkkkkkkkkkkkkkkkkkkkkk...',
  ]),
  winter_fish_bread: sprite(15, 10, { w: '#e5e7eb', p: '#fde68a', P: '#d6b56a', b: '#b45309', B: '#78350f' }, [
    '..w....w..', '.w....w...', 'pppppppppp', 'pPppppppPp', 'pbbbbbbbBp', 'pbBbbbbbbp', 'pbbbbbbbBp',
    'pppppppppp', 'pPppppppPp', 'pppppppppp',
  ]),
  winter_snowball: disc(17.5, 13.5, 2.2, (x, y, d) => (d > 1.7 ? '#bae6fd' : (x < 17 && y < 13 ? '#ffffff' : '#f0f9ff'))),
  winter_sled: sprite(0, 12.5, { r: '#dc2626', R: '#f87171', y: '#facc15', k: '#57534e' }, [
    'r.............', 'rr............', 'rrrrrrrrrrrrrr', 'rRRyRRRRyRRRRr', 'rrrrrrrrrrrrrr', '.k...k...k..k.', '.k...k...k..k.',
    'kkkkkkkkkkkkkk', '.............k',
  ], 0.6),
  winter_penguin: sprite(0.5, 11, { k: '#1f2937', w: '#ffffff', o: '#f97316', p: '#f9a8d4' }, [
    '...kkkk...', '..kkkkkk..', '..kwkkwk..', '..kwwwwk..', '..kwoowk..', '.kkwwwwkk.', 'kkkwwwwkkk',
    'kkpwwwwpkk', '.kkwwwwkk.', '.kkwwwwkk.', '..kwwwwk..', '..kkkkkk..', '..oo..oo..',
  ]),
  winter_wreath: [
    ...disc(3, 11.5, 2.6, (x, y, d) => (d < 1.3 ? null : ((Math.round(x * 2) + Math.round(y * 2)) % 5 === 0 ? '#dc2626' : (d > 2.1 ? '#15803d' : '#22c55e')))).filter((p) => p[2]),
    ...sprite(2, 13.5, { r: '#ef4444', R: '#b91c1c' }, ['rr..rr', 'rrRRrr', '..rr..', '.r..r.']),
  ],
  winter_ice_rink: [
    ...groundBand(['#e0f2fe', '#bae6fd', '#e0f2fe', '#7dd3fc', '#bae6fd']),
    ...line(3, 18.5, 7, 18, '#ffffff'), ...line(13, 19.5, 18, 18.5, '#ffffff'),
  ],
  winter_aurora: (() => {
    const px = [];
    const bands = [['#86efac', 0], ['#5eead4', 1], ['#a5b4fc', 2], ['#c4b5fd', 3]];
    for (let x = -0.5; x < 24; x += 0.5) {
      for (const [c, k] of bands) {
        const y = Math.round((1 + k * 1.2 + Math.sin(x * 0.45 + k) * 1.3) * 2) / 2;
        px.push([x, y, c, 0.5], [x, y + 0.5, c, 0.5]);
      }
    }
    return px;
  })(),
});
ICON_CROP.winter_ice_rink = [0, 8];
ICON_CROP.winter_aurora = [0, 10];

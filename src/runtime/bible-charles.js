// 새 사이트 전용: 성경읽기 화면에 "찰스" 양 캐릭터 육성 카드를 붙인다.
// Charles' Bible Starter Kit 의 1~5단계 캐릭터와 성장 규칙을 가져왔고, 새 데이터는 모으지 않는다.
// 단계는 이미 저장된 읽기 기록(bibleReading/<이름>/books 의 읽은 날짜)만으로 매번 계산한다.
//
// 성장 규칙(하루 단위, 첫 기록일부터 어제까지 차례로 적용):
//   0장 → 한 단계 내려감(최하 1단계)
//   1~2장 → 그대로(5단계였다면 4단계로)
//   3~4장 → 한 단계 올라감(4단계는 그대로, 5단계였다면 4단계로)
//   5장 이상 → 한 단계 올라감(최고 5단계)
import { onValue, ref } from './rtdb.js';
import { CHARLES_PIXELS } from './charles-data.js';

const STAGES = {
  1: { name: '배고픈 찰스', desc: '말씀이 고픈 아기 찰스',
    talk: ['음메에~ 배고파요! 말씀 풀을 먹고 쑥쑥 자라고 싶어요 🐑', '오늘 성경 한 장 읽어 주면 힘이 번쩍 날 것 같아요! ✨'] },
  2: { name: '풀 먹는 찰스', desc: '말씀을 냠냠 먹는 찰스',
    talk: ['우물우물~ 말씀이 꿀보다 달콤해요! 🌿', '꾸준히 읽어 줘서 고마워요! 털이 포동포동 차오르고 있어요 🐑'] },
  3: { name: '행복한 찰스', desc: '기쁨이 가득한 찰스',
    talk: ['오늘도 싱글벙글 웃는 날~ 🌸', '함께 걷는 말씀의 길, 찰스는 너무 행복해요! 💕'] },
  4: { name: '풍성한 찰스', desc: '말씀으로 복슬복슬해진 찰스',
    talk: ['복슬복슬~ 말씀이 몸도 마음도 따뜻하게 감싸 줘요! ☁️', '어떤 날이 와도 말씀의 방패로 이겨 낼 수 있어요! 🛡️'] },
  5: { name: '성령충만 찰스', desc: '은혜가 넘치는 찰스',
    talk: ['할렐루야! 말씀의 면류관을 쓴 찰스예요! 👑', '끝까지 달려 준 친구가 정말 자랑스러워요! 🕊️'] },
};

// 원래 화면이 읽은 날짜를 저장하는 방식과 같게(toISOString 날짜) 맞춘다
const dayStr = (d) => d.toISOString().split('T')[0];
const addDays = (s, n) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return dayStr(d); };

export function dailyCounts(books) {
  const counts = {};
  const each = (v, fn) => (Array.isArray(v) ? v.forEach(fn) : Object.values(v ?? {}).forEach(fn));
  each(books, (chapters) => each(chapters, (date) => {
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) counts[date] = (counts[date] || 0) + 1;
  }));
  return counts;
}

export function stageFrom(counts, today = dayStr(new Date())) {
  const dates = Object.keys(counts).filter((d) => counts[d] > 0).sort();
  if (!dates.length) return 1;
  let stage = 1;
  const yesterday = addDays(today, -1);
  for (let d = dates[0]; d <= yesterday; d = addDays(d, 1)) {
    const n = counts[d] || 0;
    if (n === 0) stage = Math.max(1, stage - 1);
    else if (n <= 2) { if (stage === 5) stage = 4; }
    else if (n <= 4) { if (stage === 5) stage = 4; else if (stage < 4) stage += 1; }
    else stage = Math.min(5, stage + 1);
  }
  return stage;
}

function forecast(stage, todayRead) {
  if (todayRead === 0) return { cls: 'text-red-600', text: stage > 1 ? '오늘 1장도 읽지 않으면 내일 찰스가 한 단계 내려가요 🥺' : '오늘 3장을 읽으면 내일 찰스가 한 단계 자라요 🌱' };
  if (stage === 5) return todayRead >= 5
    ? { cls: 'text-green-700', text: '완벽해요! 내일도 최고 5단계가 유지돼요 👑' }
    : { cls: 'text-red-600', text: `5단계를 지키려면 오늘 ${5 - todayRead}장 더 읽어야 해요 🌿` };
  if (stage === 4) return todayRead >= 5
    ? { cls: 'text-green-700', text: '대단해요! 내일 최고 5단계로 올라가요 👑' }
    : { cls: 'text-gray-700', text: `4단계가 유지돼요. 오늘 ${5 - todayRead}장 더 읽으면 5단계로 올라가요 👑` };
  return todayRead >= 3
    ? { cls: 'text-green-700', text: `내일 ${stage + 1}단계로 자라요! 🎉` }
    : { cls: 'text-gray-700', text: `${3 - todayRead}장 더 읽으면 내일 ${stage + 1}단계로 자라요 🌱` };
}

const SVG = 'http://www.w3.org/2000/svg';
function sheepSvg(stage) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '2 1 20 19');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('class', 'w-28 h-28 shrink-0');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${stage}단계 찰스`);
  for (const [x, y, c] of CHARLES_PIXELS[stage] ?? []) {
    const r = document.createElementNS(SVG, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y);
    r.setAttribute('width', 1); r.setAttribute('height', 1);
    r.setAttribute('fill', c);
    svg.append(r);
  }
  return svg;
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

export function setupBibleCharles() {
  const dash = document.getElementById('bibleDashboard');
  const welcome = document.getElementById('bibleWelcome');
  const anchor = document.getElementById('bibleProgressCard');
  if (!dash || !welcome || !anchor) return;

  const card = el('div', 'mb-5 p-4 bg-green-50 border-2 border-green-300 rounded-xl flex flex-wrap sm:flex-nowrap items-center gap-4');
  card.id = 'hannahCharlesCard';
  anchor.before(card);

  let user = null;
  let unsubscribe = null;
  let books = null;

  function render() {
    const counts = dailyCounts(books);
    const today = dayStr(new Date());
    const stage = stageFrom(counts, today);
    const info = STAGES[stage];
    const todayRead = counts[today] || 0;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const f = forecast(stage, todayRead);

    const text = el('div', 'flex-1 min-w-0 space-y-1');
    const title = el('div', 'flex flex-wrap items-baseline gap-2');
    title.append(el('span', 'text-lg font-bold text-green-900', info.name), el('span', 'text-xs font-bold text-white bg-green-600 rounded px-2 py-0.5', `${stage}단계`));
    const bubble = el('div', 'text-sm bg-white border border-green-200 rounded-lg px-3 py-2 text-gray-800', info.talk[Math.floor(Math.random() * info.talk.length)]);
    const stats = el('div', 'text-sm text-gray-600', `오늘 읽은 장: ${todayRead}장 · 지금까지 ${total}장`);
    const tip = el('div', `text-sm font-medium ${f.cls}`, f.text);
    text.append(title, bubble, stats, tip);
    card.replaceChildren(sheepSvg(stage), text);
  }

  function follow() {
    const visible = !dash.classList.contains('hidden');
    const m = visible ? welcome.textContent.match(/^(.+?)님의 성경읽기/) : null;
    const next = m ? m[1].replace(/^\d/, '') : null; // 원래 화면과 같은 키(학년 숫자 뺀 이름)
    if (next === user) return;
    user = next;
    unsubscribe?.();
    unsubscribe = null;
    if (!user) return;
    books = null;
    render();
    unsubscribe = onValue(ref(null, `bibleReading/${user}/books`), (snap) => { books = snap.val(); render(); });
  }

  new MutationObserver(follow).observe(dash, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(follow).observe(welcome, { childList: true, characterData: true, subtree: true });
  follow();
}

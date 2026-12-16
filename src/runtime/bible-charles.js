// 새 사이트 전용: 성경읽기 화면에 "찰스" 양 캐릭터 육성 카드를 붙인다.
// Charles' Bible Starter Kit 의 1~5단계 캐릭터와 성장 규칙을 가져왔고, 새 데이터는 모으지 않는다.
// 단계는 이미 저장된 읽기 기록(bibleReading/<이름>/books 의 읽은 날짜)만으로 매번 계산한다.
//
// 성장 규칙(하루 단위, 첫 기록일부터 어제까지 차례로 적용):
//   0장 → 한 단계 내려감(최하 1단계)
//   1~2장 → 그대로(5단계였다면 4단계로)
//   3~4장 → 한 단계 올라감(4단계는 그대로, 5단계였다면 4단계로)
//   5장 이상 → 한 단계 올라감(최고 5단계)
import { onValue, ref, set } from './rtdb.js';
import { renderSimplePixelGrid, getAccessoryIconSvg } from './charles/charles-pixel.js';
import { SHOP } from './charles/shop-items.js';
import { SEASON_PIXELS, SEASON_LAYER, SEASON_ITEM_LAYER, seasonRects, seasonIconSvg } from './charles/season-items.js';

// 달란트(자동 계산, 저장하지 않음):
//   1장 이상 읽은 날 하루마다 1 · 연속으로 읽은 날이 3일째·6일째…마다 1 · 7일째·14일째…마다 2 · 한 권을 다 읽을 때마다 1
// 쓴 달란트 = 산 아이템 값의 합. 산 아이템과 입은 아이템만 bibleReading/<이름>/charles 에 저장한다.
const BOOK_CHAPTERS = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,
  28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
// 새 출발: 이 날짜부터 읽은 기록만 달란트·찰스 단계에 센다(그 전 기록은 성경읽기 현황에만 남음).
// 관리자 확인용 테스트 학생("테스트")은 날짜와 상관없이 모두 센다.
export const START = '2027-03-01';
const ITEMS = Object.fromEntries(SHOP.flatMap((g) => g.items.map((i) => [i.id, i])));
const TREE = { stage: 5, topper: 'star', garland: 'warm', pot: 'gifts',
  slots: ['red_ball', 'gold_ball', 'candy_cane', 'sock', 'gold_bell', 'gingerbread', 'red_ball', 'mini_charles'] };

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

export function talentsFrom(books, counts, start = '') {
  const days = Object.keys(counts).filter((d) => counts[d] > 0).sort();
  let perDay = days.length, streak = 0, streakBonus = 0, prev = null;
  for (const d of days) {
    streak = prev && addDays(prev, 1) === d ? streak + 1 : 1;
    if (streak % 3 === 0) streakBonus += 1;
    if (streak % 7 === 0) streakBonus += 2;
    prev = d;
  }
  let bookBonus = 0;
  const vals = (v) => (Array.isArray(v) ? v : Object.values(v ?? {}));
  const entries = Array.isArray(books) ? books.map((v, i) => [i, v]) : Object.entries(books ?? {});
  for (const [idx, chapters] of entries) {
    const need = BOOK_CHAPTERS[Number(idx)];
    const dates = vals(chapters).filter(Boolean);
    if (!need || dates.length < need) continue;
    // 시작일 이후에 마지막 장을 읽어 끝낸 권만 센다
    const last = dates.filter((x) => typeof x === 'string').sort().pop() ?? '';
    if (last >= start) bookBonus += 1;
  }
  return { perDay, streakBonus, bookBonus, total: perDay + streakBonus + bookBonus };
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

function svgFrom(markup, cls) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  const svg = t.content.querySelector('svg');
  if (svg) svg.setAttribute('class', cls);
  return svg ?? document.createElement('span');
}
function sheep(stage, eq) {
  const equipped = { ...eq };
  if (equipped.back === 'back_my_christmas_tree') equipped._treeConfig = TREE;
  return svgFrom(charlesMarkup(stage, equipped), 'w-36 h-auto shrink-0');
}
// 킷 그림에 새 계절 아이템을 같은 층(<g class="layer-…">)에 끼워 넣는다
function charlesMarkup(stage, equipped) {
  let markup = renderSimplePixelGrid(stage, 9, 'charles-static', equipped);
  for (const [slot, id] of Object.entries(equipped)) {
    const layer = SEASON_ITEM_LAYER[id] || SEASON_LAYER[slot];
    if (!SEASON_PIXELS[id] || !layer) continue;
    markup = markup.replace(new RegExp(`(<g class="${layer}"[^>]*>)`), `$1${seasonRects(id, 9)}`);
  }
  return markup;
}
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

// 응원 규칙(한국 날짜 기준): 하루에 한 번만, 같은 친구에게는 한 번만, 받는 사람은 누가 보냈는지 모른다.
//  · 받는 쪽: bibleReading/<받는 사람>/cheers/<날짜>/<무작위 키> = 시각  (보낸 사람 정보 없음)
//  · 보낸 쪽: bibleReading/<보낸 사람>/cheered/<받은 사람> = 날짜     (오늘 보냈는지·이미 응원한 친구인지 확인용)
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const CHEER_KEEP_DAYS = 7;
// 학기마다 "이미 응원한 친구" 기록을 새로 시작한다: 1학기 3월 1일, 2학기 9월 1일부터.
export function termStart(day = kstDay()) {
  const [y, m] = day.split('-').map(Number);
  if (m >= 9) return `${y}-09-01`;
  if (m >= 3) return `${y}-03-01`;
  return `${y - 1}-09-01`;
}

function equippedFrom(v) {
  const inv = (Array.isArray(v?.inv) ? v.inv : Object.values(v?.inv ?? {})).filter((id) => ITEMS[id]);
  const eq = Object.fromEntries(Object.entries(v?.eq ?? {}).filter(([slot, id]) => ITEMS[id]?.slot === slot && inv.includes(id)));
  return { inv, eq };
}

// 계절 상점: 봄(2·3·4월)·여름(5·6·7월)·가을(8·9·10월)·겨울(11·12·1월)에만 열린다.
// 각 계절 아이템은 둘로 나눠(목록에서 번갈아) 짝수 해에 한쪽, 홀수 해에 다른 쪽을 판다 → 2년마다 새 물건.
// 겨울의 1월은 그 전 해 겨울로 센다. 이미 산 아이템은 언제든 옷장에서 입고 벗을 수 있다.
const SEASONS = { '🌸 봄': [2, 3, 4], '☀️ 여름': [5, 6, 7], '🍁 가을': [8, 9, 10], '❄️ 겨울': [11, 12, 1] };
export function seasonState(group, day = kstDay()) {
  const months = SEASONS[group];
  if (!months) return { always: true };
  const [y, m] = day.split('-').map(Number);
  const open = months.includes(m);
  const seasonYear = m === 1 ? y - 1 : y;
  return { always: false, open, months, parity: seasonYear % 2 };
}
// 졸업 학사모: 졸업 학년(9학년)이 11월부터, 성경 완독 메달을 받은 뒤에만 살 수 있다
export const GRADUATING_GRADE = '9';
const onSaleThisYear = (index, parity) => index % 2 === parity; // 짝수 해: 0·2·4…번째, 홀수 해: 1·3·5…번째

export function setupBibleCharles() {
  const dash = document.getElementById('bibleDashboard');
  const welcome = document.getElementById('bibleWelcome');
  const anchor = document.getElementById('bibleProgressCard');
  if (!dash || !welcome || !anchor) return;

  const card = el('div', 'mb-5 p-4 bg-green-50 border-2 border-green-300 rounded-xl');
  card.id = 'hannahCharlesCard';
  anchor.before(card);
  const classBox = el('div', 'mb-4 p-3 bg-violet-50 border-2 border-violet-300 rounded-xl');
  classBox.id = 'hannahClassBox';
  card.before(classBox);
  let roster = [];
  let allReading = {};
  let openGroup = null;
  let mainRoster = [];
  let bibleOnly = [];
  const mergeRoster = () => { roster = [...mainRoster, ...bibleOnly]; renderClass(); };
  onValue(ref(null, 'rosterTueThu'), (snap) => { mainRoster = Object.values(snap.val() ?? {}).filter(Boolean); mergeRoster(); });
  // 9학년(성경읽기 전용) 명단: 관리자가 새 학년도 명단을 올릴 때 만들어진다(이름만)
  onValue(ref(null, 'hannahSettings/bibleOnlyRoster'), (snap) => { bibleOnly = Object.values(snap.val() ?? {}).filter(Boolean); mergeRoster(); });
  onValue(ref(null, 'bibleReading'), (snap) => { allReading = snap.val() ?? {}; if (openGroup) renderClass(); });

  const groupOf = (st) => (['6', GRADUATING_GRADE].includes(String(st.grade)) ? `${st.grade}학년` : `${st.grade}-${st.class || '?'}`);
  function groups() {
    const keys = [...new Set(roster.map(groupOf))];
    return keys.sort((a, b) => a.localeCompare(b, 'ko', { numeric: true }));
  }
  function stageOf(key) {
    const books = allReading[key]?.books;
    const counts = Object.fromEntries(Object.entries(dailyCounts(books)).filter(([d]) => d >= (key === '테스트' ? '' : START)));
    return stageFrom(counts);
  }
  const myCheered = () => {
    const from = termStart();
    return Object.fromEntries(Object.entries(allReading[user]?.cheered ?? {}).filter(([, d]) => typeof d === 'string' && d >= from));
  };
  const cheeredToday = () => Object.values(myCheered()).includes(kstDay());
  async function cheer(target, label) {
    if (cheeredToday()) { alert('응원은 하루에 한 번만 보낼 수 있어요. 내일 또 응원해 주세요! 🐑'); return; }
    if (myCheered()[target]) { alert('이미 응원한 친구예요. 다른 친구도 응원해 주세요! 🌿'); return; }
    if (!confirm(`${label}에게 오늘의 응원을 보낼까요? (하루에 한 번, 같은 친구에게는 한 번만 보낼 수 있어요)`)) return;
    const day = kstDay();
    const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    try {
      await set(ref(null, `bibleReading/${user}/cheered/${target}`), day);
      await set(ref(null, `bibleReading/${target}/cheers/${day}/${id}`), Date.now());
      flash(`${label}에게 응원과 풀을 보냈어요! 누가 보냈는지는 비밀이에요 🤫🌿`);
    } catch { alert('응원을 보내지 못했습니다. 잠시 뒤 다시 해 주세요.'); }
  }
  let flashText = '';
  function flash(text) { flashText = text; renderClass(); setTimeout(() => { if (flashText === text) { flashText = ''; renderClass(); } }, 2500); }

  function renderClass() {
    if (!user) { classBox.replaceChildren(); return; }
    const head = el('div', 'flex flex-wrap items-center gap-2');
    head.append(el('span', 'text-sm font-bold text-violet-900 mr-1', '🐑 친구 응원하기 (전교생)'));
    for (const g of groups()) {
      const b = el('button', `px-3 py-1 text-sm font-bold rounded-full border ${openGroup === g ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50'}`, g);
      b.type = 'button';
      b.addEventListener('click', () => { openGroup = openGroup === g ? null : g; renderClass(); });
      head.append(b);
    }
    if (openGroup) {
      const fold = el('button', 'px-3 py-1 text-sm font-bold rounded-full border bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200', '▲ 접기');
      fold.type = 'button';
      fold.addEventListener('click', () => { openGroup = null; renderClass(); });
      head.append(fold);
    }
    const parts = [head];
    // 지난 학기 응원 기록은 본인이 볼 때 정리
    const from = termStart();
    for (const [k, d] of Object.entries(allReading[user]?.cheered ?? {})) {
      if (!(typeof d === 'string' && d >= from)) set(ref(null, `bibleReading/${user}/cheered/${k}`), null).catch(() => {});
    }
    if (flashText) parts.push(el('div', 'mt-2 text-sm font-bold text-green-700', flashText));
    else if (openGroup) parts.push(el('div', 'mt-2 text-xs text-gray-500', cheeredToday()
      ? '오늘 응원을 이미 보냈어요. 내일 또 다른 친구를 응원할 수 있어요 🐑'
      : '어느 반 친구든 하루에 한 명에게 응원을 보낼 수 있어요. 같은 친구에게는 한 학기에 한 번만, 누가 보냈는지는 비밀이고 받은 횟수는 그 친구만 볼 수 있어요.'));
    if (openGroup) {
      const members = roster.filter((st) => groupOf(st) === openGroup)
        .sort((a, b) => Number(a.number) - Number(b.number));
      const grid = el('div', 'mt-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2');
      for (const st of members) {
        const key = String(st.name);
        const label = `${st.grade}${st.name}`;
        const isMe = key === user;
        const cellCls = isMe ? 'border-green-400 bg-green-50' : 'border-gray-200 bg-white';
        const cell = el('div', `flex flex-col items-center gap-1 p-2 rounded-lg border ${cellCls}`);
        const eq = equippedFrom(allReading[key]?.charles).eq;
        const svgEq = { ...eq };
        if (svgEq.back === 'back_my_christmas_tree') svgEq._treeConfig = TREE;
        cell.append(svgFrom(charlesMarkup(stageOf(key), svgEq), 'w-16 h-auto'));
        cell.append(el('div', 'text-xs font-bold text-gray-800 text-center break-words', isMe ? `${st.name} (나)` : st.name));
        if (!isMe) {
          const done = !!myCheered()[key];
          const wait = !done && cheeredToday();
          const b = el('button', `px-2 py-0.5 text-xs font-bold rounded-full ${done || wait ? 'bg-gray-100 text-gray-500' : 'bg-green-600 text-white hover:bg-green-700'}`, done ? '응원함 ✓' : wait ? '내일 가능' : '응원 🌿');
          b.type = 'button';
          b.disabled = done || wait;
          b.addEventListener('click', () => cheer(key, label));
          cell.append(b);
        }
        grid.append(cell);
      }
      if (!members.length) grid.append(el('div', 'col-span-3 text-sm text-gray-500', '명단이 없습니다.'));
      parts.push(grid);
    }
    classBox.replaceChildren(...parts);
  }

  let user = null;
  let unsubs = [];
  let books = null;
  let mine = { inv: [], eq: {}, cheers: {} };
  let shopOpen = false;
  let trying = {}; // 입어보기(저장하지 않음): { 자리: 아이템 id }
  let seenCheerAt = 0;
  const seenKey = () => `cheerSeen:${user}`;
  function markSeen(t) {
    // 다음에 다시 열 때는 "오늘 받은 응원"으로만 보이도록 본 시각을 기억(브라우저 저장소, hannah: 접두어)
    try { globalThis.hannahStorage?.local.setItem(seenKey(), String(t)); } catch { /* 무시 */ }
  }
  let talk = 0;

  const spent = () => mine.inv.reduce((sum, id) => sum + (ITEMS[id]?.price ?? 0), 0);

  async function save(next) {
    const before = mine;
    mine = { ...mine, ...next };
    render();
    try {
      await set(ref(null, `bibleReading/${user}/charles`), { inv: next.inv, eq: next.eq });
    } catch (e) {
      mine = before;
      render();
      alert('저장하지 못했습니다. 잠시 뒤 다시 해 주세요.');
    }
  }

  function buy(item, balance) {
    if (mine.inv.includes(item.id)) return;
    if (balance < item.price) { alert(`달란트가 ${item.price - balance}개 부족해요. 말씀을 더 읽고 다시 와 주세요! 📖`); return; }
    if (!confirm(`${item.name}을(를) ${item.price}달란트에 살까요?`)) return;
    if (trying[item.slot]) { trying = { ...trying }; delete trying[item.slot]; }
    save({ inv: [...mine.inv, item.id], eq: { ...mine.eq, [item.slot]: item.id } });
  }
  function toggleWear(item) {
    const eq = { ...mine.eq };
    if (eq[item.slot] === item.id) delete eq[item.slot]; else eq[item.slot] = item.id;
    save({ inv: mine.inv, eq });
  }

  function shopPanel(balance, earnedMedal) {
    const box = el('div', 'mt-4 pt-4 border-t border-green-200 space-y-4');
    box.append(el('p', 'text-xs text-gray-600',
      '달란트 받는 법(2027년 3월 1일부터 읽은 기록): 1장 이상 읽은 날마다 1 · 연속으로 읽어 3일째가 될 때마다 1 · 7일째가 될 때마다 2 · 한 권을 다 읽을 때마다 1'));
    const isTester = user === '테스트';
    for (const g of SHOP) {
      const st = seasonState(g.group);
      const sec = el('div');
      const head = el('div', 'flex flex-wrap items-baseline gap-2 mb-2');
      head.append(el('h4', 'text-sm font-bold text-green-900', g.group));
      if (!st.always) {
        const when = `${st.months.join('·')}월`;
        head.append(el('span', `text-xs ${st.open ? 'text-green-700' : 'text-gray-500'}`, st.open
          ? `지금 판매 중 · ${when}에만 열려요${isTester ? ' (관리자 안내: 짝수·홀수 해마다 다른 절반이 나와요)' : ''}`
          : `${when}에 열려요${isTester ? ' · 테스트 계정이라 모두 보여요' : ''}`));
      }
      sec.append(head);
      const grid = el('div', 'grid grid-cols-2 sm:grid-cols-3 gap-2');
      let shown = 0;
      for (const [index, item] of g.items.entries()) {
        const owned = mine.inv.includes(item.id);
        const onSale = st.always || (st.open && onSaleThisYear(index, st.parity));
        // 판매 중이 아니면 이미 산 것만 옷장으로 보여 준다(테스트 계정은 모두)
        if (!onSale && !owned && !isTester) continue;
        shown += 1;
        const worn = mine.eq[item.slot] === item.id;
        const cell = el('div', `flex items-center gap-2 p-2 rounded-lg border ${worn ? 'border-green-500 bg-green-100' : 'border-gray-200 bg-white'}`);
        cell.title = item.desc ?? '';
        const icon = el('div', 'w-12 h-12 shrink-0 flex items-center justify-center bg-gray-50 rounded');
        icon.append(svgFrom(seasonIconSvg(item.id) || getAccessoryIconSvg(item.id) || '', 'w-10 h-10'));
        const info = el('div', 'min-w-0 flex-1');
        info.append(el('div', 'text-xs font-bold text-gray-800 break-words', item.name));
        const btn = el('button', 'mt-1 px-2 py-0.5 text-xs font-bold rounded');
        btn.type = 'button';
        if (!owned && item.reward === 'graduation') {
          const grade = (welcome.textContent.match(/^(\d)/) || [])[1];
          const month = Number(kstDay().slice(5, 7));
          const ready = (grade === GRADUATING_GRADE && month >= 11 && mine.inv.includes('school_bible_medal')) || isTester;
          if (!ready) {
            btn.textContent = '🔒 9학년 11월부터 · 완독 메달 필요';
            btn.className += ' bg-gray-200 text-gray-500';
            btn.disabled = true;
          } else {
            btn.textContent = `🪙 ${item.price}`;
            btn.className += balance >= item.price ? ' bg-yellow-400 text-yellow-900 hover:bg-yellow-300' : ' bg-gray-200 text-gray-500';
            btn.addEventListener('click', () => buy(item, balance));
          }
        } else if (!owned && item.reward === 'bible') {
          // 성경 완독 메달: 사는 것이 아니라 66권을 다 읽으면(새 출발 날짜 이후) 받는다
          btn.textContent = earnedMedal ? '🎉 받기' : '🔒 66권 완독하면';
          btn.className += earnedMedal ? ' bg-yellow-400 text-yellow-900 hover:bg-yellow-300' : ' bg-gray-200 text-gray-500';
          btn.disabled = !earnedMedal;
          btn.addEventListener('click', () => save({ inv: [...mine.inv, item.id], eq: { ...mine.eq, [item.slot]: item.id } }));
        } else if (!owned) {
          btn.textContent = `🪙 ${item.price}`;
          btn.className += balance >= item.price ? ' bg-yellow-400 text-yellow-900 hover:bg-yellow-300' : ' bg-gray-200 text-gray-500';
          btn.addEventListener('click', () => buy(item, balance));
        } else {
          btn.textContent = worn ? '벗기' : '입기';
          btn.className += worn ? ' bg-white text-green-700 border border-green-400' : ' bg-green-600 text-white hover:bg-green-700';
          btn.addEventListener('click', () => toggleWear(item));
        }
        const row = el('div', 'flex flex-wrap items-center gap-1');
        row.append(btn);
        if (!worn) {
          const on = trying[item.slot] === item.id;
          const tryBtn = el('button', `mt-1 px-2 py-0.5 text-xs font-bold rounded ${on ? 'bg-purple-600 text-white' : 'bg-purple-100 text-purple-700 hover:bg-purple-200'}`, on ? '입어보는 중' : '👀 입어보기');
          tryBtn.type = 'button';
          tryBtn.addEventListener('click', () => {
            trying = { ...trying };
            if (on) delete trying[item.slot]; else trying[item.slot] = item.id;
            render();
          });
          row.append(tryBtn);
        }
        info.append(row);
        cell.append(icon, info);
        grid.append(cell);
      }
      if (shown) sec.append(grid);
      else sec.append(el('p', 'text-xs text-gray-500', '지금은 문이 닫혀 있어요. 계절이 오면 새 아이템이 나와요 🐑'));
      box.append(sec);
    }
    return box;
  }

  function render() {
    if (!user) { card.replaceChildren(); return; }
    const allCounts = dailyCounts(books);
    const start = user === '테스트' ? '' : START;
    const counts = Object.fromEntries(Object.entries(allCounts).filter(([d]) => d >= start));
    const today = dayStr(new Date());
    const stage = stageFrom(counts, today);
    const info = STAGES[stage];
    const todayRead = allCounts[today] || 0;
    const total = Object.values(allCounts).reduce((a, b) => a + b, 0);
    const f = forecast(stage, todayRead);
    const t = talentsFrom(books, counts, start);
    const balance = t.total - spent();

    // 상점을 열면 찰스가 화면 위에 붙어 있어 입어보기를 바로 볼 수 있다
    const top = el('div', `flex flex-wrap sm:flex-nowrap items-center gap-4 ${shopOpen ? 'sticky top-0 z-10 bg-green-50 py-2' : ''}`);
    const text = el('div', 'flex-1 min-w-0 space-y-1');
    const title = el('div', 'flex flex-wrap items-baseline gap-2');
    title.append(el('span', 'text-lg font-bold text-green-900', info.name), el('span', 'text-xs font-bold text-white bg-green-600 rounded px-2 py-0.5', `${stage}단계`));
    const bubble = el('div', 'text-sm bg-white border border-green-200 rounded-lg px-3 py-2 text-gray-800', info.talk[talk % info.talk.length]);
    const stats = el('div', 'text-sm text-gray-600', `오늘 읽은 장: ${todayRead}장 · 지금까지 ${total}장`);
    const tip = el('div', `text-sm font-medium ${f.cls}`, f.text);
    const money = el('div', 'flex flex-wrap items-center gap-2 pt-1');
    money.append(el('span', 'text-sm font-bold text-yellow-800 bg-yellow-100 border border-yellow-300 rounded-full px-3 py-1', `🪙 ${balance} 달란트`));
    money.lastChild.title = `읽은 날 ${t.perDay} + 연속 보너스 ${t.streakBonus} + 완독 ${t.bookBonus} − 쓴 달란트 ${spent()}`;
    const shopBtn = el('button', 'text-sm font-bold px-3 py-1 rounded-full bg-purple-100 text-purple-700 border border-purple-300 hover:bg-purple-200', shopOpen ? '닫기' : '🛍️ 상점 · 옷장');
    shopBtn.type = 'button';
    shopBtn.addEventListener('click', () => { shopOpen = !shopOpen; trying = {}; render(); });
    money.append(shopBtn);
    text.append(title, bubble, stats, ...(today >= start ? [tip] : []), money);
    // 받은 응원(오늘)
    const cheersToday = Object.values(mine.cheers?.[kstDay()] ?? {}).map(Number).filter((t) => t > 0);
    if (cheersToday.length) {
      const fresh = cheersToday.filter((t) => t > seenCheerAt);
      const box = el('div', `text-sm rounded-lg px-3 py-2 ${fresh.length ? 'bg-yellow-100 border border-yellow-300 text-yellow-900 font-bold' : 'bg-white border border-green-200 text-gray-700'}`);
      box.textContent = fresh.length
        ? `띵동~ 누군가 응원과 함께 풀을 보냈어요! 🌿 (오늘 받은 응원 ${cheersToday.length}개)`
        : `💌 오늘 받은 응원 ${cheersToday.length}개`;
      text.append(box);
      if (fresh.length) markSeen(Math.max(...fresh));
    }
    if (today < start) text.append(el('div', 'text-xs text-gray-500', '🗓️ 2027년 3월 1일부터 읽은 기록으로 찰스가 자라고 달란트가 쌓여요. 그 전 기록은 성경읽기 현황에만 남아요.'));
    const tryingIds = Object.values(trying);
    if (tryingIds.length) {
      const note = el('div', 'flex flex-wrap items-center gap-2 text-sm font-bold text-purple-800 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1');
      note.append(el('span', null, `👀 입어보는 중: ${tryingIds.map((id) => ITEMS[id]?.name).join(', ')} (사지 않으면 저장되지 않아요)`));
      const back = el('button', 'px-2 py-0.5 text-xs rounded bg-white border border-purple-300 text-purple-700', '원래대로');
      back.type = 'button';
      back.addEventListener('click', () => { trying = {}; render(); });
      note.append(back);
      text.append(note);
    }
    top.append(sheep(stage, { ...mine.eq, ...trying }), text);
    card.replaceChildren(top);
    if (shopOpen) card.append(shopPanel(balance, t.bookBonus >= BOOK_CHAPTERS.length));
  }

  function follow() {
    const visible = !dash.classList.contains('hidden');
    const m = visible ? welcome.textContent.match(/^(.+?)님의 성경읽기/) : null;
    const next = m ? m[1].replace(/^\d/, '') : null; // 원래 화면과 같은 키(학년 숫자 뺀 이름)
    if (next === user) return;
    user = next;
    for (const u of unsubs) u();
    unsubs = [];
    books = null;
    mine = { inv: [], eq: {}, cheers: {} };
    shopOpen = false;
    trying = {};
    openGroup = null;
    try { seenCheerAt = Number(globalThis.hannahStorage?.local.getItem(seenKey()) || 0); } catch { seenCheerAt = 0; }
    renderClass();
    talk = Math.floor(Math.random() * 10);
    render();
    if (!user) return;
    unsubs.push(onValue(ref(null, `bibleReading/${user}/books`), (snap) => { books = snap.val(); render(); }));
    unsubs.push(onValue(ref(null, `bibleReading/${user}/charles`), (snap) => {
      mine = { ...mine, ...equippedFrom(snap.val()) };
      render();
    }));
    const me = user;
    unsubs.push(onValue(ref(null, `bibleReading/${user}/cheers`), (snap) => {
      const cheers = snap.val() ?? {};
      mine = { ...mine, cheers };
      render();
      // 오래된 응원은 받는 사람이 볼 때 정리(최근 7일만 남김)
      const oldest = kstDay(Date.now() - CHEER_KEEP_DAYS * 864e5);
      for (const d of Object.keys(cheers)) {
        if (d < oldest) set(ref(null, `bibleReading/${me}/cheers/${d}`), null).catch(() => {});
      }
    }));
  }

  new MutationObserver(follow).observe(dash, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(follow).observe(welcome, { childList: true, characterData: true, subtree: true });
  follow();
}

// 새 사이트 전용: 9학년(필리핀) 크롬북.
//  · 9학년은 저녁1교시·저녁2교시에 크롬북을 신청한다. 저장 칸은 6~8학년과 같은 purpose9·purpose10 을 쓰고
//    9학년 화면에서만 "저녁1교시·저녁2교시"로 보여 준다(관리·반납기간·비밀번호 기능을 그대로 쓰기 위해).
//  · 신청 가능 시간은 관리자 "시간 설정"의 9학년 칸(필리핀 시간, UTC+8)으로 따로 정한다 → hannahSettings.grade9Chromebook
//  · 9학년 명단은 hannahSettings.bibleOnlyRoster(새 학년도 명단을 올릴 때 8학년에서 옮겨진 학생)
//  · 관리자 "금일 신청 현황"에 주황색 "필리핀 크롬북" 탭을 더한다.
import { onValue, ref, set as rtdbSet } from './rtdb.js';

const DEFAULT_WINDOW = { start: '08:00', end: '23:35' };
const afterStart = (fn) => {
  if (document.readyState === 'complete') setTimeout(fn, 300);
  else window.addEventListener('load', () => setTimeout(fn, 300), { once: true });
};
let roster9 = [];
let window9 = { ...DEFAULT_WINDOW };

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const toMin = (hhmm) => { const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

// 필리핀 지금(UTC+8): 기기 시계가 어느 나라에 맞춰져 있어도 같다
// 이동수업 현지 시간대(UTC 기준 몇 시간). 관리자 시간 설정에서 고른다. 처음 값은 필리핀(UTC+8).
const DEFAULT_OFFSET = 8;
export function phNow(ms = Date.now(), offset = window9?.utcOffset ?? DEFAULT_OFFSET) {
  const d = new Date(ms + Number(offset) * 3600e3);
  return { minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), dateKey: d.toISOString().slice(0, 10), hhmm: d.toISOString().slice(11, 16) };
}
export function isOpenPh(start, end, ms) {
  const s = toMin(start), e = toMin(end);
  if (s === null || e === null) return false;
  const cur = phNow(ms).minutes;
  return s <= e ? cur >= s && cur < e : cur >= s || cur < e;
}
export const isGrade9Class = (classKey) => /^9(-|$)/.test(String(classKey ?? ''));

// 9학년 화면용 글자 바꾸기(9교시→저녁1교시, 10교시→저녁2교시)
export function relabelEvening(root) {
  if (!root) return;
  const swap = (t) => t.replace(/10교시/g, '저녁2교시').replace(/(^|[^0-9저녁])9교시/g, '$1저녁1교시');
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) if (/(^|[^0-9])(9|10)교시/.test(n.nodeValue)) n.nodeValue = swap(n.nodeValue);
  for (const inp of root.querySelectorAll('input[placeholder]')) {
    if (/(9|10)교시/.test(inp.placeholder) && !inp.placeholder.includes('저녁')) inp.placeholder = swap(inp.placeholder);
  }
}
function watchRelabel(root, when) {
  if (!root) return;
  const run = () => { if (when()) relabelEvening(root); };
  new MutationObserver(run).observe(root, { childList: true, subtree: true, characterData: true });
  run();
}

export const grade9Window = () => ({ ...window9, open: isOpenPh(window9.start, window9.end) });

export function setupPhChromebook() {
  window.__hannahExtraRoster = () => roster9;
  window.__hannahCbWindow = (classKey) => (isGrade9Class(classKey)
    ? { ...window9, open: isOpenPh(window9.start, window9.end) }
    : null);

  const listeners = [];
  onValue(ref(null, 'hannahSettings'), (snap) => {
    const v = snap.val() ?? {};
    roster9 = Object.values(v.bibleOnlyRoster ?? {}).filter(Boolean);
    window9 = { ...DEFAULT_WINDOW, ...(v.grade9Chromebook ?? {}) };
    for (const f of listeners) f();
  });

  // 관리자 크롬북 관리: 9-1·9-2반 버튼, 9학년 반을 고르면 "저녁1·저녁2교시"로 표시
  const btn82 = document.getElementById('cbClassBtn_8_2');
  if (btn82) {
    for (const cls of ['2', '1']) {
      const b = el('button', btn82.className, `9-${cls}반(이동수업)`);
      b.type = 'button';
      b.id = `cbClassBtn_9_${cls}`;
      b.addEventListener('click', () => window.selectChromebookClass?.('9', cls));
      btn82.after(b);
    }
    // 9학년 명단이 생기기 전(새 학년도 전)에는 9학년 반 버튼을 숨긴다. 9학년이 있는 반만 보인다.
    // (원래 코드가 반 버튼의 class 를 통째로 바꾸므로 hidden 속성으로 숨긴다)
    const sync9 = () => {
      for (const cls of ['1', '2']) {
        const b = document.getElementById(`cbClassBtn_9_${cls}`);
        if (b) b.hidden = !roster9.some((s) => String(s.class || '0') === cls);
      }
    };
    listeners.push(sync9);
    sync9();
  }
  const cbAdmin = document.getElementById('chromebookPanel');
  watchRelabel(cbAdmin, () => String(window.__hannahCbActive?.()?.grade) === '9');
  if (cbAdmin) new MutationObserver(() => {
    if (String(window.__hannahCbActive?.()?.grade) !== '9') return;
    for (const n of cbAdmin.querySelectorAll('div, p')) {
      if (n.children.length === 0 && n.textContent.includes('인원체크에서 명단을 업로드해주세요')) {
        n.textContent = '9학년 명단이 아직 없습니다. 새 학년도 명단을 올릴 때 8학년이 옮겨지거나, admin 메뉴의 "9학년 명단 직접 올리기"로 넣을 수 있어요.';
      }
    }
  }).observe(cbAdmin, { childList: true, subtree: true });

  setupTimeSettings(listeners);
  setupPhStatusTab(listeners);
}

// ── 시간 설정: 왼쪽 6·7·8학년 크롬북 / 강의실 9·10교시 / 강의실 저녁, 오른쪽 9학년 크롬북(현지 시간)
function setupTimeSettings(listeners) {
  const panel = document.getElementById('timeSettingsPanel');
  const grid = panel?.querySelector('.grid');
  if (!grid) return;
  const blocks = [...grid.children];
  const [regular, evening, cb] = blocks;
  if (!regular || !evening || !cb) return;
  cb.classList.remove('border-l-2', 'border-cyan-300', 'pl-6');
  const cbTitle = cb.querySelector('h4');
  if (cbTitle) cbTitle.textContent = '💻 6·7·8학년 크롬북 — 9교시, 10교시';
  const left = el('div', 'space-y-5');
  for (const b of [cb, regular, evening]) { b.classList.add('bg-white', 'rounded-lg', 'p-3', 'border'); left.append(b); }
  const right = el('div', 'bg-orange-50 border-2 border-orange-300 rounded-lg p-3 self-start');
  right.append(el('h4', 'font-semibold mb-2 text-orange-700', '🌏 9학년(이동수업) 크롬북 — 저녁1교시, 저녁2교시'));
  right.append(el('label', 'block text-sm mb-1', '시작 시간 (현지 시간)'));
  const s = el('input', 'w-full px-3 py-2 border border-orange-300 rounded mb-3'); s.type = 'time'; s.id = 'cb9Start';
  right.append(s);
  right.append(el('label', 'block text-sm mb-1', '마감 시간 (현지 시간)'));
  const e = el('input', 'w-full px-3 py-2 border border-orange-300 rounded'); e.type = 'time'; e.id = 'cb9End';
  right.append(e);
  right.append(el('label', 'block text-sm mb-1 mt-3', '현지 시간대'));
  const tz = el('select', 'w-full px-3 py-2 border border-orange-300 rounded bg-white');
  tz.id = 'cb9Offset';
  const ZONES = [[7, '태국·베트남·인도네시아(자카르타)'], [8, '필리핀·싱가포르·말레이시아·중국·대만'], [9, '한국·일본'], [10, '호주(시드니, 겨울)·괌'],
    [5.5, '인도'], [3, '튀르키예'], [1, '중부 유럽'], [0, '영국'], [-5, '미국 동부'], [-8, '미국 서부']];
  for (const [off, where] of ZONES) {
    const o = el('option', null, `UTC${off >= 0 ? '+' : ''}${off} · ${where}`);
    o.value = String(off);
    tz.append(o);
  }
  right.append(tz);
  const now = el('p', 'text-xs text-gray-500 mt-2');
  right.append(el('p', 'text-xs text-gray-500 mt-2', '시작·마감 시간은 위에서 고른 현지 시간 기준입니다. 이 시간 외에는 9학년이 크롬북을 신청할 수 없습니다.'), now);
  grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-6';
  grid.replaceChildren(left, right);

  const fill = () => {
    s.value = window9.start; e.value = window9.end;
    tz.value = String(window9.utcOffset ?? DEFAULT_OFFSET);
    now.textContent = `지금 현지 시간: ${phNow().hhmm}`;
  };
  tz.addEventListener('change', () => { now.textContent = `고른 시간대의 지금 시각: ${phNow(Date.now(), Number(tz.value)).hhmm}`; });
  listeners.push(fill);
  fill();
  // 원래 "저장" 버튼이 6~8학년·강의실 시간을 저장할 때 9학년 시간도 함께 저장한다
  document.getElementById('saveTimeSettingsBtn')?.addEventListener('click', () => {
    const v = { start: s.value || DEFAULT_WINDOW.start, end: e.value || DEFAULT_WINDOW.end, utcOffset: Number(tz.value) };
    rtdbSet(['hannahSettings', 'grade9Chromebook'], v).catch((err) => alert('9학년 크롬북 시간을 저장하지 못했습니다: ' + err.message));
  }, true);
}

// ── 금일 신청 현황: 주황색 "필리핀 크롬북" 탭(9학년, 필리핀 날짜 기준)
function setupPhStatusTab(listeners) {
  const cbTab = document.getElementById('todaySubTabChromebook');
  const cbPanel = document.getElementById('todaySubPanelChromebook');
  const clPanel = document.getElementById('todaySubPanelClassroom');
  if (!cbTab || !cbPanel) return;
  const inactive = 'px-4 py-2 text-sm font-bold rounded-t-lg bg-white text-orange-600 border border-orange-300';
  const active = 'px-4 py-2 text-sm font-bold rounded-t-lg bg-orange-500 text-white';
  const tab = el('button', inactive, '🌏 이동수업 크롬북');
  tab.type = 'button';
  tab.id = 'hannahPhCbTab';
  cbTab.after(tab);
  const panel = el('div', 'hidden');
  panel.id = 'hannahPhCbPanel';
  cbPanel.after(panel);

  let open = false;
  let bookings = {};
  let returns = {};
  let unsub = null;
  let dateKey = null;
  const show = (on) => {
    open = on;
    panel.classList.toggle('hidden', !on);
    tab.className = on ? active : inactive;
    if (on) {
      clPanel?.classList.add('hidden');
      cbPanel.classList.add('hidden');
      for (const id of ['todaySubTabClassroom', 'todaySubTabChromebook']) {
        const b = document.getElementById(id);
        if (b) b.className = 'px-4 py-2 text-sm font-bold rounded-t-lg bg-white text-gray-600 border border-gray-300';
      }
      follow();
    }
  };
  tab.addEventListener('click', () => show(true));
  // 원래 탭을 누르면 이 탭은 닫는다(원래 함수는 원래 코드가 시작된 뒤에 생긴다)
  afterStart(() => {
    const original = window.switchTodaySubTab;
    if (typeof original === 'function') window.switchTodaySubTab = (...args) => { show(false); return original(...args); };
  });
  onValue(ref(null, 'chromebookReturnPeriod'), (snap) => { returns = snap.val() ?? {}; render(); });
  function follow() {
    const d = phNow().dateKey;
    if (d === dateKey) { render(); return; }
    dateKey = d;
    unsub?.();
    unsub = onValue(ref(null, `chromebookBookings/${d}`), (snap) => { bookings = snap.val() ?? {}; render(); });
  }
  listeners.push(() => open && render());
  setInterval(() => { if (open) follow(); }, 60_000);

  function render() {
    if (!open) return;
    const students = [...roster9].sort((a, b) => String(a.class).localeCompare(String(b.class)) || Number(a.number) - Number(b.number));
    const head = el('div', 'mb-3 p-3 bg-orange-50 border border-orange-200 rounded-lg text-sm text-orange-800');
    head.textContent = `🌏 ${dateKey} (현지 날짜) · 9학년 ${students.length}명 · 신청 가능 ${window9.start} ~ ${window9.end} (현지 시간)` +
      (isOpenPh(window9.start, window9.end) ? ' · 지금 신청 가능' : ' · 지금은 신청 시간이 아님');
    const parts = [head];
    if (!students.length) parts.push(el('p', 'text-sm text-gray-500 py-6 text-center', '9학년(이동수업) 명단이 아직 없습니다. 새 학년도 명단을 올리면 생깁니다.'));
    const returnList = students.filter((st) => returns[`9-${st.class || '0'}`]?.[`9_${st.class || '0'}_${st.number}`]);
    if (returnList.length) {
      const box = el('div', 'mb-3 p-3 bg-orange-50 border border-orange-300 rounded-lg text-xs');
      box.append(el('div', 'font-bold text-orange-700 mb-1', '🚫 반납기간 학생'));
      for (const st of returnList) box.append(el('div', null, `9-${st.class}-${st.number} ${st.name} · ${returns[`9-${st.class || '0'}`][`9_${st.class || '0'}_${st.number}`]}`));
      parts.push(box);
    }
    const grid = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4');
    for (const [label, field, tint] of [['🌙 저녁1교시', 'purpose9', 'bg-sky-50'], ['🌙 저녁2교시', 'purpose10', 'bg-green-50']]) {
      const card = el('div', 'bg-white border-2 border-orange-200 rounded-lg p-4');
      const list = students.filter((st) => bookings[`9-${st.class || '0'}`]?.[`9_${st.class || '0'}_${st.number}`]?.[field]);
      card.append(el('h4', 'font-bold text-lg text-orange-700 mb-3', `${label} 크롬북 신청 · ${list.length}명`));
      if (!list.length) card.append(el('div', 'text-xs text-gray-300 text-center py-3', '없음'));
      for (const st of list) {
        const item = el('div', `${tint} rounded px-2 py-1 text-xs mb-1`);
        item.append(el('div', 'font-medium text-gray-800', `9-${st.class || '?'}-${st.number} ${st.name}`));
        item.append(el('div', 'text-gray-600', bookings[`9-${st.class || '0'}`][`9_${st.class || '0'}_${st.number}`][field]));
        card.append(item);
      }
      grid.append(card);
    }
    if (students.length) parts.push(grid);
    panel.replaceChildren(...parts);
  }
}

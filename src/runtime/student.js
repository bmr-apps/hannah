// 학생 구글 로그인(1단계) — 관리자 화면의 "학생 구글 로그인 사용"이 켜져 있을 때만 동작한다.
//  · 학생이 학번@bmrschool.org 로 로그인하면, 관리자가 명단 엑셀로 올린 학번 연결표에서 본인을 찾아
//    강의실·크롬북(#userName)과 성경읽기(#bibleUserName)의 이름 칸을 "학년+이름"으로 자동으로 채우고 고정한다.
//  · 비밀번호는 1단계에서는 그대로 쓴다(기존 예약 취소·성경읽기 로그인과 이어지도록).
//  · 꺼져 있거나 로그인하지 않으면 원래 화면과 똑같이 동작한다.
import { supabase } from '../supabase.js';
import { onValue, ref, peek } from './rtdb.js';
import { startGoogleLogin, signOutHere, adminStatus } from './admin.js';
import { relabelEvening, grade9Window } from './ph-chromebook.js';

let me = null;            // { student_no, grade, class, number, name } | { student_no, unmatched } | null
let email = null;
let enabled = false;

export async function loadStudentStatus() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    email = session.user?.email?.toLowerCase() ?? null;
    const { data, error } = await supabase.rpc('rtdb_my_student');
    if (error) throw error;
    me = data ?? null;
  } catch (e) { console.warn('[student] 학생 확인 실패', e?.message ?? e); }
}

// 앱 개발자(관리자 계정) 확인용 가상 학생: 학생 계정을 빌리지 않고도 학생 화면에서 신청·체크를 해 볼 수 있게 한다.
// 이름이 "0테스트"라 실제 학생 기록과 섞이지 않는다(신청·성경읽기는 실제로 저장되므로 확인 뒤 지운다).
const TEST_STUDENT = { student_no: 'TEST', grade: '0', class: '0', number: '0', name: '테스트', test: true };

export const displayName = () => (me && !me.unmatched ? `${me.grade}${me.name}` : null);

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// 9학년(필리핀): 강의실 신청은 없고 달력·크롬북(저녁1·2교시)·성경읽기만 쓴다
export const BIBLE_ONLY_GRADE = '9';
const bookingBlocks = () => [
  document.getElementById('userTabClassroom'),
  document.getElementById('userPanelClassroom'),
  document.getElementById('cleaningPanelCard'), // 한국 청소 당번은 9학년과 관계없음
];
let isGrade9 = false;

let startedOnce = false;
function afterStartOnce(fn) {
  if (startedOnce) return;
  startedOnce = true;
  if (document.readyState === 'complete') setTimeout(fn, 400);
  else window.addEventListener('load', () => setTimeout(fn, 400), { once: true });
}

export function setupIndexStudent() {
  // 9학년 크롬북 화면: 9·10교시 → 저녁1·2교시, 신청 시간 안내는 필리핀 시간
  const cbPanel = document.getElementById('userPanelChromebook');
  if (cbPanel) {
    new MutationObserver(() => {
      if (!isGrade9) return;
      relabelEvening(cbPanel);
      const info = document.getElementById('cbTimeInfo');
      const w = grade9Window();
      const text = `신청 가능 시간: ${w.start} ~ ${w.end} (필리핀 시간)${w.open ? '' : ' (현재 신청 불가)'}`;
      if (info && info.textContent !== text) {
        info.textContent = text;
        info.className = w.open ? 'text-cyan-600 text-xs mt-1' : 'text-red-500 text-xs mt-1 font-bold';
      }
    }).observe(cbPanel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  }
  // 원래 탭 전환이 버튼의 class 를 통째로 바꾸므로, 9학년이면 강의실 탭을 다시 숨긴다
  const clTab = document.getElementById('userTabClassroom');
  if (clTab) new MutationObserver(() => {
    if (isGrade9 && !clTab.classList.contains('!hidden')) clTab.classList.add('!hidden');
  }).observe(clTab, { attributes: true, attributeFilter: ['class'] });

  if ((!me || me.unmatched) && email && adminStatus().is_developer) me = TEST_STUDENT;
  const nameInput = document.getElementById('userName');
  const pwInput = document.getElementById('userPassword');
  const grid = nameInput?.closest('.grid');
  if (!grid || !pwInput) return;

  // 학생 로그인 칸: 원래 이름·비밀번호 칸 자리(바로 위)에 연보라색으로
  const bar = el('div', 'mb-6 hidden');
  bar.id = 'hannahStudentBar';
  grid.parentElement.insertBefore(bar, grid);

  // 성경읽기 로그인 칸에도 같은 안내
  const bibleForm = document.getElementById('bibleLoginForm');
  const bibleName = document.getElementById('bibleUserName');
  const biblePw = document.getElementById('biblePassword');
  const bibleBtn = document.getElementById('bibleLoginBtn');
  const bibleBtnHint = bibleBtn?.nextElementSibling;   // "처음 로그인 시 비밀번호가 자동 설정됩니다"
  const bibleLogout = document.getElementById('bibleLogoutBtn');
  const bibleNote = el('div', 'mb-4 hidden');
  bibleNote.id = 'hannahBibleStudentNote';
  bibleName?.parentElement?.parentElement?.insertBefore(bibleNote, bibleName.parentElement);

  // 관리자 로그인 칸이 열려 있거나 관리자 화면일 때는 학생 로그인 안내를 숨긴다(헷갈리지 않도록)
  const adminForm = document.getElementById('adminLoginForm');
  const adminDash = document.getElementById('adminDashboard');
  const adminView = () => (adminForm && !adminForm.classList.contains('hidden')) || (adminDash && !adminDash.classList.contains('hidden'));
  const watch = new MutationObserver(() => bar.classList.toggle('hidden', !enabled || adminView()));
  for (const t of [adminForm, adminDash]) if (t) watch.observe(t, { attributes: true, attributeFilter: ['class'] });

  const signedIn = () => enabled && !!displayName();
  const token = () => `g${me.student_no}`; // 로그인한 학생의 새 신청에 쓰는 비밀번호(학생은 입력하지 않음)

  // centered: 성경읽기 로그인 상자처럼 좁은 곳에서는 글과 버튼을 가운데로 세로 정렬
  function panel(textContent, buttons, centered = false) {
    const layout = centered ? 'flex flex-col items-center text-center' : 'flex flex-wrap items-center justify-between';
    const box = el('div', `${layout} gap-3 bg-violet-50 border-2 border-violet-300 rounded-lg px-4 py-3`);
    box.append(el('div', 'text-sm text-violet-900 font-medium', textContent));
    const btns = el('div', 'flex gap-2');
    for (const b of buttons) btns.append(b);
    box.append(btns);
    return box;
  }
  function button(label, cls, onClick) {
    const b = el('button', `px-4 py-2 rounded-lg text-sm font-bold hover:opacity-90 ${cls}`, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  const logoutBtn = () => button('로그아웃', 'bg-white text-violet-700 border border-violet-300', async () => { await signOutHere(); location.reload(); });

  function render() {
    for (const blk of bookingBlocks()) blk?.classList.remove('!hidden');
    isGrade9 = false;
    bar.replaceChildren();
    bar.classList.toggle('hidden', !enabled || adminView());
    const name = displayName();
    if (!enabled) { showFields(); return; }
    if (name && me.test) {
      bar.append(panel(`🧪 테스트 학생 "${name}"(관리자 확인용)으로 보는 중 — 학생과 같은 화면입니다. 신청·성경 체크는 실제로 저장되니 확인한 뒤 지워 주세요.`, [logoutBtn()]));
      hideFields(name);
      return;
    }
    if (name && String(me.grade) === BIBLE_ONLY_GRADE) {
      // 9학년(필리핀): 성경읽기만 쓴다 — 강의실·크롬북 화면은 숨긴다
      const go = button('📖 성경읽기', 'bg-violet-600 text-white', () => document.getElementById('biblePageBtn')?.click());
      bar.append(panel(`🎓 9학년 ${me.name} (${me.student_no}) 으로 로그인됨 — 크롬북(저녁1·2교시, 필리핀 시간)과 성경읽기를 이용할 수 있어요.`, [go, logoutBtn()]));
      hideFields(name);
      for (const blk of bookingBlocks()) blk?.classList.add('!hidden');
      isGrade9 = true;
      afterStartOnce(() => window.switchUserTab?.('chromebook'));
      return;
    }
    if (name) {
      bar.append(panel(`🎓 ${me.grade}-${me.class || '?'}-${me.number || '?'} ${me.name} (${me.student_no}) 으로 로그인됨 — 이름·비밀번호를 입력하지 않아도 됩니다.`, [logoutBtn()]));
      hideFields(name);
      return;
    }
    // 학생 구글 로그인을 켜면 메인 화면의 이름·비밀번호 칸은 쓰지 않는다(로그인 전에도 숨김)
    showFields();
    grid.classList.add('hidden');
    hideBibleForm();
    bibleNote.replaceChildren(panel('🎓 성경읽기도 학교 구글 계정(학번@bmrschool.org)으로 로그인하면 바로 들어갈 수 있습니다.',
      email ? [logoutBtn()] : [button('학생 구글 로그인', 'bg-violet-600 text-white', () => startGoogleLogin('student'))], true));
    bibleNote.classList.remove('hidden');
    if (me?.unmatched) {
      bar.append(panel(`⚠️ ${email} 계정이 명단에 없습니다. 선생님께 알려 주세요.`, [logoutBtn()]));
    } else if (email && adminStatus().is_admin) {
      bar.append(panel(`선생님 계정(${email})으로 로그인되어 있습니다. 학생은 로그아웃 후 학생 계정으로 로그인하세요.`, [logoutBtn()]));
    } else if (email) {
      bar.append(panel(`${email} 계정은 학생 계정(학번@bmrschool.org)이 아닙니다.`,
        [button('학생 계정으로 다시 로그인', 'bg-violet-600 text-white', async () => { await signOutHere(); startGoogleLogin('student'); })]));
    } else {
      bar.append(panel('🎓 강의실·크롬북 신청은 학교 구글 계정(학번@bmrschool.org)으로 로그인한 뒤 할 수 있습니다.',
        [button('학생 구글 로그인', 'bg-violet-600 text-white', () => startGoogleLogin('student'))]));
    }
  }

  // 원래 화면은 신청 뒤 이름·비밀번호 칸을 비우므로, 로그인한 동안은 잠깐마다 다시 채운다(칸은 숨김)
  let timer = null;
  // notify=true 는 화면이 다시 그려져야 하는 이름 칸에만(비밀번호 칸은 신청 버튼을 누를 때만 읽히므로 조용히 채운다)
  function setValue(input, value, notify = false) {
    if (!input || input.value === value) return;
    input.value = value;
    if (notify) {
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function biblePassword(name) {
    const base = name.replace(/^\d/, '');
    return peek(`bibleReading/${name}/password`) || peek(`bibleReading/${base}/password`) || token();
  }
  function hideFields(name) {
    grid.classList.add('hidden');
    hideBibleForm();
    bibleLogout?.classList.add('hidden'); // 성경읽기 로그아웃은 메인 화면 로그아웃 하나로
    bibleLogout?.parentElement?.nextElementSibling?.classList.add('hidden'); // 성경읽기 비밀번호 칸: 구글 로그인이면 쓰지 않음
    bibleNote.replaceChildren(panel(`🎓 ${me.name} (${me.student_no}) 으로 들어가는 중…`, [], true));
    bibleNote.classList.remove('hidden');
    const tick = () => {
      setValue(nameInput, name, true);
      setValue(pwInput, token());
      if (bibleManual) return;
      setValue(bibleName, name);
      setValue(biblePw, biblePassword(name));
    };
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 700);
  }
  function showFields() {
    clearInterval(timer); timer = null;
    grid.classList.remove('hidden');
    for (const blk of [bibleName?.parentElement, biblePw?.parentElement, bibleBtn, bibleBtnHint]) blk?.classList.remove('hidden');
    bibleLogout?.classList.remove('hidden');
    bibleLogout?.parentElement?.nextElementSibling?.classList.remove('hidden');
    bibleNote.classList.add('hidden');
  }
  function hideBibleForm() {
    for (const blk of [bibleName?.parentElement, biblePw?.parentElement, bibleBtn, bibleBtnHint]) blk?.classList.add('hidden');
  }

  // 로그인한 학생이 성경읽기를 열면 로그인 버튼을 대신 눌러 바로 본인 화면으로 들어간다
  let bibleTried = false;
  let bibleManual = false;
  if (bibleForm) new MutationObserver(() => {
    const visible = !bibleForm.classList.contains('hidden') && !bibleForm.closest('.hidden');
    if (!visible) { bibleTried = false; return; }
    if (bibleTried || !signedIn() || !bibleBtn) return;
    bibleTried = true;
    const name = displayName();
    setValue(bibleName, name);
    setValue(biblePw, biblePassword(name));
    setTimeout(() => bibleBtn.click(), 50);
    // 혹시 자동으로 들어가지 못하면(예전 비밀번호와 다름 등) 원래 칸을 보여 직접 입력할 수 있게 한다
    setTimeout(() => {
      const err = document.getElementById('bibleLoginError');
      if (bibleForm.classList.contains('hidden') || !err || err.classList.contains('hidden')) return;
      for (const blk of [bibleName?.parentElement, biblePw?.parentElement, bibleBtn]) blk?.classList.remove('hidden');
      bibleManual = true;
      biblePw.value = '';
      bibleNote.replaceChildren(panel('자동으로 들어가지 못했습니다. 예전에 쓰던 성경읽기 비밀번호를 입력해 주세요.', [], true));
    }, 2000);
  }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });

  // 크롬북: 비밀번호 확인 칸이 나타나면 저장된 비밀번호(처음이면 자동 비밀번호)로 바로 통과
  new MutationObserver(() => {
    if (!signedIn()) return;
    const input = document.getElementById('cbAuthPwd');
    const btn = document.getElementById('cbAuthBtn');
    if (!input || !btn || input.dataset.hannahAuto) return;
    input.dataset.hannahAuto = '1';
    const found = (peek('rosterTueThu') || []).concat(peek('rosterMonWed') || [])
      .find((s) => String(s.grade) === String(me.grade) && s.name === me.name);
    // 원래 화면의 크롬북 학생 번호 규칙(getCbStudentSid)과 같게: 6학년은 반을 0으로
    const sid = found ? `${found.grade}_${String(found.grade) === '6' ? '0' : String(found.class || '0')}_${found.number}` : null;
    const saved = sid ? peek(`chromebookBookings/_pw/${sid}`) : null;
    input.value = saved || token();
    input.closest('div')?.classList.add('hidden');
    setTimeout(() => btn.click(), 50);
  }).observe(document.body, { childList: true, subtree: true });

  // 로그인 전 크롬북 안내 문구도 구글 로그인 기준으로 바꾼다
  const needLogin = '학생 구글 로그인을 하면 신청할 수 있습니다.';
  new MutationObserver(() => {
    if (!enabled || signedIn()) return;
    const box = document.getElementById('userCbContent');
    const msg = box?.querySelector('div');
    if (msg && msg.textContent.includes('이름과 비밀번호를 입력하면')) msg.textContent = needLogin;
  }).observe(document.body, { childList: true, subtree: true });

  // 예약 취소: 로그인한 학생 본인 예약이면 비밀번호를 묻지 않는다(그 예약에 저장된 비밀번호를 대신 넣음)
  let pendingDelete = null;
  const nativePrompt = window.prompt.bind(window);
  window.prompt = (message, def) => {
    if (signedIn() && pendingDelete && String(message ?? '').includes('예약 삭제를 위해 비밀번호')) {
      const { key, index } = pendingDelete;
      let list = peek(`bookings/${key}`) || [];
      if (!Array.isArray(list)) list = Object.values(list).filter((b) => b && b.name);
      const b = list[index];
      if (b && b.name === displayName()) return b.password ?? '';
    }
    return nativePrompt(message, def);
  };
  const afterStart = () => {
    const original = window.attemptDeleteBooking;
    if (typeof original !== 'function') return;
    const book = window.bookClassroom;
    if (typeof book === 'function') {
      window.bookClassroom = (...args) => {
        if (enabled && !signedIn()) { alert(needLogin); return; }
        return book(...args);
      };
    }
    window.attemptDeleteBooking = (dateKey, classroom, timeSlot, index, ...rest) => {
      pendingDelete = { key: `${dateKey}-${classroom}-${timeSlot}`, index };
      setTimeout(() => { pendingDelete = null; }, 15000);
      return original(dateKey, classroom, timeSlot, index, ...rest);
    };
  };
  if (document.readyState === 'complete') setTimeout(afterStart, 300);
  else window.addEventListener('load', () => setTimeout(afterStart, 300), { once: true });

  onValue(ref(null, 'hannahSettings'), (snap) => {
    enabled = !!snap.val()?.studentGoogleLogin;
    render();
  });
}

// ── 관리자: 켜고 끄기 · 학번 연결 현황 · 명단 엑셀의 학번 읽기 ──────────────────
export function setupStudentAdmin(host, { loadXlsx, setSetting }) {
  const box = el('section', 'bg-gray-50 p-4 rounded');
  box.append(el('h3', 'text-lg font-bold mb-2', '학생 구글 로그인 (학번@bmrschool.org)'));
  const toggleRow = el('label', 'flex items-center gap-2 mb-2 text-sm');
  const toggle = el('input'); toggle.type = 'checkbox';
  toggleRow.append(toggle, el('span', null, '학생 구글 로그인 사용 (켜면 메인 화면에 "학생 로그인" 버튼이 나타납니다)'));
  const info = el('p', 'text-sm text-gray-600 mb-2',
    '월·수 / 화·목 명단 엑셀에 "학번" 열(학년·반·번호·이름·성별·학번)이 있으면 명단을 올릴 때 학번도 함께 저장됩니다. ' +
    '학번은 서버에만 보관되고 학생 화면에는 로그인한 본인 정보만 보입니다. ' +
    '새 학년도 명단을 올리면, 새 명단에 없는 8학년은 확인을 거쳐 9학년(성경읽기 전용)으로 옮겨집니다.');
  const stats = el('div', 'text-sm text-gray-700');
  box.append(toggleRow, info, stats);
  host.append(box);

  onValue(ref(null, 'hannahSettings'), (snap) => { toggle.checked = !!snap.val()?.studentGoogleLogin; });
  toggle.addEventListener('change', async () => {
    try { await setSetting('studentGoogleLogin', toggle.checked || null); }
    catch (e) { alert('저장하지 못했습니다: ' + e.message); toggle.checked = !toggle.checked; }
  });

  async function refreshStats() {
    const { data, error } = await supabase.rpc('rtdb_student_ids_list');
    if (error) { stats.textContent = '학번 연결 현황을 불러오지 못했습니다: ' + error.message; return; }
    const ids = data ?? [];
    const key = (g, n) => `${String(g).trim()}|${String(n).trim()}`;
    const linked = new Set(ids.map((s) => key(s.grade, s.name)));
    const all = new Map();
    for (const s of [...(peek('rosterTueThu') || []), ...(peek('rosterMonWed') || [])]) all.set(key(s.grade, s.name), s);
    const missing = [...all.entries()].filter(([k]) => !linked.has(k)).map(([, s]) => `${s.grade}-${s.class || '?'}-${s.number || '?'} ${s.name}`);
    const bibleOnly = ids.filter((s) => String(s.grade) === BIBLE_ONLY_GRADE).length;
    stats.replaceChildren(el('p', null, `학번 연결: ${ids.length}명 · 명단 ${all.size}명 중 학번이 없는 학생 ${missing.length}명` +
      ` · ${BIBLE_ONLY_GRADE}학년(성경읽기 전용) ${bibleOnly}명`));
    if (missing.length) {
      const d = el('details', 'mt-1');
      d.append(el('summary', 'cursor-pointer text-blue-700', '학번이 없는 학생 보기'), el('p', 'text-xs text-gray-600 mt-1', missing.join(', ')));
      stats.append(d);
    }
  }
  refreshStats();

  // 새 학년도 명단을 올렸을 때: 새 명단에 없는 8학년은 9학년(성경읽기 전용)이 된다.
  // 학번은 그대로라 구글 로그인·성경읽기 기록이 이어진다. 9학년 명단(이름만)은 응원하기의 "9학년" 반에 쓰인다.
  async function promoteToBibleOnly(before, list) {
    const inNew = new Set(list.map((s) => s.student_no));
    const prevGrade = String(Number(BIBLE_ONLY_GRADE) - 1);
    const moving = before.filter((s) => String(s.grade) === prevGrade && !inNew.has(s.student_no));
    if (!moving.length || !list.some((s) => String(s.grade) === prevGrade)) return;
    if (!confirm(`새 명단에 없는 ${prevGrade}학년 ${moving.length}명을 ${BIBLE_ONLY_GRADE}학년(성경읽기 전용)으로 옮길까요?\n` +
      '학번과 성경읽기 기록은 그대로 이어지고, 이 학생들은 강의실·크롬북 화면 없이 성경읽기만 보게 됩니다.')) return;
    await setBibleOnly(moving.map((s) => ({ ...s, grade: BIBLE_ONLY_GRADE })));
    status.textContent += ` · ${moving.length}명을 ${BIBLE_ONLY_GRADE}학년(성경읽기 전용)으로 옮겼습니다`;
  }
  async function setBibleOnly(rows) {
    if (rows.length) {
      const { error } = await supabase.rpc('rtdb_student_ids_upsert', { p_rows: rows });
      if (error) throw error;
    }
    await setSetting('bibleOnlyRoster', rows.map(({ grade, class: c, number, name }) => ({ grade, class: c, number, name })));
  }

  // 9학년(성경읽기 전용) 명단 직접 올리기: 전학생이나 반 편성이 바뀐 경우를 위해. 파일의 학생으로 9학년 명단을 바꾼다.
  const g9 = el('div', 'mt-4 pt-3 border-t border-gray-300');
  g9.append(el('h4', 'font-bold text-sm mb-1', '🇵🇭 9학년(성경읽기 전용) 명단 직접 올리기'));
  g9.append(el('p', 'text-xs text-gray-600 mb-2',
    '보통은 새 학년도 명단을 올릴 때 8학년이 자동으로 옮겨지므로 필요 없습니다. 전학생이 있거나 반 편성이 바뀌었을 때만 쓰세요. ' +
    '엑셀 형식은 화·목 명단과 같습니다(학년·반·번호·이름·성별·학번). 학년 칸과 상관없이 모두 9학년으로 저장되고, 지금 9학년 명단은 이 파일로 바뀝니다.'));
  const g9Input = el('input', 'text-sm');
  g9Input.type = 'file';
  g9Input.accept = '.xlsx,.xls,.csv';
  g9Input.id = 'hannahGrade9File';
  const g9Status = el('p', 'text-sm mt-1');
  const g9List = el('details', 'mt-1 text-xs text-gray-600');
  g9.append(g9Input, g9Status, g9List);
  box.append(g9);
  onValue(ref(null, 'hannahSettings/bibleOnlyRoster'), (snap) => {
    const list = Object.values(snap.val() ?? {}).filter(Boolean);
    g9List.replaceChildren(el('summary', 'cursor-pointer text-blue-700', `지금 9학년 명단 ${list.length}명 보기`),
      el('p', 'mt-1', list.map((x) => `9-${x.class || '?'}-${x.number || '?'} ${x.name}`).join(', ') || '없음'));
  });
  g9Input.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const XLSX = await loadXlsx();
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      const header = (rows[0] || []).map((h) => String(h).replace(/\s/g, ''));
      const col = header.findIndex((h) => h.includes('학번'));
      if (col < 0) { g9Status.textContent = '⚠️ "학번" 열이 없습니다. 학년·반·번호·이름·성별·학번 순서로 만들어 주세요.'; return; }
      const list = [];
      for (const r of rows.slice(1)) {
        const raw = r[col];
        const no = typeof raw === 'number' ? String(Math.trunc(raw)) : String(raw ?? '').trim();
        const name = String(r[3] ?? '').trim();
        if (!/^\d{2,10}$/.test(no) || !name) continue;
        list.push({ student_no: no, grade: BIBLE_ONLY_GRADE, class: String(r[1] ?? '').trim(), number: String(r[2] ?? '').trim(), name });
      }
      if (!list.length) { g9Status.textContent = '⚠️ 읽을 수 있는 학생(학번·이름)이 없습니다.'; return; }
      if (!confirm(`9학년(성경읽기 전용) 명단을 이 파일의 ${list.length}명으로 바꿀까요?`)) { g9Status.textContent = '취소했습니다.'; return; }
      await setBibleOnly(list);
      g9Status.textContent = `✅ 9학년 ${list.length}명을 저장했습니다.`;
      setTimeout(refreshStats, 1000);
    } catch (err) {
      g9Status.textContent = '❌ 저장하지 못했습니다: ' + (err?.message ?? err);
    } finally {
      g9Input.value = '';
    }
  });

  // 명단 엑셀을 올릴 때 같은 파일에서 학번 열을 읽어 연결표에 넣는다(원래 명단 저장은 원래 코드가 그대로 함)
  const rosterInput = document.getElementById('rosterFileInput');
  const status = el('p', 'text-sm mt-1');
  status.id = 'hannahStudentNoStatus';
  document.getElementById('rosterStatus')?.after(status);
  rosterInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const XLSX = await loadXlsx();
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
      const header = (rows[0] || []).map((h) => String(h).replace(/\s/g, ''));
      const col = header.findIndex((h) => h.includes('학번'));
      if (col < 0) { status.textContent = 'ℹ️ 이 엑셀에는 "학번" 열이 없어 학번은 저장하지 않았습니다.'; return; }
      const list = [];
      for (const r of rows.slice(1)) {
        const raw = r[col];
        const no = typeof raw === 'number' ? String(Math.trunc(raw)) : String(raw ?? '').trim();
        const grade = String(r[0] ?? '').trim();
        const name = String(r[3] ?? '').trim();
        if (!/^\d{2,10}$/.test(no) || !grade || !name) continue;
        list.push({ student_no: no, grade, class: String(r[1] ?? '').trim(), number: String(r[2] ?? '').trim(), name });
      }
      if (!list.length) { status.textContent = '⚠️ "학번" 열은 있지만 읽을 수 있는 학번이 없습니다.'; return; }
      const before = (await supabase.rpc('rtdb_student_ids_list')).data ?? [];
      const { data, error } = await supabase.rpc('rtdb_student_ids_upsert', { p_rows: list });
      if (error) throw error;
      status.textContent = `✅ 학번 ${data}명 저장 (학생 구글 로그인 연결용)`;
      await promoteToBibleOnly(before, list);
      setTimeout(refreshStats, 1500); // 원래 코드가 명단을 저장한 뒤에 다시 센다
    } catch (err) {
      status.textContent = '❌ 학번을 저장하지 못했습니다: ' + (err?.message ?? err);
    }
  });
}

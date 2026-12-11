// 학생 구글 로그인(1단계) — 관리자 화면의 "학생 구글 로그인 사용"이 켜져 있을 때만 동작한다.
//  · 학생이 학번@bmrschool.org 로 로그인하면, 관리자가 명단 엑셀로 올린 학번 연결표에서 본인을 찾아
//    강의실·크롬북(#userName)과 성경읽기(#bibleUserName)의 이름 칸을 "학년+이름"으로 자동으로 채우고 고정한다.
//  · 비밀번호는 1단계에서는 그대로 쓴다(기존 예약 취소·성경읽기 로그인과 이어지도록).
//  · 꺼져 있거나 로그인하지 않으면 원래 화면과 똑같이 동작한다.
import { supabase } from '../supabase.js';
import { onValue, ref, peek } from './rtdb.js';
import { startGoogleLogin, signOutHere, adminStatus } from './admin.js';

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

export const displayName = () => (me && !me.unmatched ? `${me.grade}${me.name}` : null);

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function setupIndexStudent() {
  const host = document.getElementById('adminLoginForm');
  if (!host) return;
  const bar = el('div', 'mb-6 hidden');
  bar.id = 'hannahStudentBar';
  host.parentElement.insertBefore(bar, host);

  // 관리자 로그인 칸이 열려 있거나 관리자 화면일 때는 학생 로그인 안내를 숨긴다(헷갈리지 않도록)
  const adminForm = document.getElementById('adminLoginForm');
  const adminDash = document.getElementById('adminDashboard');
  const adminView = () => (adminForm && !adminForm.classList.contains('hidden')) || (adminDash && !adminDash.classList.contains('hidden'));
  const watch = new MutationObserver(() => bar.classList.toggle('hidden', !enabled || adminView()));
  for (const t of [adminForm, adminDash]) if (t) watch.observe(t, { attributes: true, attributeFilter: ['class'] });

  function render() {
    bar.replaceChildren();
    bar.classList.toggle('hidden', !enabled || adminView());
    if (!enabled) { unlockNames(); return; }
    const box = el('div', 'flex flex-wrap items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3');
    const text = el('div', 'text-sm text-blue-900');
    const btns = el('div', 'flex gap-2');
    const name = displayName();
    if (name) {
      text.textContent = `🎓 ${me.grade}-${me.class || '?'}-${me.number || '?'} ${me.name} (${me.student_no})으로 로그인됨 — 이름이 자동으로 입력됩니다.`;
      btns.append(button('로그아웃', 'bg-white text-blue-700 border border-blue-300', async () => { await signOutHere(); location.reload(); }));
    } else if (me?.unmatched) {
      text.textContent = `⚠️ ${email} 계정이 명단에 없습니다. 선생님께 알려 주세요. (로그인 없이 이름을 직접 입력해 신청할 수 있습니다)`;
      btns.append(button('로그아웃', 'bg-white text-blue-700 border border-blue-300', async () => { await signOutHere(); location.reload(); }));
    } else if (email && adminStatus().is_admin) {
      text.textContent = `선생님 계정(${email})으로 로그인되어 있습니다.`;
    } else if (email) {
      text.textContent = `${email} 계정은 학생 계정(학번@bmrschool.org)이 아닙니다.`;
      btns.append(button('다른 계정으로 로그인', 'bg-blue-600 text-white', async () => { await signOutHere(); startGoogleLogin('student'); }));
    } else {
      text.textContent = '학생은 학교 구글 계정(학번@bmrschool.org)으로 로그인하면 이름이 자동으로 입력됩니다.';
      btns.append(button('학생 로그인', 'bg-blue-600 text-white', () => startGoogleLogin('student')));
    }
    box.append(text, btns);
    bar.append(box);
    if (name) lockNames(name);
  }
  function button(label, cls, onClick) {
    const b = el('button', `px-3 py-1.5 rounded text-sm hover:opacity-90 ${cls}`, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  // 원래 화면은 신청 뒤 이름 칸을 비우거나 다시 그리므로, 잠깐마다 확인해 다시 채운다
  let timer = null;
  function fill(id, name) {
    const input = document.getElementById(id);
    if (!input) return;
    input.readOnly = true;
    input.classList.add('bg-gray-100');
    if (input.value !== name) {
      input.value = name;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function lockNames(name) {
    const tick = () => { fill('userName', name); fill('bibleUserName', name); };
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 700);
  }
  function unlockNames() {
    clearInterval(timer); timer = null;
    for (const id of ['userName', 'bibleUserName']) {
      const input = document.getElementById(id);
      if (input && input.readOnly) { input.readOnly = false; input.classList.remove('bg-gray-100'); }
    }
  }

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
    '학번은 서버에만 보관되고 학생 화면에는 로그인한 본인 정보만 보입니다.');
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
    stats.replaceChildren(el('p', null, `학번 연결: ${ids.length}명 · 명단 ${all.size}명 중 학번이 없는 학생 ${missing.length}명`));
    if (missing.length) {
      const d = el('details', 'mt-1');
      d.append(el('summary', 'cursor-pointer text-blue-700', '학번이 없는 학생 보기'), el('p', 'text-xs text-gray-600 mt-1', missing.join(', ')));
      stats.append(d);
    }
  }
  refreshStats();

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
      const { data, error } = await supabase.rpc('rtdb_student_ids_upsert', { p_rows: list });
      if (error) throw error;
      status.textContent = `✅ 학번 ${data}명 저장 (학생 구글 로그인 연결용)`;
      setTimeout(refreshStats, 1500); // 원래 코드가 명단을 저장한 뒤에 다시 센다
    } catch (err) {
      status.textContent = '❌ 학번을 저장하지 못했습니다: ' + (err?.message ?? err);
    }
  });
}

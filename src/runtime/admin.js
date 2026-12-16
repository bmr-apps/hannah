// 관리자 로그인 = 학교 구글 계정.
// 원래 화면의 "관리자 비밀번호" 자리는 그대로 두고, 그 비밀번호 칸에 이 페이지만 아는
// 임시 값(ADMIN_TOKEN)을 넣어 주는 방식으로 원래 로그인 흐름을 그대로 탄다.
// 실제로 저장할 수 있는지는 서버(hannah.rtdb_is_admin)가 매번 다시 확인한다.
import { supabase } from '../supabase.js';
import { ADMIN_TOKEN, allowAdminWrites, replaceSection, set as rtdbSet, whenReady } from './rtdb.js';
import { setupStudentAdmin } from './student.js';

const INTENT_KEY = 'hannah:adminIntent';
let status = { email: null, is_admin: false, is_developer: false, is_hub_staff: false, hub_sync: null };

// 허브 '교직원' 명부 확인(서버 함수). 실패해도 관리자 목록·개발자 판정은 그대로 쓰인다.
async function syncHubStaff() {
  const call = supabase.functions.invoke('hannah-fn/admin-sync', { method: 'POST', body: {} });
  const timeout = new Promise((r) => setTimeout(() => r({ error: new Error('시간 초과') }), 5000));
  const { data, error } = await Promise.race([call, timeout]);
  if (error) { console.warn('[admin] 허브 교직원 명부 확인 실패', error?.message ?? error); return 'error'; }
  return data?.hub_staff ? 'staff' : 'not-staff';
}

export async function loadAdminStatus() {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return status;
    status.hub_sync = await syncHubStaff().catch(() => 'error');
    const { data, error } = await supabase.rpc('rtdb_admin_status');
    if (error) throw error;
    status = { ...status, ...(data ?? {}) };
    allowAdminWrites(status.is_admin);
  } catch (e) { console.warn('[admin] 관리자 확인 실패', e?.message ?? e); }
  return status;
}
export const adminStatus = () => status;

// 구글 로그인에서 돌아올 주소에 ?hannah_login=<화면> 을 붙여 둔다. 휴대폰에서는 로그인 창이 다른 탭으로
// 열렸다 돌아오면서 탭 저장소(sessionStorage)가 비는 경우가 있어, 주소로도 함께 전달한다.
const INTENT_PARAM = 'hannah_login';
function pageUrl(intent) {
  const u = new URL(location.href);
  u.hash = '';
  for (const k of ['code', 'error', 'error_description', INTENT_PARAM]) u.searchParams.delete(k);
  if (intent) u.searchParams.set(INTENT_PARAM, intent);
  return u.href;
}
const intentFromUrl = (() => {
  try {
    const u = new URL(location.href);
    const v = u.searchParams.get(INTENT_PARAM);
    if (v) { u.searchParams.delete(INTENT_PARAM); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
    return v;
  } catch { return null; }
})();
export function startGoogleLogin(intent) {
  try { sessionStorage.setItem(INTENT_KEY, intent); } catch { /* 무시 */ }
  return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: pageUrl(intent), queryParams: { prompt: 'select_account' } } });
}
let intentTaken = false;
export function takeIntent() {
  let v = null;
  try { v = sessionStorage.getItem(INTENT_KEY); sessionStorage.removeItem(INTENT_KEY); } catch { /* 무시 */ }
  if (intentTaken) return v;
  intentTaken = true;
  return intentFromUrl || v;
}
export const signOutHere = () => supabase.auth.signOut({ scope: 'local' }).catch(() => {});

// 관리자가 아닌데 남아 있는 "관리자 모드" 표시는 원래 코드가 읽기 전에 지운다.
export function clearStaleAdminFlags() {
  if (status.is_admin) return;
  try {
    localStorage.removeItem('hannah:schoolAdminUnlockedAt');
    sessionStorage.removeItem('hannah:isAdminLoggedIn');
    sessionStorage.removeItem('hannah:cleaningDutyAdmin');
  } catch { /* 무시 */ }
}

// 원래 화면 코드가 버튼에 기능을 연결한 뒤에 실행한다.
// 구글 로그인에서 돌아온 직후에는 관리자 확인(네트워크)을 기다리는 사이 load 이벤트가 이미 지나가
// 있을 수 있으므로, 이미 지났으면 바로 예약한다.
function afterPageStarts(fn) {
  const go = () => setTimeout(fn, 300);
  if (document.readyState === 'complete') go();
  else window.addEventListener('load', go, { once: true });
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EMAIL_SCAN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// 원래 화면과 같은 방식으로, 같은 주소(vendor/)의 엑셀 라이브러리를 필요할 때만 불러온다
function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); // bmr-allow: 같은 주소(vendor/xlsx.full.min.js)의 엑셀 라이브러리
    s.src = import.meta.env.BASE_URL + 'vendor/xlsx.full.min.js';
    s.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(new Error('엑셀 라이브러리를 불러오지 못했습니다.')));
    s.onerror = () => reject(new Error('엑셀 라이브러리를 불러오지 못했습니다.'));
    document.head.appendChild(s);
  });
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// ── 메인 화면(index) ────────────────────────────────────────────────────
export function setupIndexAdmin() {
  const form = document.getElementById('adminLoginForm');
  const idEl = document.getElementById('adminId');
  const pwEl = document.getElementById('adminPassword');
  const loginBtn = document.getElementById('loginBtn');
  if (!form || !idEl || !pwEl || !loginBtn) return;

  for (const x of [idEl, pwEl, loginBtn]) x.classList.add('hidden');
  const box = loginBtn.parentElement;
  const google = el('button', 'w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700', '학교 구글 계정으로 로그인');
  google.type = 'button';
  const msg = el('p', 'text-sm text-gray-600 text-center');
  box.append(google, msg);

  const enter = () => { idEl.value = 'admin'; pwEl.value = ADMIN_TOKEN; loginBtn.click(); };
  const explain = () => {
    if (status.email && !status.is_admin) {
      msg.textContent = `${status.email} 계정은 관리자로 등록되어 있지 않습니다. 관리자에게 등록을 요청하거나 다른 계정으로 로그인하세요.`;
    } else msg.textContent = '';
  };
  google.addEventListener('click', async () => {
    if (status.is_admin) return enter();
    if (status.email) await signOutHere();
    startGoogleLogin('index');
  });
  explain();

  // 비밀번호 변경은 더 쓰지 않는다 (구글 계정으로 관리)
  document.getElementById('passwordChangeBtn')?.classList.add('hidden');

  // 원래 로그아웃 버튼: 이 앱의 구글 로그인도 함께 끊는다(공용 컴퓨터 대비)
  document.getElementById('logoutBtn')?.addEventListener('click', () => { signOutHere(); status = { email: null, is_admin: false, is_developer: false }; });

  const intent = takeIntent();
  if (intent === 'index') {
    if (status.is_admin) afterPageStarts(enter);
    else { form.classList.remove('hidden'); explain(); }
  }
  // 성경읽기 화면에서 학생 구글 로그인을 했으면 돌아와서 성경읽기를 다시 연다
  if (intent === 'bible') afterPageStarts(() => document.getElementById('biblePageBtn')?.click());
  if (status.is_admin) setupAdminTools(document.getElementById('adminDashboard'));
}

// ── 청소 당번표(cleaning_duty_3) ────────────────────────────────────────
export function setupCleaningAdmin() {
  const nativePrompt = window.prompt.bind(window);
  window.prompt = (message, def) => {
    if (String(message ?? '').includes('관리자 비밀번호')) {
      if (status.is_admin) return ADMIN_TOKEN;
      if (status.email) alert(`${status.email} 계정은 관리자로 등록되어 있지 않습니다. 확인을 누르면 다른 구글 계정을 고를 수 있습니다.`);
      (status.email ? signOutHere() : Promise.resolve()).then(() => startGoogleLogin('cleaning'));
      return null;
    }
    return nativePrompt(message, def);
  };
  const intent = takeIntent();
  afterPageStarts(() => {
    const logout = window.__adminLogout;
    if (typeof logout === 'function') window.__adminLogout = (...a) => { signOutHere(); return logout(...a); };
    if (intent === 'cleaning' && status.is_admin) window.__requestAdminLogin?.();
  });
}

// ── 관리자 도구: 관리자 계정 관리 · Firebase 데이터 가져오기 ──────────────
function setupAdminTools(host) {
  if (!host) return;
  // 관리자 대시보드 버튼 줄 끝에 "⚙️ admin" 버튼을 두고, 앱 설정(관리자 계정·데이터 가져오기·학생 구글 로그인)은
  // 다른 관리 패널처럼 그 버튼을 눌렀을 때만 펼친다 — 선생님이 실수로 누르지 않도록 평소에는 접어 둔다.
  const wrap = el('div', 'mb-6 p-4 bg-gray-100 border-2 border-gray-400 rounded-lg space-y-6 hidden');
  wrap.id = 'hannahAdminTools';
  const head = el('div');
  head.append(el('h3', 'text-lg font-bold text-gray-800', '⚙️ admin — 앱 설정'));
  head.append(el('p', 'text-sm text-red-600 mt-1', '학생과 모든 선생님에게 영향을 주는 설정입니다. 꼭 필요할 때만 바꿔 주세요.'));
  wrap.append(head);

  // 관리자 계정
  const accounts = el('section', 'bg-gray-50 p-4 rounded');
  accounts.append(el('h3', 'text-lg font-bold mb-2', '관리자 계정 (학교 구글 계정)'));
  accounts.append(el('p', 'text-sm text-gray-600 mb-1', `지금 로그인: ${status.email}${status.is_developer ? ' · 이 앱 개발자(항상 관리자)' : ''}`));
  const hubText = status.hub_sync === 'error'
    ? '⚠️ 허브 "교직원" 명부를 확인하지 못했습니다. 잠시 뒤 다시 로그인해 보세요(아래 목록과 개발자 계정은 그대로 관리자).'
    : status.is_hub_staff ? '✅ 허브 "교직원" 명부에 있는 계정입니다.' : '이 계정은 허브 "교직원" 명부에 없습니다.';
  accounts.append(el('p', 'text-sm text-gray-600 mb-1', hubText));
  accounts.append(el('p', 'text-sm text-gray-600 mb-3',
    '허브 → 👥 그룹·명부의 "교직원" 그룹에 있는 선생님은 학교 구글 계정으로 로그인하면 자동으로 관리자가 됩니다. ' +
    '명부에 없는 분만 아래에 메일을 추가하세요.'));
  const list = el('ul', 'text-sm space-y-1 mb-3');
  const row = el('div', 'flex gap-2');
  const input = el('input', 'flex-1 px-3 py-2 border border-gray-300 rounded');
  input.type = 'text'; input.placeholder = 'teacher@bmrschool.org (여러 명은 쉼표로 구분)';
  const add = el('button', 'px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700', '추가');
  add.type = 'button';
  row.append(input, add);
  accounts.append(list, row);

  async function reload() {
    const { data, error } = await supabase.rpc('rtdb_admins_list');
    list.replaceChildren();
    if (error) { list.append(el('li', 'text-red-600', '목록을 불러오지 못했습니다: ' + error.message)); return; }
    if (!data?.length) list.append(el('li', 'text-gray-500', '등록된 관리자가 없습니다 (개발자 계정만 관리자).'));
    for (const a of data ?? []) {
      const li = el('li', 'flex items-center justify-between bg-white border rounded px-3 py-1');
      const del = el('button', 'text-red-600 hover:underline', '삭제'); del.type = 'button';
      del.addEventListener('click', async () => {
        if (!confirm(`${a.email} 을(를) 관리자에서 뺄까요?`)) return;
        const { error: e } = await supabase.rpc('rtdb_admin_remove', { p_email: a.email });
        if (e) alert('삭제 실패: ' + e.message); else reload();
      });
      li.append(el('span', null, a.email), del);
      list.append(li);
    }
  }
  // 메일 여러 개를 한꺼번에 추가 (입력칸에 쉼표·줄바꿈으로 붙여 넣거나, 엑셀 파일에서 읽은 목록)
  async function addMany(emails) {
    const list = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter((e) => EMAIL_RE.test(e)))];
    if (!list.length) { alert('메일 주소를 찾지 못했습니다.'); return; }
    if (list.length > 1 && !confirm(`${list.length}명을 관리자로 추가합니다:\n${list.slice(0, 15).join('\n')}${list.length > 15 ? `\n… 외 ${list.length - 15}명` : ''}\n\n계속할까요?`)) return;
    const failed = [];
    for (const email of list) {
      const { error } = await supabase.rpc('rtdb_admin_add', { p_email: email });
      if (error) failed.push(`${email} (${error.message})`);
    }
    await reload();
    alert(failed.length ? `${list.length - failed.length}명 추가, ${failed.length}명 실패:\n${failed.join('\n')}` : `${list.length}명을 관리자로 추가했습니다.`);
  }
  add.addEventListener('click', async () => {
    const emails = input.value.split(/[\s,;]+/).filter(Boolean);
    if (!emails.length) { alert('메일 주소를 입력해 주세요.'); return; }
    await addMany(emails);
    input.value = '';
  });

  // 엑셀(xlsx·xls·csv)로 한꺼번에 추가: 파일 안 어느 칸이든 메일 주소처럼 생긴 값은 모두 읽는다
  const fileRow = el('div', 'mt-3 text-sm');
  fileRow.append(el('p', 'text-gray-600 mb-1', '엑셀로 한꺼번에 추가: 선생님 메일 주소가 들어 있는 엑셀 파일을 고르세요(열 위치·제목은 상관없음).'));
  const xfile = el('input', 'block'); xfile.type = 'file'; xfile.accept = '.xlsx,.xls,.csv';
  fileRow.append(xfile);
  accounts.append(fileRow);
  xfile.addEventListener('change', async () => {
    const f = xfile.files?.[0];
    if (!f) return;
    try {
      const XLSX = await loadXlsx();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const found = [];
      for (const name of wb.SheetNames) {
        for (const row of XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' })) {
          for (const cell of row) for (const m of String(cell).matchAll(EMAIL_SCAN)) found.push(m[0]);
        }
      }
      await addMany(found);
    } catch (e) {
      alert('엑셀 파일을 읽지 못했습니다: ' + (e?.message ?? e));
    } finally { xfile.value = ''; }
  });
  reload();

  // Firebase 데이터 가져오기
  const imp = el('section', 'bg-gray-50 p-4 rounded');
  imp.append(el('h3', 'text-lg font-bold mb-2', 'Firebase 데이터 가져오기'));
  imp.append(el('p', 'text-sm text-gray-600 mb-3',
    'Firebase 콘솔 → Realtime Database → ⋮ → "JSON 내보내기"로 받은 파일을 고르세요. Firebase 쪽은 읽기만 했으므로 바뀌지 않습니다. ' +
    '파일에 있는 항목은 이곳의 같은 항목을 통째로 덮어씁니다(관리자 비밀번호는 가져오지 않음).'));
  const file = el('input', 'block mb-2'); file.type = 'file'; file.accept = '.json,application/json';
  const out = el('pre', 'text-xs whitespace-pre-wrap bg-white border rounded p-2 hidden');
  imp.append(file, out);
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch { alert('JSON 파일이 아닙니다.'); return; }
    const { data: rows } = await supabase.rpc('rtdb_get', { p_sections: null });
    const known = new Set((rows ?? []).map((r) => r.section));
    const sections = Object.keys(data ?? {}).filter((k) => known.has(k));
    const skipped = Object.keys(data ?? {}).filter((k) => !known.has(k));
    if (!sections.length) { alert('가져올 항목이 없습니다.'); return; }
    if (!confirm(`${sections.length}개 항목을 덮어씁니다:\n${sections.join(', ')}\n\n계속할까요?`)) { file.value = ''; return; }
    out.classList.remove('hidden');
    out.textContent = '';
    for (const s of sections) {
      try { await replaceSection(s, data[s]); out.textContent += `✅ ${s}\n`; }
      catch (e) { out.textContent += `❌ ${s}: ${e.message}\n`; }
    }
    if (skipped.length) out.textContent += `건너뜀(이 앱에서 쓰지 않는 항목): ${skipped.join(', ')}\n`;
    out.textContent += '끝났습니다.';
    file.value = '';
  });

  wrap.append(accounts, imp);
  const grid = host.querySelector('.grid');
  if (grid) {
    grid.after(wrap);
    const btn = el('button', 'px-2 py-2 bg-gray-800 text-white rounded hover:bg-gray-900', '⚙️ admin');
    btn.type = 'button'; btn.id = 'hannahAdminToolsBtn';
    grid.append(btn);
    btn.addEventListener('click', () => {
      // 원래 관리 패널들은 닫고 이 패널만 열고 닫는다(원래 버튼들과 같은 동작)
      for (const b of grid.querySelectorAll('button[id]')) {
        if (b === btn) continue;
        const panelId = b.id.replace(/Btn$/, 'Panel');
        document.getElementById(panelId)?.classList.add('hidden');
      }
      wrap.classList.toggle('hidden');
      try { if (!wrap.classList.contains('hidden')) globalThis.hannahStorage?.session.removeItem('adminLastPanel'); } catch { /* 무시 */ }
    });
    // 원래 버튼을 누르면 이 패널은 닫는다
    for (const b of grid.querySelectorAll('button[id]')) {
      if (b !== btn) b.addEventListener('click', () => wrap.classList.add('hidden'));
    }
  } else {
    host.append(wrap);
  }
  whenReady().then(() => setupStudentAdmin(wrap, {
    loadXlsx,
    setSetting: (key, value) => rtdbSet(['hannahSettings', key], value),
  }));
}

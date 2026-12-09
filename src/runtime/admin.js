// 관리자 로그인 = 학교 구글 계정.
// 원래 화면의 "관리자 비밀번호" 자리는 그대로 두고, 그 비밀번호 칸에 이 페이지만 아는
// 임시 값(ADMIN_TOKEN)을 넣어 주는 방식으로 원래 로그인 흐름을 그대로 탄다.
// 실제로 저장할 수 있는지는 서버(hannah.rtdb_is_admin)가 매번 다시 확인한다.
import { supabase } from '../supabase.js';
import { ADMIN_TOKEN, replaceSection } from './rtdb.js';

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
  } catch (e) { console.warn('[admin] 관리자 확인 실패', e?.message ?? e); }
  return status;
}
export const adminStatus = () => status;

function pageUrl() {
  const u = new URL(location.href);
  u.hash = '';
  for (const k of ['code', 'error', 'error_description']) u.searchParams.delete(k);
  return u.href;
}
export function startGoogleLogin(intent) {
  try { sessionStorage.setItem(INTENT_KEY, intent); } catch { /* 무시 */ }
  return supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: pageUrl(), queryParams: { prompt: 'select_account' } } });
}
export function takeIntent() {
  let v = null;
  try { v = sessionStorage.getItem(INTENT_KEY); sessionStorage.removeItem(INTENT_KEY); } catch { /* 무시 */ }
  return v;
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

  if (takeIntent() === 'index') {
    if (status.is_admin) afterPageStarts(enter);
    else { form.classList.remove('hidden'); explain(); }
  }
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
  const wrap = el('div', 'mt-8 border-t pt-6 space-y-6');
  wrap.id = 'hannahAdminTools';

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
  input.type = 'email'; input.placeholder = 'teacher@bmrschool.org';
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
  add.addEventListener('click', async () => {
    const email = input.value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) { alert('메일 주소를 확인해 주세요.'); return; }
    const { error } = await supabase.rpc('rtdb_admin_add', { p_email: email });
    if (error) alert('추가 실패: ' + error.message); else { input.value = ''; reload(); }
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
  host.append(wrap);
}

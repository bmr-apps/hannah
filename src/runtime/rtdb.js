// Firebase Realtime Database 와 같은 모양의 함수(ref/set/get/onValue/runTransaction)를
// Supabase(hannah.rtdb 표와 rtdb_* 함수)로 바꿔 주는 연결 모듈.
// 원래 화면 코드(legacy/*.html)는 Firebase 를 쓰던 그대로 이 모듈을 불러 쓴다.
//
//  · 처음 열 때 모든 칸(section)을 한 번에 읽어 둔다.
//  · 그 뒤로는 "바뀐 부분만" 받는다: 누가 저장하면 실시간 알림(broadcast)에 바뀐 내용이 실려 오고,
//    알림을 놓쳐도 몇 초마다 rtdb_changes 로 내 rev 이후의 변경 기록만 받아 그대로 반영한다.
//  · 쓰기는 화면에 먼저 반영하고(Firebase 처럼) 서버에 보낸다. 실패하면 서버 값으로 되돌린다.
//  · runTransaction 은 실제로 바뀐 항목만 비교해 저장한다 — 다른 자리를 신청한 학생끼리는 충돌하지 않고,
//    같은 자리를 동시에 노린 경우에만 서버가 알려 준 최신 값으로 곧바로 다시 계산한다.
import { supabase } from '../supabase.js';

const POLL_MS = 8000;
const CHANNEL = 'hannah-rtdb';
const BROADCAST_LIMIT = 30000; // 알림에 실을 수 있는 변경 내용 크기(넘으면 알림만 보내고 받는 쪽이 기록을 읽음)

// 관리자 비밀번호 칸은 서버에 두지 않는다. 화면 코드가 비교하는 값은 이 페이지에서만 쓰는
// 아무도 모르는 임시 값이고, 관리자 확인은 구글 로그인(admin.js)이 한다.
const adminToken = (crypto.randomUUID?.() ?? String(Math.random())) + '-' + Date.now().toString(36);
export const ADMIN_TOKEN = adminToken;
const VIRTUAL = { adminPassword: () => adminToken };

// 누구나 저장할 수 있는 칸(서버 hannah.rtdb_sections.public_write 와 같게 유지).
// 나머지 칸은 관리자만 저장할 수 있다. 원래 화면은 학생 화면에서도 지난 날짜 설정 정리 등으로
// 관리자 칸을 저장하려 하는데, 서버가 거절하면 값이 되돌아가며 다시 저장을 시도해 화면이 끝없이 다시 그려진다.
// 그래서 관리자가 아니면 그런 저장은 이 화면에만 반영하고 서버에는 보내지 않는다(정리는 관리자 화면에서 이뤄진다).
const PUBLIC_SECTIONS = new Set(['bookings', 'archivedBookings', 'chromebookBookings', 'bibleReading']);
let adminWrites = false;
export function allowAdminWrites(on) { adminWrites = !!on; }
const localOnly = (section) => !adminWrites && !PUBLIC_SECTIONS.has(section);

const cache = new Map();          // section -> { value, rev }
const listeners = new Set();      // { parts, callback, last }
let ready = null;
let channel = null;

const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function snapshot(value, key = null) {
  const v = value ?? null;
  return {
    key,
    val: () => clone(v),
    exists: () => v != null,
    forEach(fn) {
      if (v && typeof v === 'object') for (const k of Object.keys(v)) if (fn(snapshot(v[k], k)) === true) return true;
      return false;
    },
    child: (path) => {
      const p = String(path).split('/').filter(Boolean);
      return snapshot(at(v, p), p.at(-1) ?? null);
    },
  };
}

function at(node, parts) {
  let cur = node;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return null;
    cur = Object.hasOwn(cur, p) ? cur[p] : null;
  }
  return cur ?? null;
}

// 서버(hannah.rtdb_clean)와 같은 규칙: null·빈 객체·빈 배열은 없앤다
function cleanValue(v) {
  if (v === undefined || v === null) return null;
  if (Array.isArray(v)) {
    const out = v.map((x) => { const c = cleanValue(x); return c === null ? null : c; });
    return out.length ? out : null;
  }
  if (typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) { const c = cleanValue(x); if (c !== null) out[k] = c; }
    return Object.keys(out).length ? out : null;
  }
  if (typeof v === 'number' && !Number.isFinite(v)) return null;
  return v;
}

// 서버(hannah.rtdb_put)와 같은 규칙
function put(tree, parts, value) {
  if (!parts.length) return value;
  const [k, ...rest] = parts;
  if (Array.isArray(tree) && /^\d{1,6}$/.test(k)) {
    const arr = tree.slice();
    const idx = Number(k);
    while (arr.length <= idx) arr.push(null);
    arr[idx] = put(arr[idx] ?? null, rest, value);
    while (arr.length && arr[arr.length - 1] === null) arr.pop();
    return arr.length ? arr : null;
  }
  const node = isPlainObject(tree) ? { ...tree } : {};
  const child = put(node[k] ?? null, rest, value);
  if (child === null || (isPlainObject(child) && !Object.keys(child).length)) delete node[k];
  else node[k] = child;
  return Object.keys(node).length ? node : null;
}

function rootValue() {
  const root = {};
  for (const [s, { value }] of cache) if (value != null) root[s] = value;
  for (const [s, fn] of Object.entries(VIRTUAL)) root[s] = fn();
  return root;
}

function valueAt(parts) {
  if (!parts.length) return rootValue();
  const [section, ...rest] = parts;
  if (VIRTUAL[section]) return rest.length ? null : VIRTUAL[section]();
  return at(cache.get(section)?.value ?? null, rest);
}

function notify(section) {
  for (const l of listeners) {
    if (l.parts.length && section && l.parts[0] !== section) continue;
    deliver(l);
  }
}

function deliver(l) {
  const value = valueAt(l.parts);
  const encoded = JSON.stringify(value);
  if (encoded === l.last) return;
  l.last = encoded;
  try { l.callback(snapshot(value, l.parts.at(-1) ?? null)); }
  catch (e) { console.error('[rtdb] onValue 처리 중 오류', e); }
}

// ── 서버에서 받기 ─────────────────────────────────────────────────────
async function fetchSections(sections) {
  const { data, error } = await supabase.rpc('rtdb_get', { p_sections: sections ?? null });
  if (error) throw error;
  const changed = [];
  for (const row of data ?? []) {
    const old = cache.get(row.section);
    if (!old || old.rev !== Number(row.rev) || JSON.stringify(old.value) !== JSON.stringify(row.value)) changed.push(row.section);
    cache.set(row.section, { value: row.value ?? null, rev: Number(row.rev) });
  }
  return changed;
}

async function refresh(sections) {
  const changed = await fetchSections(sections);
  for (const s of changed) notify(s);
}

// 내 rev 이후의 변경 기록만 받아 반영한다(기록이 모자라면 그 칸만 통째로 다시 읽음)
let syncTimer = null;
let syncing = false;
let syncAgain = false;
function scheduleSync(delay = 150) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(runSync, delay);
}
async function runSync() {
  if (syncing) { syncAgain = true; return; }
  syncing = true;
  try {
    const since = {};
    for (const [s, { rev }] of cache) since[s] = rev;
    const { data, error } = await supabase.rpc('rtdb_changes', { p_since: since });
    if (error) throw error;
    const full = [];
    for (const [section, info] of Object.entries(data ?? {})) {
      if (info.full) { full.push(section); continue; }
      const cur = cache.get(section) ?? { value: null, rev: 0 };
      if (Number(info.rev) <= cur.rev) continue;
      let value = cur.value;
      for (const c of info.changes ?? []) if (Number(c.rev) > cur.rev) value = put(value, c.path ?? [], c.value ?? null);
      cache.set(section, { value, rev: Number(info.rev) });
      notify(section);
    }
    if (full.length) await refresh(full);
  } catch (e) {
    console.warn('[rtdb] 변경 확인 실패', e?.message ?? e);
  } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; scheduleSync(); }
  }
}

function onBroadcast(payload) {
  const section = payload?.section;
  const rev = Number(payload?.rev);
  if (!section || !Number.isFinite(rev)) return;
  const cur = cache.get(section);
  if (!cur || cur.rev >= rev) return;
  if (Array.isArray(payload.changes) && cur.rev === rev - 1) {
    let value = cur.value;
    for (const c of payload.changes) value = put(value, c.path ?? [], c.value ?? null);
    cache.set(section, { value, rev });
    notify(section);
  } else {
    scheduleSync();
  }
}

function startSync() {
  try {
    channel = supabase.channel(CHANNEL, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'rev' }, ({ payload }) => onBroadcast(payload))
      .subscribe();
  } catch (e) { console.warn('[rtdb] 실시간 알림 연결 실패 — 주기적 확인만 사용', e); }
  setInterval(() => { if (document.visibilityState !== 'hidden') scheduleSync(0); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleSync(0); });
  window.addEventListener('online', () => scheduleSync(0));
}

function announce(section, rev, changes) {
  try {
    const payload = { section, rev };
    if (changes && JSON.stringify(changes).length < BROADCAST_LIMIT) payload.changes = changes;
    channel?.send({ type: 'broadcast', event: 'rev', payload });
  } catch { /* 알림 실패는 주기적 확인이 메운다 */ }
}

// 내가 저장한 결과를 화면 기억에 반영한다. 서버 rev 가 바로 다음 번호면 그대로 맞추고,
// 그사이 다른 사람이 저장했으면(rev 가 건너뜀) 내 것만 먼저 반영하고 나머지는 변경 기록으로 받는다.
function commitLocal(section, beforeRev, rev, changes) {
  const cur = cache.get(section) ?? { value: null, rev: 0 };
  let value = cur.value;
  for (const c of changes) value = put(value, c.path, clone(c.value));
  if (cur.rev === beforeRev && rev === beforeRev + 1) cache.set(section, { value, rev });
  else { cache.set(section, { value, rev: Math.min(cur.rev, rev - 1) }); scheduleSync(); }
  notify(section);
  announce(section, rev, changes);
}

export function whenReady() {
  if (!ready) {
    ready = (async () => {
      for (let attempt = 0; ; attempt++) {
        try { await fetchSections(null); break; }
        catch (e) {
          console.warn('[rtdb] 처음 읽기 실패, 다시 시도', e?.message ?? e);
          await new Promise((r) => setTimeout(r, Math.min(8000, 500 * 2 ** attempt)));
        }
      }
      startSync();
    })();
  }
  return ready;
}

// ── 서버에 쓰기 ───────────────────────────────────────────────────────
function rpcError(error) {
  const msg = String(error?.message ?? error);
  const e = new Error(
    msg.includes('rtdb_forbidden') ? '관리자로 로그인해야 저장할 수 있습니다.'
      : msg.includes('rtdb_too_large') ? '저장할 데이터가 너무 큽니다.'
        : msg,
  );
  e.code = msg.includes('rtdb_conflict') ? 'conflict' : msg.includes('rtdb_forbidden') ? 'forbidden' : 'error';
  return e;
}

async function write(parts, value, expectedRev = null) {
  const { data, error } = await supabase.rpc('rtdb_set', {
    p_path: parts, p_value: value === undefined ? null : value, p_expected_rev: expectedRev,
  });
  if (error) throw rpcError(error);
  return Number(data);
}

// runTransaction 결과 중 실제로 바뀐 하위 항목만, "읽었을 때 값 그대로일 때만" 저장한다.
async function writeChangedKeys(parts, oldValue, newValue) {
  const before = oldValue ?? {};
  const after = newValue ?? {};
  const changes = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[key] ?? null;
    const b = after[key] ?? null;
    if (JSON.stringify(a) !== JSON.stringify(b)) changes.push({ key, expected: a, value: b });
  }
  if (!changes.length) return { rev: null, changes };
  const { data, error } = await supabase.rpc('rtdb_set_keys', { p_path: parts, p_changes: changes });
  if (error) throw rpcError(error);
  if (!data?.ok) {
    // 같은 항목을 누가 먼저 바꿨다 → 서버가 알려 준 지금 값을 화면 기억에 넣고 다시 계산하게 한다
    const section = parts[0];
    const cur = cache.get(section) ?? { value: null, rev: 0 };
    let value = cur.value;
    for (const [key, v] of Object.entries(data?.current ?? {})) value = put(value, [...parts.slice(1), key], v);
    cache.set(section, { value, rev: cur.rev });
    const e = new Error('conflict'); e.code = 'conflict'; e.patched = true;
    throw e;
  }
  return { rev: Number(data.rev), changes };
}

// ── Firebase 와 같은 이름의 함수들 ─────────────────────────────────────
const app = { name: '[hannah]' };
export const initializeApp = () => app;
export const getApps = () => [app];
export const getApp = () => app;
export const getDatabase = () => app;
export const getAuth = () => app;
export const signInAnonymously = async () => ({ user: { uid: 'anonymous' } });

export function ref(_db, path = '') {
  return String(path ?? '').split('/').filter(Boolean);
}
export const child = (parent, path) => [...parent, ...String(path).split('/').filter(Boolean)];

export async function get(parts) {
  await whenReady();
  const section = parts[0];
  if (!section) await refresh(null);
  else if (!VIRTUAL[section]) await refresh([section]);
  return snapshot(valueAt(parts), parts.at(-1) ?? null);
}

export function onValue(parts, callback) {
  const l = { parts, callback, last: undefined };
  listeners.add(l);
  whenReady().then(() => { if (listeners.has(l)) deliver(l); });
  return () => listeners.delete(l);
}

export async function set(parts, value) {
  await whenReady();
  const section = parts[0];
  if (!section) throw new Error('최상위 전체는 한 번에 쓸 수 없습니다.');
  if (VIRTUAL[section]) return; // 관리자 비밀번호 변경 등: 이제 구글 로그인으로 관리하므로 저장하지 않는다
  const v = cleanValue(clone(value));
  const path = parts.slice(1);
  const before = cache.get(section) ?? { value: null, rev: 0 };
  cache.set(section, { value: put(clone(before.value), path, v), rev: before.rev });
  notify(section);
  if (localOnly(section)) return;
  try {
    const rev = await write(parts, v);
    commitLocal(section, before.rev, rev, [{ path, value: v }]);
  } catch (e) {
    await refresh([section]).catch(() => {});
    throw e;
  }
}
export const remove = (parts) => set(parts, null);
export async function update(parts, values) {
  for (const [k, v] of Object.entries(values ?? {})) await set([...parts, ...k.split('/').filter(Boolean)], v);
}

export async function runTransaction(parts, updateFn) {
  await whenReady();
  const section = parts[0];
  if (!section || VIRTUAL[section]) throw new Error('이 위치에는 runTransaction 을 쓸 수 없습니다.');
  const base = parts.slice(1);
  // 많은 학생이 같은 자리를 한꺼번에 신청해도 끝까지 처리되도록, 횟수가 아니라 시간(25초)으로 제한한다
  const deadline = Date.now() + 25000;
  for (let attempt = 0; Date.now() < deadline; attempt++) {
    const cur = cache.get(section) ?? { value: null, rev: 0 };
    const oldValue = at(cur.value, base);
    const next = updateFn(clone(oldValue));
    if (next === undefined) return { committed: false, snapshot: snapshot(oldValue) };
    const v = cleanValue(clone(next));
    if (localOnly(section)) {
      cache.set(section, { value: put(clone(cur.value), base, v), rev: cur.rev });
      notify(section);
      return { committed: true, snapshot: snapshot(v) };
    }
    try {
      if (isPlainObject(oldValue ?? {}) && isPlainObject(v ?? {})) {
        const r = await writeChangedKeys(parts, oldValue, v);
        if (r.rev !== null) commitLocal(section, cur.rev, r.rev, r.changes.map((c) => ({ path: [...base, c.key], value: c.value })));
      } else {
        const rev = await write(parts, v, cur.rev);
        commitLocal(section, cur.rev, rev, [{ path: base, value: v }]);
      }
      return { committed: true, snapshot: snapshot(v) };
    } catch (e) {
      if (e.code !== 'conflict') throw e;
      if (!e.patched) await refresh([section]);
      await new Promise((r) => setTimeout(r, Math.random() * Math.min(400, 20 + attempt * 20)));
    }
  }
  throw new Error('다른 사람이 동시에 저장하고 있어 잠시 뒤 다시 시도해 주세요.');
}

// 관리자 화면의 "Firebase 데이터 가져오기"가 쓴다 (칸 하나를 통째로 바꿈)
export async function replaceSection(section, value) {
  await whenReady();
  const rev = await write([section], cleanValue(clone(value)));
  await refresh([section]);
  announce(section, rev, null);
  return rev;
}
export const knownSections = () => [...cache.keys()];
// 지금 화면이 가진 값을 바로 읽는다(onValue 없이 한 번만 필요할 때)
export const peek = (path) => clone(valueAt(ref(null, path)));

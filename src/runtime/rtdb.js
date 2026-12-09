// Firebase Realtime Database 와 같은 모양의 함수(ref/set/get/onValue/runTransaction)를
// Supabase(hannah.rtdb 표와 rtdb_* 함수)로 바꿔 주는 연결 모듈.
// 원래 화면 코드(legacy/*.html)는 Firebase 를 쓰던 그대로 이 모듈을 불러 쓴다.
//
//  · 처음 열 때 모든 칸(section)을 한 번에 읽어 둔다.
//  · 바뀐 칸만 다시 읽는다: 누가 쓰면 실시간 알림(broadcast)으로, 알림을 놓쳐도 몇 초마다 rev 비교로.
//  · 쓰기는 화면에 먼저 반영하고(Firebase 처럼) 서버에 보낸다. 실패하면 서버 값으로 되돌린다.
//  · runTransaction 은 rev 를 비교해 다른 사람이 먼저 쓴 경우 최신 값으로 다시 계산한다.
import { supabase } from '../supabase.js';

const POLL_MS = 8000;
const CHANNEL = 'hannah-rtdb';

// 관리자 비밀번호 칸은 서버에 두지 않는다. 화면 코드가 비교하는 값은 이 페이지에서만 쓰는
// 아무도 모르는 임시 값이고, 관리자 확인은 구글 로그인(admin.js)이 한다.
const adminToken = (crypto.randomUUID?.() ?? String(Math.random())) + '-' + Date.now().toString(36);
export const ADMIN_TOKEN = adminToken;
const VIRTUAL = { adminPassword: () => adminToken };

const cache = new Map();          // section -> { value, rev }
const listeners = new Set();      // { parts, callback, last }
let ready = null;
let channel = null;

const clone = (v) => (v == null ? null : JSON.parse(JSON.stringify(v)));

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
    child: (path) => snapshot(at(v, String(path).split('/').filter(Boolean)), String(path).split('/').filter(Boolean).at(-1) ?? null),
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
  const node = tree && typeof tree === 'object' && !Array.isArray(tree) ? { ...tree } : {};
  const child = put(node[k] ?? null, rest, value);
  if (child === null || (typeof child === 'object' && !Array.isArray(child) && !Object.keys(child).length)) delete node[k];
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

let pendingRefresh = new Set();
let refreshTimer = null;
function scheduleRefresh(section) {
  pendingRefresh.add(section);
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    const list = [...pendingRefresh];
    pendingRefresh = new Set();
    refresh(list).catch((e) => console.warn('[rtdb] 다시 읽기 실패', e));
  }, 120);
}

async function poll() {
  try {
    const { data, error } = await supabase.rpc('rtdb_revs');
    if (error) throw error;
    for (const [section, rev] of Object.entries(data ?? {})) {
      if ((cache.get(section)?.rev ?? -1) !== Number(rev)) scheduleRefresh(section);
    }
  } catch (e) { console.warn('[rtdb] 변경 확인 실패', e?.message ?? e); }
}

function startSync() {
  try {
    channel = supabase.channel(CHANNEL, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'rev' }, ({ payload }) => {
        const s = payload?.section;
        if (s && (cache.get(s)?.rev ?? -1) < Number(payload.rev)) scheduleRefresh(s);
      })
      .subscribe();
  } catch (e) { console.warn('[rtdb] 실시간 알림 연결 실패 — 주기적 확인만 사용', e); }
  setInterval(() => { if (document.visibilityState !== 'hidden') poll(); }, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') poll(); });
  window.addEventListener('online', poll);
}

function announce(section, rev) {
  try { channel?.send({ type: 'broadcast', event: 'rev', payload: { section, rev } }); } catch { /* 알림 실패는 주기적 확인이 메운다 */ }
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
  const before = cache.get(section) ?? { value: null, rev: 0 };
  cache.set(section, { value: put(clone(before.value), parts.slice(1), v), rev: before.rev });
  notify(section);
  try {
    const rev = await write(parts, v);
    const cur = cache.get(section);
    if (rev === before.rev + 1) cache.set(section, { value: cur.value, rev });
    else scheduleRefresh(section);
    announce(section, rev);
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
  for (let attempt = 0; attempt < 15; attempt++) {
    const cur = cache.get(section) ?? { value: null, rev: 0 };
    const oldValue = at(cur.value, parts.slice(1));
    const next = updateFn(clone(oldValue));
    if (next === undefined) return { committed: false, snapshot: snapshot(oldValue) };
    const v = cleanValue(clone(next));
    try {
      const rev = await write(parts, v, cur.rev);
      cache.set(section, { value: put(clone(cur.value), parts.slice(1), v), rev });
      notify(section);
      announce(section, rev);
      return { committed: true, snapshot: snapshot(v) };
    } catch (e) {
      if (e.code !== 'conflict') throw e;
      await refresh([section]);
      await new Promise((r) => setTimeout(r, 30 + Math.random() * 120 * (attempt + 1)));
    }
  }
  throw new Error('다른 사람이 동시에 저장하고 있어 잠시 뒤 다시 시도해 주세요.');
}

// 관리자 화면의 "Firebase 데이터 가져오기"가 쓴다 (칸 하나를 통째로 바꿈)
export async function replaceSection(section, value) {
  await whenReady();
  const rev = await write([section], cleanValue(clone(value)));
  await refresh([section]);
  announce(section, rev);
  return rev;
}
export const knownSections = () => [...cache.keys()];

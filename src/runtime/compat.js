// 원래 화면(legacy/*.html)을 BMR APPS 공용 주소의 규칙(CSP·저장소 이름표) 안에서
// 그대로 돌리기 위한 도우미. 변환 스크립트(scripts/port-legacy.mjs)가 원본 코드에서
//   onclick="…"  → data-onclick="…"
//   onchange="…" → data-onchange="…"
//   style="…"    → data-style="…"
//   localStorage / sessionStorage → hannahStorage.local / hannahStorage.session
// 로 이름만 바꿔 두면, 여기서 그 뜻대로 동작하게 해 준다.
//  · 인라인 이벤트: "window.함수(인자…)" 모양만 해석해서 부른다(코드 문자열을 실행하지 않음).
//  · 인라인 스타일: CSSOM(el.style.cssText)으로 넣는다 — CSP(style-src 'self')에 걸리지 않음.
//  · 인쇄용 새 창(window.open + document.write)도 같은 방식으로 스타일을 살린다.
import { PREFIX } from '../store.js';

// ── 1. 저장소 이름표(hannah:) ───────────────────────────────────────────
function wrapStorage(name) {
  const area = () => { try { return globalThis[name] ?? null; } catch { return null; } };
  return {
    getItem: (k) => area()?.getItem(PREFIX + k) ?? null,
    setItem: (k, v) => area()?.setItem(PREFIX + k, String(v)),
    removeItem: (k) => area()?.removeItem(PREFIX + k),
  };
}
globalThis.hannahStorage = { local: wrapStorage('localStorage'), session: wrapStorage('sessionStorage') };

// ── 2. 인라인 이벤트 (data-onclick / data-onchange) ─────────────────────
// 허용하는 모양: window.fn(…), fn(…), location.reload(), 여러 개면 ; 로 구분
// 인자: '문자열' "문자열" 숫자 true false null undefined this.value this.checked
function tokenizeArgs(src, el) {
  const args = [];
  let i = 0;
  const skip = () => { while (i < src.length && /\s/.test(src[i])) i++; };
  while (true) {
    skip();
    if (i >= src.length) break;
    const c = src[i];
    if (c === "'" || c === '"') {
      let s = ''; i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === '\\' && i + 1 < src.length) {
          const n = src[i + 1];
          s += n === 'n' ? '\n' : n === 't' ? '\t' : n;
          i += 2;
        } else s += src[i++];
      }
      i++; args.push(s);
    } else {
      const m = /^[^,]+/.exec(src.slice(i));
      const tok = (m ? m[0] : '').trim(); i += m ? m[0].length : 0;
      if (tok === 'this.value') args.push(el.value);
      else if (tok === 'this.checked') args.push(el.checked);
      else if (tok === 'this') args.push(el);
      else if (tok === 'true' || tok === 'false') args.push(tok === 'true');
      else if (tok === 'null') args.push(null);
      else if (tok === 'undefined') args.push(undefined);
      else if (/^-?\d+(\.\d+)?$/.test(tok)) args.push(Number(tok));
      else throw new Error('해석할 수 없는 인자: ' + tok);
    }
    skip();
    if (src[i] === ',') i++;
  }
  return args;
}

function runInline(code, el, event) {
  for (const stmt of code.split(/;(?=(?:[^'"]|'[^']*'|"[^"]*")*$)/)) {
    const s = stmt.trim();
    if (!s) continue;
    if (s === 'location.reload()') { location.reload(); continue; }
    if (s === 'event.stopPropagation()') { event.stopPropagation(); continue; }
    if (s === 'event.preventDefault()' || s === 'return false') { event.preventDefault(); continue; }
    const m = /^(?:window\.)?([A-Za-z_$][\w$]*)\s*\(([\s\S]*)\)$/.exec(s);
    if (!m) { console.warn('[compat] 해석하지 못한 이벤트 코드:', s); continue; }
    const fn = window[m[1]];
    if (typeof fn !== 'function') { console.warn('[compat] 없는 함수:', m[1]); continue; }
    fn.apply(el, tokenizeArgs(m[2], el));
  }
}

for (const type of ['click', 'change', 'input']) {
  document.addEventListener(type, (event) => {
    const el = event.target?.closest?.(`[data-on${type}]`);
    if (!el) return;
    try { runInline(el.getAttribute(`data-on${type}`), el, event); }
    catch (e) { console.error('[compat] 이벤트 처리 오류', e); }
  });
}

// ── 3. 인라인 스타일 (data-style, 그리고 복사해 온 style 속성) ───────────
function applyStyles(root) {
  const apply = (el) => {
    const s = el.getAttribute('data-style');
    if (s != null && el.dataset.styleApplied !== s) { el.style.cssText = s; el.dataset.styleApplied = s; }
  };
  if (root.nodeType === 1 && root.hasAttribute('data-style')) apply(root);
  root.querySelectorAll?.('[data-style]').forEach(apply);
}
applyStyles(document);
new MutationObserver((records) => {
  for (const r of records) {
    if (r.type === 'attributes') applyStyles(r.target);
    else r.addedNodes.forEach((n) => { if (n.nodeType === 1) applyStyles(n); });
  }
}).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-style'] });

// ── 4. 인쇄용 새 창 ────────────────────────────────────────────────────
// 새 창은 이 페이지의 CSP 를 물려받아 <style> 과 style="…" 이 막힌다. document.close() 직후
// 같은 내용을 CSSOM(adoptedStyleSheets, el.style.cssText)으로 다시 넣어 원래 모양을 살린다.
function fixPopupDocument(doc) {
  const win = doc.defaultView;
  const sheets = [];
  doc.querySelectorAll('style').forEach((st) => {
    try { const sh = new win.CSSStyleSheet(); sh.replaceSync(st.textContent); sheets.push(sh); }
    catch (e) { console.warn('[compat] 인쇄 창 스타일 적용 실패', e); }
  });
  if (sheets.length) doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, ...sheets];
  doc.querySelectorAll('[style],[data-style]').forEach((el) => {
    const s = el.getAttribute('data-style') ?? el.getAttribute('style');
    if (s) el.style.cssText = s;
  });
}
const nativeOpen = window.open.bind(window);
window.open = (...args) => {
  const w = nativeOpen(...args);
  if (!w) return w;
  try {
    const doc = w.document;
    const close = doc.close.bind(doc);
    doc.close = () => { close(); try { fixPopupDocument(doc); } catch (e) { console.warn(e); } };
  } catch { /* 다른 주소 창이면 손대지 않음 */ }
  return w;
};

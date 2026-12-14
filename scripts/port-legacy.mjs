#!/usr/bin/env node
// 지금 Netlify 에서 쓰는 원본 화면(legacy/*.html)을 BMR APPS 용 화면으로 그대로 옮긴다.
// 원본을 고칠 일이 생기면 원본만 고친 뒤 이 스크립트를 다시 돌리면 된다(2027년 2월까지 계속 동기화).
//
//   node scripts/port-legacy.mjs --import "<원본 폴더>"   원본 폴더의 index.html·cleaning_duty_3.html 을
//                                                         legacy/ 로 가져온 뒤(Firebase 설정값은 지움) 변환
//   node scripts/port-legacy.mjs                         legacy/ 에 있는 원본으로 변환만
//
// 하는 일 (원본 코드의 동작은 바꾸지 않고 "주소 규칙"만 맞춘다)
//  · Firebase 불러오기 주소 → src/runtime/rtdb.js (같은 이름의 함수를 Supabase 로 구현)
//  · <script type="module"> 안의 코드 → src/generated/<화면>-<번호>.js
//  · <style> → src/generated/<화면>.css (메인 화면은 Tailwind 를 CDN 대신 함께 빌드)
//  · onclick=/onchange=/style= → data-onclick=/data-onchange=/data-style= (src/runtime/compat.js 가 처리)
//  · localStorage/sessionStorage → hannahStorage.local/session (이름 앞에 'hannah:' 자동)
//  · 엑셀 라이브러리 CDN → 같은 주소의 vendor/xlsx.full.min.js (npm 의 xlsx 에서 복사)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const LEGACY = join(ROOT, 'legacy');
const GEN = join(ROOT, 'src', 'generated');
const PAGES = [
  { file: 'index.html', name: 'index', tailwind: true },
  { file: 'cleaning_duty_3.html', name: 'cleaning', tailwind: false },
];

// ── 새 사이트에만 적용하는 변경 ─────────────────────────────────────────
// Netlify 원본(legacy/)은 그대로 두고, 변환할 때만 아래 부분을 바꾼다. 원본이 바뀌어 찾을 글이
// 정확히 한 번 나오지 않으면 변환을 멈추고 알려 준다(조용히 빠지는 일이 없도록).
const NEW_SITE_PATCHES = {
  'index.html': [
    {
      why: '동아리·밴드·찬양팀·축제 강의실: 순서와 상관없이 같은 날 1건 추가 허용(화면 판단)',
      from: 'for (let booking of myBookings) {',
      to: 'for (let booking of [...myBookings, { room, slot: timeslot }]) { // 새 사이트: 지금 신청하려는 강의실도 함께 확인(순서 무관)',
    },
    {
      why: '동아리·밴드·찬양팀·축제 강의실: 순서와 상관없이 같은 날 1건 추가 허용(저장 직전 판단)',
      from: 'for (let booking of alreadyBooked) {',
      to: 'for (let booking of [...alreadyBooked, { room: classroom, slot: timeSlot }]) { // 새 사이트: 지금 신청하려는 강의실도 함께 확인(순서 무관)',
    },
    {
      why: '9학년(필리핀) 크롬북: 관리자 반 버튼에 9-1·9-2반 추가, 반 전환에 쓰는 목록',
      from: 'function getCbStudentSid(s) { return `${s.grade}_${getCbStudentClass(s)}_${s.number}`; }',
      to: 'function getCbStudentSid(s) { return `${s.grade}_${getCbStudentClass(s)}_${s.number}`; }\n' +
        "    const CB_CLASSES_ALL = [...CB_CLASSES, { label: '9-1반', grade: '9', cls: '1' }, { label: '9-2반', grade: '9', cls: '2' }]; // 새 사이트: 9학년(필리핀)은 관리 화면에만\n" +
        '    window.__hannahCbActive = () => activeChromebookClass;',
    },
    {
      why: '9학년(필리핀) 크롬북: 반 버튼 강조에 9학년 반 포함',
      from: 'CB_CLASSES.forEach(c => {\n        const btn = document.getElementById(`cbClassBtn_${c.grade}_${c.cls}`);',
      to: 'CB_CLASSES_ALL.forEach(c => {\n        const btn = document.getElementById(`cbClassBtn_${c.grade}_${c.cls}`);',
    },
    {
      why: '9학년(필리핀) 크롬북: 반 학생 목록에 9학년(성경읽기 전용) 명단 포함',
      from: 'const all = [...rosterMonWed, ...rosterTueThu];',
      to: 'const all = [...rosterMonWed, ...rosterTueThu, ...(window.__hannahExtraRoster?.() || [])];',
    },
    {
      why: '9학년(필리핀) 크롬북: 학생 신청 화면에서 9학년 찾기',
      from: 'const allRosters = [...rosterMonWed, ...rosterTueThu];\n      const found = allRosters.find(s =>',
      to: 'const allRosters = [...rosterMonWed, ...rosterTueThu, ...(window.__hannahExtraRoster?.() || [])];\n      const found = allRosters.find(s =>',
    },
    {
      why: '9학년(필리핀) 크롬북: 신청 가능 시간은 9학년 설정(필리핀 시간)으로 확인',
      from: "const cbS = bookingTimes.cbStart || '08:00';\n      const cbE = bookingTimes.cbEnd   || '23:35';\n      if (!isTimeInRangeNow(cbS, cbE)) {",
      to: "const cbW = window.__hannahCbWindow?.(classKey) || null; // 새 사이트: 9학년은 필리핀 시간 설정\n" +
        "      const cbS = cbW ? cbW.start : (bookingTimes.cbStart || '08:00');\n      const cbE = cbW ? cbW.end : (bookingTimes.cbEnd   || '23:35');\n" +
        "      if (cbW ? !cbW.open : !isTimeInRangeNow(cbS, cbE)) {",
    },
    {
      why: '안내 문구',
      from: '<b>배정 된 강의실을 먼저 신청 후 같은 날 1개의 강의실을 추가로 신청</b>',
      to: '<b>신청 순서와 상관없이 같은 날 1개의 강의실을 추가로 신청</b>',
    },
  ],
};
function applyPatches(file, html) {
  for (const p of NEW_SITE_PATCHES[file] ?? []) {
    const n = html.split(p.from).length - 1;
    if (n !== 1) { console.error(`${file}: 새 사이트 변경 "${p.why}" 을 적용할 곳을 찾지 못했습니다(${n}곳). 원본이 바뀌었는지 확인하세요.`); process.exit(1); }
    html = html.replace(p.from, p.to);
  }
  return html;
}

const args = process.argv.slice(2);
const importIdx = args.indexOf('--import');
if (importIdx >= 0) {
  const from = args[importIdx + 1];
  if (!from) { console.error('--import 뒤에 원본 폴더를 적어 주세요.'); process.exit(1); }
  mkdirSync(LEGACY, { recursive: true });
  for (const p of PAGES) {
    const raw = readFileSync(join(from, p.file), 'utf8').replace(/\r\n?/g, '\n');
    // 공개 저장소이므로 Firebase 접속 설정값은 남기지 않는다 (변환본은 어차피 쓰지 않음)
    const clean = raw.replace(/\{\s*apiKey:[\s\S]*?\n\s*\}/g, '{ /* Firebase 설정값은 저장소에 남기지 않음 */ }');
    if (/firebaseio|firebasedatabase\.app|AIza[0-9A-Za-z_-]{20,}/.test(clean)) {
      console.error(`${p.file}: Firebase 설정값을 다 지우지 못했습니다. 확인이 필요합니다.`); process.exit(1);
    }
    writeFileSync(join(LEGACY, p.file), clean);
    console.log(`가져옴: ${p.file}`);
  }
}

rmSync(GEN, { recursive: true, force: true });
mkdirSync(GEN, { recursive: true });

const renameInlineAttrs = (s) => s
  .replace(/(\s)(onclick|onchange|oninput)=(["'])/g, '$1data-$2=$3')
  .replace(/(\s)style=(["'])/g, '$1data-style=$2');

const report = [];
for (const p of PAGES) {
  const src = join(LEGACY, p.file);
  if (!existsSync(src)) { console.error(`legacy/${p.file} 이 없습니다. --import 로 먼저 가져오세요.`); process.exit(1); }
  let html = applyPatches(p.file, readFileSync(src, 'utf8'));

  // 1) 스크립트 떼어 내기 (안의 문자열에 <style> 등이 있어도 건드리지 않도록 먼저)
  const scripts = [];
  html = html.replace(/<script type="module">([\s\S]*?)<\/script>/g, (_, code) => {
    const n = scripts.length;
    scripts.push(code);
    return `<script type="module" src="./src/generated/${p.name}-${n}.js"></script>`;
  });
  // 2) Tailwind CDN 은 빌드로 대체
  html = html.replace(/\s*<script src="https:\/\/cdn\.tailwindcss\.com"><\/script>/g, '');
  const leftover = [...html.matchAll(/<script\b(?![^>]*src="\.\/src\/generated\/)[^>]*>/g)].map((m) => m[0]);
  if (leftover.length) report.push(`${p.file}: 처리하지 않은 <script> ${leftover.join(' ')}`);

  // 3) <style> → CSS 파일
  const styles = [];
  html = html.replace(/\s*<style>([\s\S]*?)<\/style>/g, (_, css) => { styles.push(css); return ''; });
  const css = (p.tailwind ? '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\n' : '') + styles.join('\n');
  writeFileSync(join(GEN, `${p.name}.css`), `/* 자동 생성: scripts/port-legacy.mjs — legacy/${p.file} 의 <style> */\n${css}`);
  html = html.replace(/<\/head>/, `  <link rel="stylesheet" href="./src/generated/${p.name}.css">\n</head>`);

  // 4) 본문의 인라인 속성
  html = renameInlineAttrs(html);
  html = html.replace(/<html([^>]*)>/, `<html$1 data-page="${p.name}">`);
  html = html.replace(/(<meta charset="utf-8"\s*\/?>)/i, '$1\n  <meta name="robots" content="noindex">');
  html = html.replace(/^(<!DOCTYPE html>\n?)/i, `$1<!-- 자동 생성 파일입니다. 직접 고치지 말고 legacy/${p.file} 을 고친 뒤 node scripts/port-legacy.mjs 를 실행하세요. -->\n`);
  writeFileSync(join(ROOT, p.file), html);

  // 5) 스크립트 변환
  scripts.forEach((code, n) => {
    let js = code;
    js = js.replace(/(['"])https:\/\/www\.gstatic\.com\/firebasejs\/[^'"]+\1/g, "'../runtime/rtdb.js'");
    js = js.replace(/(?<![\w.$])localStorage\./g, 'hannahStorage.local.');
    js = js.replace(/(?<![\w.$])sessionStorage\./g, 'hannahStorage.session.');
    js = js.replace(/(['"])https:\/\/[^'"]*xlsx[^'"]*\.js\1/g, "(import.meta.env.BASE_URL + 'vendor/xlsx.full.min.js')");
    js = renameInlineAttrs(js);
    // 원본이 엑셀 라이브러리를 CDN 에서 붙이던 코드: 이제 같은 주소(vendor/)의 파일을 붙인다
    js = js.replace(/^(.*document\.createElement\((['"])script\2\).*)$/gm, '$1 // bmr-allow: 같은 주소(vendor/xlsx.full.min.js)의 엑셀 라이브러리');
    const warn = [];
    if (/https?:\/\/(?!www\.w3\.org)/.test(js.replace(/\/\/.*$/gm, ''))) warn.push('외부 주소');
    if (/(?<!data-)\bon(click|change|input|keyup|keydown|submit)\s*=\s*["']/.test(js)) warn.push('남은 인라인 이벤트');
    if (/setAttribute\(\s*['"](style|on\w+)['"]/.test(js)) warn.push('setAttribute(style/on…)');
    if (warn.length) report.push(`${p.name}-${n}.js: ${warn.join(', ')} — 확인 필요`);
    // 모든 스크립트가 boot.js 를 먼저 기다리게 한다(관리자 확인·데이터 연결 준비)
    writeFileSync(join(GEN, `${p.name}-${n}.js`),
      `// 자동 생성: scripts/port-legacy.mjs — legacy/${p.file} 의 ${n + 1}번째 <script type="module">\n` +
      `import '../runtime/boot.js';\n${js}`);
  });
  console.log(`변환: ${p.file} (스크립트 ${scripts.length}개, 스타일 ${styles.length}개)`);
}
if (report.length) { console.log('\n확인할 것:'); report.forEach((r) => console.log(' - ' + r)); }

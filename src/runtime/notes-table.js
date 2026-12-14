// 새 사이트 전용: 관리자 "정기 특이사항" 목록을 요일(가로) × 교시(세로) 표로 보여 준다.
// 원래 목록(#notesListContainer)은 그대로 그려지게 두고 숨긴 뒤, 그 내용을 읽어 표를 만든다.
// 저장·삭제는 원래 기능(window.deleteScheduleNote, 저장 버튼)을 그대로 쓴다.

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

const optionValues = (id) =>
  [...(document.getElementById(id)?.options ?? [])].map((o) => o.value).filter(Boolean);

export function setupNotesTable() {
  const list = document.getElementById('notesListContainer');
  if (!list) return;
  const table = el('div', 'mt-4 overflow-x-auto');
  table.id = 'hannahNotesTable';
  list.after(table);
  list.classList.add('hidden');

  function readNotes() {
    const notes = [];
    for (const row of list.children) {
      const spans = row.querySelectorAll('span');
      if (spans.length < 2) continue;
      const key = spans[0].textContent.trim();
      const parts = key.split('-');
      if (parts.length < 3) continue;
      notes.push({
        key,
        day: parts[0],
        slot: parts[parts.length - 1],
        room: parts.slice(1, -1).join('-'),
        text: spans[1].textContent.trim(),
      });
    }
    return notes;
  }

  function pick(day, slot) {
    // 빈 칸을 누르면 위쪽 입력란의 요일·시간을 골라 두고 강의실 선택으로 옮겨 간다
    const d = document.getElementById('noteDay');
    const t = document.getElementById('noteTimeSlot');
    if (d) d.value = day;
    if (t) t.value = slot;
    const c = document.getElementById('noteClassroom');
    c?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    c?.focus();
  }

  function render() {
    const notes = readNotes();
    const days = optionValues('noteDay');
    const slots = optionValues('noteTimeSlot');
    for (const n of notes) {
      if (!days.includes(n.day)) days.push(n.day);
      if (!slots.includes(n.slot)) slots.push(n.slot);
    }
    const rooms = optionValues('noteClassroom');
    const roomOrder = (r) => { const i = rooms.indexOf(r); return i < 0 ? 999 : i; };

    const t = el('table', 'w-full table-fixed border-collapse text-sm bg-white');
    const head = el('tr');
    head.append(el('th', 'w-20 border border-pink-200 bg-pink-100 px-2 py-2', ''));
    for (const d of days) head.append(el('th', 'border border-pink-200 bg-pink-100 px-2 py-2 font-bold', d));
    const thead = el('thead'); thead.append(head);
    const tbody = el('tbody');
    for (const s of slots) {
      const tr = el('tr');
      tr.append(el('th', 'border border-pink-200 bg-pink-50 px-2 py-2 font-bold align-top', s));
      for (const d of days) {
        const td = el('td', 'border border-pink-200 px-1 py-1 align-top cursor-pointer hover:bg-pink-50');
        td.title = `${d}요일 ${s} — 빈 곳을 누르면 위 입력란에 요일·시간이 선택됩니다`;
        td.addEventListener('click', (e) => { if (e.target === td) pick(d, s); });
        const items = notes.filter((n) => n.day === d && n.slot === s)
          .sort((a, b) => roomOrder(a.room) - roomOrder(b.room) || a.room.localeCompare(b.room, 'ko'));
        for (const n of items) {
          const chip = el('div', 'flex items-start justify-between gap-1 bg-pink-100 rounded px-2 py-1 mb-1');
          const body = el('div', 'min-w-0 break-words');
          body.append(el('div', 'font-bold text-pink-900', n.room), el('div', 'text-gray-700', n.text));
          const del = el('button', 'shrink-0 px-1 text-red-600 font-bold hover:bg-red-100 rounded', '×');
          del.type = 'button';
          del.title = `${n.key} 삭제`;
          del.addEventListener('click', () => window.deleteScheduleNote?.(n.key));
          chip.append(body, del);
          td.append(chip);
        }
        tr.append(td);
      }
      tbody.append(tr);
    }
    t.append(thead, tbody);
    const parts = [t];
    if (!notes.length) parts.unshift(el('p', 'text-sm text-gray-500 text-center py-2', '등록된 특이사항이 없습니다.'));
    table.replaceChildren(...parts);
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; render(); });
  };
  new MutationObserver(schedule).observe(list, { childList: true, subtree: true, characterData: true });
  // 강의실 목록(정렬 순서)이 나중에 채워질 수도 있다
  const roomSel = document.getElementById('noteClassroom');
  if (roomSel) new MutationObserver(schedule).observe(roomSel, { childList: true });
  render();
}

import { supabase } from './supabase.js';
import { logout, onUserChange } from './auth.js';

export function connectClassroomTrial({ apply, selectedDateKey }) {
  const panel = document.createElement('section');
  panel.className = 'mb-4 rounded border p-4';
  const heading = document.createElement('strong');
  heading.textContent = '강의실 Supabase 테스트 · 가상 7학년';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const button = document.createElement('button');
  button.className = 'rounded bg-blue-600 px-4 py-2 text-white';
  button.type = 'button';
  panel.append(heading, status, button);
  document.getElementById('userView').prepend(panel);

  let user = null;
  let revision = 0;
  let settings;
  let bookings = {};
  let busy = false;
  const availabilityPanel = document.createElement('details');
  availabilityPanel.className = 'mt-3';
  availabilityPanel.hidden = true;
  const availabilityTitle = document.createElement('summary');
  availabilityTitle.textContent = '테스트용 신청 허용 설정';
  const availabilityForm = document.createElement('form');
  availabilityForm.className = 'mt-3 space-y-3';
  const weekday = document.createElement('select');
  weekday.setAttribute('aria-label', '정기 설정 요일');
  for (const day of '일월화수목금토') weekday.add(new Option(day + '요일', day));
  const date = document.createElement('input');
  date.type = 'date';
  date.setAttribute('aria-label', '임시 설정 날짜');
  const grid = document.createElement('div');
  grid.className = 'space-y-2';
  const saveAvailability = document.createElement('button');
  saveAvailability.textContent = '테스트 설정 저장';
  saveAvailability.type = 'submit';
  const clearTemporary = document.createElement('button');
  clearTemporary.textContent = '날짜별 임시 설정 해제';
  clearTemporary.type = 'button';
  for (const control of [weekday, date, saveAvailability, clearTemporary]) {
    control.className = 'rounded border px-2 py-1';
  }
  const availabilityStatus = document.createElement('p');
  availabilityStatus.setAttribute('role', 'status');
  availabilityForm.append(weekday, date, grid, saveAvailability, clearTemporary, availabilityStatus);
  availabilityPanel.append(availabilityTitle, availabilityForm);
  panel.append(availabilityPanel);

  function renderAvailability() {
    grid.replaceChildren();
    clearTemporary.disabled = !date.value;
    const day = date.value
      ? '일월화수목금토'[new Date(date.value + 'T12:00:00').getDay()]
      : weekday.value;
    const values = settings?.tempAvailability?.[date.value] ?? settings?.baseWeeklyAvailability?.[day];
    for (const room of settings?.classrooms ?? []) {
      const row = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = room;
      row.append(legend);
      for (const period of ['9교시', '10교시', '저녁1교시', '저녁2교시']) {
        const label = document.createElement('label');
        label.className = 'mr-3 inline-block';
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.dataset.room = room;
        box.dataset.period = period;
        box.checked = values?.[room]?.[period] === true;
        label.append(box, ' ' + period);
        row.append(label);
      }
      grid.append(row);
    }
  }
  weekday.addEventListener('change', () => {
    date.value = '';
    renderAvailability();
  });
  date.addEventListener('change', renderAvailability);
  async function storeAvailability(values) {
    if (!settings || saveAvailability.disabled) return;
    const current = revision;
    saveAvailability.disabled = true;
    availabilityStatus.textContent = '저장 중입니다.';
    try {
      const { error } = await supabase.rpc('save_classroom_trial_availability', {
        target_day: date.value || weekday.value, availability: values
      });
      if (error) throw error;
      const { data, error: loadError } = await supabase.rpc('start_classroom_trial');
      if (loadError) throw loadError;
      if (current !== revision) return;
      settings = data;
      await refresh(current);
      renderAvailability();
      availabilityStatus.textContent = '학교 Supabase에 테스트 설정을 저장했습니다.';
    } catch {
      if (current === revision) availabilityStatus.textContent = '설정 저장 또는 조회에 실패했습니다. 새로고침 후 확인해 주세요.';
    } finally {
      saveAvailability.disabled = false;
    }
  }
  availabilityForm.addEventListener('submit', event => {
    event.preventDefault();
    const values = Object.create(null);
    for (const field of grid.querySelectorAll('input')) {
      (values[field.dataset.room] ??= {})[field.dataset.period] = field.checked;
    }
    void storeAvailability(values);
  });
  clearTemporary.addEventListener('click', () => { if (date.value) void storeAvailability(null); });
  const alias = '7가상학생';
  const name = document.getElementById('userName');
  name.readOnly = true;
  document.getElementById('userPassword').disabled = true;
  for (const id of ['adminToggleBtn', 'biblePageBtn', 'userCbContent']) {
    document.getElementById(id).classList.add('hidden');
  }

  const chromebook = document.createElement('form');
  chromebook.className = 'space-y-3';
  chromebook.hidden = true;
  const fields = ['9교시', '10교시'].map(period => {
    const label = document.createElement('label');
    label.className = 'block';
    label.textContent = period + ' 사용 목적';
    const input = document.createElement('input');
    input.className = 'mt-1 block w-full rounded border px-3 py-2';
    label.append(input);
    chromebook.append(label);
    return input;
  });
  const saveDevice = document.createElement('button');
  saveDevice.type = 'submit';
  saveDevice.className = 'rounded bg-cyan-600 px-4 py-2 text-white';
  saveDevice.textContent = '크롬북 신청 저장';
  const deviceStatus = document.createElement('p');
  deviceStatus.setAttribute('role', 'status');
  chromebook.append(saveDevice, deviceStatus);
  document.getElementById('userCbContent').after(chromebook);

  async function loadChromebook(current) {
    const dayParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const day = ['year', 'month', 'day'].map(part => dayParts.find(item => item.type === part).value).join('-');
    const { data, error } = await supabase.from('chromebook_trial_requests')
      .select('purpose9,purpose10').eq('booking_date', day).maybeSingle();
    if (current !== revision) return;
    if (error) throw error;
    fields[0].value = data?.purpose9 ?? '';
    fields[1].value = data?.purpose10 ?? '';
    chromebook.hidden = false;
  }

  chromebook.addEventListener('submit', async event => {
    event.preventDefault();
    if (!settings || saveDevice.disabled) return;
    const current = revision;
    saveDevice.disabled = true;
    try {
      const { error } = await supabase.rpc('save_chromebook_trial_request', {
        requested_purpose9: fields[0].value, requested_purpose10: fields[1].value
      });
      if (current !== revision) return;
      if (error) throw error;
      await loadChromebook(current);
      if (current === revision) deviceStatus.textContent = '크롬북 신청을 저장했습니다.';
    } catch (error) {
      if (current === revision) deviceStatus.textContent = error.code === '23514'
        ? '크롬북 신청 시간은 오전 8시부터 오후 11시 35분까지입니다.'
        : '크롬북 신청 저장 여부를 확인하지 못했습니다. 새로고침 후 확인해 주세요.';
    } finally {
      saveDevice.disabled = false;
    }
  });

  function show(message) { status.textContent = message; }
  async function refresh(current) {
    const { data, error } = await supabase.from('classroom_trial_bookings')
      .select('id,booking_date,room,period,created_at').order('id');
    if (current !== revision) return;
    if (error) throw error;
    const next = Object.create(null);
    for (const row of data) {
      const key = [row.booking_date, row.room, row.period].join('-');
      (next[key] ??= []).push({ id: row.id, name: alias, timestamp: row.created_at });
    }
    bookings = next;
    name.value = alias;
    await apply({ ...settings, bookings });
  }

  button.addEventListener('click', async () => {
    try {
      const redirectTo = new URL('./?test=supabase-classroom', location.href).href;
      const { error } = user ? await logout() : await supabase.auth.signInWithOAuth({
        provider: 'google', options: { redirectTo, queryParams: { hd: 'bmrschool.org' } }
      });
      if (error) throw error;
    } catch {
      show('학교 계정 로그인 또는 로그아웃을 완료하지 못했습니다.');
    }
  });
  onUserChange(next => {
    if (user?.id === next?.id && revision) return;
    user = next;
    const current = ++revision;
    settings = undefined;
    availabilityPanel.hidden = true;
    availabilityStatus.textContent = '';
    bookings = {};
    name.value = '';
    chromebook.hidden = true;
    chromebook.reset();
    deviceStatus.textContent = '';
    button.textContent = user ? '학교 계정 로그아웃' : '학교 Google 계정으로 로그인';
    show(user ? '테스트 설정을 불러오는 중입니다.' : '학교 계정으로 로그인하면 본인의 가상 신청만 조회됩니다.');
    void apply({ bookings: {} });
    if (!user) return;
    setTimeout(async () => {
      try {
        if (current !== revision) return;
        const { data, error } = await supabase.rpc('start_classroom_trial');
        if (current !== revision) return;
        if (error) throw error;
        settings = data;
        await refresh(current);
        if (current === revision) show('Supabase 테스트에 연결되었습니다. 이 화면에는 본인의 가상 신청만 표시됩니다.');
        try {
          await loadChromebook(current);
        } catch {
          if (current === revision) show('강의실 테스트에 연결됐지만 크롬북 신청 내역을 불러오지 못했습니다.');
        }
        const { data: canEdit } = await supabase.rpc('can_edit_classroom_trial_settings');
        if (current === revision && canEdit === true) {
          renderAvailability();
          availabilityPanel.hidden = false;
        }
      } catch (error) {
        if (current === revision) {
          settings = undefined;
          show(error.code === '42501' ? '학교 Google 계정(@bmrschool.org)으로 로그인해 주세요.' : '테스트 설정이나 신청 내역을 불러오지 못했습니다.');
        }
      }
    }, 0);
  });

  async function change(rpc, args, message) {
    if (!settings || busy) return;
    const current = revision;
    busy = true;
    try {
      const { data, error } = await supabase.rpc(rpc, args);
      if (current !== revision) return;
      if (error) {
        show(error.code === '23505' ? '같은 교시에 이미 신청했습니다.'
          : error.code === '23514' ? '현재 설정 또는 기존 신청 내역에 따라 신청할 수 없습니다.'
          : '신청 내역을 변경하지 못했습니다.');
        return;
      }
      show(data === false ? '취소할 신청을 찾을 수 없습니다.' : message);
      try { await refresh(current); }
      catch { if (current === revision) show('새로고침해 최신 신청 내역을 확인해 주세요.'); }
    } catch {
      if (current === revision) show('서버 응답을 확인하지 못했습니다. 새로고침해 신청 내역을 확인해 주세요.');
    } finally { busy = false; }
  }

  window.bookClassroom = (room, period) => change('submit_classroom_trial_booking', {
    requested_date: selectedDateKey(), requested_room: room, requested_period: period
  }, 'Supabase에 신청을 저장했습니다.');
  window.attemptDeleteBooking = (date, room, period, index) => {
    if (busy) return;
    const id = bookings[[date, room, period].join('-')]?.[index]?.id;
    if (id != null && confirm('이 가상 신청을 취소하시겠습니까?')) {
      return change('cancel_classroom_trial_booking', { booking_id: id }, '가상 신청을 취소했습니다.');
    }
  };
}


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
  const alias = '7가상학생';
  const name = document.getElementById('userName');
  name.readOnly = true;
  document.getElementById('userPassword').disabled = true;
  for (const id of ['adminToggleBtn', 'biblePageBtn', 'userTabChromebook']) {
    document.getElementById(id).classList.add('hidden');
  }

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
    bookings = {};
    name.value = '';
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


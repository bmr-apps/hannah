import './booking-test.css';
import { supabase } from './supabase.js';
import { logout, onUserChange } from './auth.js';
import { bindStagingBookingForm } from './booking-staging-screen.js';

const form = document.getElementById('booking-test-form');
const signIn = document.getElementById('test-login');
const enroll = document.getElementById('test-enroll');
const signOut = document.getElementById('logout');
const authStatus = document.getElementById('auth-status');
const bookingStatus = document.getElementById('booking-test-status');

const requests = document.getElementById('test-requests');
const list = document.getElementById('request-list');
const requestStatus = document.getElementById('request-status');
let activeUser;
let accountVersion = 0;
let readVersion = 0;
const membership = () => supabase.schema('hannah').from('booking_test_members');

async function refreshMembership() {
  const user = activeUser;
  const version = accountVersion;
  const { data, error } = await membership().select('user_id').eq('user_id', user.id).maybeSingle();
  if (version !== accountVersion) return;
  if (error) {
    authStatus.textContent = '테스트 등록 상태를 확인하지 못했습니다. 새로고침 후 다시 시도해 주세요.';
    return;
  }
  enroll.hidden = !!data;
  form.hidden = !data;
  requests.hidden = !data;
  authStatus.textContent = data ? '테스트 계정이 등록되었습니다.' : '내 계정으로 테스트를 시작해 주세요.';
  if (data) await loadRequests();
}

async function loadRequests() {
  if (!activeUser) return;
  const version = ++readVersion;
  try {
    const { data, error } = await supabase.schema('hannah').from('booking_test_requests')
      .select('room,period').eq('user_id', activeUser.id).order('id');
    if (error) throw error;
    if (version !== readVersion) return;
    list.replaceChildren(...data.map(({ room, period }) => {
      const item = document.createElement('li');
      item.textContent = `${room} · ${period}`;
      return item;
    }));
    requestStatus.textContent = data.length ? '' : '저장된 테스트 신청이 없습니다.';
  } catch {
    if (version === readVersion) requestStatus.textContent = '테스트 신청을 불러오지 못했습니다.';
  }
}

bindStagingBookingForm(form, bookingStatus, supabase, loadRequests);
onUserChange(user => {
  if (activeUser?.id === user?.id && activeUser !== undefined) return;
  activeUser = user;
  ++accountVersion;
  ++readVersion;
  list.replaceChildren();
  requestStatus.textContent = '';
  requests.hidden = true;
  form.hidden = true;
  enroll.hidden = true;
  signOut.hidden = !user;
  signIn.hidden = !!user;
  authStatus.textContent = user ? '테스트 등록 상태를 확인하는 중입니다.' : '';
  bookingStatus.textContent = '';
  if (user) setTimeout(() => runAuth(refreshMembership, '테스트 등록 상태를 확인하지 못했습니다.'), 0);
});

async function runAuth(action, message) {
  try {
    const result = await action();
    if (result?.error) throw result.error;
  } catch {
    authStatus.textContent = message;
  }
}
signIn.addEventListener('click', () => runAuth(() => supabase.auth.signInWithOAuth({
  provider: 'google',
  options: { redirectTo: new URL('./booking-test.html', location.href).href, queryParams: { hd: 'bmrschool.org' } }
}), '학교 Google 로그인을 시작하지 못했습니다.'));
enroll.addEventListener('click', async () => {
  if (!activeUser || enroll.disabled) return;
  const version = accountVersion;
  enroll.disabled = true;
  try {
    const { error } = await membership().insert({ user_id: activeUser.id });
    if (version !== accountVersion) return;
    if (error && error.code !== '23505') {
      authStatus.textContent = error.code === '42501'
        ? '학교 Google 계정(@bmrschool.org)으로 로그인해 주세요.'
        : '테스트 계정을 등록하지 못했습니다. 다시 시도해 주세요.';
      return;
    }
    await refreshMembership();
  } catch {
    if (version === accountVersion) authStatus.textContent = '테스트 계정을 등록하지 못했습니다.';
  } finally {
    enroll.disabled = false;
  }
});
signOut.addEventListener('click', () => runAuth(logout, '로그아웃할 수 없습니다.'));


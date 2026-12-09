-- 허브 '교직원' 그룹 명부와 관리자 자동 연동.
-- 서버 함수 hannah-fn 의 /admin-sync 가 로그인한 사람을 허브 명부(hub-directory)에 물어보고,
-- 교직원이면 이 표에 적는다(아니면 지운다). 브라우저는 이 표를 직접 읽거나 쓸 수 없다.
-- 명부에서 빠진 선생님이 오래 남지 않도록, 30일 안에 다시 확인된 경우에만 관리자로 본다
-- (선생님이 로그인할 때마다 새로 확인되므로 평소에는 신경 쓸 필요가 없다).

create table hannah.rtdb_hub_staff (
  email text primary key check (email = lower(email)),
  checked_at timestamptz not null default now()
);
alter table hannah.rtdb_hub_staff enable row level security;
revoke all on hannah.rtdb_hub_staff from public, anon, authenticated;

create or replace function hannah.rtdb_is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select hannah.rtdb_current_email() is not null and (
    coalesce(bmr.is_staff(), false)
    or exists (select 1 from hannah.rtdb_admins a where a.email = hannah.rtdb_current_email())
    or exists (select 1 from hannah.rtdb_hub_staff h
               where h.email = hannah.rtdb_current_email() and h.checked_at > now() - interval '30 days')
  )
$$;

create or replace function hannah.rtdb_admin_status()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'email', hannah.rtdb_current_email(),
    'is_admin', hannah.rtdb_is_admin(),
    'is_developer', hannah.rtdb_current_email() is not null and coalesce(bmr.is_staff(), false),
    'is_hub_staff', exists (select 1 from hannah.rtdb_hub_staff h
                            where h.email = hannah.rtdb_current_email() and h.checked_at > now() - interval '30 days')
  )
$$;

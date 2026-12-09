-- 기존 Firebase Realtime Database 와 같은 모양(트리)으로 데이터를 보관하는 저장소.
-- 화면 코드는 Firebase 때와 똑같이 ref/set/onValue/runTransaction 을 부르고,
-- src/runtime/rtdb.js 가 그 호출을 아래 함수들로 바꿔 보낸다.
--
--  · 최상위 칸(section) 하나 = 행 하나. 값은 jsonb 트리 그대로.
--  · 읽기는 누구나(학생 화면도 로그인 없이 읽던 그대로).
--  · 쓰기는 칸마다 정한 규칙대로: 학생이 직접 쓰던 칸(예약·크롬북·성경읽기)은 누구나,
--    나머지(설정·명단·청소 당번표 등)는 관리자(구글 로그인 + 관리자 목록)만.
--  · rev 는 칸마다 바뀔 때마다 1씩 오른다 → 화면은 rev 로 바뀐 칸만 다시 읽고,
--    runTransaction 은 rev 를 비교해 동시에 쓴 경우를 막는다.

create table hannah.rtdb_sections (
  section text primary key,
  public_write boolean not null default false,
  note text
);

insert into hannah.rtdb_sections (section, public_write, note) values
  ('bookings',                       true,  '강의실 예약 (학생 신청·취소)'),
  ('archivedBookings',               true,  '지난 예약 보관 (누구 화면에서든 지난 예약을 옮김)'),
  ('chromebookBookings',             true,  '크롬북 신청·학생별 비밀번호(_pw)'),
  ('bibleReading',                   true,  '성경읽기 진도·비밀번호'),
  ('activeTodayTab',                 false, '오늘 인원체크 탭'),
  ('allowedDates',                   false, '신청 허용 날짜'),
  ('attendanceChecks',               false, '인원체크'),
  ('baseWeeklyAvailability',         false, '정기 신청 허용 설정'),
  ('bookingTimes',                   false, '신청 시간'),
  ('chromebookReturnPeriod',         false, '크롬북 반납기간'),
  ('chromebookReturnPeriodArchive',  false, '크롬북 반납기간 이력'),
  ('classrooms',                     false, '강의실 목록'),
  ('cleaningDuty',                   false, '청소 당번표 전체'),
  ('gradeRoomsSeeded',               false, '학년 교실 자동 추가 여부'),
  ('rosterMonWed',                   false, '월수 명단'),
  ('rosterTueThu',                   false, '화목 명단'),
  ('scheduleNotes',                  false, '특이사항'),
  ('tempAvailability',               false, '날짜별 임시 허용 설정'),
  ('thursdayRule',                   false, '목요일 규칙'),
  ('weeklyAvailability',             false, '요일별 허용 설정(예전 형식)');

create table hannah.rtdb (
  section text primary key references hannah.rtdb_sections(section),
  value jsonb,
  rev bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- 관리자 목록 (이 앱 개발자 계정은 목록에 없어도 관리자)
create table hannah.rtdb_admins (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+$'),
  added_by text,
  added_at timestamptz not null default now()
);

alter table hannah.rtdb_sections enable row level security;
alter table hannah.rtdb enable row level security;
alter table hannah.rtdb_admins enable row level security;
revoke all on hannah.rtdb_sections, hannah.rtdb, hannah.rtdb_admins from public, anon, authenticated;

-- ── 관리자 판정 ─────────────────────────────────────────────────────────
-- 구글 로그인(학교 공용 계정)으로 들어온 사람만. 이 앱 개발자(bmr.is_staff())이거나 관리자 목록에 있으면 관리자.
create function hannah.rtdb_current_email()
returns text
language sql stable security invoker set search_path = ''
as $$
  select case
    when bmr.uid() is not null
     and coalesce(bmr.jwt() -> 'app_metadata' ->> 'provider' = 'google'
                  or bmr.jwt() -> 'app_metadata' -> 'providers' ? 'google', false)
    then lower(nullif(bmr.email(), ''))
  end
$$;

create function hannah.rtdb_is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select hannah.rtdb_current_email() is not null and (
    coalesce(bmr.is_staff(), false)
    or exists (select 1 from hannah.rtdb_admins a where a.email = hannah.rtdb_current_email())
  )
$$;

create function hannah.rtdb_admin_status()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'email', hannah.rtdb_current_email(),
    'is_admin', hannah.rtdb_is_admin(),
    'is_developer', hannah.rtdb_current_email() is not null and coalesce(bmr.is_staff(), false)
  )
$$;

-- ── 트리 다루기 (Firebase 와 같은 규칙) ─────────────────────────────────
-- null·빈 객체·빈 배열은 "없음"으로 취급해 지운다 (Firebase 가 그렇게 동작).
create function hannah.rtdb_clean(v jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  r jsonb := '{}'::jsonb;
  e record;
  c jsonb;
begin
  if v is null or v = 'null'::jsonb then return null; end if;
  -- 빠른 길: null·빈 객체·빈 배열이 하나도 없으면 그대로 (큰 예약 보관함을 통째로 쓸 때)
  if v::text !~ '(null|\{\}|\[\])' then return v; end if;
  if jsonb_typeof(v) = 'object' then
    for e in select key, value from jsonb_each(v) loop
      c := hannah.rtdb_clean(e.value);
      if c is not null then r := r || jsonb_build_object(e.key, c); end if;
    end loop;
    if r = '{}'::jsonb then return null; end if;
    return r;
  elsif jsonb_typeof(v) = 'array' then
    select coalesce(jsonb_agg(coalesce(hannah.rtdb_clean(x), 'null'::jsonb) order by o), '[]'::jsonb)
      into r from jsonb_array_elements(v) with ordinality as t(x, o);
    if jsonb_array_length(r) = 0 then return null; end if;
    return r;
  end if;
  return v;
end
$$;

-- tree 의 path 위치에 val 을 넣는다(val 이 null 이면 지운다). 중간 칸은 필요하면 만든다.
create function hannah.rtdb_put(tree jsonb, path text[], val jsonb)
returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  k text;
  child jsonb;
  node jsonb;
  idx int;
begin
  if coalesce(cardinality(path), 0) = 0 then return val; end if;
  k := path[1];
  if jsonb_typeof(tree) = 'array' and k ~ '^[0-9]{1,6}$' then
    idx := k::int;
    child := hannah.rtdb_put(tree -> idx, path[2:], val);
    node := tree;
    while jsonb_array_length(node) <= idx loop
      node := node || jsonb_build_array(null);
    end loop;
    node := jsonb_set(node, array[k], coalesce(child, 'null'::jsonb));
    while jsonb_array_length(node) > 0 and node -> (jsonb_array_length(node) - 1) = 'null'::jsonb loop
      node := node - (jsonb_array_length(node) - 1);
    end loop;
    if jsonb_array_length(node) = 0 then return null; end if;
    return node;
  end if;
  node := case when jsonb_typeof(tree) = 'object' then tree else '{}'::jsonb end;
  child := hannah.rtdb_put(node -> k, path[2:], val);
  if child is null or child = 'null'::jsonb or child = '{}'::jsonb then
    node := node - k;
  else
    node := node || jsonb_build_object(k, child);
  end if;
  if node = '{}'::jsonb then return null; end if;
  return node;
end
$$;

-- ── 읽기 ────────────────────────────────────────────────────────────────
create function hannah.rtdb_get(p_sections text[] default null)
returns table (section text, value jsonb, rev bigint)
language sql stable security definer set search_path = ''
as $$
  select s.section, r.value, coalesce(r.rev, 0)
  from hannah.rtdb_sections s
  left join hannah.rtdb r on r.section = s.section
  where p_sections is null or s.section = any(p_sections)
$$;

create function hannah.rtdb_revs()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_object_agg(s.section, coalesce(r.rev, 0)), '{}'::jsonb)
  from hannah.rtdb_sections s left join hannah.rtdb r on r.section = s.section
$$;

-- ── 쓰기 ────────────────────────────────────────────────────────────────
-- p_path: ['bookings', '2026-12-08-세미나실-9교시'] 처럼 칸 이름부터.
-- p_expected_rev 를 주면 그 rev 일 때만 쓴다(runTransaction). 다르면 rtdb_conflict.
create function hannah.rtdb_set(p_path text[], p_value jsonb, p_expected_rev bigint default null)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_section text := p_path[1];
  v_public boolean;
  v_current jsonb;
  v_rev bigint;
  v_new jsonb;
begin
  if v_section is null or exists (select 1 from unnest(p_path) as p(seg) where seg is null or seg = '' or length(seg) > 200) then
    raise exception 'rtdb_bad_path' using errcode = '22023';
  end if;
  if cardinality(p_path) > 12 then
    raise exception 'rtdb_bad_path' using errcode = '22023';
  end if;
  select public_write into v_public from hannah.rtdb_sections where section = v_section;
  if not found then
    raise exception 'rtdb_unknown_section' using errcode = '42501';
  end if;
  if not v_public and not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
  if octet_length(coalesce(p_value::text, '')) > 4000000 then
    raise exception 'rtdb_too_large' using errcode = '54000';
  end if;

  insert into hannah.rtdb (section) values (v_section) on conflict (section) do nothing;
  select value, rev into v_current, v_rev from hannah.rtdb where section = v_section for update;
  if p_expected_rev is not null and v_rev <> p_expected_rev then
    raise exception 'rtdb_conflict' using errcode = '40001';
  end if;

  v_new := hannah.rtdb_put(v_current, p_path[2:], hannah.rtdb_clean(p_value));
  if octet_length(coalesce(v_new::text, '')) > 8000000 then
    raise exception 'rtdb_too_large' using errcode = '54000';
  end if;
  update hannah.rtdb
     set value = v_new, rev = rev + 1, updated_at = now(), updated_by = bmr.uid()
   where section = v_section
  returning rev into v_rev;
  return v_rev;
end
$$;

-- ── 관리자 목록 관리 (관리자만) ─────────────────────────────────────────
create function hannah.rtdb_admins_list()
returns table (email text, added_by text, added_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
  return query select a.email, a.added_by, a.added_at from hannah.rtdb_admins a order by a.email;
end
$$;

create function hannah.rtdb_admin_add(p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
  insert into hannah.rtdb_admins (email, added_by)
  values (lower(trim(p_email)), hannah.rtdb_current_email())
  on conflict (email) do nothing;
end
$$;

create function hannah.rtdb_admin_remove(p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
  delete from hannah.rtdb_admins where email = lower(trim(p_email));
end
$$;

revoke all on function
  hannah.rtdb_current_email(), hannah.rtdb_is_admin(), hannah.rtdb_admin_status(),
  hannah.rtdb_clean(jsonb), hannah.rtdb_put(jsonb, text[], jsonb),
  hannah.rtdb_get(text[]), hannah.rtdb_revs(), hannah.rtdb_set(text[], jsonb, bigint),
  hannah.rtdb_admins_list(), hannah.rtdb_admin_add(text), hannah.rtdb_admin_remove(text)
from public;

grant execute on function
  hannah.rtdb_admin_status(), hannah.rtdb_get(text[]), hannah.rtdb_revs(),
  hannah.rtdb_set(text[], jsonb, bigint),
  hannah.rtdb_admins_list(), hannah.rtdb_admin_add(text), hannah.rtdb_admin_remove(text)
to anon, authenticated;

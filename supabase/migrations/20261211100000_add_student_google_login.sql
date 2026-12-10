-- 학생 구글 로그인(1단계): 학번@bmrschool.org 로 로그인한 학생을 명단의 학생과 연결한다.
--  · 학번 ↔ 학생 연결표(hannah.student_ids)는 관리자만 올리고, 브라우저는 직접 읽을 수 없다.
--  · 학생은 rtdb_my_student() 로 "로그인한 나"의 정보만 받는다(다른 학생의 학번은 보이지 않음).
--  · 학생 계정(숫자@bmrschool.org)은 관리자 목록에 있어도 관리자가 될 수 없다.
--  · 켜고 끄기: hannahSettings.studentGoogleLogin (관리자만 저장, 꺼져 있으면 지금과 똑같이 동작)

insert into hannah.rtdb_sections (section, public_write, note)
values ('hannahSettings', false, '새 사이트 설정(학생 구글 로그인 사용 여부 등)')
on conflict (section) do nothing;

create table hannah.student_ids (
  student_no text primary key check (student_no ~ '^[0-9]{2,10}$'),
  grade text not null,
  class text not null default '',
  number text not null default '',
  name text not null,
  updated_at timestamptz not null default now()
);
alter table hannah.student_ids enable row level security;
revoke all on hannah.student_ids from public, anon, authenticated;

-- 로그인한 계정이 학생 계정(숫자@bmrschool.org)이면 학번, 아니면 null
create function hannah.rtdb_current_student_no()
returns text
language sql stable security invoker set search_path = ''
as $$
  select substring(hannah.rtdb_current_email() from '^([0-9]{2,10})@bmrschool\.org$')
$$;

create or replace function hannah.rtdb_is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select hannah.rtdb_current_email() is not null
    and hannah.rtdb_current_student_no() is null
    and (
      coalesce(bmr.is_staff(), false)
      or exists (select 1 from hannah.rtdb_admins a where a.email = hannah.rtdb_current_email())
      or exists (select 1 from hannah.rtdb_hub_staff h
                 where h.email = hannah.rtdb_current_email() and h.checked_at > now() - interval '30 days')
    )
$$;

-- 로그인한 학생 본인 정보
create function hannah.rtdb_my_student()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case
    when hannah.rtdb_current_student_no() is null then null
    else coalesce(
      (select jsonb_build_object('student_no', s.student_no, 'grade', s.grade, 'class', s.class,
                                 'number', s.number, 'name', s.name)
         from hannah.student_ids s where s.student_no = hannah.rtdb_current_student_no()),
      jsonb_build_object('student_no', hannah.rtdb_current_student_no(), 'unmatched', true))
  end
$$;

-- 명단 엑셀의 학번을 연결표에 넣는다(같은 학번은 새 정보로 바꿈). 관리자만.
-- p_rows: [{ "student_no": "1601", "grade": "6", "class": "1", "number": "3", "name": "홍길동" }, …]
create function hannah.rtdb_student_ids_upsert(p_rows jsonb)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  n integer;
begin
  if not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 3000 then
    raise exception 'rtdb_bad_path' using errcode = '22023';
  end if;
  insert into hannah.student_ids (student_no, grade, class, number, name, updated_at)
  select trim(r ->> 'student_no'), trim(r ->> 'grade'), coalesce(trim(r ->> 'class'), ''),
         coalesce(trim(r ->> 'number'), ''), trim(r ->> 'name'), now()
    from jsonb_array_elements(p_rows) as r
   where trim(r ->> 'student_no') ~ '^[0-9]{2,10}$' and coalesce(trim(r ->> 'name'), '') <> ''
  on conflict (student_no) do update
    set grade = excluded.grade, class = excluded.class, number = excluded.number,
        name = excluded.name, updated_at = now();
  get diagnostics n = row_count;
  return n;
end
$$;

-- 관리자 화면의 "학번 연결 현황"용 (관리자만)
create function hannah.rtdb_student_ids_list()
returns table (student_no text, grade text, class text, number text, name text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
  return query select s.student_no, s.grade, s.class, s.number, s.name from hannah.student_ids s order by s.student_no;
end
$$;

revoke all on function hannah.rtdb_current_student_no(), hannah.rtdb_my_student(),
  hannah.rtdb_student_ids_upsert(jsonb), hannah.rtdb_student_ids_list() from public;
grant execute on function hannah.rtdb_my_student(), hannah.rtdb_student_ids_upsert(jsonb),
  hannah.rtdb_student_ids_list() to anon, authenticated;

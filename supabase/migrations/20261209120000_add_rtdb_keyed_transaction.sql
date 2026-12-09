-- 동시 신청 대비: runTransaction 을 "바뀐 칸만" 비교해서 저장한다.
-- 원래 화면은 강의실 신청 때마다 예약 전체(bookings)를 트랜잭션으로 고친다. 칸 전체 rev 로 비교하면
-- 서로 다른 강의실·교시를 신청한 학생끼리도 충돌해 다시 시도해야 하므로, 많은 학생이 한꺼번에
-- 신청하면 늦어지거나 실패할 수 있다. 이 함수는 실제로 바뀐 하위 항목(예: 2026-12-10-세미나실-9교시)만
-- "읽었을 때 값 그대로인지" 확인하고 함께 저장한다 → 같은 자리를 동시에 노린 경우에만 다시 시도한다.

create function hannah.rtdb_check_write(p_section text)
returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_public boolean;
begin
  select public_write into v_public from hannah.rtdb_sections where section = p_section;
  if not found then
    raise exception 'rtdb_unknown_section' using errcode = '42501';
  end if;
  if not v_public and not hannah.rtdb_is_admin() then
    raise exception 'rtdb_forbidden' using errcode = '42501';
  end if;
end
$$;


-- ── 바뀐 부분만 주고받기 (변경 기록) ───────────────────────────────────
-- 칸(section) 하나가 수백 KB(예: 크롬북 신청 기록)라서, 한 명이 저장할 때마다 열려 있는 모든 화면이
-- 칸 전체를 다시 받으면 수십 명이 동시에 쓸 때 전송량이 크게 늘어난다. 쓰기마다 "어느 위치에 무슨 값"을
-- 기록해 두고, 화면은 자기가 가진 rev 이후의 기록만 받아 그대로 반영한다(Firebase 가 하던 방식).
create table hannah.rtdb_log (
  id bigint generated always as identity primary key,
  section text not null,
  rev bigint not null,
  path text[] not null,
  value jsonb,
  at timestamptz not null default now()
);
create index rtdb_log_section_rev on hannah.rtdb_log (section, rev);
alter table hannah.rtdb_log enable row level security;
revoke all on hannah.rtdb_log from public, anon, authenticated;

create function hannah.rtdb_log_write(p_section text, p_rev bigint, p_path text[], p_value jsonb)
returns void
language sql security definer set search_path = ''
as $$
  insert into hannah.rtdb_log (section, rev, path, value) values (p_section, p_rev, coalesce(p_path, '{}'), p_value);
  delete from hannah.rtdb_log where section = p_section and rev < p_rev - 3000;
$$;

-- rtdb_set 에 변경 기록 추가
create or replace function hannah.rtdb_set(p_path text[], p_value jsonb, p_expected_rev bigint default null)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_section text := p_path[1];
  v_current jsonb;
  v_rev bigint;
  v_new jsonb;
  v_clean jsonb;
begin
  if v_section is null or exists (select 1 from unnest(p_path) as p(seg) where seg is null or seg = '' or length(seg) > 200)
     or cardinality(p_path) > 12 then
    raise exception 'rtdb_bad_path' using errcode = '22023';
  end if;
  perform hannah.rtdb_check_write(v_section);
  if octet_length(coalesce(p_value::text, '')) > 4000000 then
    raise exception 'rtdb_too_large' using errcode = '54000';
  end if;

  insert into hannah.rtdb (section) values (v_section) on conflict (section) do nothing;
  select value, rev into v_current, v_rev from hannah.rtdb where section = v_section for update;
  if p_expected_rev is not null and v_rev <> p_expected_rev then
    raise exception 'rtdb_conflict' using errcode = '40001';
  end if;

  v_clean := hannah.rtdb_clean(p_value);
  v_new := hannah.rtdb_put(v_current, p_path[2:], v_clean);
  if octet_length(coalesce(v_new::text, '')) > 8000000 then
    raise exception 'rtdb_too_large' using errcode = '54000';
  end if;
  update hannah.rtdb
     set value = v_new, rev = rev + 1, updated_at = now(), updated_by = bmr.uid()
   where section = v_section
  returning rev into v_rev;
  perform hannah.rtdb_log_write(v_section, v_rev, p_path[2:], v_clean);
  return v_rev;
end
$$;

-- 바뀐 항목만 비교해 저장 (runTransaction 용)
-- p_changes: [{ "key": "2026-12-10-세미나실-9교시", "expected": <읽었을 때 값 또는 null>, "value": <새 값 또는 null> }, …]
-- 돌려주는 값: 저장했으면 { "ok": true, "rev": n }
--             그사이 누가 먼저 바꿨으면 { "ok": false, "current": { 바뀐 항목: 지금 값 } } → 화면이 그 값으로 다시 계산해 곧바로 다시 보낸다
create function hannah.rtdb_set_keys(p_path text[], p_changes jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_section text := p_path[1];
  v_base text[] := p_path[2:];
  v_current jsonb;
  v_rev bigint;
  v_new jsonb;
  c jsonb;
  v_now jsonb;
  v_conflict jsonb := '{}'::jsonb;
begin
  if v_section is null or exists (select 1 from unnest(p_path) as p(seg) where seg is null or seg = '' or length(seg) > 200)
     or cardinality(p_path) > 11 or jsonb_typeof(p_changes) <> 'array' or jsonb_array_length(p_changes) > 200 then
    raise exception 'rtdb_bad_path' using errcode = '22023';
  end if;
  perform hannah.rtdb_check_write(v_section);
  if octet_length(p_changes::text) > 4000000 then
    raise exception 'rtdb_too_large' using errcode = '54000';
  end if;

  insert into hannah.rtdb (section) values (v_section) on conflict (section) do nothing;
  select value, rev into v_current, v_rev from hannah.rtdb where section = v_section for update;

  v_new := v_current;
  for c in select value from jsonb_array_elements(p_changes) loop
    if coalesce(c ->> 'key', '') = '' or length(c ->> 'key') > 200 then
      raise exception 'rtdb_bad_path' using errcode = '22023';
    end if;
    v_now := hannah.rtdb_clean(v_current #> (v_base || array[c ->> 'key']));
    if v_now is distinct from hannah.rtdb_clean(c -> 'expected') then
      v_conflict := v_conflict || jsonb_build_object(c ->> 'key', coalesce(v_now, 'null'::jsonb));
    end if;
    v_new := hannah.rtdb_put(v_new, v_base || array[c ->> 'key'], hannah.rtdb_clean(c -> 'value'));
  end loop;
  if v_conflict <> '{}'::jsonb then
    return jsonb_build_object('ok', false, 'current', v_conflict);
  end if;

  if octet_length(coalesce(v_new::text, '')) > 8000000 then
    raise exception 'rtdb_too_large' using errcode = '54000';
  end if;
  update hannah.rtdb
     set value = v_new, rev = rev + 1, updated_at = now(), updated_by = bmr.uid()
   where section = v_section
  returning rev into v_rev;
  for c in select value from jsonb_array_elements(p_changes) loop
    perform hannah.rtdb_log_write(v_section, v_rev, v_base || array[c ->> 'key'], hannah.rtdb_clean(c -> 'value'));
  end loop;
  return jsonb_build_object('ok', true, 'rev', v_rev);
end
$$;

-- 화면이 가진 rev 이후의 변경만 돌려준다.
-- p_since: { "bookings": 12, "cleaningDuty": 40, … }
-- 결과: { "bookings": { "rev": 14, "changes": [ {"rev":13,"path":[…],"value":…}, … ] },
--         "cleaningDuty": { "rev": 90, "full": true } }   ← 기록이 모자라면 칸 전체를 다시 받으라는 뜻
create function hannah.rtdb_changes(p_since jsonb)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  r record;
  v_since bigint;
  v_out jsonb := '{}'::jsonb;
  v_changes jsonb;
  v_revs bigint;
begin
  for r in select s.section, coalesce(t.rev, 0) as rev
           from hannah.rtdb_sections s left join hannah.rtdb t on t.section = s.section loop
    v_since := coalesce((p_since ->> r.section)::bigint, -1);
    if v_since = r.rev then continue; end if;
    if v_since < 0 or v_since > r.rev or r.rev - v_since > 200 then
      v_out := v_out || jsonb_build_object(r.section, jsonb_build_object('rev', r.rev, 'full', true));
      continue;
    end if;
    select count(distinct l.rev),
           coalesce(jsonb_agg(jsonb_build_object('rev', l.rev, 'path', to_jsonb(l.path), 'value', l.value) order by l.rev, l.id), '[]'::jsonb)
      into v_revs, v_changes
      from hannah.rtdb_log l where l.section = r.section and l.rev > v_since and l.rev <= r.rev;
    if v_revs <> r.rev - v_since or octet_length(v_changes::text) > 1000000 then
      v_out := v_out || jsonb_build_object(r.section, jsonb_build_object('rev', r.rev, 'full', true));
    else
      v_out := v_out || jsonb_build_object(r.section, jsonb_build_object('rev', r.rev, 'changes', v_changes));
    end if;
  end loop;
  return v_out;
end
$$;

revoke all on function hannah.rtdb_log_write(text, bigint, text[], jsonb), hannah.rtdb_changes(jsonb) from public;
grant execute on function hannah.rtdb_changes(jsonb) to anon, authenticated;

-- p_path: 트랜잭션 위치 (예: ['bookings']). 함수 설명은 위 rtdb_set_keys 정의 참고.
revoke all on function hannah.rtdb_check_write(text), hannah.rtdb_set_keys(text[], jsonb) from public;
grant execute on function hannah.rtdb_set_keys(text[], jsonb) to anon, authenticated;

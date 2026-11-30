-- Internal rule check for the future reservation transaction. The caller must
-- supply server-owned settings, normalized identity, and current reservations.
create function hannah.classroom_booking_rejection(
  booking_date date, room text, period text, student_grade text,
  school_now timestamp, rooms text[],
  weekly jsonb, temporary jsonb, thursday_dates date[],
  regular_start time, regular_end time, evening_start time, evening_end time,
  notes jsonb, existing_bookings jsonb
)
returns text
language plpgsql stable security invoker set search_path = ''
as $$
declare
  weekday text := (array['일','월','화','수','목','금','토'])[extract(dow from booking_date)::int + 1];
  is_evening boolean := period in ('저녁1교시', '저녁2교시');
  is_thursday boolean := weekday = '목' or coalesce(booking_date = any(thursday_dates), false);
  room_grade text := case room when '6학년' then '6' when '7-1' then '7'
    when '7-2' then '7' when '8-1' then '8' when '8-2' then '8' end;
  auto_special boolean := (room = '도서관' and is_evening) or (room = '강당' and period = '저녁2교시');
  start_at time := case when is_evening then evening_start else regular_start end;
  end_at time := case when is_evening then evening_end else regular_end end;
  current_time_of_day time := school_now::time;
  in_window boolean := case when start_at is null or end_at is null then false when start_at <= end_at
    then current_time_of_day >= start_at and current_time_of_day < end_at
    else current_time_of_day >= start_at or current_time_of_day < end_at end;
  availability jsonb := coalesce(nullif(temporary -> booking_date::text, '{}'::jsonb), weekly -> weekday, '{}'::jsonb);
  explicitly_open boolean := coalesce(availability -> room -> period = 'true'::jsonb, false);
  has_duplicate boolean;
  ordinary_count integer;
  special_count integer;
  club_activity boolean;
begin
  if booking_date is distinct from school_now::date
     or not coalesce(room = any(rooms), false)
     or not coalesce(period in ('9교시','10교시','저녁1교시','저녁2교시'), false) then
    return 'unavailable';
  end if;

  if not coalesce(
    (is_thursday and auto_special and in_window)
    or explicitly_open
    or (room_grade is null and availability = '{}'::jsonb and is_thursday and in_window),
    false
  ) then return 'unavailable'; end if;

  if room_grade is not null and student_grade is distinct from room_grade then
    return 'grade';
  end if;

  select coalesce(bool_or(b.period = classroom_booking_rejection.period), false),
    count(*) filter (where not b.special),
    count(*) filter (where b.special),
    coalesce(bool_or(coalesce(notes ->> (weekday || '-' || b.room || '-' || b.period), '')
      ~ '동아리|밴드|찬양팀'), false)
  into has_duplicate, ordinary_count, special_count, club_activity
  from (
    select r.room, r.period, is_thursday and (
      (r.room in ('도서관','6학년','7-1','7-2','8-1','8-2') and r.period in ('저녁1교시','저녁2교시'))
      or (r.room = '강당' and r.period = '저녁2교시')
    ) as special
    from jsonb_to_recordset(coalesce(existing_bookings, '[]'::jsonb)) as r(room text, period text)
    where r.room = any(rooms) and r.period in ('9교시','10교시','저녁1교시','저녁2교시')
  ) b;

  if has_duplicate then return 'duplicate'; end if;
  if is_thursday and (auto_special or (room_grade is not null and is_evening)) then
    if special_count >= 2 then return 'special_limit'; end if;
  elsif ordinary_count >= (case when club_activity then 2 else 1 end) then
    return 'daily_limit';
  end if;
  return null;
end;
$$;

revoke all on function hannah.classroom_booking_rejection(
  date, text, text, text, timestamp, text[], jsonb, jsonb, date[],
  time, time, time, time, jsonb, jsonb
) from public, anon, authenticated;


-- Isolated trial tables. Only the schema owner provisions settings and profiles.
create table hannah.classroom_trial_settings (
  singleton boolean primary key default true check (singleton),
  rooms text[] not null,
  weekly jsonb not null default '{}',
  temporary jsonb not null default '{}',
  thursday_dates date[] not null default '{}',
  regular_start time not null,
  regular_end time not null,
  evening_start time not null,
  evening_end time not null,
  notes jsonb not null default '{}'
);

create table hannah.classroom_trial_profiles (
  user_id uuid primary key references hannah.booking_test_members(user_id),
  grade text not null check (grade in ('6','7','8','9','0','1','2','3','4','5'))
);

create table hannah.classroom_trial_bookings (
  id bigint generated always as identity primary key,
  user_id uuid not null references hannah.classroom_trial_profiles(user_id),
  booking_date date not null,
  room text not null,
  period text not null,
  unique (user_id, booking_date, period)
);

alter table hannah.classroom_trial_settings enable row level security;
alter table hannah.classroom_trial_profiles enable row level security;
alter table hannah.classroom_trial_bookings enable row level security;
revoke all on hannah.classroom_trial_settings, hannah.classroom_trial_profiles,
  hannah.classroom_trial_bookings from public, anon, authenticated;
grant select on hannah.classroom_trial_bookings to authenticated;
create policy read_own_classroom_trial_bookings on hannah.classroom_trial_bookings
  for select to authenticated using (user_id = (select bmr.uid()));

create function hannah.submit_classroom_trial_booking(
  requested_date date, requested_room text, requested_period text
)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := bmr.uid();
  grade_for_account text;
  settings hannah.classroom_trial_settings%rowtype;
  school_now timestamp;
  existing jsonb;
  rejection text;
  saved_id bigint;
begin
  -- Lock per applicant so concurrent requests cannot exceed daily limits.
  select grade into grade_for_account from hannah.classroom_trial_profiles
    where user_id = account_id for update;
  if not found then
    raise exception 'classroom_trial_profile_required' using errcode = '42501';
  end if;

  select * into settings from hannah.classroom_trial_settings where singleton for share;
  if not found then
    raise exception 'classroom_trial_settings_missing' using errcode = '55000';
  end if;
  school_now := clock_timestamp() at time zone 'Asia/Seoul';

  select jsonb_agg(jsonb_build_object('room', room, 'period', period)) into existing
    from hannah.classroom_trial_bookings
    where user_id = account_id and booking_date = requested_date;
  rejection := hannah.classroom_booking_rejection(
    requested_date, requested_room, requested_period, grade_for_account, school_now,
    settings.rooms, settings.weekly, settings.temporary, settings.thursday_dates,
    settings.regular_start, settings.regular_end, settings.evening_start, settings.evening_end,
    settings.notes, existing
  );
  if rejection = 'duplicate' then
    raise exception 'duplicate' using errcode = '23505';
  elsif rejection is not null then
    raise exception '%' , rejection using errcode = '23514';
  end if;

  insert into hannah.classroom_trial_bookings (user_id, booking_date, room, period)
    values (account_id, requested_date, requested_room, requested_period)
    returning id into saved_id;
  return saved_id;
end;
$$;

create function hannah.cancel_classroom_trial_booking(booking_id bigint)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := bmr.uid();
begin
  perform 1 from hannah.classroom_trial_profiles where user_id = account_id for update;
  if not found then return false; end if;
  delete from hannah.classroom_trial_bookings where id = booking_id and user_id = account_id;
  return found;
end;
$$;

revoke all on function hannah.submit_classroom_trial_booking(date, text, text),
  hannah.cancel_classroom_trial_booking(bigint) from public, anon, authenticated;
grant execute on function hannah.submit_classroom_trial_booking(date, text, text),
  hannah.cancel_classroom_trial_booking(bigint) to authenticated;


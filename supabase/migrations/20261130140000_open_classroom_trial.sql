alter table hannah.classroom_trial_bookings
  add column created_at timestamptz not null default now();

insert into hannah.classroom_trial_settings
  (rooms, weekly, regular_start, regular_end, evening_start, evening_end)
select array['세미나실','도서관','강당','7-1','별관1'],
  jsonb_object_agg(day, '{"세미나실":{"9교시":true},"7-1":{"저녁1교시":true,"저녁2교시":true},"별관1":{"저녁1교시":true}}'::jsonb),
  '00:00', '24:00', '00:00', '24:00'
from unnest(array['일','월','화','수','목','금','토']) as weekday(day)
on conflict (singleton) do nothing;

create function hannah.start_classroom_trial()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := bmr.uid();
  settings hannah.classroom_trial_settings%rowtype;
begin
  if account_id is null
    or lower(coalesce(bmr.email(), '')) !~ '^[^@]+@bmrschool[.]org$'
    or (bmr.jwt() -> 'app_metadata' ->> 'provider') is distinct from 'google' then
    raise exception 'school_google_account_required' using errcode = '42501';
  end if;
  select * into strict settings from hannah.classroom_trial_settings where singleton;
  insert into hannah.booking_test_members (user_id) values (account_id) on conflict do nothing;
  insert into hannah.classroom_trial_profiles (user_id, grade) values (account_id, '7') on conflict do nothing;
  return jsonb_build_object(
    'classrooms', settings.rooms,
    'baseWeeklyAvailability', settings.weekly,
    'tempAvailability', settings.temporary,
    'thursdayRule', (select coalesce(jsonb_object_agg(d::text, true), '{}'::jsonb) from unnest(settings.thursday_dates) as dates(d)),
    'bookingTimes', jsonb_build_object(
      'regularStart', to_char(settings.regular_start, 'HH24:MI'),
      'regularEnd', to_char(settings.regular_end, 'HH24:MI'),
      'eveningStart', to_char(settings.evening_start, 'HH24:MI'),
      'eveningEnd', to_char(settings.evening_end, 'HH24:MI')
    ),
    'scheduleNotes', settings.notes
  );
end;
$$;
revoke all on function hannah.start_classroom_trial() from public, anon, authenticated;
grant execute on function hannah.start_classroom_trial() to authenticated;


-- This API modifies only the shared fictional trial configuration.
create function hannah.can_edit_classroom_trial_settings()
returns boolean
language sql stable security invoker set search_path = ''
as $$
  select bmr.uid() is not null
    and coalesce(bmr.is_staff(), false)
    and lower(coalesce(bmr.email(), '')) ~ '^[^@]+@bmrschool[.]org$'
    and coalesce(bmr.jwt() -> 'app_metadata' ->> 'provider' = 'google', false)
$$;

create function hannah.save_classroom_trial_availability(
  target_day text, availability jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  is_weekday boolean := target_day in ('일','월','화','수','목','금','토');
begin
  if not hannah.can_edit_classroom_trial_settings() then
    raise exception 'trial_settings_staff_required' using errcode = '42501';
  end if;
  if target_day is null or (
    not is_weekday and (
      target_day !~ '^\d{4}-\d{2}-\d{2}$'
      or target_day::date::text <> target_day
    )
  ) or (availability is null and is_weekday)
    or (availability is not null and jsonb_typeof(availability) <> 'object') then
    raise exception 'invalid_trial_availability' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_each(availability) as room(name, slots)
    where jsonb_typeof(room.slots) <> 'object' or not exists (
      select 1 from hannah.classroom_trial_settings where singleton and room.name = any(rooms)
    )
  ) then
    raise exception 'invalid_trial_room' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_each(availability) as room(name, slots)
    cross join lateral jsonb_each(room.slots) as period(name, enabled)
    where period.name not in ('9교시','10교시','저녁1교시','저녁2교시')
      or jsonb_typeof(period.enabled) <> 'boolean'
  ) then
    raise exception 'invalid_trial_period' using errcode = '22023';
  end if;

  if is_weekday then
    update hannah.classroom_trial_settings set weekly = jsonb_set(weekly, array[target_day], availability)
      where singleton;
  elsif availability is null then
    update hannah.classroom_trial_settings set temporary = temporary - target_day where singleton;
  else
    update hannah.classroom_trial_settings set temporary = jsonb_set(temporary, array[target_day], availability)
      where singleton;
  end if;
  if not found then
    raise exception 'classroom_trial_settings_missing' using errcode = '55000';
  end if;
end;
$$;

revoke all on function hannah.can_edit_classroom_trial_settings(),
  hannah.save_classroom_trial_availability(text, jsonb) from public, anon, authenticated;
grant execute on function hannah.can_edit_classroom_trial_settings(),
  hannah.save_classroom_trial_availability(text, jsonb) to authenticated;


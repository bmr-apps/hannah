create table hannah.chromebook_trial_requests (
  user_id uuid not null references hannah.classroom_trial_profiles(user_id),
  booking_date date not null,
  purpose9 text not null default '',
  purpose10 text not null default '',
  primary key (user_id, booking_date),
  check (purpose9 <> '' or purpose10 <> '')
);

alter table hannah.chromebook_trial_requests enable row level security;
revoke all on hannah.chromebook_trial_requests from public, anon, authenticated;
grant select on hannah.chromebook_trial_requests to authenticated;
create policy read_own_chromebook_trial_requests on hannah.chromebook_trial_requests
  for select to authenticated using (user_id = (select bmr.uid()));

create function hannah.save_chromebook_trial_request(requested_purpose9 text, requested_purpose10 text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := bmr.uid();
  school_now timestamp := clock_timestamp() at time zone 'Asia/Seoul';
  purpose_for_9 text := btrim(coalesce(requested_purpose9, ''));
  purpose_for_10 text := btrim(coalesce(requested_purpose10, ''));
begin
  perform 1 from hannah.classroom_trial_profiles where user_id = account_id;
  if not found then
    raise exception 'classroom_trial_profile_required' using errcode = '42501';
  end if;
  if school_now::time < time '08:00' or school_now::time >= time '23:35' then
    raise exception 'chromebook_trial_closed' using errcode = '23514';
  end if;

  if purpose_for_9 = '' and purpose_for_10 = '' then
    delete from hannah.chromebook_trial_requests
      where user_id = account_id and booking_date = school_now::date;
  else
    insert into hannah.chromebook_trial_requests (user_id, booking_date, purpose9, purpose10)
      values (account_id, school_now::date, purpose_for_9, purpose_for_10)
      on conflict (user_id, booking_date) do update
      set purpose9 = excluded.purpose9, purpose10 = excluded.purpose10;
  end if;
end;
$$;

revoke all on function hannah.save_chromebook_trial_request(text, text) from public, anon, authenticated;
grant execute on function hannah.save_chromebook_trial_request(text, text) to authenticated;


grant insert (user_id) on hannah.booking_test_members to authenticated;

create policy enroll_own_school_booking_test_membership
  on hannah.booking_test_members
  for insert to authenticated
  with check (
    user_id = (select bmr.uid())
    and lower(coalesce((select bmr.email()), '')) ~ '^[^@]+@bmrschool[.]org$'
    and (select bmr.jwt()) -> 'app_metadata' ->> 'provider' = 'google'
  );


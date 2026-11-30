-- Exercise the Thursday exceptions on the scheduled trial day only.
update hannah.classroom_trial_settings
set thursday_dates = array_append(thursday_dates, date '2026-11-30')
where singleton and not (date '2026-11-30' = any(thursday_dates));


-- Private storage for credential-stripped Firebase snapshots.
-- A batch and all of its sections must be written in one transaction.
create table hannah.legacy_import_batches (
  fingerprint text primary key check (fingerprint ~ '^[0-9a-f]{64}$'),
  imported_at timestamptz not null default now()
);

create table hannah.legacy_import_sections (
  fingerprint text not null references hannah.legacy_import_batches(fingerprint),
  section text not null check (section in (
    'activeTodayTab', 'allowedDates', 'archivedBookings', 'attendanceChecks',
    'baseWeeklyAvailability', 'bibleReading', 'bookingTimes', 'bookings',
    'chromebookBookings', 'chromebookReturnPeriod', 'chromebookReturnPeriodArchive',
    'classrooms', 'cleaningDuty', 'gradeRoomsSeeded', 'rosterMonWed', 'rosterTueThu',
    'scheduleNotes', 'tempAvailability', 'thursdayRule', 'weeklyAvailability'
  )),
  payload jsonb not null,
  primary key (fingerprint, section)
);

alter table hannah.legacy_import_batches enable row level security;
alter table hannah.legacy_import_sections enable row level security;
revoke all on hannah.legacy_import_batches, hannah.legacy_import_sections
  from public, anon, authenticated;


-- Map legacy tables (schema "legacy", restored by import.sh) into the current Prisma tables.
-- Runs in one transaction: any error rolls everything back.
-- Legacy timestamps are local Bangkok time without zone; Prisma stores UTC.
\set ON_ERROR_STOP on
BEGIN;

\echo '[import-legacy] users (staff with email only)'
INSERT INTO users (email, name, role, faculty, "lastLoginAt", "createdAt", "updatedAt")
SELECT DISTINCT ON (lower(trim(admin_email)))
       lower(trim(admin_email)),
       coalesce(admin_name, ''),
       (CASE WHEN admin_level = 1 THEN 'ADMIN' ELSE 'EMPLOYEE' END)::"UserRole",
       admin_faculty,
       admin_lest_login AT TIME ZONE 'Asia/Bangkok' AT TIME ZONE 'UTC',
       coalesce(admin_create, LOCALTIMESTAMP) AT TIME ZONE 'Asia/Bangkok' AT TIME ZONE 'UTC',
       now()
FROM legacy.admin_tb
WHERE admin_email LIKE '%@%'
ON CONFLICT (email) DO NOTHING;

\echo '[import-legacy] students (upsert by std_code)'
INSERT INTO tb_student (std_code, title, name, faculty, program, level_group)
SELECT studentcode,
       prefixname,
       trim(coalesce(studentname, '') || ' ' || coalesce(studentsurname, '')),
       facultyname,
       programname,
       levelgroup
FROM legacy.student_tb
ON CONFLICT (std_code) DO UPDATE
SET title = EXCLUDED.title, name = EXCLUDED.name, faculty = EXCLUDED.faculty,
    program = EXCLUDED.program, level_group = EXCLUDED.level_group;

-- Students that have history but are missing from student_tb: blank name
INSERT INTO tb_student (std_code, name)
SELECT DISTINCT a.active_student, ''
FROM legacy.active_tb a
WHERE NOT EXISTS (SELECT 1 FROM legacy.student_tb s WHERE s.studentcode = a.active_student)
ON CONFLICT (std_code) DO NOTHING;

\echo '[import-legacy] activities (new ids, map kept in legacy.activity_map)'
CREATE TABLE legacy.activity_map AS
SELECT activity_id AS legacy_id, nextval(pg_get_serial_sequence('activities', 'id'))::int AS new_id
FROM legacy.activity_tb;

INSERT INTO activities (id, name, description, "startDate", "endDate", "group", hours,
                        location, organizer, status, "createdAt", "updatedAt")
SELECT m.new_id,
       coalesce(t.activity_name, ''),
       t.activity_detail,
       t.activity_date_start::timestamp,  -- date only: midnight UTC, same as new Date('YYYY-MM-DD')
       t.activity_date_end::timestamp,
       (CASE t.activity_category WHEN '1' THEN 'CENTRAL' WHEN '2' THEN 'FACULTY' ELSE 'FREE' END)::"ActivityGroup",
       coalesce(t.activity_score, 0),
       t.activity_location,
       t.activity_department_name,
       (CASE WHEN t.activity_status = '1' THEN 'ACTIVE' ELSE 'INACTIVE' END)::"ActivityStatus",
       t.activity_create AT TIME ZONE 'Asia/Bangkok' AT TIME ZONE 'UTC',
       coalesce(t.updated_time, t.activity_create) AT TIME ZONE 'Asia/Bangkok' AT TIME ZONE 'UTC'
FROM legacy.activity_tb t
JOIN legacy.activity_map m ON m.legacy_id = t.activity_id;

\echo '[import-legacy] activity_histories (no QR code)'
INSERT INTO activity_histories ("activityId", "qrCodeId", "studentId", "scannedAt", "hoursEarned")
SELECT m.new_id,
       NULL,
       s.id,
       coalesce(a.active_create, a.active_date_even::timestamp) AT TIME ZONE 'Asia/Bangkok' AT TIME ZONE 'UTC',
       a.active_score
FROM legacy.active_tb a
JOIN legacy.activity_map m ON m.legacy_id = a.active_activity
JOIN tb_student s ON s.std_code = a.active_student;

\echo '[import-legacy] recompute student hour totals from all histories'
UPDATE tb_student s
SET "centralHours" = coalesce(x.c, 0), "facultyHours" = coalesce(x.f, 0), "freeHours" = coalesce(x.r, 0)
FROM (
  SELECT h."studentId",
         sum(h."hoursEarned") FILTER (WHERE a."group" = 'CENTRAL') AS c,
         sum(h."hoursEarned") FILTER (WHERE a."group" = 'FACULTY') AS f,
         sum(h."hoursEarned") FILTER (WHERE a."group" = 'FREE')    AS r
  FROM activity_histories h JOIN activities a ON a.id = h."activityId"
  GROUP BY h."studentId"
) x
WHERE s.id = x."studentId";

\echo '[import-legacy] verify: every legacy history row was imported'
DO $$
DECLARE src bigint; dst bigint;
BEGIN
  SELECT count(*) INTO src FROM legacy.active_tb;
  SELECT count(*) INTO dst FROM activity_histories h
    JOIN legacy.activity_map m ON m.new_id = h."activityId";
  RAISE NOTICE '[import-legacy] histories legacy=% imported=%', src, dst;
  IF src <> dst THEN RAISE EXCEPTION '[import-legacy] count mismatch, rolling back'; END IF;
END $$;

COMMIT;

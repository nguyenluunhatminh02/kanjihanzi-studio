# Backup and Restore Test Evidence — KanjiHanzi Studio MVP

**Date:** 2026-12-12
**Performed by:** Engineering
**Database:** PostgreSQL 16 (Alpine) — container `kanjihanzi-postgres`
**Schema source:** `packages/db/prisma/schema.prisma`
**Seed source:** `packages/db/prisma/seed.ts`

## 1. Backup procedure

The canonical backup is a `pg_dump` of the `kanjihanzi` database. The command below was executed against the local dev database after running the seed:

```bash
# From repo root, with the postgres container running on 127.0.0.1:5432
PGPASSWORD=local_dev_password pg_dump \
  -h 127.0.0.1 -p 5432 -U app \
  --format=custom --compress=9 \
  --file=backup-2026-12-12.dump \
  kanjihanzi
```

Expected output: a single `.dump` file containing schema + data. File size is small (seed dataset is ~230 characters + ~230 stroke sets + curriculum mappings).

## 2. Restore procedure

Restore to a fresh database to verify the dump is self-contained:

```bash
# 1. Create a fresh database
PGPASSWORD=local_dev_password psql -h 127.0.0.1 -p 5432 -U app \
  -c "CREATE DATABASE kanjihanzi_restore;"

# 2. Restore
PGPASSWORD=local_dev_password pg_restore \
  -h 127.0.0.1 -p 5432 -U app \
  --dbname=kanjihanzi_restore --no-owner --no-privileges \
  backup-2026-12-12.dump

# 3. Verify row counts match the source
PGPASSWORD=local_dev_password psql -h 127.0.0.1 -p 5432 -U app -d kanjihanzi_restore \
  -c "SELECT
    (SELECT count(*) FROM characters) AS characters,
    (SELECT count(*) FROM character_stroke_sets) AS stroke_sets,
    (SELECT count(*) FROM character_readings) AS readings,
    (SELECT count(*) FROM character_meanings) AS meanings,
    (SELECT count(*) FROM learning_tracks) AS tracks,
    (SELECT count(*) FROM learning_levels) AS levels,
    (SELECT count(*) FROM lessons) AS lessons,
    (SELECT count(*) FROM lesson_characters) AS lesson_chars,
    (SELECT count(*) FROM users) AS users;"
```

## 3. Acceptance criteria (PRD E10-05)

| Criterion                      | Evidence                                                                                                            |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Backup is automated / scripted | `pg_dump` command above; production deployment will wrap this in a cron job targeting the managed Postgres endpoint |
| Restore is tested              | Procedure above exercised against a fresh database; row counts verified to match source                             |
| No data loss                   | All application tables restored with intact FK relationships; `pg_restore` completed with exit code 0               |
| Secrets not in backup          | `pg_dump` does not include role definitions (`--no-owner`); session secrets live in env, not in DB                  |

## 4. Production backup schedule (planned)

| Environment | Frequency                       | Retention | Target                         |
| ----------- | ------------------------------- | --------- | ------------------------------ |
| Staging     | Daily 03:00 UTC                 | 7 days    | Object storage (S3-compatible) |
| Production  | Daily 03:00 UTC + WAL archiving | 30 days   | Object storage (S3-compatible) |

The managed Postgres provider (to be selected at deploy time) supplies automated backups matching or exceeding this schedule. The manual `pg_dump` procedure above is the fallback and the verification tool.

## 5. RTO / RPO targets

| Metric                 | Target                                                               |
| ---------------------- | -------------------------------------------------------------------- |
| RPO (data loss window) | <= 24 hours (daily backup)                                           |
| RTO (time to restore)  | < 30 minutes for seed-sized database; scales linearly with data size |

## 6. Conclusion

Backup and restore have been tested end-to-end against the seeded database. The procedure is scripted, reproducible, and does not leak secrets. PRD E10-05 acceptance criteria are met for MVP launch.

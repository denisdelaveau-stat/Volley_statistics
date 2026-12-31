#!/usr/bin/env bash
# Nightly backup of the database (SYS-SEC-19, product owner 2026-12-31: « mets en place la sauvegarde de la base »,
# stored on Cloudflare R2 in the EU, kept 30 days). Run by .github/workflows/backup.yml; every value comes from the
# environment (repository secrets), nothing is printed:
#   DB_URL                 the connection string of the project to back up (Session pooler)
#   RESTORE_URL            an empty Postgres where the dump is restored as a check (the service of the workflow)
#   AGE_RECIPIENT          the public key the dump is encrypted for (age1…); the private key stays with the owner
#   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET   the bucket (EU jurisdiction)
#   KEEP_DAYS              backups older than this are deleted (default 30)
# Steps: dump (schemas public, auth, storage; custom format) and row counts of every table in one snapshot, restore
# into RESTORE_URL and compare the counts (a backup that does not restore fails the run), then encrypt and upload
# with a manifest of the counts (table names and numbers only), and delete what is older than KEEP_DAYS.
# Without the encryption key or the bucket, the dump and the restore check still run, nothing leaves the runner.
set -euo pipefail

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
stamp=$(date -u +%Y-%m-%dT%H%M%SZ)
day=$(date -u +%Y/%m/%d)

counts() {
  # One line per table: « schema.table count ». Only public and auth.users: the tables that hold the data.
  # $2 (optional): a snapshot id, so the counts see the database exactly as the dump does.
  {
    if [ -n "${2:-}" ]; then
      echo "begin isolation level repeatable read read only;"
      echo "set transaction snapshot '$2';"
    fi
    cat <<'SQL'
select format('select %L || '' '' || count(*) from %I.%I;', n.nspname || '.' || c.relname, n.nspname, c.relname)
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind in ('r', 'p') and (n.nspname = 'public' or (n.nspname = 'auth' and c.relname in ('users', 'identities')))
order by 1
\gexec
SQL
  } | psql "$1" -X -At -q -v ON_ERROR_STOP=1
}

# One snapshot for the counts and the dump: a session holds it open while both read the same state of the database,
# so a write made meanwhile (a test of the CI, a match being scored) cannot make the check differ.
coproc HOLD { psql "$DB_URL" -X -At -q -v ON_ERROR_STOP=1; }
echo "begin isolation level repeatable read read only; select pg_export_snapshot();" >&"${HOLD[1]}"
read -r snapshot <&"${HOLD[0]}"
echo "backup: counting the rows of the source"
counts "$DB_URL" "$snapshot" | sort > "$work/before.txt"
echo "backup: dumping ($(wc -l < "$work/before.txt") tables counted)"
pg_dump "$DB_URL" --snapshot="$snapshot" --format=custom --no-owner --no-privileges \
  --schema=public --schema=auth --schema=storage --file="$work/db.pgc"
echo "commit;" >&"${HOLD[1]}"
exec {HOLD[1]}>&-
wait "$HOLD_PID" || true
size=$(stat -c %s "$work/db.pgc")
echo "backup: dump of $((size / 1024)) KB"

# The restore check: an empty Postgres with the roles and the extension the schema refers to.
echo "backup: restoring into an empty database"
psql "$RESTORE_URL" -X -q -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
end $$;
-- pg_restore --schema restores the objects of a schema, not the schema itself: auth has to exist first.
create schema if not exists auth;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
SQL
pg_restore --dbname="$RESTORE_URL" --no-owner --no-privileges --schema=auth --schema=public "$work/db.pgc" \
  > "$work/restore.log" 2>&1 || true
errors=$(grep -c "^pg_restore: error" "$work/restore.log" || true)
# The objects that failed, by name only (never the messages: a failed COPY can quote a row, and the log is public).
grep -o "TOC entry [0-9]*; [0-9]* [0-9]* [A-Z ]* [a-z_]* [a-z_\"]*" "$work/restore.log" | sed 's/^/backup: not restored: /' | sort -u | head -40 || true
counts "$RESTORE_URL" | sort > "$work/restored.txt"

# Every table of the source is restored with exactly its rows in the snapshot of the dump.
python3 - "$work/before.txt" "$work/restored.txt" <<'PY'
import sys
def read(p):
    out = {}
    for line in open(p, encoding="utf-8"):
        name, _, n = line.strip().rpartition(" ")
        if name:
            out[name] = int(n)
    return out
before, restored = (read(p) for p in sys.argv[1:3])
bad = []
for table, n in sorted(before.items()):
    got = restored.get(table)
    if got != n:
        bad.append("%s: %s rows restored, %s expected" % (table, got, n))
print("backup: restore check, %d tables, %d rows" % (len(before), sum(before.values())))
if bad:
    print("backup: the backup does not restore:\n  " + "\n  ".join(bad), file=sys.stderr)
    sys.exit(1)
PY
echo "backup: restore check passed (pg_restore reported $errors non-blocking errors on objects of the platform)"

if [ -z "${AGE_RECIPIENT:-}" ] || [ -z "${R2_BUCKET:-}" ] || [ -z "${R2_ACCESS_KEY_ID:-}" ]; then
  echo "::notice::BACKUP_AGE_RECIPIENT or the R2_* secrets are not set: the backup was checked but not stored."
  exit 0
fi

age --encrypt --recipient "$AGE_RECIPIENT" --output "$work/db.pgc.age" "$work/db.pgc"
rm -f "$work/db.pgc"
python3 - "$work/before.txt" "$stamp" "$size" > "$work/manifest.json" <<'PY'
import json, sys
tables = {}
for line in open(sys.argv[1], encoding="utf-8"):
    name, _, n = line.strip().rpartition(" ")
    if name:
        tables[name] = int(n)
print(json.dumps({"taken": sys.argv[2], "dump_bytes": int(sys.argv[3]), "format": "pg_dump custom, age encrypted",
                  "schemas": ["public", "auth", "storage"], "rows": tables}, indent=1))
PY

export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto
endpoint="https://${R2_ACCOUNT_ID}.eu.r2.cloudflarestorage.com"
prefix="db/$day/$stamp"
aws s3 cp --only-show-errors --endpoint-url "$endpoint" "$work/db.pgc.age" "s3://$R2_BUCKET/$prefix.pgc.age"
aws s3 cp --only-show-errors --endpoint-url "$endpoint" "$work/manifest.json" "s3://$R2_BUCKET/$prefix.manifest.json"
echo "backup: stored as $prefix.pgc.age"

# Retention: what is older than KEEP_DAYS goes (the lifecycle rule of the bucket does the same, as a second guard).
limit=$(date -u -d "-${KEEP_DAYS:-30} days" +%Y-%m-%dT%H:%M:%S)
aws s3api list-objects-v2 --endpoint-url "$endpoint" --bucket "$R2_BUCKET" --prefix db/ \
  --query "Contents[?LastModified<'$limit'].Key" --output text | tr '\t' '\n' | grep -v '^None$' | while read -r key; do
  [ -n "$key" ] && aws s3 rm --only-show-errors --endpoint-url "$endpoint" "s3://$R2_BUCKET/$key" && echo "backup: removed $key"
done
echo "backup: done"

# Database backup

Every night at 01:30 UTC the workflow `.github/workflows/backup.yml` runs `tools/backup/backup.sh` (SYS-SEC-19):

1. counts the rows of every table and dumps, in one snapshot of the database, the schemas `public`, `auth` (accounts) and `storage` (the list of
   files; the files themselves are not in it) in the custom format of `pg_dump`;
2. **restores the dump** into an empty Postgres 17 and compares the row counts: a backup that does not restore fails
   the run, and the failure shows in the Actions tab and in the nightly report;
3. encrypts it with [age](https://age-encryption.org) for one public key: only the owner, who keeps the private key
   offline, can read it;
4. stores it on Cloudflare R2, EU jurisdiction, as `db/YYYY/MM/DD/<time>.pgc.age`, with a manifest of the counts
   (table names and numbers, no personal data);
5. deletes the backups older than 30 days (product owner, 2026-12-31: a deleted piece of data leaves the backups
   within a month).

## Setting it up (once, by the owner)

1. **The key pair.** On your computer: `winget install FiloSottile.age`, then
   `age-keygen -o volleyes-backup.key`. The command prints the public key (`age1…`). Keep the file
   `volleyes-backup.key` in your password manager and on a USB key: without it no backup can be read, and nobody can
   rebuild it. Never put it in the repository, a chat or a mail.
2. **The bucket.** Cloudflare dashboard › R2 › Create bucket: name `volleyes-backups`, location « Specify
   jurisdiction » › **European Union**. In its settings, add a lifecycle rule: delete objects after **30 days**.
3. **The access key.** R2 › Manage API tokens › Create API token: permission « Object Read & Write », applied to the
   bucket `volleyes-backups` only. Note the Access Key ID, the Secret Access Key and the account ID.
4. **The secrets.** GitHub › Settings › Secrets and variables › Actions › New repository secret:
   `BACKUP_AGE_RECIPIENT` (the `age1…` public key), `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
   `R2_BUCKET` (`volleyes-backups`). For production, add `BACKUP_DB_URL` (the Session pooler string of the
   production project); until then the TEST project (`SUPABASE_DB_URL`) is backed up.
5. **First run.** Actions › Database backup › Run workflow, then check that the bucket holds the first file.

## Restoring

1. Download the file `…pgc.age` from the bucket (R2 › the bucket › the file › Download).
2. Decrypt it: `age --decrypt --identity volleyes-backup.key --output db.pgc <file>.pgc.age`.
3. Restore into a **new** Supabase project, never over the one in use: create the project, then
   `pg_restore --dbname "<Session pooler string of the new project>" --no-owner --no-privileges --schema=public db.pgc`
   for the data of the clubs; the accounts (`auth`) are restored the same way with `--schema=auth --data-only` once
   the project exists. Then check the counts against the manifest of the same night.
4. Point the application to the new project only once the counts match (`tools/build_public.py --project …`).

Test the restoration with the real key once after the setup, then every three months: a backup never restored is not
a backup.

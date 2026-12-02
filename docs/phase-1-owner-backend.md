# Phase 1 owner backend rollout

Status: implemented locally; live Hostinger migration, passkey enrollment, and live backup restore still require the deployed account. Visitor beta access remains in place until Phase 4.

## Database and retention

The owner backend uses the existing Next.js Node process and a MySQL database. The first migration creates passkey, one-time challenge, owner audit, usage event, daily summary, and operational counter tables. Phase 2 will start writing usage events. `npm run db:migrate` is deliberately separate from `next build`; it checks applied migration checksums and will not silently change a recorded migration. Run it before deploying code that uses the new tables.

The user confirmed that the Hostinger plan is Business or Cloud and MySQL is available. Confirm the exact plan and database version in hPanel before deployment. Start with `SKY_PEEK_DB_CONNECTION_LIMIT=2`, then adjust only after checking live resource use. Create a dedicated database user with access only to Sky Peek's database. Set these runtime values privately in Hostinger:

- `SKY_PEEK_DATABASE_URL`: MySQL URL for the dedicated user. Percent-encode special characters in the password. Never commit or paste the URL into logs.
- `SKY_PEEK_PUBLIC_ORIGIN`: the exact public origin, for example `https://skypeek.brainitch.studio`. Passkey verification binds to this origin and hostname.
- `SKY_PEEK_DB_CONNECTION_LIMIT`: initial value `2`.
- `SKY_PEEK_RAW_EVENT_DAYS`: default `30`, allowed 7–365.
- `SKY_PEEK_SUMMARY_DAYS`: default `90`, allowed 7–365.

`npm run db:prune` deletes expired usage and operational rows in batches of 1,000. Arrange a Hostinger cron job to run it daily once Phase 2 starts writing events. It also removes expired passkey challenges after seven days. Owner passkeys, recovery verifier, and audit history are not pruned by this script.

## Deployment order

1. Back up the private Sky Peek data directory, including `.sky-peek-sessions/` and, after enrollment, `.sky-peek-passkey-required`. Back up the MySQL database separately. Protect both backups.
2. Create the database and dedicated user in hPanel. Set the runtime variables above. Verify the Node app can connect without exposing the URL in output.
3. Run `npm run db:migrate` once from the deployed application directory. It is safe to rerun; a changed migration checksum causes an error.
4. Deploy this code while keeping public access closed and the owner code active. Open `/admin`, sign in with the existing owner code, and select **Enroll owner passkey** within five minutes.
5. Save the 43-character recovery key shown once in your password manager or other secure storage. The eight-character key ID is only a label. Do not put the key in Git, a URL, a support message, or analytics.
6. Sign out. Sign in with the passkey, open `/admin/homepage`, save a harmless edit, and sign out again. Confirm the old owner-code form is no longer offered and its endpoint returns `410` after enrollment. Keep the old owner code configured for the offline recovery procedure until Phase 4.
7. Rehearse a database backup and restore into a separate database, verify the migration table and owner passkey records, and then test passkey sign-in against that restored environment before relying on the backup.

If the configured database is unavailable, admin pages and APIs deny access. Browser weather fetching does not use this database. If database state is lost, the private `.sky-peek-passkey-required` marker prevents the old owner code from silently reopening. Back up the marker with the database.

## Lost passkey recovery

Recovery is an owner operation on the server through SSH, not a public web form. Restore access to the existing private data directory and database first. From the deployed app directory, with `SKY_PEEK_DATABASE_URL` available to the process, enter the saved recovery key through standard input:

```sh
read -rs recovery_key
printf '%s' "$recovery_key" | npm run owner:recover
unset recovery_key
```

The script checks the stored SHA-256 verifier, revokes all passkey sessions, removes the lost passkey, and opens a ten-minute window for the existing owner code. During that window, sign in at `/admin` with the owner code and enroll a new passkey. Save the newly generated recovery key; the old key is replaced. If the window expires, rerun the SSH procedure. Never provide the recovery key as a command-line argument.

The recovery command requires the app's private data directory to be accessible and the database to be healthy. Test it against an isolated restored deployment before relying on it in production.

## Local verification completed

- The full test suite and TypeScript check pass.
- The migration applied and reran without changes on an isolated MariaDB server.
- Integration tests exercised challenge consumption, a signed WebAuthn assertion using a generated P-256 key, code-session exclusion after passkey enrollment, passkey session expiry and logout, counter replay rejection, forged response rejection, and offline recovery.
- The retention job removed expired sample rows.
- A temporary database backup restored into a second database with the migration record and all eight tables intact.

Browser passkey enrollment and the live Hostinger backup/restore remain deployment checks. A genuine passkey requires a browser and user-controlled authenticator; the local integration test verifies the server flow and cryptographic assertion with a generated test key.

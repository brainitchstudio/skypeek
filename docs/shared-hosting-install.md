# Sky Peek folder upload installation

Sky Peek needs a persistent Node.js 22 or newer web app with HTTPS and MySQL for owner passkeys and usage summaries. A static or PHP-only upload cannot run its server routes. Build the ZIP on the hosting OS and CPU architecture using `npm ci` and `npm run package:shared`.

1. Upload the package to the Hostinger Node.js Web App. Keep hidden package files, including `.sky-peek-install-token`. The app root must not be publicly served as raw files.
2. Set `SKY_PEEK_DATABASE_URL`, `SKY_PEEK_PUBLIC_ORIGIN`, and the other private runtime settings in Hostinger. Run `npm run db:migrate` separately from `next build`.
3. Open `/install` over HTTPS. Read the private installation token from the package and choose an owner code of at least 20 characters. Visitors do not need a code. A fresh installation stores a v2 private config without a visitor credential; existing v1 installations remain readable.
4. Sign in at `/admin` with the owner code and enroll a passkey. Save the generated 32-byte recovery key outside the app. Keep `SKY_PEEK_PUBLIC_LAUNCH` unset until the remaining checks pass; public app routes return 503 while owner setup remains available.
5. Confirm passkey sign-in, owner homepage editing, and the usage dashboard. Schedule `npm run db:prune` daily. Rehearse a database and private-directory backup restore, then set `SKY_PEEK_PUBLIC_LAUNCH=1` and restart for public access.

The private data directory must persist outside Hostinger's replaced `hbuilds` folders. It holds owner sessions, setup data, and the passkey-required marker. Set `SKY_PEEK_DATA_DIR` to a private persistent folder if automatic detection is unsuitable. Preserve it during deployment. Existing owner sessions use the same cookie name through the public cutover; visitor sessions and invite codes no longer grant access to anything because the app is public.

If you already have an owner code and have not enrolled a passkey, run `npm run owner:code` **once on the host**, from the deployed app directory, or with `SKY_PEEK_DATA_DIR` set to the app's persistent private directory. The command prompts without echoing; paste the code into the terminal and press Enter. It accepts a 64–512 character hexadecimal code, stores only a salted scrypt verifier in `.sky-peek-owner-code`, and refuses to overwrite it. Do not put the code in a command argument, environment variable, Git file, or chat. The stored verifier takes precedence over any earlier configured owner code, invalidating old code sessions. Once a passkey is enrolled, the code no longer signs in; use the passkey or the documented recovery process.

See [Phase 4 public cutover](phase-4-public-cutover.md) for launch checks and rollback. Do not publish the installation token, owner secret, database URL, or recovery key.

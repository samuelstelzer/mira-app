# Local application

Start Docker with Linux containers and Compose. Install PowerShell 7.4 or newer and follow [project tools](tools.md).

Create `.env` in the repository root from [.env.example](../../.env.example) if it does not exist. Keep four distinct passwords in your password manager and fill in the matching fields locally. Older files may need `MIRA_DB_IMPORTER_PASSWORD`. Quote passwords containing `#` or spaces, for example with single quotes. Choose a free `MIRA_DB_PORT` such as 55433 if 55432 is occupied.

Both tasks use the root `.env` for missing or empty database settings. Nonempty shell variables take precedence. Keep the same credentials for each volume. Editing `.env` cannot change existing PostgreSQL logins. See [database setup](database.md) for older volumes and individual tasks.

Run `mise run setup` from the root. This installs dependencies, builds synthetic Core C and Lantern K, waits for PostgreSQL, migrates and imports both packages. Before upgrading a volume with existing characters, follow the [ownership migration](database.md#migrations). The project name in `.tmp/local-compose` keeps the checkout separate from existing volumes. Preserve that file. On conflict, check the project, port and package selection. Never reset an unknown database.

Run `mise run dev`. It loads only the database port and runtime password. Only the BFF receives that password. Open [Vue](http://127.0.0.1:5173) once both servers are running and choose the [catalogue](database.md#independent-catalogue), [name search](database.md#name-search) or the sheet. Reload to check the selected view. Vite proxies the API to loopback port 3000. Stop both servers with Ctrl+C. Use the stop command printed by setup to stop PostgreSQL while keeping its volume. Repeat setup to restart.

For Storybook and static checks alone run `mise run dependencies`.

## Synthetic sign-in

Use only an isolated local database. Setup does not create accounts. To prepare them once, supply the matching `MIRA_DB_PORT`, `MIRA_DB_MIGRATOR_PASSWORD` and an ephemeral `MIRA_SAMPLE_PASSWORD` (8–128 Unicode code points after NFC normalization) in the migrator shell. Run `mise run db:seed-sign-in` and clear the sample password from the environment. The command creates `Sam.a+Table@example.test`, `Jo@example.test` and a suspended account in one statement. It never replaces existing credentials. Use the chosen synthetic password for either active address. The isolated test `mise run test:e2e sign-in` needs no manual preparation.

Use **Sign out on this browser** to leave the account in all tabs. If the connection fails, reconnect or retry from the lock screen. A separate browser context stays signed in. For a read-only sheet run `mise run db:seed-character T02` in the same migrator shell after preparing the test accounts. Reopen Mira as Sam. Jo still has an empty account. Deliberate activity reporting follows separately.

## Registration test mail

Use a synthetic address and an isolated migrated database. In the migrator shell set `MIRA_DB_PORT`, `MIRA_DB_MIGRATOR_PASSWORD` and `MIRA_REGISTRATION_EMAIL` (for example `Sam@example.test`). Run `mise run db:registration approve`. Use the same variables with `mise run db:registration withdraw` to revoke approval. Repeated approval preserves the current grant. Withdrawal ends it without changing accounts. Clear the address variable afterwards.

In a signed-out browser choose Register and request a link. The local adapter writes one private JSON message per delivery to `.mira/test-mail` under the server user's home directory. Keep it outside served directories and remove test messages after inspection. The automated test sets `MIRA_TEST_MAILBOX` to a private temporary directory and removes its messages. No external mail is sent.

Messages use the configured origin with HTTPS even for loopback. For synthetic loopback mail only, open the same host, port and fragment using the local development server's HTTP scheme. Keep the link private. Check the fixed address, enter a display name and password, and choose **Create account** to open an empty account on this browser. Corrections and reload before completion leave the link usable. After opening another link, reopen the original email if reload fails. Signed-in browsers must sign out first. A successful registration invalidates all links for this address. If confirmation is lost, wait for the session check. With no session try the chosen password or request another link. Run `mise run test:e2e registration` for the isolated approval, expiry metadata, failed delivery, retry, limits and browser checks.

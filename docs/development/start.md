# Local application

Start Docker with Linux containers and Compose. Install PowerShell 7 and follow [project tools](tools.md). Set the four password variables listed in [.env.example](../../.env.example) in your shell using different local values. Keep them for future starts. The automated path reads the environment only. Set an unused `MIRA_DB_PORT` if 55432 is occupied.

Run `mise run setup` from the root. This installs dependencies, builds synthetic package C, waits for PostgreSQL, migrates, imports C and prepares the default character. The project name in `.tmp/local-compose` keeps the checkout separate from existing volumes. Preserve that file. On conflict, check the project, port and package selection. Never reset an unknown database.

Run `mise run dev` with the same port and reader password. Only the BFF receives that password. Open [Vue](http://127.0.0.1:5173) once both servers are running and reload to check the sheet. Vite proxies the API to loopback port 3000. Stop both servers with Ctrl+C. Use the stop command printed by setup in the original shell to stop PostgreSQL while keeping its volume. Repeat setup to restart.

For Storybook and static checks alone run `mise run dependencies`.

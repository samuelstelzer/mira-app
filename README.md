# Mira

## Introduction

Mira is a mobile character manager for private D&D groups. The [product vision](docs/vision.md) connects preparation, play and shared history. The [product goal](docs/product.md) is to let players prepare on a computer and play at the table from a phone. [Mira 1.0.0](docs/development/releases.md#accepting-100) requires a connection. Offline play remains a longer-term goal.

## Features

The local app sends [registration links to a test mailbox](docs/development/start.md#registration-test-mail). Open the link to check the address and choose a display name and password. **Create account** opens the empty account on that browser. Existing accounts can sign in with a password and sign out across tabs. If confirmation is lost, the browser stays locked until a retry succeeds. After sign-in the app opens the only owned character or explains an empty account or an unavailable selection. Choose **Start session** on your own sheet to save the displayed evening number and starting state online. The active overview shows play time, start and last activity. Choose **Pause** to stop counting time. Closing Mira or signing out leaves the timer running. On any signed-in device, reopen the sheet and choose **Resume** to continue the same evening. Breaks grant no rest and do not advance game time. During active play, choose **Record use** under **Hit dice** to enter a whole number for one class. Review the remaining count and confirm. The [hit dice fixture](docs/development/database.md#hit-dice-fixture) supplies known counts. Choose **Spend slot** on the rank and source used, check the remaining count and confirm. Before play or during a break, the same confirmation starts or resumes the evening and spends one slot. Discarding the preview leaves both unchanged. Wait for a combined action to settle before changing play again. During active play a pending spend blocks that rank and pausing. Other pools remain available on a current online sheet. During an interruption the open sheet stays readable until the known sign-in deadline. Sign in again to reload the authorised sheet. It calculates level, maximum hit points, armor class, initiative, walking speed and ability modifiers from character choices and equipment. The [slot fixture](docs/development/database.md#spell-slot-fixture) shows shared and pact slots by rank on the owner's sheet. Switch between German and English, change the theme or retry a failed request. Mira refreshes immediately on return and reconnection. These reads and retries never extend sign-in. The [roadmap](ROADMAP.md) covers the remaining sheet views, accounts, editing and offline play.

Open the connection indicator above the sheet to see the last successful refresh or refresh manually. Details show the latest confirmed start, pause or resume time and any pending change. After a lost reply Mira checks the original operation before retrying. A refresh briefly underlines and highlights changed values in the current view.

During an interruption, the sheet shows the last valid values and when they were loaded. Mira retries temporary outages automatically. You can try again immediately. Data errors stop automatic retries. A confirmed denial clears the affected sheet.

The [Nera example](docs/development/database.md#neras-spell-list) adds a read-only list of class spells to the overview. Open **Spielansicht → Nera** in Storybook to search by name, show only prepared spells and select a row. The default local character has no spells.

## Tech Stack

Vue 3 and Vite serve a TypeScript frontend. A Fastify backend reads PostgreSQL through Drizzle. Shared TypeScript packages handle game calculations and rule content. Storybook, Vitest and Playwright cover isolated states and full browser paths.

## Getting Started

Use mise, PowerShell 7.4 or newer and Docker with Linux containers and Compose. Start Docker. Review [project tools and trust scope](docs/development/tools.md) before running commands at the repository root.

Create a root `.env` from [.env.example](.env.example) or complete your existing file. Fill in four distinct local passwords and keep them for later starts. Both tasks read this file automatically. Shell variables take precedence. Use a free `MIRA_DB_PORT` if 55432 is occupied. Reserve ports 3000 and 5173 for the app.

```sh
mise trust mise.toml
mise install
mise run setup
mise run dev
```

Open [Mira](http://127.0.0.1:5173) when both servers are ready. Reload to verify the session. See [synthetic sign-in](docs/development/start.md#synthetic-sign-in) to prepare test accounts. Stop the servers with Ctrl+C. Setup prints the command to stop PostgreSQL without losing data. See [local setup](docs/development/start.md) for restart and troubleshooting.

## Development

For checks or Storybook alone, install workspace dependencies with `mise run dependencies`. Use `mise run check` for the local suite, `mise run test:e2e` for the isolated application and `mise run storybook:dev` for [Storybook](http://127.0.0.1:6006). See [prerequisites and separate checks](docs/development/quality.md).

To start the servers individually, keep `mise run backend:dev` and `mise run frontend:dev` in [separate shells](docs/development/database.md#separate-servers).

## Project Structure

| Directory                 | Responsibility                                           |
| ------------------------- | -------------------------------------------------------- |
| [frontend](frontend/)     | Vue app, stories and browser tests                       |
| [backend](backend/)       | HTTP contract, use cases, database adapters and commands |
| [mechanics](mechanics/)   | Creature and character calculations                      |
| [compendium](compendium/) | Sources, schemas, fixtures and package builder           |
| [db](db/)                 | PostgreSQL bootstrap and isolated verification           |

## Documentation

Start with the [documentation guide](docs/README.md), [specifications](specs/README.md) or [repository instructions](AGENTS.md).

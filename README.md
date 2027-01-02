# Mira

## Introduction

Mira is a mobile character manager for private D&D groups. The [product vision](docs/vision.md) connects preparation, play and shared history. The [product goal](docs/product.md) is to let players prepare on a computer and play at the table from a phone. [Mira 1.0.0](docs/development/releases.md#accepting-100) requires a connection. Offline play remains a longer-term goal.

## Features

Choose **Nachschlagewerk → Zauber** to browse the synthetic spell catalogue without loading a character. Under **Segnen**, choose 2014 or 2024 from Salt Atlas. A separate 2024 spell has the same name in Hill Almanac. Open the 2014 spell to check the seashell requirement, the clarification and its source. Return to the same choice or open a fresh catalogue link and go back to the categories. Switch to English to see the same selection under **Bless**.

Open **Morgenrot** to read an English-only passage with German component labels. Under **Lesesprache**, switch to English without leaving the detail. Return to the list and choose **Segnen** from Hill Almanac to see the translation credited to Mira. Return to the list and open **Segnen** from Salt Atlas (2014). Under **Weitere Varianten**, switch to the 2024 edition. It requires sea salt with an unknown minimum value. Use **Zurück zur vorigen Variante** to resume reading the earlier edition or **Zur Zauberliste** to return directly to your original choice. Browser Forward revisits the skipped details. The Mira wordmark returns to the start page.

Choose **Namenssuche** to [search the sample publications](docs/development/database.md#name-search) directly by German or English name. Try **Moon Ward** to choose between 2014 and 2024. Its alternative name **Lunar Guard** and former name **Silver Shelter** find only the 2014 variant. **Echo** shows two unrelated spells from different sources. **Bless** finds two exact matches before **A Blessing**. Switching languages keeps your query and selection. Open **Segnen** to read the published material requirement and its source.

In a detail, use **Lesesprache** to change the reading language independently. Open **Silver Shelter** and switch from 2014 to 2024 under **Weitere Varianten** to read the reviewed German translation. Go back one variant at a time or choose **Zurück zu den Treffern** to return directly to the original 2014 match. Browser Forward revisits the skipped details. A new selection starts in the interface language. You can also open a direct link without a query.

Choose **Charakterbogen** to sign in or register. The local app sends [registration links to a test mailbox](docs/development/start.md#registration-test-mail). Open the link to check the address and choose a display name and password. **Create account** opens the empty account on that browser. Existing accounts can sign in with a password and sign out across tabs. If confirmation is lost, the browser stays locked until a retry succeeds. After sign-in the app opens the only owned character or explains an empty account or an unavailable selection. The sheet shows saved current, maximum and temporary hit points side by side. Unknown values stay visible as gaps. Bloodied appears strictly below half the known maximum, regardless of temporary points. During an interruption the open sheet stays readable until the known sign-in deadline. Sign in again to reload the authorised sheet. It calculates level, maximum hit points, armor class, initiative, walking speed and ability modifiers from character choices and equipment. Switch between German and English, change the theme or retry a failed request. Mira refreshes immediately on return and reconnection. These reads and retries never extend sign-in. The [roadmap](ROADMAP.md) covers the remaining sheet views, accounts, editing and offline play.

Open the connection indicator above the sheet to see the last successful refresh or refresh manually. Choose **Preview damage** to enter a positive whole amount after modifiers and before temporary HP absorb damage. Compare the saved balances with the preview. You can edit or discard the unsent draft. After a refresh that changes HP, choose whether to review the same amount against the new balances. The preview never applies damage. The last save time is unknown. A refresh briefly underlines and highlights changed values in the current view.

From a confirmed empty account, choose **Enter character** to enter a name and six optional base scores. The draft stays in this tab. **Discard draft**, reloading or closing the tab clears it. Signing out warns about unfinished input across tabs. After expiry, sign in with the same account to recover the draft after a fresh account check. To save with the installed synthetic package, explicitly check **Use Standard 2024** and choose **Save character**. Only the name is required in the profile. The saved sheet shows known values and gaps. If another device has already saved a character, the draft remains available for review. After an interruption, reopen the sheet on the same browser and sign in again if needed. Mira checks the saved request automatically. Choose **Check save again** to retry the check. A second creation stays blocked until the outcome is known. Signing out clears local work.

Open **Inventar** on a saved sheet to view possessions, record a stack or an individual, and select equipment. Even a partial sheet supports inventory changes independent of missing scores. Inspect the preview before confirming an equipment change. Correcting a background preserves the copies you own.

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

For checks or Storybook alone, install workspace dependencies with `mise run dependencies`. Use `mise run test:e2e correction` for [saved sheet corrections](specs/features/character-editing.md#correction-api). Use `mise run check` for the local suite, `mise run test:e2e` for the isolated application and `mise run storybook:dev` for [Storybook](http://127.0.0.1:6006). See [prerequisites and separate checks](docs/development/quality.md).

To start the servers individually, keep `mise run backend:dev` and `mise run frontend:dev` in [separate shells](docs/development/database.md#separate-servers).

Before a fast-forward to `main`, follow the [CI integration gate](docs/development/quality.md#integration-gate) for the exact candidate commit. Verify the main push separately.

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

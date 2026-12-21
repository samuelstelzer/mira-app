# Epics and features

The [vision](vision.md) describes where Mira could go. Epic E through Epic L are proposals from the vision. Their boundaries remain open until we explore their concepts. The [product requirements](product.md) define scope. The [roadmap](../ROADMAP.md) records delivery order and evidence.

## A · Character management

**Epic A** covers [bringing a character to the table](vision.md#bringing-a-character-to-the-table). Players create or transfer a character, understand the sheet and follow the character’s development over time.

[Character management features](features/a-character-management.md) · [Concept](concepts/character-management.md) · [Sheet specifications](../specs/README.md#player-goals)

## B · Session mode

**Epic B** covers [playing at the table](vision.md#exploring-session-play). Players track changes during an evening, correct mistakes and resume play after a break.

[Session mode features](features/b-session-mode.md) · [Concept](concepts/session-mode.md)

## C · Compendium authoring

**Epic C** covers [preparing the rule collection](operations.md#rules-and-sources) that Mira uses. Editors structure and translate entries, check references and publish versioned rule packages. The detailed concept remains open.

[Compendium domain specification](../specs/domains/compendium.md) · [Rule packages](adr/0027-packages.md)

## D · Compendium usage

**Epic D** covers [looking up rules](vision.md#remembering-the-game-together) in Mira. Players and DMs can find a rule, compare German and English terms and check the edition and source.

[Proposed compendium usage features](features/d-compendium-usage.md)

## E · Worldbuilding

**Epic E** covers [building a world](vision.md#preparing-and-running-an-adventure). A DM could connect places, people and factions across maps at different scales. Whether several campaigns could share a world remains open.

## F · Adventure preparation

**Epic F** covers [preparing an adventure](vision.md#preparing-and-running-an-adventure). A DM could turn a storyline into quests and encounters and gather the maps, handouts and rewards needed for the next game.

## G · Running a session

**Epic G** covers [leading the group through a live game](vision.md#preparing-and-running-an-adventure). The DM could run encounters and reveal information while players follow the shared scene. [Personal session play](#b--session-mode) remains possible without a DM.

## H · Campaign management

**Epic H** covers [organising a campaign](vision.md#remembering-the-game-together). Players and the DM organise participation directly within each campaign. Mira has no separate gaming group to set up or maintain.

Players could join by invitation, associate their characters with the campaign, agree on the next game and manage the party’s shared possessions. [Access boundaries](product.md#beyond-the-mvp) protect private information. [Live play](#g--running-a-session) and the [campaign chronicle](#i--campaign-wiki-and-chronicle) have their own scopes.

## I · Campaign wiki and chronicle

**Epic I** covers [remembering the campaign together](vision.md#remembering-the-game-together). The group could trace a discovery back to an earlier encounter and pick up an unfinished story. The DM could keep unrevealed connections private.

## J · Homebrew

**Epic J** covers [creating custom game content](vision.md#preparing-and-running-an-adventure). A DM could prepare an original item or rule for their group. [Compendium authoring](#c--compendium-authoring) maintains the published rule collection.

## K · Accounts and access

**Epic K** covers [managing a personal account](vision.md#remembering-the-game-together). Players could access their characters across devices and recover their data. Managing access to Mira is separate from running a campaign.

## L · AI assistance

**Epic L** covers [optional help with creative work](vision.md#remembering-the-game-together). Players and DMs could develop ideas or draft recaps. They would choose which private material to share and review suggestions before adopting them.

## Features across epics

Each feature has one definition and a [stable ID](conventions.md#product-ids). Other epics link to that definition. [Standalone features](features/standalone.md) belong to no epic.

### Offline use after 1.0.0

[Online reliability](product.md#connectivity) applies across Mira from the first release. Offline use is a shared capability with distinct player outcomes. Each can stand on its own beyond 1.0.0. [ADR-0013](adr/0013-offline.md) remains the long-term direction.

- [F011 · Play](features/b-session-mode.md#offline-play-after-100) with a loaded character and the rules needed at the table, then reconcile changes.
- [F033 · Edit](features/a-character-management.md#long-term-vision--exploring-and-preparing) an existing character between games using available material.
- [F056 · Look up rules](features/d-compendium-usage.md#proposed-offline-lookup-after-100) available on the device independently of a character. This remains a proposal.

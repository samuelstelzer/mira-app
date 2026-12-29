# Product areas and features

The [vision](vision.md) describes where Mira could go. Each product area groups related user goals. Its letter stays stable across releases. The [ID conventions](conventions.md#product-ids) assign a stable ID to each area. The [product requirements](product.md) define scope. The [roadmap](../planning/Roadmap.md) records delivery order and evidence.

Areas E through J describe the longer-term vision. Their detailed concepts remain open. The assignments below do not commit a feature to a release.

Choose a feature’s primary area by what the user wants to accomplish, even when the action starts elsewhere. For example, a player can [read a spell (MIR-90)](features/d-compendium-usage.md#reading-a-rule), [prepare it (MIR-23)](features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) and [cast it (MIR-76)](features/b-session-mode.md#playing-a-turn) from the same sheet. Each feature has one definition. Other areas link to it. [Standalone features](features/standalone.md) need no area.

## A · Character management

[MIR-A](../planning/Epics/MIR-A-character-management.md) covers [bringing a character to the table](vision.md#bringing-a-character-to-the-table). Players create or transfer a character, understand the sheet and follow the character’s development over time.

The [concept](concepts/character-management.md) and [feature boundaries](features/a-character-management.md) are agreed. The first release covers one character entered manually and played online. The [full sheet specifications](../specs/README.md#player-goals) also describe later capabilities.

## B · Session mode

[MIR-B](../planning/Epics/MIR-B-session-mode.md) covers [playing at the table](vision.md#exploring-session-play). Players track changes during an evening, correct mistakes and resume play after a break.

[Session mode features](features/b-session-mode.md) · [Concept](concepts/session-mode.md)

## C · Compendium authoring

[MIR-C](../planning/Epics/MIR-C-compendium-authoring.md) covers the internal editorial work of [preparing the rule collection](operations.md#rules-and-sources) that Mira uses. Editors use Codex outside the app to structure and translate entries, check references and publish versioned rule packages. [Rule lookup](#d--compendium-usage) serves readers. [Homebrew](#j--homebrew) covers custom content.

[Editorial features](features/c-compendium-authoring.md) · [Concept](concepts/compendium-authoring.md) · [Compendium domain specification](../specs/domains/compendium.md) · [Rule packages](adr/0027-packages.md)

## D · Compendium usage

[MIR-D](../planning/Epics/MIR-D-compendium-usage.md) covers [looking up rules](vision.md#remembering-the-game-together) in Mira. Players and DMs can find a rule, compare German and English terms and check the edition and source.

[Proposed compendium usage features](features/d-compendium-usage.md) · [Concept](concepts/compendium-usage.md)

## E · Worldbuilding

[MIR-E](../planning/Epics/MIR-E-worldbuilding.md) covers [building a world](vision.md#preparing-and-running-an-adventure). A DM could connect places, people and factions across maps at different scales. Whether several campaigns could share a world remains open.

## F · Adventure preparation

[MIR-F](../planning/Epics/MIR-F-adventure-preparation.md) covers [preparing an adventure](vision.md#preparing-and-running-an-adventure). A DM could turn a storyline into quests and encounters and gather the maps, handouts and rewards needed for the next game.

## G · Running a session

[MIR-G](../planning/Epics/MIR-G-running-a-session.md) covers [leading the group through a live game](vision.md#preparing-and-running-an-adventure). The DM could run encounters and reveal information while players follow the shared scene. [Personal session play](#b--session-mode) remains possible without a DM.

The shared play concept should revisit [who can delegate control of a figure](concepts/session-mode.md#questions-that-remain-open) alongside [MIR-89](features/b-session-mode.md#controlling-forms-and-creatures).

## H · Campaign management

[MIR-H](../planning/Epics/MIR-H-campaign-management.md) covers [organising a campaign](vision.md#remembering-the-game-together). Players and the DM organise participation directly within each campaign. Mira has no separate gaming group to set up or maintain.

Players could join by invitation, associate their characters with the campaign, agree on the next game and manage the party’s shared possessions. The DM chooses the rules in effect. Participants decide what to share within the [access boundaries](product.md#beyond-the-mvp).

[Campaign membership, rules and visibility](features/h-campaign-management.md) · [Questions for the concept](features/h-campaign-management.md#questions-for-the-campaign-concept)

## I · Campaign wiki and chronicle

[MIR-I](../planning/Epics/MIR-I-campaign-wiki-and-chronicle.md) covers [remembering the campaign together](vision.md#remembering-the-game-together). The group could trace a discovery back to an earlier encounter and pick up an unfinished story. The DM could keep unrevealed connections private.

[Item history](features/i-campaign-wiki-and-chronicle.md) follows an object across owners. A character’s personal chronicle stays with [character management](#a--character-management).

## J · Homebrew

[MIR-J](../planning/Epics/MIR-J-homebrew.md) covers [designing house rules and custom game content](vision.md#preparing-and-running-an-adventure). A DM could prepare an original item or rule for the campaign. [Campaign management](#h--campaign-management) determines which rules apply.

[Shared homebrew](features/j-homebrew.md) · [Question for the concept](features/j-homebrew.md#question-for-the-homebrew-concept)

## K · Accounts and access

[MIR-K](../planning/Epics/MIR-K-accounts-and-access.md) covers [managing a personal account](vision.md#remembering-the-game-together). The [agreed concept](concepts/accounts-and-access.md) and [first release features](features/k-accounts-and-access.md#first-release) cover registration, private access across devices, profiles, password changes and account suspension. Players and DMs have the same access in 1.0.0.

[Personal data recovery (MIR-111)](features/k-accounts-and-access.md#personal-data-recovery) spans the account. [Character export and import (MIR-26)](features/a-character-management.md#backup-and-recovery-after-100) covers one character.

## Capabilities across areas

### AI assistance

[Optional creative help](vision.md#remembering-the-game-together) belongs with the outcome it supports. Drafting a character background belongs to character management and drafting a shared recap belongs to the campaign chronicle. People choose which private material to share and review suggestions before adopting them. [MIR-L](../planning/Epics/MIR-L-optional-creative-help.md) is retired and its letter remains reserved.

### Offline use after 1.0.0

[Online reliability](product.md#connectivity) applies across Mira from the first release. Offline use is a shared capability with distinct player outcomes. Each can stand on its own beyond 1.0.0. [ADR-0013](adr/0013-offline.md) remains the long-term direction.

- [MIR-11 · Play](features/b-session-mode.md#offline-play-after-100) with a loaded character and the rules needed at the table, then reconcile changes.
- [MIR-33 · Edit](features/a-character-management.md#long-term-vision--exploring-and-preparing) an existing character between games using available material.
- [MIR-56 · Look up rules](features/d-compendium-usage.md#proposed-offline-lookup-after-100) available on the device independently of a character. This remains a proposal.

# Mira product vision

Mira helps a private D&D group stay immersed in tonight's game and remember years of adventures together.

The [product areas and features](epics.md) connect selected ideas to concepts and specifications.

## What matters

**At the table**, a player can run even a complex character from a phone without losing the thread of the conversation.

**Between games**, a computer gives players room to explore character choices and Dungeon Masters (DMs) room to build worlds and prepare adventures.

**Years later**, the group can still follow the connections between people, places, objects and events. A sword in a character's pack leads to its rules, the smith who forged it, her city, the quest and the night the party found it. The player can also revisit a private note about a promise made that night.

## Ideas to explore

These possibilities carry no priority or release commitment. See [product requirements and acceptance](product.md) for existing boundaries and the [roadmap](../planning/Roadmap.md) for delivery order and evidence.

### Bringing a character to the table

A player could transfer a paper character at any level, including gaps in its history, or create one with guidance. They could compare advancement choices before levelling up, edit equipment, inventory and gold, and tell the character's story through a biography, portraits and a history of changes. Players could switch between their characters, copy or archive them, and import or export them.

A player can start a personal session at any time, even without a campaign or a DM. Getting started should feel as easy as switching views. Joining a DM-led game is optional.

On a phone, a player could reach favourite actions, spells and items quickly, jot down a clue and undo a mistake. The active profile could show hit points, Bloodied, death saves, conditions, concentration and ongoing effects. Players could track spell slots, hit dice and class resources through encounters and rests, enter physical rolls or choose to roll digitally. After 1.0.0, a loaded character should remain playable offline, with pending changes visible.

### Preparing and running an adventure

A DM could connect NPCs, factions, storylines, quests, encounters and loot in a campaign chronicle, with a gallery for related media. They could prepare custom items and other homebrew rules. Markers on uploaded maps could lead from a world to a region, then to a city or point of interest and finally to a gridded encounter map. Whether several campaigns could reuse a world remains open.

From a laptop, the DM could follow party statistics, manage opponents and track initiative, rounds and public conditions. Players could follow turn order and visible states such as Bloodied live on their phones. The DM could reveal a map or handout, improvise a scene, advance the game clock and grant rewards. How far Mira should go towards a virtual tabletop remains open.

### Remembering the game together

A searchable wiki could bring published rules, homebrew and campaign lore together. A player could compare German and English terms, follow a link to a 2014 or 2024 source, bookmark a ruling or follow backlinks to earlier encounters. Separate views could show what the party has learned while keeping DM knowledge private.

Players could join a campaign by invitation, bring their characters and schedule games with reminders. The party could have a shared overview, journal and treasury, and characters could exchange items. Players could choose what to share and keep personal goals and secrets. The [access boundaries](product.md#beyond-the-mvp) distinguish granting loot from editing someone else's character.

Players could manage access, change their profile name and preferences, associate characters with their account, sync across devices and recover from a backup. Platform administration and running a game are independent roles.

With optional AI assistance, a DM could turn rough notes into NPCs or homebrew, draft scenes and quests, or check a story for inconsistencies. Players could explore backstory ideas, refine wording and organise notes. Either could create illustrations, draft recaps or search what they know. People review suggestions before adopting them and explicitly choose which private material to share.

After play, the group could revisit the evening, link journal entries to people and places, and pick up loose ends next time. A DM could keep custom random tables, handouts and campaign-specific rule variants alongside that history.

## Exploring session play

The [session mode concept](concepts/session-mode.md) follows a player through an evening and into the next game. Some questions remain open.

- **Session history** · How should undoing an action work when another character has already acted on its consequences?
- **Connectivity** · How should players reconcile conflicting changes when a shared game reconnects? [1.0.0](development/releases.md#accepting-100) requires a connection. [Offline use](epics.md#offline-use-after-100) remains a longer-term goal across play, character management and rule lookup.
- **Dice** · Which actions might offer an optional roll remains open. Under AC-001, consuming a potion never rolls healing automatically.

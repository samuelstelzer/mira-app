# Product and acceptance

Mira helps a private tabletop group transfer existing paper characters, prepare on a computer and play on a phone through connection loss. Support mixed 2014 and 2024 D&D rules, custom origins, abilities and items. Suggest calculations, explain exceptions and preserve unknowns. The [roadmap](../ROADMAP.md) tracks availability and release boundaries.

## Player management

- **REQ-001** Allowlisted email registration, password login and personal profiles restrict access without requiring an admin interface.
- **REQ-002** Switch, edit and archive multiple owned characters without requiring a campaign.
- **REQ-003** Enter a character at any level. The [sheet](../specs/README.md) explains statistics, training, languages and features. Prioritize manual transfer before a guided creator.
- **REQ-004** Preview advancement before confirmation. Record level, hit point roll or fixed amount, bonuses and choices. Leave unknown historical rolls unknown.
- **REQ-005** Manage quantities, equipment, custom items and gold. Consume items with one tap in play.
- **REQ-006** Track current and maximum HP, hit dice, spell slots and class pools. Apply configured short and long rests. Distinguish preparation, permanent oath grants and slot use.
- **REQ-007** Keep personality, appearance, session goals and private notes per character. Portraits are optional. Resolve storage and access before uploads.
- **REQ-008** In session mode show the current profile, conditions, spells, health, inventory, frequent actions and sync state. Start asynchronously. Allow offline play with loaded characters. Creation and extensive editing may require connectivity.
- **REQ-009** Provide private online persistence, JSON export, validated import with conflict preview and recovery of at least one earlier state. History depth remains open.
- **REQ-010** Support German and English using language-independent identifiers and values. Make optional secondary terms accessible by tooltip, touch and keyboard.
- **REQ-011** Show rule sources, calculations and explicit house-rule overrides per feature.

## Synthetic acceptance scenarios

- **AC-001** With three healing potions and one greater potion, one tap leaves two and one. Never roll healing automatically. Stop at zero. Reload and sign in elsewhere to see the confirmed state.
- **AC-002** Restart offline with a loaded character. Consumption, HP changes and rest survive. Pending changes are visible. Replaying a lost acknowledgement consumes no second potion.
- **AC-003** Concurrent edits on two devices never silently overwrite newer data. Keep incompatible variants and offer an understandable resolution.
- **AC-004** Language changes and export/import preserve IDs, free text, unknown quantities, rule versions and overrides. Invalid imports leave the character intact.
- **AC-005** Knowing another account's object ID grants no read or write access. Switching accounts exposes no prior notes or caches. Account for unsent changes before logout.
- **AC-006** Separate base, permanent and temporary HP. Apply Constitution and per-level bonuses once per level. Healing and other abilities can use different editions.
- **AC-007** Restore a backup in isolation and verify the recovered state.

## Beyond the MVP

Campaigns, administration, DM tools, shared live encounters, dice simulation, a full wiki and AI are outside the initial product. Real-time sharing is separate from offline sync.

An invitation may associate a character with at most one campaign at once. Copies may diverge. DMs can inspect stats and inventory, plan loot and grant items without arbitrary edits. Players can see profile, class, level, species and public conditions, later with individual visibility. Platform admins invite and assign roles independently of DM status. Neither role automatically unlocks private notes or DM secrets.

Later ideas include a campaign wiki with separate views, maps, places, NPCs, quests, recaps, planning, private goals, journal and gallery. A DM could run encounters on a laptop while players see initiative and public states on phones. Include the Bloodied indicator in the live profile and future initiative tracker. Consider reminders, map transitions, optional dice, a rules wiki, source links and optional AI for descriptions, summaries and pictures. Share private content only by explicit authorization.

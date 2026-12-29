# Explore a read-only character sheet

## Purpose

A player opens Mira Thalwind, checks a value during play and follows it to its source. Use complete, consistent synthetic inputs. Defer accounts, editing, import of unexplained totals, arbitrary overrides and evaluation of all rule prose. Precedence between a conflicting paper value and a calculation remains open. Show saved [health](read.md#snapshot) without editing it. Progress bars, rolls, conditions, consumption and live changes belong to session play.

## Views

**REQ-020** Keep all eight views reachable and use overview as the entry point. The fourteen areas are grouped below. Overlapping values use the same result.

| View      | Content                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview  | Identity, basic statistics and six abilities with modifiers. Include class levels, species, background, proficiency and passive Perception. |
| Skills    | Saves, eighteen skills and other training under [training](actions.md#training).                                                            |
| Combat    | [Attacks](actions.md#attacks), active abilities and [resource capacities](../domains/resources.md), including hit dice.                     |
| Spells    | [Spells](../domains/spells.md), source details, slots and rank preview.                                                                     |
| Inventory | [Possessions](../domains/inventory.md), equipment, containers, wealth, load and attunement.                                                 |
| Features  | [Grants](actions.md#features), feats and passive effects.                                                                                   |
| Profile   | [Personality and profile](profile.md), biography and relationships.                                                                         |
| Notes     | [Personal notes](../domains/notes.md), search and links.                                                                                    |

**REQ-021** The overview uses landscape, portrait, name, total level and current, maximum and temporary HP. Keep AC, initiative and walking speed together. Show signed modifiers above scores in one row of six on wide screens and two rows of three on narrow screens. Separate portrait and full illustration. Compact headers elsewhere contain portrait, name and total level. Reserve alignment for profile. Preserve legibility with long names, missing images, zero movement and negative initiative. Distinguish total and class levels, maximum hit dice and HP per level using [level history](../domains/characters.md).

**REQ-022** Show a collapsible desktop sidebar with an icon-only state. Place details beside content on desktop and full-screen on mobile. Give every detail a direct URL and retain browser history across nested details. Provide a visible mobile back control. A fresh deep link without preceding in-app history returns to its parent overview.

**Proposed mobile layout** Place overview, combat, spells and inventory on the bottom bar. Put skills, features, profile and notes under “More”. In this proposal, open each secondary view through “More” and verify the return context. Test discoverability before deciding the allocation. Compact identity could go in the desktop sidebar or mobile top bar.

**REQ-023** Make calculated labels and values visibly actionable by mouse, touch and keyboard. Use consistent reusable explanations with individual steps, links to actual sources and separate inactive or situational conditions. Preserve search, filters, selection, scroll and focus on return. Reuse the [loaded result](read.md).

**REQ-024** Start in English for primary English browser locales including regional variants, German otherwise. Switch labels without changing names, free text or units. Start dark. The moon indicates dark, the sun light. Keep the switch in place, support keyboard and touch, show visible focus and honor reduced motion. A preference change must never write game state.

## Acceptance criteria

- **AC-030** From 35 feet follow 30 base and +5 to the actual equipped boots. Step back to the same explanation and then the triggering value with focus restored. When flying is also present, show it only in detail.
- **AC-031** Compare the stored and carried [shield](../domains/inventory.md#equipment) in separate fixtures. At the estate explain the inactive spell and exclude that attack. When carried, follow the eligible starred attack to the exact grant and return with rank, cost option, filters and scroll preserved. Repeat with a feat offering a free use or a slot.
- **AC-032** Navigate to notes, set search and filters, scroll to the ferry bell quest, open it and follow Oda. Verify the backlink independently. Browser Back must restore the prior reading context and then search, filters, selection and scroll. Make further results apparent and reachable by keyboard.
- **AC-033** Exercise every view in both themes and languages at 320 and 1280 px. No horizontal clipping. Verify touch, keyboard, focus and a coherent return path. Check cross-view consistency without changing persisted state.

## Prior evidence

On 19 December 2026 Playwright opened five [Mondwacht studies](../../examples/mondwacht/README.md) (play, item, spell, notes and person) in all eight combinations. All 40 fit horizontally and loaded images. At 320 px only the start of the second English note card was visible. The study showed editable HP, metric movement, disconnected item and spell pages and editing controls. These observations informed the three paths above. None of those full paths was accepted by this study.

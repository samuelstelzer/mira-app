# Sheet integration

## Data flow

Keep `AsyncCharacterSheet` mounted while navigating. It owns loading and retry and calls `useCharacterSheet` once. The composable combines `characterQuery` through the provided port with `buildCharacterSheet`. The latter invokes public Character Mechanics once per run and passes the result to mappers. Use explicit return types and independent ViewModels. `CharacterSheet` passes props to synchronous views and handles events. Keep server state in Pinia Colada, route and history in the router and local state in components or Pinia.

The sheet owns overview, skills, combat, features, profile and composition. Inventory, spells, resources and notes provide their own mappers and UI on first use. Combine spells and capacities in the parent. Neither imports the other. Defer a separate characters feature until independent management. Follow the [frontend boundaries](../../frontend/AGENTS.md).

The [spells feature](../../frontend/src/features/spells/) owns the list mapper, filtering and row selection. The adapter separates display fields and favorite markers from the casting inputs. Character Mechanics evaluates the current proficiency, class slots and source values. Match results to rows by the exact source and spell, independently of order. Keep the list mounted across overview switches to preserve search, the prepared filter and selection. Identify each row by the opaque spell ID, class ID or feat acquisition ID, and grant key. Returning to the overview restores focus to the list button.

### Opening a spell

The [app router](../../frontend/src/app/main.ts) uses `#/spells` for the list and `#/spells/:spellId/:classId/:grantKey` or `#/spells/:spellId/feat/:acquisitionId/:grantKey` for the selected grant. Switching grants adds a step. Track the depth from the triggering list entry so the visible return button can go back to it. All routes render the same sheet instance. Vue Router encodes the opaque IDs and restores the previous scroll position. The visible back button retraces an in-app step or replaces a fresh detail link with the list. A link that no longer matches a grant cannot select another spell.

When sources have the same localized name, disambiguate them before filtering, using the grant key or a distinguishing suffix of the acquisition ID. Use the full identity for navigation even when the displayed suffix is short. Switching through the adjacent list moves focus to the detail while the source selector keeps focus during its own changes. The router supplies a step within the current variant so Back can restore each visit’s control independently of scroll position.

Returning restores the filters from the moment the player opened the grant, including after edits in the adjacent desktop list. A query keeps matching names in the language in which it was entered until the player edits it. Displayed names follow the interface language. Unranked spells follow known ranks.

The spell list stores preview rank and cost by the full grant key. Render the same preview controls in the list and detail. The application binds the pure preview operation to a calculated grant with a positive rank and structured dice. Changing a preview neither reruns the character calculation nor spends resources. Missing slots and a source rank cap leave the preview visible. A new snapshot can remove an option, so validate the selection against the current grant before computing.

The detail shares the row's data. Prefer the location in the interface language. If only the other edition has a location, label its language and use the matching title when available. The [read contract](../../specs/features/read.md) supplies the publication once even if two spells cite it. Storybook uses the same component with local page state. Verify URLs and browser history in the built app.

Material evidence stays with the quoted language edition. The English correction in Night Notes has a section and no page. Its retired link does not hide the clarification or the editorial conclusion. The confirmed consumption remains visible even where the published German translation differs.

Starlight presents an attack with a localized table and a descriptive exception. Star Path shows healing instead. Night Watch retains its duration and citation without a description. The [properties view](../../frontend/src/features/spells/SpellProperties.vue) renders the selected variant's display text, including formulas, without passing it to Mechanics.

The [component detail](../../frontend/src/features/spells/SpellComponents.vue) shows each requirement alongside its own evidence. The Nera story exercises the same minimum value field with Star Path (5 GP), Starlight (unknown), Sparks (disputed), Night Watch (restricted) and Moon Trace (no minimum required). Mist Call omits components. The app test checks that Night Watch’s synthetic package description stays out of the HTTP response.

## Verification

- **Inputs** Run each child mapper with its minimum public input and again with unrelated extra fields changed. Results must agree. Avoid copying solely to remove extras. Test signed presentation with a supplied modifier and distinct availability reasons for two spell sources.
- **Access** Exercise real resolved imports. Permit public Character Mechanics types only in the adapter, ports, application and mappers. Permit operations only through the application. Check the actual export used. Importing a ViewModel type cannot authorize its mapper. Probe aliases, type paths, re-exports, dynamic imports, self-entry imports and indirect paths through helpers. Ensure forbidden paths resolve before testing rejection.
- **Timing** Use a controlled port and clock to check [refresh rules](../../specs/features/read.md#request-states), including stale data, manual retry, missing and changed inputs. Count contractual full calculations and previews at their public boundary only.
- **Browser** Use Storybook for all 64 regular combinations in AC-033 plus exceptional states. Repeat all eight overview combinations in the real app. Cover every other view with targeted real navigation. Use synthetic data, independent expected results and a fresh isolated database per case.
- **Seeds** Start from AC-010. Remove boots from equipment for 30 feet (`E1`), change only the last roll to five for 43 HP (`E2`), or change base Dexterity to 15 for Dexterity 18, initiative +4 and AC 17 (`E3`). Separately check Strength 9 gives −1. Verify unchanged rows after reload. See [browser cases](../../frontend/e2e/app.spec.ts).
- **Spells** Use [Nera and the invalid selection](database.md#neras-spell-list). Verify one request and one calculation through filtering and return. Reorder grants and check selection identity. Exercise both themes and languages in Storybook at 320 and 1280 px.
- **Resolution** With two isolated [contexts](../../specs/domains/context.md), create distinct custom shields referencing the same Moonbeam ID. Check that the PostgreSQL adapter returns the version selected in each context. Reject a missing version and a shield from the other context. Keep the custom revision unchanged. For both origins assert the same fields under a single `data` object. Reuse identical content for the same entry across package versions.
- **Images** For the future protected endpoint verify repeat seeding preserves IDs and metadata. Compare Mira and Oda image bytes and media types through the real file adapter. Reject unrelated media, omit requests for absent IDs and verify both endpoints against OpenAPI.

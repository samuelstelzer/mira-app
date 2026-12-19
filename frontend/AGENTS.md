# Vue frontend

Read the [repo rules](../AGENTS.md) and [quality matrix](../instructions/quality.md). Follow E12h–E12p. Import boundaries also apply to generated code.

## Import boundaries

| ID | Area | Allowed dependencies and responsibilities |
|---|---|---|
| FE1 | `src/app` | Own code, shared code and public feature entry points. Own startup, layout, routing, service wiring, the manual API client and adapters. |
| FE2 | `src/shared` | Only shared code. Provide UI primitives and generic helpers without feature knowledge. |
| FE3 | `src/features/<name>` | Own internals, shared code and explicitly approved public entry points of other features. |
| FE4 | `src/features/<name>/index.ts` | Export a narrow public interface. Use direct imports inside the feature to avoid cycles through its entry point. |

- **FE4a** Use `@/` for imports across directories under `frontend/src`, including type imports, tests and stories. Use `@/features/character-sheet` from the app. A sibling such as `./CombatStats.vue` may stay relative. Inside a feature, target the owning module directly. Apply FE1–FE4 to the resolved file regardless of spelling.
- **FE4b** Keep paths outside `src` out of components and their styles. Give approved external images stable import names and centralize the file mapping in [mondwacht.ts](mondwacht.ts). Use static image imports and CSS URLs. Limit access to the three approved images. Keep example JSON restricted to the tests and stories allowed by FE5.
- **FE4c** Keep the alias configuration aligned across the toolchain. Verify changes with [QA4a](../instructions/quality.md) and the examples in [check-imports.mjs](check-imports.mjs). Keep Vue blocks inline. Use literal import targets. Keep glob imports, backend modules, tests and stories out of production code.
- **FE4d** Bind template images to static script imports, e.g. `<img :src="portrait">`. Avoid literal asset paths in template attributes such as `src`, `srcset`, `poster` and SVG image links. Vue can turn them into imports after script linting.
- **FE4e** Keep the compendium schema and builder out of frontend code, including type imports and Vue scripts. The ESLint resolver maps the package names only to test this prohibition. Keep dynamic imports in scripts so the resolver can check them. Never use them in template expressions.

- **FE5** Use eslint-plugin-boundaries. Deny imports by default and explicitly list exceptions. Reject unknown files, unknown targets and unresolved local paths. Classify all source formats and entry points. Check aliases, relative imports, type-only imports, re-exports and statically resolvable dynamic imports.
- **FE6** Enforce public entry points even for permitted dependencies. Prevent deep imports and cycles. Add focused tests for gaps in plugin coverage.
- **FE7** The approved starting dependencies through `index.ts` are `character-sheet → characters, inventory, spells, resources` and `leveling → characters`. The features `auth`, `characters`, `inventory`, `spells` and `resources` have no outgoing feature dependencies. Create only implemented features. Get approval for new dependencies. Prefer slots and composition in the owning view.

## Components and data

- **FE8** Use Vue 3, TypeScript and the Composition API with `<script setup>`. Features own components, domain types, composables, query factories, routes and ports. Keep business logic in plain TypeScript without Vue, Pinia Colada or HTTP. Use `use…`, `…Query` and `…Store` for reactive roles. A `…Source` module defines the port and its typed injection key.
- **FE9** Use `Async…` components for loading, mutations, errors, retries and locks. Synchronous components render props and emit events. Keep service injection, queries and load errors out of them. Use `disabled` to block actions. Separate domain states from request states.
- **FE9a** Keep views small. A view arranges sections. Extract a section when it has its own purpose and can change independently, even if it is used only once. For example, `CharacterSheet` arranges `CharacterHeader`, `CombatStats` and `AbilityScores`. The header owns the name, level, maximum HP, portrait and their presentation. Pass only the data each section needs.
- **FE9b** The parent controls placement and spacing. Each child owns its markup, accessibility and internal styles. Avoid selectors that depend on the order of a child's elements. Keep a plain image with its section. Extract it when it owns behavior such as fallback handling or has a shared presentation used in several places.
- **FE10** Use Pinia for local UI state and Pinia Colada for server data. Define query keys and functions together in a factory. Avoid a second complete copy of the character in a UI store. Choose cache lifetimes and refetch behavior from the offline and revision model.
- **FE11** Maintain TypeScript DTOs and typed Fetch functions in `app/api` by hand per [G06-D](../docs/adr/0001-foundation.md). Adapters implement feature ports and translate DTOs and technical failures. Features must never import app code or transport types. Use local fakes in component tests and Storybook. Fail early with a clear error if a required provider is missing.
- **FE12** Use Storybook. Follow [E6h](../docs/adr/0001-foundation.md) for Reka UI and SCSS with Dart Sass. Share [theme.scss](src/app/theme.scss) between the app and Storybook. Use its CSS variables for `dark` and `light`, scoped SCSS for component styles, and Grid or Flexbox for layout. Check touch, keyboard, focus, reduced motion, small screens, both themes, both languages, long text and offline states. Keep translations accessible without hover.

## Tests and stories

- **FE13** Follow the [testing guide](../instructions/testing.md#typescript-vue-und-vitest). Keep Vitest tests and Storybook stories in separate folders within the owning feature or module. Keep components and business logic in the module directory.
  - **FE13a** Put `<Name>.spec.ts`, test helpers and fakes in `__tests__/`. Examples include `CharacterSheet.spec.ts`, `characterAdapter.spec.ts` and `FakeCharacterSource.ts`.
  - **FE13b** Put `<Name>.stories.ts` and story helpers in `__stories__/`. Examples include `CharacterSheet.stories.ts` and `withCharacter.ts`.
  - **FE13c** Keep Playwright tests in `frontend/e2e/`. Files in `e2e/w03/` preserve the historical browser cases outside test discovery. Only the Storybook suite runs until LA1 restores the real app path.
- **FE14** Keep Vitest discovery and ESLint import rules in sync when moving or renaming tests and stories. Preserve coverage and import boundaries. Verify test discovery and the Storybook build.
- **FE15** Give each production file one unit of behavior, such as a component, composable, class or function. Name calculations and workflows after the action they perform. Keep private helpers and types with their owner.
- **FE16** Test pure decisions with input and expected output, state transitions through their public operations, and async workflows with fake ports. Verify rendering and interactions at the component boundary. Test DTO and error mapping at the adapter. Keep required browser checks against the real BFF.

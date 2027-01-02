# Testing guide

Start with the smallest public boundary that can detect the failure. Reproduce bugs first. Derive tests from independent requirements, limits, failure paths and invariants left open by types. Cover interactions separately where actual dependencies meet. Use the [matrix](quality.md), [backend ownership](../../backend/AGENTS.md#test-ownership) and [frontend ownership](../../frontend/AGENTS.md#tests-and-stories).

## Behavior and isolation

- **Arrange** Give each case minimal synthetic inputs independent of order and prior cleanup. Pass dependencies explicitly. Prefer small stubs and fakes at ports. Avoid singletons and service locators.
- **Act** Perform one operation per scenario. Group multiple observations of that result together. Split independent actions.
- **Assert** Determine expectations independently. Check public results, required errors and messages, state transitions and contracted side effects. Reserve spies and interaction counts for explicit contracts. Leave private state and intermediate steps flexible.
- **Maintain** Release resources, preserve existing purpose and structure in focused fixes and update obsolete names. Comment only on non-obvious constraints. Keep skipped cases open. Test complex rules through public operations or extract an independently responsible module.

## Persistent Chromium profiles

For app tests that restart Chromium, import `test` from the [profile fixture](../../frontend/e2e/chromiumProfile.ts). Pass its `profileDirectory` to each `chromium.launchPersistentContext` call within the same test. Close each context before reopening it and close the final context in `finally`.

The fixture creates a fresh directory per attempt under the system temporary directory and removes it during teardown. This keeps deeply nested CacheStorage paths independent of worktree and test names on Windows. Keep screenshots and reports in the usual Playwright output directory.

## TypeScript and Vue

Group a unit in the outer `describe`. Nest `given …` and `when …` scenarios. Use the nearest suitable `beforeEach` for preparation and action. Name `it` expectations in third-person present tense. Use `it.each` or `describe.each` for identical behavior with different inputs.

Mount a representative component in the first setup. Await `wrapper.setProps(...)` for prop changes and the specific promise or clock for asynchronous behavior. Avoid generic waits with `flushPromises()` or `nextTick()`. Render real children except for additional dependencies, asynchronous loading or tests that would otherwise reach into their internals. Assert mere presence only for conditional rendering.

Avoid module mocks. If necessary use module-level `vi.mock()` and reset mocks in the first setup under the outer group. For architecture probes compare all reported rule IDs against expectations and existing resolvable files. See [import boundaries](quality.md#import-boundaries).

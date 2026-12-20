# Rule context

**RULE-090** Create `app.rule_contexts` with UUID, revision and timestamps. Associate exactly one installed `(namespace, version)` for each used collection in `app.rule_context_packages`. Create any [Homebrew](homebrew.md), then select one rule set in `app.rule_context_rule_sets`. Resolve it before committing. Link a unique personal context to each character. Use that context for independent characters. Never duplicate package selections as `ruleSources` in character JSON.

The backend resolves full opaque entry IDs unambiguously within selected versions. An identity may exist in several versions. Never substitute a different edition. A 2014 origin and a mixed origin can use the same 2024 rule set while preserving their creation rules. Reject missing 2014 species even when a 2024 variant exists.

## Rules and replacements

**RULE-091** A complete sheet resolves ten parameterized rules through `data.rules`. These govern ability maximum, proficiency, HP, unarmored AC, initiative, carrying capacity, attunement, passive perception, currency and multiclass slots. Ability modifier arithmetic lives in [Mechanics](mechanics.md). Creation assistance and rest are separate.

A rule set can reference complete definitions. For custom selection require exactly one origin, `compendium_entry_id` or `homebrew_entry_id`. Validate the selected type, package membership or matching custom context. Keep required dependencies resolvable in the same transaction.

For targeted replacement use one `app.rule_context_rule_replacements` row per `(rule_context_id, mechanic)` with the same exclusive origin. Match type `rule` and `data.mechanic`. A missing row inherits the default. An invalid row fails. Replace all parameters without merging. A custom maximum must discard the previous Intelligence exception. Changing proficiency at five affects ranger five and ranger three plus rogue two equally while leaving the other nine rules unchanged. Five attunement slots and custom load require two distinct rows.

## Changes and campaigns

**RULE-092** Explicit activation updates selection and context revision atomically. Future membership retains the personal context but exclusively activates the campaign context. Only the DM changes campaign versions. Check entry, exit and activation for every affected character, favorite and transitive custom dependency first. Missing spells or invalid references block the whole change. Preserve the prior context for everyone.

**Open questions** What happens to existing replacements when switching rule sets? How should personal definitions transfer on joining or leaving?

# Lookup from the sheet

With [Lookup from the sheet (MIR-90)](../../docs/features/d-compendium-usage.md#reading-a-rule), a player can check which rule applies to their character, see why and return to the same place on the sheet. No active session, catalogue or search is required.

The [Compendium usage concept (MIR-D)](../../docs/concepts/compendium-usage.md) describes the wider journey. These rules apply to each supported kind of entry, including spells, items, feats and traits. One kind is sufficient. Spells illustrate the full behavior. The first supported kind, delivery order and release remain open.

## Open a rule in character context

- **R01** Open the shared rule detail from a supported entry on the sheet.
- **R02** Resolve the character's exact variant in the [active rule context](../domains/context.md). The edition of the general rules may differ.
- **R03** Show how the character gained the entry, which choice applies and the available personal values for that choice.
- **R04** If several grants provide the same variant, select the grant that opened the detail. Let the player switch between their grants. Show the shared rule once and the personal values, conditions and costs of the selected grant only.
- **R05** Keep inactive grants readable and explain known reasons for inactivity.

## Read the rule and identify its sources

- **R06** Show the structured properties relevant to the entry kind, descriptions and [citations](../domains/compendium.md#editorial-content) wherever available. Keep complex exceptions readable in the text.
- **R07** Include reliable editorial conclusions when available. Identify them as such and show their origin. Lookup does not require automatic interpretation of all rule text.
- **R08** Distinguish the rule variant and its edition from the publication, publication year, language and revision. Several publications may support one variant.
- **R09** Make the origin of each claim apparent during ordinary reading. Give the publication and available localized page, section or link, following the [source requirement (REQ-011)](../../docs/product.md).
- **R10** Distinguish published wording, official clarifications, editorial translations, summaries and conclusions. The English original with applicable official corrections governs the published rule.

## Read exceptions and other variants

- **R11** Show the applicable rule first. Identify a house rule and its origin where it changes the answer.
- **R12** Let the player open the unmodified publication separately. Hide personal values and actions in that view, including for the character's own variant.
- **R13** Allow switching between explicitly related variants even when names differ. A matching name alone establishes no relationship.
- **R14** Keep the character's actual choice identifiable while another variant is open. Only the applicable view of the character's own variant may show personal values and actions for the selected grant.
- **R15** When viewing another variant, show a house rule only if it explicitly applies to that variant. Its published version remains separately accessible.
- **R16** Reading and switching views leave character choices, rule configuration and game state unchanged.

## Change the reading language

- **R17** Start a newly opened entry in the interface language.
- **R18** Let the player switch the entry between German and English independently of the interface. Prefer permitted official translations, then reviewed editorial translations.
- **R19** Keep the chosen reading language across grant, variant and publication views of the same entry, including when retracing steps.
- **R20** If part of the content is missing in the chosen language, automatically show that part in the other language when available. Label its language and retain the translated parts. Never change variants to fill a gap.
- **R21** Preserve the character context, values and available actions through language changes.

## Navigate and return

Follow [sheet navigation and return behavior (REQ-022 and REQ-023)](sheet.md#views).

- **R22** Give details direct URLs. Show them beside the sheet on desktop and full-screen with a visible back control on mobile.
- **R23** Add a browser history step for each variant change, grant change and opening of the unmodified publication.
- **R24** Changing the reading language adds no history step.
- **R25** Back restores the preceding reading context one step at a time, including the selected grant, view and reading position.
- **R26** From any depth, offer a direct return to the original sheet history entry. Forward can revisit the skipped details. Back from the sheet continues to the preceding history entry when one exists.
- **R27** On either return path, restore search, filters, selection, scroll position and focus at the original trigger. Preserve preview rank and cost option where applicable.
- **R28** A fresh detail link without preceding in-app history returns to its parent overview.

## Handle gaps and failures

- **R29** Distinguish unknown, disputed and restricted information from a confirmed absence.
- **R30** Mark gaps at the affected property. Keep known information and any accessible wording or citation visible.
- **R31** An identified entry with incomplete information remains usable for manual play, even if only its name and citation can be shown.
- **R32** Missing information never waives a requirement or triggers an automatic effect.
- **R33** Treat an unresolved required reference as an integrity error under the [read contract](read.md). Never substitute another variant or present an invalid reference as an editorial gap.
- **R34** During a connection loss, keep already loaded details readable, signal the interruption and offer retry for failed loads or switches. Retain the last valid view with its identity clear. [Online use](../../docs/product.md#connectivity) does not guarantee access to another rule while disconnected.

## Spell example

Apply the [spell and grant rules](../domains/spells.md) to each grant independently. In the applicable view, present the following information according to relevance and available evidence.

- **Z01 · Identity** Name, variant, edition, rank and school.
- **Z02 · Casting** Casting time, range, area and duration.
- **Z03 · Requirements** Verbal, somatic and material components, minimum value and consumption. Show a known material even if its minimum value is unknown.
- **ZK3a · To cast** In the selected spell detail, show confirmed requirements as symbols in verbal, somatic and material order. Use the speaking profile, hand and pouch without letters or separators. Name each button in the current language. Show its name on hover, keyboard focus or tap. Let the reader dismiss it with Escape, a second tap or by leaving the control. Clear names when changing spells.
- **ZK4 · Material** Keep unresolved requirements explicit in text. Say no components are required only when all three are confirmed absent. Show the known material with its minimum if applicable. Use a warning symbol and words for consumption and a quiet label for retention. Distinguish an unresolved minimum from unresolved consumption, mark language fallback and preserve approved wording and sources. These details neither authorize casting nor spend material.
- **ZK5 · Checks** Exercise consumed and retained materials with both themes and languages at 320 and 1280 px. Check touch, hover, keyboard focus, enlarged text, switching spells and returning to the list.
- **Z04 · Properties** Concentration, ritual and restrictions.
- **Z05 · Effect** Description, conditions, damage types, healing, formulas and scaling.
- **Z06 · Character** Grant, preparation, favorite, casting ability, availability, costs and applicable attack bonus or save DC. Retain the sheet's rank preview and cost selection for the relevant grant.
- **Z07 · Evidence** Publication, localized citation, applicable house rule and origin of editorial statements.

## Acceptance criteria

Use synthetic characters and permitted content under the [source policy](../../docs/operations.md#rules-and-sources). Each case identifies its own starting conditions.

- **AK01 · Mixed editions** Open Nera's prepared spell from a filtered list under 2024 general rules. The detail identifies her selected 2014 variant and the grant she opened.
- **AK02 · Material exception** A campaign waives the published material requirement. Show the waiver and its origin first. Open the published requirement separately and verify that personal values and actions disappear.
- **AK03 · Other variant** With the waiver limited to 2014, open the related 2024 variant. Identify Nera's 2014 choice, show the 2024 requirement and omit her values and actions.
- **AK04 · Shared exception** Explicitly extend the waiver to both variants in the fixture. Verify that each shows the waiver and provides access to its own publication.
- **AK05 · Reading language** Switch the 2014 detail to English. Keep the German interface, grant, values and actions. Open the 2024 variant in English. A new entry starts in German.
- **AK06 · Missing translation** Keep the German name and properties when only the English description exists. Show that description automatically with its language identified.
- **AK07 · Multiple grants** Open a prepared class grant using Wisdom and a slot. Switch to a feat grant of the same variant using Charisma and a free use per long rest. Verify the values and costs independently. An inactive grant remains readable with its known restriction.
- **AK08 · Partial knowledge** Show the known material and mark its minimum value unknown. Verify that this implies neither zero cost nor a waiver. A name and citation alone still support manual lookup.
- **AK09 · Invalid reference** Remove the required 2014 target while retaining the 2024 variant. Report the integrity error without substitution.
- **AK10 · Step back** Switch grants, change language, open another variant and then its publication. Back restores the other variant, the second grant and the original grant in order. The selected reading language persists without an extra step.
- **AK11 · Return directly** From a nested detail, return directly to the triggering row with the list and preview state restored. Verify Forward revisits the skipped details. Repeat and check Back continues past the list. Separately open a fresh detail URL and return to its parent overview.
- **AK12 · Connection loss** Disconnect after opening a detail. Keep it readable when another variant fails to load. Reconnect and retry the requested switch.
- **AK13 · Accessibility** Exercise opening, reading and returning at 320 and 1280 px in both languages and themes. Verify touch and keyboard use, visible focus and no horizontal clipping.
- **AK14 · State integrity** Compare the character, rule selections and game state before and after the reading journey. Verify that preparation, favorites, costs paid and remaining uses are unchanged.

## Boundaries

[Character management](../../docs/features/a-character-management.md) owns value explanations (MIR-4) and spell preparation (MIR-23). [Session mode](../../docs/features/b-session-mode.md) owns acting from details (MIR-67) and casting spells (MIR-76). [Campaign management](../../docs/features/h-campaign-management.md) owns rule selection (MIR-40).

Separate [compendium features](../../docs/features/d-compendium-usage.md) cover browsing by category (MIR-53), bilingual term lookup (MIR-54), detailed evidence and reasoning (MIR-55), offline lookup (MIR-56), following references (MIR-95) and side-by-side comparison of variants (MIR-96) or languages (MIR-97). Editorial authoring, homebrew creation and automatic evaluation of all rule text remain outside this feature.

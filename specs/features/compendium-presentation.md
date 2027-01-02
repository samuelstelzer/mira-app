# Reading and recognising published entries

This is the presentation contract for [compendium use (MIR-D)](../../docs/features/d-compendium-usage.md). Apply it to [category browsing (MIR-53)](browse-by-category.md), [name search (MIR-92)](name-search.md) and their published details. Follow the [combined compendium overview (SU4)](compendium-search.md) and preserve each path's identity, permissions and recovery rules. The [sheet lookup rules (MIR-90)](lookup-from-the-sheet.md#read-the-rule-and-identify-its-sources) own the distinction between published, editorial and character information.

## Typography and list selection (CL-E)

- **CL-E1** At default scale, set reading text in Source Serif 4 at 16 px on desktop and 17 px on narrow screens (through 560 CSS px), with line height 1.55. Respect the reader's text scaling. Use weight 350 in dark mode and 400 in light mode, 600 for emphasis and 500 for titles and entry names. Use Segoe UI 600 with a system sans-serif fallback for controls. Keep the serif available locally. Missing fonts must leave legible text.
- **CL-E2** Use the [shared theme](../../docs/adr/0011-theme.md) in both the design overview and the reading experience. Separate reading text from loading, error and status messages. Keep metadata and short labels visually subordinate. Preserve the existing appearance of the account and sheet. No change to source content, translations, sorting or search semantics.
- **CL-E3** Each ordinary choice fills its row up to the dividers. Only the list's outer corners are rounded. Keep discrete edition controls inside a related group visually separate. Mark only the last opened choice with a subdued tint, a narrow gold leading edge and a check mark. When the selected choice has visible keyboard focus, a single flush focus outline replaces its gold edge. Keep its tint and check mark. Retain readable labels, match reasons and source details. Expose the selection to assistive technology independently of colour.
- **CL-E4** Keep pointer hover, visible keyboard focus and the selected state distinct, including on the first and last rows. Moving focus or hovering never selects an entry. Preserve the original query, language, reading position and focus according to the [return contract](browse-by-category.md#return-to-the-starting-point). If access changes, remove stale selection and follow the existing recovery path.

Acceptance

- **CE01** At 320 and 1280 px in both languages and themes, compare the design overview with a real entry. Verify the loaded typeface and weight, emphasis and controls. Read a long title and a fallback-language description without clipping. A status message keeps its own style.
- **CE02** Inspect first, middle and last ordinary choices in category and search results. Verify zero gap to neighbouring dividers, no inner corner radius and full row width. Check the category overview still separates its buttons.
- **CE03** Open a choice below the fold and an individual edition with keyboard and touch. Switch editions and return. Only the originating choice is selected and focused. Move focus and hover to another choice. Verify the original mark remains. Repeat from a mixed-case query with surrounding spaces, then clear it. Exercise loss of access before return.

## Links, citations and notices (CL-F)

- **CL-F.1** Use meaningful, underlined link text in the surrounding text style. An internal cross-reference has no external icon. Identify an external destination visually and accessibly. Label a known PDF as such, including a page link. Reserve the download symbol for an actual download action. Display a raw address only when the address is itself the subject. Preserve the destination, fragment and existing navigation behaviour. Never guess a target or turn untrusted text into an active link.
- **CL-F.2** After the content, show one accessible row per distinct citation with its available title, publication, year, revision, language, section and page. Place the PDF badge immediately after the revision, or after the publication title and year when no revision is available. Keep the revision and badge together when wrapping. Align the location with the start of the title line and keep the external-link icon at the far end of the row. Keep multiple sources distinguishable. Use the location's language for its page and link. Label a fallback. Keep a citation without a usable link readable as text. Retain the explicit missing-source state.
- **CL-F.3** Follow the rows with a disclosure for provenance and licence. Show the applicable rights holder and licence in the summary. Keep attribution, links, changes, editorial status and disclaimers intact inside. Preserve required inline notices. Use the [source assessment](source-assessment.md) for the exact material and use. Where eligibility for collapsing a notice is unresolved, keep that notice visible until confirmed.

Acceptance

- **CF01** Compare an internal term, an external licence, a page-specific PDF and a real download. Check link names, icons, keyboard access, word wrapping and the exact targets. A missing or disallowed URL creates no interactive control.
- **CF02** Read a variant with two publications. Change language where only one edition has a translated locator. Its page never transfers to the other edition. Distinguish missing locations, missing sources and editorial notes.
- **CF03** Find a citation without expanding anything. Open and close the notice by touch and keyboard. Compare the full wording and targets with the approved record. Repeat with a notice that must stay visible.

## Properties and dice (CL-W)

- **CL-W1** Trace the first usable property from [reviewed evidence (MIR-127)](rule-properties.md) through the published variant to the reader. Preserve scope, conditions and units. Treat unknown, disputed, restricted, absent and variant-dependent values distinctly. If a structured field is unavailable, preserve permitted wording. Never derive usable values by parsing the displayed prose.
- **CL-W2** Prefer labelled rows with coloured icons. Keep compact related values side by side where they fit. Make units smaller than standalone values in regular Segoe UI and keep them with their numbers. Leave room inside the end of a selector for its chevron. Preserve the association of each form with its own weight and cost. An unspecified form has no implied default. Keep the existing table where a comparison is available.
- **CL-W3** Label fixed values, modifiers and roll alternatives explicitly in structured displays. Preserve parentheses in quoted wording and mathematical grouping. Render the complete localised formula in violet Segoe UI 600 with the corresponding outlined die, without pips or numerals on the icon. Support four, six, eight, ten, twelve and twenty faces. Show two ten-sided dice for a percentile roll. The formula is text and has no roll action.

Acceptance

- **CW01** With a synthetic 0.5 kg crystal costing 10 GP and a 2 kg staff costing 5 GP, verify both pairs in each language. An unresolved cost stays unresolved. Neither an unselected form nor a restricted fact acquires an invented number.
- **CW02** Read 45 fixed hit points or 6d10 + 12 and a fixed initiative of 10 or a modifier of +0. Distinguish a zero modifier from an unknown one. In German, read 6W10 + 12. Verify the seven symbols at text size without relying on colour or the icon to convey the formula.
- **CW03** At 320 px and enlarged text, check long labels, units and alternatives without overlap. If the publication supplies only permitted prose, it remains readable and creates no synthetic property or action.

## Spell components

- **ZK1** In the published detail from either catalogue or search, use three labelled rows in the reading language. Show a speaking profile, a hand and a pouch alongside the verbal, somatic and material labels. Keep confirmed absence explicit. Group the minimum value and consumption with the material name. Qualify an unknown, disputed or restricted minimum or consumption separately.
- **ZK3a** In the selected spell detail on the sheet, show only confirmed requirements as symbols, in the same order, without letters or separators. Expose the full name on hover, keyboard focus and tap. Give each control its own accessible name. Dismiss with Escape, a second activation or leaving the control. Show unresolved requirements explicitly in text. Say when no components are required only if all three are confirmed absent. Show any known material and minimum, warn with both symbol and words for consumption and give retained materials a quiet text label.
- **ZK4** Preserve the approved wording and the current variant, grant, source and language context. Mark fallback text. A known material remains readable when its value is unknown. A requirement never implies possession, casting permission, a waiver or automatic spending.

Acceptance

- **ZK5** Compare retained and consumed material in German and English, in both themes at 320 and 1280 px. Check a known amount, no minimum, unresolved fields and fallback text. Switch entries without leaving previous facts or labels on screen.
- **ZK6** Verify keyboard, mouse and touch explanations in the game. Keep them inside the reading area at enlarged text size. Preserve the return path and the published evidence.

## Shared checks and boundaries (CL-Q)

Show representative synthetic states in Storybook. Exercise German and English, dark and light, narrow and wide layouts, touch, keyboard, long text and unavailable data. Verify each affected user journey against the application, backend and isolated PostgreSQL under the [quality matrix](../../docs/development/quality.md). Verify unaffected shared consumers when changing a shared style. A design example does not establish a data contract.

The [compendium navigation contract](compendium-search.md) owns the transition from category tiles to the filtered list. Separate work covers new reference traversal, editorial extraction, equipment selection, roll execution and migration of other screens. These rules describe intended behaviour. They do not assert delivery or grant publication rights.

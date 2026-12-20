# Character notes

**RULE-030** Keep notes private per character. Use synthetic examples until AC-005 is enforced. Store title, multiline content, category (such as quest, reminder or information), tags, optional session number independent of campaign management, creation and modification dates, pin and open, completed or archived status. Search title and body. Filter by category, tags and status. Put pins first, then sort by modification date.

**RULE-031** Both inline links and separately attached content carry a stable target type and ID, readable fallback and optional explicit label. Resolve names dynamically across renames. Preserve explicit labels. Keep namesakes distinct. Show backlinks on their actual targets. Mark deleted targets unavailable while retaining text. URLs can change independently.

For `item` use the inventory entry UUID. Prefer explicit label, then custom name, then localized type. A note about Oda's gift links to one specific Mondsplitter. Another longsword never inherits its backlink, even after deletion. “Odas Geschenk” survives a rename. Generic purchase and price references to item definitions await a compendium view.

## Editing boundary

Render paragraphs, breaks and internal links on the sheet. Later editing can add @ completion, pasted link conversion and shared target search for relationships, items, organizations and notes. Plan three heading levels, bold, italics, underline, strikeout, lists, read-only checklists, quotations, separators, external links and highlights in both themes. Tables and embedded images come later. Exclude custom fonts and sizes. Share rendering when another text area needs it. See [storage](persistence.md).

# Read a profile and follow relationships

**REQ-040** Reuse [identity and size](../domains/characters.md). Show optional [images](../domains/media.md), age, gender, pronouns and localized alignment in personal details. Hide the whole alignment row when absent. Explicit Neutral and Unaligned remain visible. Show distinguishing features, birthplace, home, residence, faith, deities, biography, ambitions, wishes, fears, titles, honors and awards when supplied. Separate Mira's biography as a ferryperson from Mondhafen from her mechanical Guide background.

Under `appearance` accept independent `heightCm`, `weightKg`, `eyeColor`, `hairColor`, `skinColor`, `distinguishingFeatures` and `description`. Typical species dimensions are descriptive only. Personal measurements never constrain size or contribute to load.

**AC-050** Switch languages with 173 cm and 65 kg. Preserve both units, omit either missing value, and keep Medium even when both are absent. A free description alone remains visible unchanged. Without it retain colors and distinguishing features.

**REQ-041** Support independently ordered personal texts in each of traits, ideals, bonds and flaws. Hide empty groups and retain wording on language changes. Mira remembers routes as melodies, wants everyone to get home safely, promises Oda the old ferry bell and trusts old maps over witnesses.

Give each relationship and organization membership its own stable identity independent of campaign management. Include family, friends, allies, rivals, enemies, organization ranks and functions. Oda Kupfergrund is an allied dwarf bard in Mondhafen with an optional portrait and personal note about the promise. Link the [ferry bell quest](sheet.md#acceptance-criteria) by ID.

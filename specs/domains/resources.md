# Pools, costs and slots

**RULE-050** Embed resource definitions at their source under stable local keys. Include translated names, descriptions, units, origin, maximum rule, optional minimum and recharge condition such as rest or dawn. Use fixed values, proficiency bonus, ability modifier, class or total level, threshold table or a supported formula such as five times class level. No arbitrary expressions. Show maximum and recharge condition. Session play owns spending and recovery.

Show a shared pool once with links in both directions. Three actions may cost one, one and two points from the same five. A feature defines activation and effect. Each grant defines its own cost options.

| Reference   | Resolution                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `source`    | Key on the actual source. Two shields have separate `charges`.                                                                      |
| `class`     | Full class ID and key such as `focusPoints` identify the character's class pool.                                                    |
| `spellSlot` | Shared pool for the specified rank. Keep pact magic separate.                                                                       |
| `input`     | Resolve declared `resourceInputs` through explicit `resourceBindings` of this grant. Never search ancestors or create another pool. |

**RULE-051** Resolve costs to pools, sum each pool's costs within an option, then check every sum against maximum. Any legal variable assignment within bounds suffices. One feasible alternative is enough. Support fixed, bounded variable, combined, rank-dependent, alternative and zero-cost uses. A limited free use still costs its own capacity. Explain effects of different costs. Complex conditions remain prose.

A direct protection reaction can use two moon points from a blessing or one shield charge. In the separate nested moon magic example bind `energy` to shield charges or blessing `moonPoints`. Summoning costs two and protection costs one from whichever pool is bound.

## Recording resource actions

Apply these rules to [spell slots (MIR-9)](../features/spell-slots.md), [limited uses (MIR-57)](../features/limited-uses.md) and [rests (MIR-58)](../features/rest.md). Each can be recorded directly on a phone after playing at the table. Use the same character throughout. The following cases apply to each feature independently.

**R1 · Remaining amounts** Show the source, unit, remaining amount, maximum and recovery condition together. Explain applicable overrides. A [new character](../../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) starts with full known pools. For existing characters preserve unknowns. A missing current amount means neither full nor empty. Explain a missing input where needed and keep independent actions available.

**R2 · Pay once** Use maximum capacities for [spell availability](spells.md) and RULE-051. To pay now, check the selected option against current amounts as well. Deduct each pool's combined cost once. The result must stay at or above the configured minimum, or zero when no minimum is given. Reject a shortfall without partial payment or substitution. Count slots, dice, charges and uses in whole units. Restore no more than the missing amount under the applicable rule.

**R3 · Play or correct** Follow [gameplay and corrections](../features/personal-session.md#gameplay-and-corrections). In active play, apply a confirmed action immediately and count it as session activity. With no open session or during a pause, keep the input and name both the transition and the effect before confirmation. [Start or resume together with the action](../features/personal-session.md#starting-a-session). Capture starting values before the first action. Cancellation or rejection changes neither play time nor activity nor balances. Directly correcting a supported current value never records expenditure or recovery.

**R4 · Confirm online** Follow [online saving](../../docs/product.md#connectivity) and [session boundaries](../features/personal-session.md#session-boundaries). Recheck access, character, original session or start proposal, status, sources and relevant revisions on submission and retry. Show the expected result as unconfirmed until saved. Block dependent changes, including [finishing](../features/personal-session.md#finishing-a-session). On rejection remove the provisional effect, show current values and the reason and retain authorised input for correction. Keep independent actions available with a current online sheet.

**R5 · Recover safely** After a missing reply, keep the original operation across reopening on that device. Once authorised and refreshed, automatically check its outcome. Reconcile a saved action with the latest state. If still uncertain, keep checking without applying another effect. Automatically retry with the original identity and inputs only when the action is known to have had no effect, remains valid and has received no rejection. On conflict stop replay, preserve the current state and intent, and explain the difference. For an unapplied action still possible on the original target, offer discard or explicit confirmation of a fresh preview. Never redirect a delayed action or submit a draft automatically.

**R6 · Protect pending work** On sign-in expiry hide protected data across tabs and suspend retries until the original owner returns and access and refresh succeed. Warn before deliberate sign-out with drafts or unresolved actions. Confirmation locks the browser and stops action retries. Clear the affected local data on completed sign-out, account change or known revocation. Ignore stale responses.

### Shared acceptance cases

**AC-240** Prepare a use or rest and disconnect before sending. While access remains valid the open sheet stays readable with interruption and save status. No new action is saved offline. Let access expire in two tabs. Both hide personal data. Failed sign-in or failed refresh reveals nothing. Return as the same owner and refresh successfully. Review the input without applying it. If the evening has since ended, no action reaches the next one.

**AC-241** Lose a saved action's reply and close Mira. Reopen online as the owner. After access and refresh, verify one effect on both devices. Repeat with a request that never arrived and an unchanged target. Safe retry produces the same single effect. Repeat with another action that happens to produce the expected balance. A matching number alone cannot confirm the original. Show the conflict and keep the other change.

**AC-242** With a pending action, switch accounts after expiry. Check both tabs, browser history and a delayed reply. No prior data appears and no retry runs. Separately revoke character access. On learning of denial clear the affected state and stop retries. A foreign pool or item reference grants no access and changes neither character (AC-005).

**AC-257** Submit a resource change in active play. While the reply is missing, verify that a dependent rest and the session finish must wait. A separate pool with no dependency remains usable online. An older refresh cannot remove the pending marker. Request sign-out in another tab and cancel at the warning. Pending work remains. Repeat and confirm sign-out. Neither tab can replay the action. An independent device still sees any saved effect.

## Spell slots

**RULE-052** Count classes currently granting spellcasting. Attribute a subclass to its parent once, preserving the subclass as source. Isolated spells from items or feats never add a class. A `FeatureGrant` with `mechanic` selected by the spellcasting feature supplies `ability`, `spellSlots` and `casterLevelContribution`. Place it at the granting level in class progression. Do not duplicate it on later levels.

One casting class uses its own table at class level. With two or more use only the selected `multiclassSpellSlots` table. Each edition-specific contribution divides class level by a positive integer and rounds up or down as configured before summation. No character-wide edition switch. Choose the highest reached `levelFrom`. Each row replaces the previous mapping completely. Missing ranks grant zero. Replacing the shared table leaves contribution rules unchanged. Separate pact magic and extra item or feature uses.

With wizard 1 (2024), ranger 3 (2014) contributes one after rounding down, giving caster level two and three first-level slots. Ranger 3 (2024) contributes two after rounding up, giving caster level three with four first- and two second-level slots. See [spell grants](spells.md).

### Caster contribution example

```json
{
  "casterLevelContribution": {
    "divisor": 2,
    "rounding": "up"
  }
}
```

### Shared slots example

```json
{
  "mechanic": "multiclassSpellSlots",
  "progression": [
    { "levelFrom": 1, "value": { "1": 2 } },
    { "levelFrom": 2, "value": { "1": 3 } },
    { "levelFrom": 3, "value": { "1": 4, "2": 2 } },
    { "levelFrom": 4, "value": { "1": 4, "2": 3 } },
    { "levelFrom": 5, "value": { "1": 4, "2": 3, "3": 2 } }
  ]
}
```

### Spellcasting grant example

```json
{
  "key": "spellcasting",
  "featureId": "core:feature:spellcasting:2024",
  "parameters": {
    "ability": "wisdom",
    "spellSlots": [
      { "levelFrom": 1, "value": { "1": 2 } },
      { "levelFrom": 2, "value": { "1": 2 } },
      { "levelFrom": 3, "value": { "1": 3 } }
    ],
    "casterLevelContribution": {
      "divisor": 2,
      "rounding": "up"
    }
  }
}
```

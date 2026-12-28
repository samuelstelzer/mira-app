# Personal session

[MIR-7](../../docs/features/b-session-mode.md#online-play) specifies the player's evening in the [session mode concept](../../docs/concepts/session-mode.md#starting-an-evening).

For 1.0.0, a player can start, pause, resume and finish a personal session online with one character. They can return on another device and distinguish the previous evening's end from the next starting state. Character switching, control of several figures and shared campaigns have separate delivery scopes. Examples below describe expected outcomes using synthetic data.

## Session boundaries

The [online saving rules](../../docs/product.md#connectivity) apply to every change. In 1.0.0 starting, pausing, resuming, acting, correcting and finishing require a connection. A network interruption alone keeps the already open sheet readable. Show connection and save status, including failed and unconfirmed changes. No new gameplay is recorded offline.

Keep the game session separate from [account access](../../docs/adr/0014-sessions.md). Opening or ending play never signs the player in or out. Losing access hides personal data without changing game status. Verify access before showing reminders, restoring a view or reconciling pending changes. A retry applies only to the original account, character, session where applicable and operation. Never redirect a delayed action to a new evening. Preserve incompatible edits for explicit resolution (AC-003).

**AC-094** Start from the sheet without a campaign, other users or optional fields. One confirmation opens the play overview with the selected character, an active session and the starting values. End the empty session. A second device shows the finished record and offers a new start.

**AC-095** Start the same character concurrently on two devices. Refresh both. Only one session is open and both show the same number and starting state. Pause it on one device. An action from the stale active view cannot silently resume it or change the character. Show the current status and allow the player to decide.

**AC-096** Start with three potions and lose the reply after one use was saved. Close the app. A different account sees no details or reminder and cannot replay the use (AC-005). Repeat from the same starting conditions but let access expire while play remains active. After six hours without play, verify access again as the original player and refresh. Two potions remain. Show the due reminder only after access is restored.

**AC-097** Prepare a damage entry and disconnect before sending it. Read the open sheet and see the interruption. No new change, pause or finish is confirmed offline. Reconnect after another device has finished that session and started a new one. The old input must never be submitted automatically or redirected to the new session.

## Playable characters and parallel sessions

The player owns the personal session. It always includes at least one playable character. In 1.0.0, start with the selected character. The following rules also govern later [character selection (MIR-12)](../../docs/features/a-character-management.md#after-100--editing-and-progression) and [control of multiple figures (MIR-89)](../../docs/features/b-session-mode.md#controlling-forms-and-creatures).

- **M3 · One open session per playable character** An active or paused session counts as open. Return to that session instead of creating another for the same character, including from another device. Merely listing a character as a participant does not reserve it.
- **P9 · Switching sheets** Viewing or editing another character leaves session status and timing unchanged. To act with that character, use an active session in which the character is playable.
- **M4–M10 and M13 · One evening with several characters** Keep a starting state for each playable character and attribute each action to its actor. Switching between authorised characters preserves the shared session number, time, world context and participants. Pausing affects the whole session. Playing two characters for four hours counts as one four-hour session. A participant entry grants no control.
- **M11–M12 · Separate sessions** Different characters can have separate active sessions. Before starting another while one is active, identify the active session and offer to pause it, keep both active or cancel. Cancelling leaves the existing session unchanged and starts no new session.
- **M14 · Later statistics** Keep each character's play time (Z1). Count overlapping active intervals only once for the player's total (Z2).

For example, while Nera is playing, inspect Thalin's sheet and return. Nera's timer continues. If Thalin starts a separate session and both stay active, pausing Thalin's session leaves Nera's active. While Thalin's session is paused, attempting another start for Thalin offers the existing session.

## Starting a session

When the character has no open session, the player can start one in either of two ways. Both require an explicit choice and work without a setup form, campaign, DM or other connected players.

- **S1 · From the character sheet** Choosing “Start session” once records the character’s starting state and opens the [play overview (MIR-64)](../../docs/features/b-session-mode.md#playing-from-a-phone). The [parallel session warning](#playable-characters-and-parallel-sessions) applies to both entry points when another session is active.
- **S2 · With the first action** The player can prepare an action before starting. Mira makes it clear that confirming will start a session and apply the action. Keep the entered values. Opening or cancelling the action leaves both the character and the session list unchanged.

**D1 · Combined actions** Starting or [resuming](#pausing-and-resuming) with an action succeeds or fails as a single operation. A confirmed rejection creates no session, leaves a paused session paused and preserves the input for correction. Rejection during active play leaves the session active. If the reply is missing, show the outcome as unconfirmed and reconcile the original operation before applying any retry.

**AC-118** Prepare to consume the last potion. Have another device correct its quantity to zero before confirmation. On rejection, retain the input, show the reason and record no consumption. Run once with no session, once paused and once active. In each case the prior session status and timers are unchanged and the confirmed quantity remains zero.

**AC-098** Start from 35 hit points with no damage modifiers or temporary hit points. Prepare 8 damage and cancel. Check that no session or damage was recorded. Repeat and confirm “Start session and apply”. The starting value is 35 and the current value is 27. After a lost reply, [retrying the same request](../../docs/product.md#connectivity) leaves one session, one number and one damage event.

## Session details

Both entry points produce the same session details. No manual entry is required.

- **I1–I4 · Starting context** At session start, record the date, time and state of each playable character, even before any action. Later edits leave that starting state intact. With campaign support, include the campaign automatically if the starting character belongs to one. A personal session can stand alone.
- **I5–I7 · Optional details** Players can add a title and description. Personal goals remain [private notes (MIR-20)](../../docs/features/standalone.md#personal-notes) linked to the session.
- **I8 · Session number** Assign a [number within the series](#personal-session-series-and-numbering) automatically. Players can change it at any time, including after the session ends. Renumbering keeps the same session, its actions and linked notes.
- **I9–I12 · Status and timing** Track whether the session is active, paused or finished. Record the end date and time when play ends, calculate real play duration excluding pauses and track the last activity time. Real elapsed time does not advance [in-world time](../../docs/concepts/session-mode.md#keeping-time-across-evenings).

**AC-099** Play from 18:30 to 23:15 with a 30-minute pause. The finished session shows 4 hours and 15 minutes of play. Change its number from 1 to 48 and view its details again. The same finished session shows 48 with its recorded times and actions intact.

## Personal session series and numbering

- **I8a · Scope** Each campaign or personal series has its own sequence. A session gets one number regardless of how many characters are played. Replacing a character or resuming play leaves the sequence intact.
- **I8b · Personal series in 1.0.0** Players can name a series without setting up a campaign. Unassigned sessions share a separate sequence for that player (N1). Show the [default series](#choosing-a-series) and next number without requiring a setup step (N2). Players can assign or move a session later (N3). Linking a personal series to a shared campaign comes with campaign support (N4).
- **I8c · Automatic and manual numbering** Start at 1 in an empty sequence. Otherwise add one to the highest number currently present, including manual changes. Allow gaps and manual numbers for earlier sessions. Warn about a duplicate within the same sequence and allow explicit confirmation. Never renumber other sessions.
- **I8d · Shared campaigns later** Use the shared evening's number when available. A personal override never changes the group's number. Count personal attendance separately. Attending evenings 24 and 26 but missing 25 yields two personal sessions numbered 24 and 26.
- **I8e · Format in 1.0.0** Accept whole numbers starting at 1. Reject 0, negative numbers, fractions and letter suffixes. Use the optional title for labels such as “Session Zero” or “Part 2”. Extended numbering formats remain in the backlog.

**AC-100** Change the first session in one series from 1 to 47. The next session in that series is 48. A second series and the unassigned sequence each start at 1. Attempt to change the second series' first number to 0, then to 48. Reject 0 and accept 48. Moving the first series' evening 48 into the second requires confirmation to keep both numbers. Both records retain their own actions and notes.

### Choosing a series

**D4 · Default series** With campaign support, default to the starting character's campaign. Otherwise preselect the character's last personal series or start unassigned if there is none. Show the choice before either entry point and allow the player to change it before or after starting. Starting without changes uses the displayed selection.

When switching series, keep the current character and use the selected series' world context. Leave unknown facts unknown. Never import another series' location, weather or game clock. The character comparison still uses the [same character's most recent finish](#between-sessions).

**AC-119** A character last played at the rainy harbour in a series numbered through 12. Verify that both entry points show that series and 13. Select a second series numbered through 4 with a desert location and unknown weather. Start with 27 hit points. Verify session 5, desert, unknown weather and 27 hit points. Changing back to the first series restores its own context without restoring earlier health.

## Personal game context

**K5b · Structured game context** Even without a campaign or connected DM, players can record the in-world date (I13), in-world time (I14), location (I15) and environmental conditions such as weather and light (I16) separately. Each is optional. Preserve unknown values and [carry known values forward](../../docs/concepts/session-mode.md#keeping-time-across-evenings) across sessions. Advancing game time for effects and recovery belongs to [personal time (MIR-73)](../../docs/features/b-session-mode.md#managing-consequences).

**AC-101** Record the harbour and heavy rain while the date and time are unknown. End the session and start another in the same series with that character a week later. Without intervening changes, the harbour and heavy rain remain, and both date and time are still unknown.

**I17 · Personal focus** In 1.0.0 each player can [switch focus manually (MIR-66)](../../docs/concepts/session-mode.md#finding-what-matters-on-a-phone) at any time. For example, choosing exploration during combat changes the player's view while the encounter continues. Starting a new session requires neither a remembered focus nor a suggestion.

## Participants

In 1.0.0 the player's own character is included automatically. All other entries are optional and can be added or corrected during or after play. The list records participation for the whole session. No account, campaign or invitation is required for anyone else.

- **I18 and I33 · Characters and players** Record characters and people separately. A guest can participate for one evening. A character can appear even when their usual player is absent.
- **I19 and I34 · DMs and assignments** Record zero, one or several DMs. A player or DM can play multiple characters. Recording who played a character grants no [access or control](../../docs/concepts/session-mode.md#playing-together).
- **B7–B9 · Reuse and history** Suggest previous participants for reuse. Leave attendance unknown until confirmed for this session. Changing the group for another evening preserves earlier records.

**AC-102** Alex and Sam run one evening together. Alex also plays a guest character. Start the next session without confirming any suggestions. Neither DM counts as present or absent yet. Confirm only Sam and verify that the previous evening still lists both DMs and Alex's assignment.

Attendance statistics (B15) remain in the backlog. Account links (B16) and automatic attendance detection (B17) belong to later shared play.

## Pausing and resuming

**P1–P8 · Explicit pause** Only the player's decision to pause stops the active play timer while a session is open. Locking the phone, closing Mira, opening the character sheet, losing connectivity, signing out, switching devices and inactivity leave the session status unchanged. For example, an hour of conversation with the phone locked counts as an hour of play if the session stays active.

**P10–P19 · During a pause** Exclude the pause from real play duration. A pause grants no rest, advances no game time and changes no effects, concentration or resources. Players can read the sheet and rules, edit the character, correct current values, write notes, edit session details or end the session directly. Gameplay actions and advancing game time require resuming first. Resuming keeps the current character, including corrections made during the pause.

**P20–P21 · Resume** One explicit choice returns to the play overview of the same session. Alternatively, prepare a gameplay action and confirm resuming and applying it together. Keep the entered values. Cancelling leaves the session paused with the action unapplied.

**AC-103** Pause with three spell slots, prepare to spend one slot and cancel. All three remain. Prepare the same use again and confirm resuming with it. Drop the reply. Show the unconfirmed outcome. Retry the same request. Two slots remain in the same active session and the pause is counted once.

**P22–P25 · Reopen** On ordinary entry for the character, including from another device, use the current saved status. An active session opens the play overview. A paused session opens the sheet with a visible resume action. When there is no open session, including after finishing, show the sheet with the option to start one. Keep explicit authorised detail links and restored views separate from ordinary entry.

### Inactivity reminder

- **P26a · Timing** On the next visit after at least six hours without session activity, show a dismissible in-app reminder for an active session. Include the session, character, start and last activity date and time. Skip paused and finished sessions.
- **P26b · Activity** Starting or resuming, performing a gameplay action, changing the game context, writing a session quick note when available and explicitly choosing to keep playing restart the six hours. Opening or closing Mira, reading the sheet or rules, maintaining a character and correcting historical details leave the last activity unchanged.
- **P26c · Choices** Offer to keep playing, pause retroactively or finish. Suggest the last activity time for a pause or end and allow corrections to the start, end and pause times (P27–P28). Dismissing suppresses the reminder for six more hours without changing activity, session times or status.
- **P26d · Parallel sessions** Evaluate each session independently and group all due reminders in one notice. A decision about one session affects only that session.
- **P26e · Scope** Inactivity alone never pauses or finishes a session or changes recorded times (P29). Configurable intervals and push notifications are low-priority backlog items.

**AC-104** After a last action at 18:00, checking a rule at 23:59 shows no reminder. Opening Mira at midnight shows one. Dismiss it and return at 05:59. No reminder appears. At 06:00, if play has remained inactive, the reminder again suggests 18:00 on the previous day.

**AC-105** The last recorded action was at 22:47 but play continued until 23:30. When the player returns days later, the session is still active. Choosing 23:30 as the end time includes the final 43 minutes and excludes the following days.

## Finishing a session

**P30 · Confirm the end** In 1.0.0, choose “End session” from the play overview or a paused session, then confirm. Show the session, start, editable end, pauses, play duration and save status. Allow an evening with no recorded actions. Cancelling leaves the session unchanged.

- **P30a–P30b · Ordinary finish** Suggest now for an active session or the start of the current pause for a paused session. Ending during a pause requires no resume.
- **P30c–P30d · Adjusting the time** From the inactivity reminder, suggest the last relevant activity. Let the player choose a valid end time in each case and show the resulting play duration excluding pauses.

**D2 · Valid times** The end must fall between the start and now, inclusive. Allow sessions to cross midnight and span multiple days. Pauses must lie inside the session and must not overlap. Reject any time edit that puts a recorded gameplay action outside active play. Preserve the previous times on rejection.

**P31 · Record the evening** Mark only the selected session finished. Record its end, play duration, each playable character's state and the game context as of the selected end time. Later edits remain on the current character. Keep the action history, confirmed participants, linked notes and open goals. Changes already applied during play take effect only once. The [next session](#between-sessions) starts from the current character.

**AC-120** Pause at 22:00 with 27 hit points. Correct the current value to 30 at 22:10. At 22:15 finish as of 22:00. The finished record shows 27, the sheet shows 30 and the next start shows the correction without a healing event.

**AC-121** Start at 23:00, pause from 23:30 to 00:15, act at 00:30 and finish at 01:00 the following day. Verify 75 minutes of play. Separately try an end before the start, an end in the future, an end at 00:29, an overlapping pause, a pause outside the session and a pause covering 00:30. Reject each and retain the valid duration.

**P32 · Preserve play** Ending a session never triggers a rest, recovers resources, advances world time or resets combat. For example, finish mid-turn with a reaction spent, concentration active and two rounds left on an effect. All three facts remain true immediately afterwards. No written report is required.

**P33 · Return to the sheet** After confirmation of the save, show the character sheet with the finished session and duration. Offer to view it, undo the finish when eligible, or create a [personal recap (MIR-63)](../../docs/features/b-session-mode.md#following-an-evening) when available.

**P34 · Undo an accidental finish** Allow undo without a time limit under the eligibility rules below. Resume the same session with its number and history intact. Treat the intervening time as an editable pause. Correcting a past action (MIR-60), starting the next evening and [resetting gameplay changes (MIR-59)](../../docs/features/b-session-mode.md#following-an-evening) are separate operations.

**D3 · Eligibility** Resume with the current character state. Preserve each intervening edit and its original classification, including advancement independent of the session. Refuse undo if any playable character has since entered another session as a playable character or is no longer accessible. Wait for unresolved save conflicts to be resolved, then recheck eligibility. Explain the obstacle and leave existing records intact.

**AC-122** After finishing, edit the biography, correct hit points and inventory, and gain a level independently. Undo the finish without intervening play. All four changes remain, none becomes a session action and the level gain stays independent.

**AC-123** Try undo after losing character access. No session resumes and no protected data is exposed. In a separate run with access but conflicting saves, wait for resolution. Once resolved with no later session, undo uses the resolved values.

**AC-106** Finish at 22:00 and undo at 22:10. The ten minutes initially count as a pause. In a separate run, start a new session for the character at 22:05. Refuse undo with a reason at 22:10 and keep both records intact.

**P35 · Confirm online** Follow the [online saving rules](../../docs/product.md#connectivity). Wait for pending saves. Offer retry or explicit discard for a known failed action. Resolve an unknown outcome before confirming the finish. Without a connection, never report a successful finish. If the finish reply is lost, retrying must return the same result without a second finish or duplicate effects.

**AC-107** Request a finish while the last potion use is unconfirmed. Resolve the use before confirming the finish. After the use is confirmed, drop the finish reply and retry. The record shows one use and a single end. If the use had definitively failed, offer retry or explicit discard before finishing.

**P36 · Optional closing prompts** Configurable prompts for a recap, next steps, a rest, attendance or a highlight are low-priority backlog items. Each remains optional.

## Gameplay and corrections

The operation the player chooses determines the meaning of a change. Offer specific actions such as “Drink potion” and “Correct quantity”. Neither the current view, the session status nor the numerical difference alone determines intent. No separate category picker is required. The [online saving rules](../../docs/product.md#connectivity) apply throughout.

- **3a · Gameplay** Recording an event in the game world requires an active session for the acting character. Examples include taking damage, casting, spending a use, gaining loot, applying a condition, resting, advancing game time, attacking and handing over an item.
- **3b · Character maintenance** Players can edit a profile, organise inventory, prepare spells, configure resources and rules, manage preferences and write notes regardless of session status. Recalculate affected values immediately.
- **3c · Correction** Players can [set an existing state directly (MIR-107)](../../docs/features/a-character-management.md#first-release--preparing-for-play-and-keeping-a-record) at any time. Recalculate consequences of the resulting state without triggering effects or statistics for an event that never occurred.
- **3d · Advancement** Record genuine lasting gains such as a level, a new proficiency or a permanent blessing at any time. The player can explicitly associate a gain with the current session. An independent gain remains part of the character's history alone.

**3e · Ambiguous changes** Equipping armour or switching weapons in play records an action. Configuring equipment on the sheet is maintenance. Starting an attunement, acquiring loot or spending gold in play differs from recording an existing attunement, a missing possession or the correct balance. Preparing spells on the sheet is maintenance. A rest and its associated choices belong to play. A player can correct the record even during a session.

**AC-108** Start each case with 35 of 60 hit points, no temporary hit points or damage modifiers and an active concentration effect. Bloodied is initially absent.

- **a · Before play** With no active session, taking 8 damage cannot change the character until a session is active.
- **b · During play** With an active session, taking 8 damage leaves 27 hit points and belongs to that session, assuming no temporary hit points or other modifiers.
- **c · Direct correction** Setting current hit points directly to 27 works before, during and after a session. It starts no session, records no damage and triggers no concentration check. Bloodied is now visible.

**3f · History and reset** The [session history (MIR-61)](../../docs/features/b-session-mode.md#following-an-evening) includes gameplay and explicitly linked advancement. The [character history (MIR-25)](../../docs/features/a-character-management.md#after-100--editing-and-progression) also includes independent advancement, corrections identified as such and relevant maintenance. The later session reset (MIR-59) reverses gameplay and linked advancement, preserving maintenance, corrections and independent advancement. Resolving dependencies between changes belongs to MIR-59.

For example, reset an evening with damage, a sword found in play and a level explicitly linked to the session. Reverse those three changes. Keep a previously known language added as a correction and a biography edit made during the same evening.

## Between sessions

**4a–4b · Current and historical values** Keep each character's recorded end state separate from their current state. Between evenings, [maintenance, direct corrections and independent advancement](#gameplay-and-corrections) change the current character. They neither start a session nor count as gameplay in either evening. Apply the same rules in 1.0.0 without requiring a full character history.

**4c · Changes since last play** At a new start, offer a collapsed, optional summary for each playable character. Compare that character's most recent finished session with the new starting state before any opening action. Use these two states even if the player renumbers a session. Group related mechanical effects by cause, distinguish maintenance, corrections and advancement, and omit cosmetic changes such as typo fixes and favourites. No comparison is available on first play. The [full history (MIR-25)](../../docs/features/a-character-management.md#after-100--editing-and-progression) remains separate.

**4d · Continuity** Carry over spent resources, current health, conditions, concentration, remaining durations, encounter state and world time unless a real change affects them. Neither elapsed time between evenings nor opening the next session grants recovery.

**4e · Conflicting changes** During editing, preview relevant consequences before confirmation. Apply unambiguous rules, including applicable house rules. Ask when a choice or ruling matters. Preserve information and surface any remaining uncertainty at the next start. A warning must not silently erase the underlying choice.

**4f · Historical corrections** Correcting today's balance only changes the current character. Deliberately changing a previous end state or adding an omitted reward to a finished evening belongs to [past sessions (MIR-60)](../../docs/features/b-session-mode.md#following-an-evening). Renumbering, editing session details and undoing a finish remain available under their own rules.

**AC-109** End an evening at level 5 with 27 of 42 hit points and 145 gold. Between sessions record a level gain that raises only the hit point maximum to 50, correct the balance to 150 and edit a biography typo. Start via 8 damage with no mitigation. The previous record still shows level 5, 27 of 42 and 145. The new start shows level 6, 27 of 50 and 150. Current health is 19 of 50. Only the damage counts as a new play event.

**AC-110** Expand the comparison after that first action. Show the level gain and maximum together, the corrected gold separately and neither the typo nor the 8 damage. The first action needed no review of the comparison. On a first-ever session no earlier state is invented.

**AC-111** Finish with armour class 18 including a shield bonus of 2. Between evenings, unequip the shield on the sheet with no other effects. Preview 16 and cancel. The current and recorded values remain 18. Repeat and confirm. Only the current character and the next start show 16. The comparison identifies the equipment change as maintenance.

**AC-112** Remove an item whose ongoing effect has no known removal rule. Show the unresolved consequence before confirmation. If the player leaves it undecided, preserve the effect and flag it at the next start. A known two-round duration, spent slot and poison condition unaffected by the edit survive a week away.

## Additional acceptance cases

**AC-113** Start at 19:00, lock the phone for an hour, then pause at 20:00. Open on another device. The sheet offers resume. Correct a known language, resume directly at 20:15 and check that the edit persists. The same session shows one hour of play. A fresh entry now opens the play overview.

**AC-114** Pause at 21:00, request a finish at 21:15 and cancel. The session stays paused. Confirm at 21:20 using the suggested end. The recorded end is 21:00. No additional play time, recovery or reminder results.

**AC-115** With three potions, drink one during play. Two remain and one consumption is recorded. In a separate run, pause with three potions and correct the quantity to two. Two remain, no consumption is recorded and the session stays paused.

**AC-116** With character selection available later, start a second character's session while the first is active. Cancelling leaves only the first active. Choosing pause leaves the first paused and the second active. In a separate run, keep both active from 18:00. Record an action only in the first at 21:00. At midnight only the second triggers a reminder.

**AC-117** With multiple figures available later, play two characters in the same session. Attribute each action to the correct character. Pause once for both. After four hours of active play, finish once. Verify one session number, a four-hour duration, two independent end states and separate comparisons for their next starts.

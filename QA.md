# Kelpchime verification

## Release 2 evidence

| Question | Observed result |
| --- | --- |
| Did the original Drydock skip its final pay? | Yes. The [original release](https://github.com/mrmguy7-max/kelpchime/commit/a3c4f99863ccafa7a4a885d8bfdfd805975b489e) finished with 154 stopped, six hearts and zero rings. The last wave started and ended at 19 shells. The first three had each paid 58. “0 peals” measured bell use. |
| What does the fix pay? | The four-wave regression fixture ends at 77, up from 19. The expanded Drydock has the same first four waves and two new ones. Its last wave opens at 0 and ends at 58 with 283 stopped, zero bounties, 58 clear pay and zero rings. A failed attempt, rewind, offline resume, reload, replay and next island produce no duplicate credit. |
| Do refunds follow the current watch? | On Tempest, an upgraded Dart that cost 95 returns 47 ordinarily, 95 after losing and rewinding, then 47 at launch. Three losses and 30 sell/rebuild cycles never create money. A 125-shell Arc on Ferry Switch returns 125 between waves and 62 deployed, even after reloading offline. |
| Does difficulty apply to bosses too? | A starting Blink has 39, 47 or 55 HP. The Soundless has 10,800, 12,960 or 15,120. Saved and resumed battles retain current and maximum health. The last boss skips island strength but still takes the difficulty multiplier. |
| Can you afford the upgrades? | On the Classic finale one route has all six towers at rank IV before wave 7 of 8. The player has spent 2,080 shells and has 28 left. Ember has become Bonfire at site 8. |
| What survives an update? | An isolated Chromium profile played the original edition, then the new game, rolled back and upgraded again. Both had a win, preferences and a paused watch. Only the first new-edition launch started a fresh chart. Unrelated test storage and caches survived. |

## Findings and controls

Six distinct real defects were reproduced and corrected in this pass, including the inherited payout bug. Different maps, sizes or browsers exposing the same issue count once.

| Finding | Check and fix |
| --- | --- |
| Missing last clear payment | Replayed Drydock. Settlement now happens before either victory or planning, and the result splits income from balance. |
| Tower button labels conflicted with their visible text | An axe scan found a name mismatch. Buttons now use visible names and include shell units. |
| A long mastery label overflowed in short landscape | A 568×320 workshop check flagged Broadside IV. Adjusted icon size, title spacing and stat wrapping. |
| Saving settings in an older tab erased the last receipt | A two-tab test retained three stars but lost a balance of 167. The book now merges the latest receipt on non-victory saves. |
| The boss health bar crossed its crown and could jump below it | Reviewed moving and still frames. Bars now anchor to the route and account for the crest and available space. |
| A delayed first install could report incomplete after all 30 files arrived | Held an icon past the initial timeout. The app now rechecks when its worker takes control. The open panel updates and the game reopens offline. |

**Balance.** The same Wrecker build used to clear all eight late Classic islands perfectly. After concentrating the stun and strongest damage on the main target, it scores five perfect late defenses in Classic, two in Surge and one in Tempest. Mixed strategies remain perfect.

**Seeded regressions are separate.** The mutation check detected all 12 deliberate faults at the expected assertion. These affected launch scope, save identity, upgrade cost, wave speed, pause, boss balance, final pay, ordinary hard refunds, boss scaling, upgrade routes, touch aiming and mute. All five benign controls passed with zero false alarms. They changed wording, operand order, whitespace, a color and a comment. Each case uses a newly sealed disposable copy.

One draft loss test made a mistaken assumption. Popping a Blink before selling allowed the other five to escape with one heart left. The corrected test uses an empty defense for a wave-one loss and a later wave for a loss with earned bounties.

The [first-edition ledger](https://github.com/mrmguy7-max/kelpchime/blob/a3c4f99863ccafa7a4a885d8bfdfd805975b489e/QA.md) records the earlier six issues and separate 8-seed, 4-control exercise.

## Reusable checklist

- **Direct reuse** · Check startup, console errors, accessible names, keyboard focus, contrast, target sizes and screenshots of early and late play.
- **Small adapters** · Exercise shared controls on each screen and theme. Leave, return, reload, reopen offline, delay or remove a cached file, update and roll back. Compare the app’s exact keys, active screen, worker scope and untouched unrelated data.
- **Game rules** · Pair successful strategies with intentional failures. Check 30 Hz timing, placement against independent coordinates, prices, settlements and frozen combat during pause or backgrounding. Play genuine unlocks through the interface.
- **Release** · Check CI and deployment separately, compare public bytes and use the live controls.

## Reproduce

Use the setup in [README](README.md). Browser profiles are disposable. The deterministic plans include spoilers.

| Command | What to check |
| --- | --- |
| `npm run check` | Sealed files and 55 deterministic tests. All 339 wave settlements reconcile with a separate price and bounty ledger. Restored battles match uninterrupted combat in all 339 waves. Selling everything, losing, reloading, rewinding and rebuilding on every wave also matched uninterrupted wins, across 1,270 deployed sales and 1,270 free refit sales. |
| `npm run test:balance` | 113 waves, 54 perfect island/difficulty combinations, 18 additional perfect Classic openings, 108 intentional losses with no towers or one idle Dart. Solutions use pre-wave actions and no bell timing. Classic takes about 52 minutes of combat at 1× or 17 at 3×, before planning. |
| `npm run test:browser` | Compact Chromium, desktop keyboard and mobile WebKit. Shared controls, settings, high contrast, reduced motion, aiming, loss, retry, victory, pause, away/back and reload. |
| `npm run test:drydock` | Actual phone-sized taps through the six-wave contract, final loss, retry, offline reload and payout. Use `KELP_ENGINE=webkit` to repeat on WebKit. |
| `npm run test:expansion -- compact landscape tablet keys webkit modes webkitModes ferry finale surgeFinale tempestFinale` | All 12 mastery branches, aim, prices, sales, holding combat, isolated charts, special refits and the three final bosses across the selected profiles. |
| `npm run test:layout` | 12 sizes from 320×568 to 1366×768, including simulated insets. Standard checks cover 600 site positions and 86 taps. `KELP_MATRIX=all` exercises 1,560 positions with five hit tests and a real tap at each. |
| `npm run test:offline` | Persistent Chromium restart, WebKit offline tab, Android prompt events, iOS guidance, delayed activation, cache repair and worker rollback. |
| `npm run test:migration` | Original Drydock, exact first-four-wave equivalence, cross-version update and rollback on one origin. Requires a clone containing commit `a3c4f99`. |
| `npm run test:mutations` | Check deliberate regressions and benign edits in temporary copies. |
| `npm run test:campaign` | Clean Chromium phone and desktop journeys from the first tap to the ending. Each launch balance, settlement, receipt and unlock is checked. The final watch includes a reload while fighting The Soundless. |
| `npm run verify:live` | Verify the public worker, root and each sealed asset. Place a tower, launch, ring, pause and resume offline on the published URL. |

Additional campaign profiles run from a POSIX shell.

```sh
KELP_SHOTS=1 KELP_MODE=surge node tests/campaign.mjs tablet
KELP_SHOTS=1 KELP_MODE=tempest KELP_OFFLINE=1 node tests/campaign.mjs webkit
KELP_SHOTS=1 KELP_OFFLINE=1 node tests/campaign.mjs phone desktop
```

Full campaigns use actual actions at the game’s 3× setting from empty storage. Focused late-map tests seed earlier unlocks only. They never inject combat, a win or clock advances. Use `KELP_LEVELS=3` to shorten the campaign, `KELP_PLAN=alternate` for alternate Classic routes, or `KELP_ENGINE=webkit` to repeat the layout checks. Screenshots go to ignored `test-results/`. Set `KELP_URL=https://mrmguy7-max.github.io/kelpchime/` for live campaign, contract, controls or offline checks. Live mode skips cache damage and deployment fixtures.

CI uses a standard Linux runner with read-only repository access. It runs the deterministic suite, browser and offline checks, selected expansion profiles, migration, mutations and three opening islands on Chromium phone and desktop. Pages deployment from `main /docs` runs independently.

**Limits.** Browser profiles do not establish physical Android or iPhone behavior, install eligibility, device storage retention, speaker quality or subjective difficulty. Prompt outcomes use browser-event doubles. Accessibility scans cover a sample of control states. Spatial play still depends on reading the board.

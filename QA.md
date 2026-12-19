# Kelpchime verification

## Reusable release checklist

- Start from empty storage under a real URL prefix. Check startup errors, control names, focus, contrast and minimum touch size. Repeat with saved settings and a resumed run.
- Use the same controls through every entry point. Include small portrait and landscape, a tablet, desktop, safe-area insets, muted sound, high contrast and reduced motion.
- Follow an actual departure, return, refresh and browser restart. Check what the player sees and exactly what was saved.
- Install the offline shell once. Close the browser, remove ordinary HTTP cache from the isolated profile and reopen offline. Check missing-file recovery, a normal update and a rollback.
- Give each interactive feature a specific pass condition. Compare inputs with independent map coordinates, money and time with the game rules, and an anticipated win with a deliberate loss.
- Inspect early and late screenshots and replay every unlock. Check the deployed bytes against the tested release and play from the published URL.

## Evidence ledger

Six distinct defects were found and fixed during development. Repeats at different sizes count once. Difficulty tuning is separate.

| Finding | Detection and correction |
| --- | --- |
| Some sites extended into their channel | A scan of the rounded paths found the close approaches. Moved sites and added permanent clearance and spacing tests. |
| The first Dart could throw during painting | A live browser build action exposed a missing transform argument. Corrected the call and made page errors fail browser tests. |
| A short-screen hint obscured the lower row | A 320×568 screenshot showed the collision. The forecast row now carries hints when the board lacks clearance. |
| The chart briefly put touch targets below its visible area | WebKit hit testing caught the lower row before the destination text had been measured. Layout now measures after inserting that text. |
| Several accessible names did not match visible controls | An axe scan caught mismatches. Names now use visible text and separate descriptions. |
| Selected Mortar text had insufficient contrast | A high-contrast preview measured about 3.4 to 1. Changed the text and selected background and reran the scan. |

The reusable web checks cover startup, controls, labels, focus, geometry, transitions, offline storage and persistence. The adapters know which layer is active and which record belongs to this app. The rules for winning, 30 Hz clock, range and touch alignment, prices, refund credit, safe resumption and final boss phases need game-specific assertions.

The mutation exercise runs only in fresh temporary copies, each with a newly sealed asset list. All **8 deliberate faults** were detected at the intended assertion. They changed launch scope, save identity, mute behavior, a site’s touch offset, upgrade cost, clock rate, pause gating and boss health. All **4 benign edits** passed. These changed wording, whitespace, a color and a comment. No intentional fault is in the game. This small sample checks detection, with zero false alarms among the four benign controls. It does not estimate coverage of unknown faults.

During test development, duplicate dialog action selectors, a keypress before the bell enabled and a headless tab that never became hidden produced misleading failures. Scope actions to the modal and its specific button, wait for enabled state, and observe a real away/back navigation. A greedy placement search can also miss viable multi-gate defenses. The two explicit strategies per map are positive witnesses.

## How to reproduce

Use the setup in [README](README.md). All browser profiles are disposable.

| Command | Evidence |
| --- | --- |
| `npm run check` | Offline index and 31 deterministic tests. The game model covers 12 maps, 48 wave snapshots, two independent winning openings per map, deliberate empty and single-Dart losses, replay after defeat, prices, priority, special enemies and pause. |
| `npm run test:balance` | Hearts, time and closest approach per wave. The main route reaches 36 stars at ordinary prices, without requiring peals. The alternate reaches 33. |
| `npm run test:browser` | Chromium compact touch and desktop, plus mobile-sized WebKit. Actual button and keyboard actions cover previews, spending, sales, loss, retry, win, next island, pause, away/back navigation, refresh and settings. Includes axe and geometry checks. |
| `npm run test:layout` | 12 sizes from 320×568 to 1366×768, rotated layouts and simulated safe areas. Default pass samples 380 sites at five points each and taps 54. This suite uses an unlocked chart fixture, with no fabricated combat results. |
| `npm run test:offline` | Fresh persistent Chromium process offline, new WebKit tab offline, simulated browser prompt outcomes, iOS instructions, missing cache entry, deployment and rollback in a temporary directory. |
| `npm run test:mutations` | Independent controls and deliberate defects. A broken harness does not count as a detection. |
| `npm run test:campaign` | Clean Chromium phone and desktop runs through all levels. No injected clock or modified game state. Uses the game’s 3× button and real taps and clicks. |
| `npm run verify:live` | Compare the public app files and worker with local release bytes, check the page and perform a real placement, launch, peal and pause in a fresh profile. |

For the full offline campaign on three browser profiles, use the following command in a POSIX shell.

```sh
KELP_SHOTS=1 KELP_OFFLINE=1 node tests/campaign.mjs phone desktop webkit
```

Set `KELP_PLAN=alternate` for the alternate strategy, `KELP_LEVELS=3` to shorten the browser run, or `KELP_ENGINE=webkit` to run the layout checks in WebKit. `KELP_MATRIX=all` exercises every site at every size. Screenshots go to ignored `test-results/`. Set `KELP_URL=https://mrmguy7-max.github.io/kelpchime/` to target the live game in the campaign, controls or offline checks. Live mode skips destructive cache fixtures and deployment experiments.

The CI workflow uses a standard Linux runner with read-only repository access. It runs the entire deterministic suite and three islands through each of the two Chromium profiles, alongside the other browser checks. Branch-based Pages deployment is independent of CI.

Browser profiles cannot certify physical iPhone or Android behavior, browser install eligibility, device storage retention, speaker quality or subjective difficulty. The install-event tests use browser doubles. The accessibility checks cover the controls and a sample of visual states. The spatial board still relies on visual reading.

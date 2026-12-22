# Kelpchime checks

Use Node 24 in CI. Install development dependencies with `npm ci --ignore-scripts --no-audit --no-fund` and install the browser binaries with `npx playwright install --with-deps --only-shell chromium webkit`. On a machine with a suitable Chromium binary already available, use `KELP_CHROME` to specify the path. All destructive test fixtures use disposable browser storage or disposable app copies. Never point them at an existing player profile.

## Checks before a release

| Command | What to look for |
| --- | --- |
| `node tools/release-guard.cjs` | Tracked files, complete docs output and CI attribution |
| `npm audit --audit-level=high` | High-severity dependencies |
| `npm run check` | Offline shell digests, campaign and save invariants, game economy, controls, worker identity, music and historical unit tests |
| `npm run test:balance` | A reproducible win on every island at each difficulty, deliberate failures, mastery timing and exact settlement |
| `npm run test:forks` | Matched branches and the effect of taking away a post or its last upgrade |
| `npm run test:all-states` | Seeded Freeplay continuations on actual campaign-winning boards. Examine individual failures and alternative formations |
| `node tests/tower-picker.mjs` | Native swipes across a wave clear, Auto-start and edit holds, full and restricted rosters, keys, no-drag controls and offline purchases |
| `npm run test:exercises` | Two routes through Rescue Watch, exposed-gate loss, Practice resets and outcomes, campaign storage identity, keyboard and offline play. Also run by the browser suite |
| `npm run test:browser` | Real taps, pause and return, loss, retry, victory, settings, keyboard focus and page errors |
| `npm run test:expansion -- compact landscape keys modes ferry finale` | All 30 masteries, two supports, keyboard purchases, isolated modes, refit versus ordinary sales, and a reload while The Soundless is present |
| `npm run test:drydock` | Final receipt on both sides of a reload and storage failure. Require 68 opening shells plus zero bounty and 58 clear for exactly 126 |
| `npm run test:migration` | Upgrade from v2, roll back to the exact earlier app, then upgrade again on the same origin |
| `npm run test:offline` | Cold restarts, Android prompt outcomes, iOS instructions, late installation, interrupted cache repair and update activation |
| `npm run test:layout` | Placement at multiple phone, tablet and desktop sizes. Verify the chart, camera margins, center and four offsets of each sampled site |
| `npm run test:mutations` | Seeded defects must produce the intended diagnostic. Benign controls must stay green |
| `KELP_LEVELS=3 npm run test:campaign` | Fresh phone and desktop journeys through Kitewater Reach, Gullhook and Slackwater Steps. Set KELP_LEVELS to 24 for all islands |

The workflow step labelled “three campaigns” runs the three difficulty profiles. Each profile has four chapters of six islands. The stable island IDs differ from chart order. Tests follow `journey` and store watches, receipts and stars by stable ID. The finale remains ID 17. The Abyss starts with 25 waves per island in Classic, 31 in expanded Surge, and 37 in expanded Tempest.

The migration suite uses a full checkout including `0e6257bc0dad6525f017e07d3ffeab29c2b2ac69`. It verifies the worker and every digest in that release. An isolated copy can also supply the exact earlier docs tree in `tests/released/static`. The manifest description changes to describe the new objective. All other manifest fields must match. The game keeps independent v2 and v3 storage keys. Never clear browser data to perform a rollback.

## Focused regressions

- Run `node tests/render-recovery.mjs` for offline background return, lost terrain and portrait layers, delayed and failed decodes, Pause and Retry, and redraws across all islands.

- Run `node tests/phone-polish.mjs` for compact and standard touch, landscape, keyboard and WebKit. Covers pace switches, both edit modes, focus, upgrade branches and countdown holds.
- Run `node tests/instant.mjs` for next-frame wave order, held and live edits, cancellation, mode changes, visibility and all six Freeplay waves with Instant.
- Run `npm run test:freeplay -- compact phone webkit` for the opt-in and all six waves with manual and automatic starts. Run `node tests/free-lineage.mjs` for a two-star win, a saved Freeplay game, a three-star replay, stale-tab protection and an offline resume.
- Run `node tests/music-flow.mjs compact webkit` for the Web Audio output level with effects off, playback position, mute, foregrounding and menu changes.

- Run `npm run test:watch -- phone desktop` for a cancellable countdown, pause, background return, edit mode and live sale quotes. Run `npm run test:conflicts` to check stale tabs.
- Use `npm run test:restart`, `npm run test:restart-win` and `node tests/save-clarity.mjs` for replacement failure, retry, durability and quota handling. A successful preference save cannot make an unsaved watch durable.
- Use `npm run test:settings-keys` and `npm run test:panels` for focus, scroll and dialog changes. Use `npm run test:return-bars` for health bars on entering and leaving the bell tower foreground.
- Run `node tests/chart-audio.mjs` to check island-to-track routing and `node tests/objective-chrome.mjs` to check the visible and accessible objective.
- Run `node --test tests/ram-steering.test.mjs` for ordinary Tide Ram placements, old and new aim preferences, locked strokes, both masteries and the campaign artwork. Earlier watches retain their saved directions. On a phone, also test Auto → Gate → angle → Auto and a reload during a charge.
- Render studies in the test fixtures can use different rules from the normal campaign. The normal Pages entry point has no study flags. Always exercise it for release acceptance.

Browser emulation does not verify physical phones, sound on actual speakers, OS storage eviction or install eligibility. Playback speed measurements depend on the host. Accessibility scans sample visible controls and do not replace full assistive-technology testing.

## Publication checks

Pages is served from `main /docs` and runs independently of the tests. Review all results before releasing. After an authorized rollout, `node tools/verify-live.mjs` checks the deployed worker, the root page and each resource digest, then exercises a fresh isolated profile. Verify the exact expected commit and worker, recheck a returning profile and close every game client to test update activation. For a rollback, restore the complete prior tree with its own worker. Keep every unrelated change and every local save.

### Tide Ram placement data

Edit the source table in `tools/ram-poses.json`, then run `node tools/pack-ram.mjs` and `npm run seal`. The packer removes repeated bounds and stores atlas positions in fixed-width fields. `npm run check` compares every decoded entry with the original source table. No image processing is required.

### Expansion offline eligibility
The non-audio shell limit is 6.75 MiB (7,077,888 bytes), enforced before generating a worker and by the package regression. The independent 600 KiB core gate, individual music limits and formula-based total limit stay unchanged. The worker must contain all six high-fidelity gameplay sprites, all five full-scene Guide additions, and the same 24 individually verified recordings. Verify assets decode after closing and reopening the app offline, not just after an online load.

### Ranked saves across editions
Run `npm run test:hard-score` for the authored scores on all 24 islands, `npm run test:hard-browser` for the new Surge score and access to Original saves, and `npm run test:combined` for an earned Keel on expanded Tempest.

With the previous Trophy Chart release's exact `docs` tree available, set `KELP_TROPHY_BASELINE` to it and run `npm run test:trophy-keel-rollback`. The checks use disposable profiles, toggle between the two service workers on the same origin, and verify that at 18 of 18 Abyss Tempest stars the equipped Crown Bell stays equipped (17 of 18 stays locked). A won Keel watch and its Freeplay remain resumable without rewriting the earlier playable watch, its paid result, or its Freeplay. The original app can still resume its own state. A deliberately started newer replay is not hidden. Also run `npm run test:trophy-keel-quota` with the same prior release: it fills a disposable 390 px Chrome profile, plays the Tempest finale through actual touch controls offline, and checks that retrying the prior campaign and opening the newer Keel Freeplay still work after the cache changes. Never clear an existing profile to test an upgrade.

### Floating tower drawer (Chrome)
Run `npm run test:tower-drawer` for trusted touch panning, all sixteen Guide names, legal-pad previews, the deliberate purchase boundary, keyboard controls, unchanged live/autoplay clocks while browsing, actual edit holds, visible boss tells and offline resume. The drawer's view memory is session-only; it is not a ranked save or an autopilot preference.

Run `npm run test:keel-discovery` for the real Wave 12 transition without enough shells, continued instant autoplay, new/acknowledged badges across offline reload, Freeplay versus a Wave 12 drill, and the unchanged combat slot. Explicit Keel selection acknowledges the badge; browsing and reading another card does not.

Run `npm run test:tower-drawer-layout` for all twenty-four islands' center hits and stable coordinates at 320×568, 390×844 and 740×360, short directed tower tools and rotating an open drawer. The QA log lists observed occlusions; for any changed map also review the Bell's entire painted area, entry paths, declared pad edges and representative crowds. Real physical devices and the deferred WebKit lane are not covered.

## Map-first layout and preserved courses

- The Sea Chart selects the current course by default for a new watch. Saved old geometry and paid Freeplay stay attached to their original wave, swimmers, posts, purchases and screen. If both exist, inspect and play each labeled action; do not transfer the slot to the current route.
- All 24 islands retain their five authored score/checkpoint tracks and 24 recordings. Two already-tall layouts keep their established paths. Most other maps register route samples, pads, existing art strips and Bell contacts together; Twin Inlets uses a new lower cove. Paid source waves are compiled from the original map, not from the longer physical route.
- `npm run test:registered-layouts` exercises all 120 latest ranked cases, 360 paid Freeplay cases, original and latest Loom geometry, original fractional route custody, and the independent no-Bell Last Peal refit. The full suite covers separate old and new Keel outcome expectations.
- `npm run test:deep-drawer` exercises rendered Bells through real drawer, placement, upgrade, and combat controls at phone, safe-area, tablet, and desktop widths. Do not accept a center-only hit-test for a cropped Bell, unreadable card labels, or a camera that changes on drawer disclosure.

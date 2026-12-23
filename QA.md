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
| `npm run test:expansion -- compact landscape keys modes ferry finale` | All 30 masteries, two supports, keyboard purchases, isolated modes, refit versus ordinary sales, and the 30-wave Classic finale |
| `npm run test:drydock` | Score3 Wave 18 loss, offline retry, storage failure and exactly one settlement: 36 shells at launch, zero bounty, 58 clear, 94 final |
| `npm run test:migration` | Upgrade from v2, roll back to the exact earlier app, then upgrade again on the same origin |
| `npm run test:offline` | Cold restarts, Android prompt outcomes, iOS instructions, late installation, interrupted cache repair and update activation |
| `npm run test:layout` | Placement at multiple phone, tablet and desktop sizes. Verify the chart, camera margins, center and four offsets of each sampled site |
| `npm run test:mutations` | Seeded defects must produce the intended diagnostic. Benign controls must stay green |
| `KELP_LEVELS=3 npm run test:campaign` | Fresh phone and desktop journeys through Kitewater Reach, Gullhook and Slackwater Steps. Set KELP_LEVELS to 24 for all islands |

The workflow step labelled “three campaigns” runs the three difficulty profiles. Each profile has four chapters of six islands. The stable island IDs differ from chart order. Tests follow `journey` and store watches, receipts and stars by stable ID. The finale remains ID 17. Current Abyss runs have 30, 40 or 50 ranked waves. Historical fixtures retain their earlier 25, 31 or 37 where a test covers that exact score. The real boss meter and offline reload are checked separately on the higher-difficulty finales.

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
The 24 portrait routes originally raised the non-audio shell cap from 6.75 MiB to 10 MiB, and the campaign scores and Mastery editor used an independent 620 KiB core threshold. The post-release maintenance allowance sets the non-audio maximum to 10.05 MiB (10,538,188 whole bytes, inclusive) and keeps the code, fonts and icons strictly below 651 KiB (666,624 bytes). The guard remains strict. The bounded workshop, full-size revealable tower controls, intrinsic confirmation actions, and readable fixed-direction warnings bring the measured packed core to 665,670 bytes. The previous 650 KiB ceiling would reject this work by 71 bytes. The minimum whole-KiB increase leaves 953 usable bytes and changes neither art nor audio nor the separate 10.05 MiB limit. The small reserve also lets disposable semantic regression fixtures reach their intended checks, rather than forcing unrelated media or code changes. It is not a measured device performance cutoff or a target to fill. Worker generation and the package regression enforce both boundaries. Individual music limits and the separate formula-based total limit are unchanged. The worker must contain all six high-fidelity gameplay sprites, all five full-scene Guide additions, and the same 24 individually verified recordings. Verify assets decode after closing and reopening the app offline, not just after an online load.

### Ranked saves across editions
Run `node tools/score3-diversity.mjs` for exact formation reuse across all current scores, and `node --test tests/score3-*.test.mjs` for the 2,232 current wave schedules and genuine earned rank custody. Run the archived score fixtures separately to ensure historic rule versions still behave the same without offering their retired courses in the current UI.

Set `KELP_SCORE2_PINNED_DOCS` to the exact previous map-checkpoint `docs` tree (worker `5cd91685fea45294`) and run `node tests/score3-custody-browser.mjs`. Its disposable profile earns 24 old Classic wins, retains a real 12-wave Surface win with an underway Freeplay and a higher-tier active watch, and verifies same-origin service-worker upgrade, a new 18-wave paid finish, separate new Freeplay, rollback, re-upgrade offline, and Reset without touching unrelated data. It runs Chromium and Playwright WebKit by default, or select either with `KELP_SCORE3_ENGINES`.

For current offline performance and settlement, run `npm run test:score3-live` in both engines. The fixture starts from a legally earned checkpoint, then the real player launches Wave 50 and the densest earned Freeplay wave. The test measures, but does not set arbitrary host-dependent FPS thresholds. For a quiet comparison, set `KELP_SCORE3_LIVE_BENCH=1`, `KELP_SCORE3_LIVE_SPEEDS=1,3` and `KELP_SCORE3_PROFILE_OUT` to an output file. It separates real foreground time, simulation ticks, the 250 ms catch-up clamp, canvas draw timing and verified save duration. Rendering measurements from emulated touch viewports are not physical-device benchmarks.

Test the current named editor with `npm run test:mastery-editor` in Chromium and `npm run test:mastery-editor -- webkit` in WebKit. `npm run test:mastery` checks real ranked payment, the earned appearance, score-safe side play, and the scope of Reset. Keep any previous version's genuine saved setups separate from test fixtures and verify that reopening them requires review rather than silently changing effects or identities.

Current editable CSS lives in `shell-source/` and packs into `docs/` with `npm run seal`. The original licensed font and icon inputs and exact encode hashes are in `shell-source/core-art/`. The offline provenance recipe `tools/reencode-core.py` validates decoded font tables and PNG scanlines; no glyph subsetting or added release dependency is required. Compare actual browser font metrics and rendered pixels, then cold-start with the new fonts offline.

With the previous Trophy Chart release's exact `docs` tree available, set `KELP_TROPHY_BASELINE` to it and run `npm run test:trophy-keel-rollback`. The checks use disposable profiles, toggle between the two service workers on the same origin, and verify that at 18 of 18 Abyss Tempest stars the equipped Crown Bell stays equipped (17 of 18 stays locked). A won Keel watch and its Freeplay remain resumable without rewriting the earlier playable watch, its paid result, or its Freeplay. The original app can still resume its own state. A deliberately started newer replay is not hidden. Also run `npm run test:trophy-keel-quota` with the same prior release: it fills a disposable 390 px Chrome profile, plays the Tempest finale through actual touch controls offline, and checks that retrying the prior campaign and opening the newer Keel Freeplay still work after the cache changes. Never clear an existing profile to test an upgrade.

### Floating tower drawer (Chrome)
Run `npm run test:tower-drawer` for trusted touch panning, all sixteen Guide names, legal-pad previews, the deliberate purchase boundary, keyboard controls, unchanged live/autoplay clocks while browsing, actual edit holds, visible boss tells and offline resume. The drawer's view memory is session-only; it is not a ranked save or an autopilot preference.

Run `npm run test:keel-discovery` for the real Wave 12 transition without enough shells, continued instant autoplay, new/acknowledged badges across offline reload, Freeplay versus a Wave 12 drill, and the unchanged combat slot. Explicit Keel selection acknowledges the badge; browsing and reading another card does not.

Run `npm run test:tower-drawer-layout` for all twenty-four islands' center hits and stable coordinates at 320×568, 390×844 and 740×360, short directed tower tools and rotating an open drawer. The QA log lists observed occlusions; for any changed map also review the Bell's entire painted area, entry paths, declared pad edges and representative crowds. Use the companion portrait matrix in both installed browser engines. These are emulated phone profiles, not physical devices.

## Map-first layout and preserved courses

- The Sea Chart offers only the current course. Earned stars are still visible. Prior incompatible wave and Freeplay bytes are preserved in their own locations for exact rollback, never presented as selectable legacy routes or advanced on new coordinates.
- Verify all 24 physical paths against the exact previous release: each gate reaches farther along a real, wet, redrawn course while each Bell is physically contacted. Artwork, pads and routes register to the same authored coordinates. Ranked schedules, payouts and the 24 recordings remain identical in this geometry release.
- Run `npm run test:portrait-browser` for all 24 scene installations and native purchases on Chromium and WebKit, including compact and tall phone tests and fixed geometry while the tray is open. Run `npm run test:placement-reswitch` to prove that returning to Towers preserves a prepared site and never buys or interrupts a live wave.
- `npm run test:registered-layouts` exercises all 120 latest ranked cases, 360 paid Freeplay cases, original and latest Loom geometry, original fractional route custody, and the independent no-Bell Last Peal refit. The full suite covers separate old and new Keel outcome expectations.
- `npm run test:deep-drawer` exercises rendered Bells through closed, roster, placement and combat controls at phone, safe-area, tablet, and desktop widths. An ordinary open workshop may temporarily overlay lower terrain; closing it must restore every pad and the full Bell without changing the camera. Map-pointing and custom anchor draft retain the compact clear-map footprint. Do not accept a center-only hit-test for a cropped Bell in a state intended to leave it clear.

The placed workshop has a common responsive 205–260px minimum (225px on 390x757) on ordinary portrait phones (320x568 and larger), with additional room only when needed for longer controls; full targeting, prices, upgrades and mastery text must be visible without a tiny inner scroll. The viewport cap keeps the header and a tap-away map strip clear; physical short/landscape limits retain truthful overflow, sticky actions and real keyboard/wheel reveal. `node tests/placed-targeting-browser.mjs chromium` and the companion WebKit run exercise all tower families, both paid branches and ranks, actual aiming/editing, and Twin Inlets 390x757 tap-away with unchanged camera and restored pads.

### Private next-release anchor candidate budget
The preceding measurements describe the exact predecessor (2b73), not the Loom worktree. The adjusted candidate limit is 10.08 MiB (10,569,646 whole bytes, inclusive) for non-music offline data and 690 KiB (706,560 bytes, strict upper bound) for independent core code, fonts and icons. The approved change buys the encoded, losslessly checked 24-board anchor atlas, real two-wire targeting and actual saved-watch custody, not larger media. Do not touch the art/MP3 bytes or relax validation. Preserve this historical comparison; package check and scoped receipts report actual bytes and headroom. Current live release and prior installer limits are separate artifacts. The native app input and old worker transition gates are separate required checks.


### Selective roster and visibility refinements
The grid is only enabled in a measured wide side pane with enough room for every 82px card row, other controls and a small reserve. The ordinary horizontal roster remains the fallback. The dual-engine placed-targeting suite now also exercises all 16 full-name cards and their native keyboard/resize/selection behavior at 1920x1080, 1366x768 and 390x757. The island ordinal and separator are tested to stay together on real chart views.
A strict 692 KiB core limit (708608 bytes) replaces 690 KiB for these small rendering/control improvements. The 10.08 MiB full non-audio cap, all balance fixtures and art/audio bytes remain unchanged.

The pale rim is cached per filtered atlas entry, including each mip. Its actual half-ripple is confined to the lower arc; native Canvas2D tests exercise four articulated species, both facings, and no fresh canvas allocations on repeated strokes. Matched live scenes on Twin Inlets, Lace Reef and The Last Peal were reviewed separately; the change does not touch boss paintings, stats, path movement or health-bar rules.

### Enlarged roster and purchase preview
Empty-site taps now directly open the tower roster without a default tower or payment; only an explicit current tower-first choice carries through to a site. A completed/canceled placement does not leak its choice to a new pad. The actual Back to Towers action preserves the selected pad until a different tower is chosen or placement is canceled. Phone comparison uses full-size card art (52px on 390x757, 43px compact), full unclamped descriptions, no normal portrait vertical scrolling, and a separate preview-only view with Back on physically short landscape. An opened roster or purchase detail can intentionally cover lower terrain: measure the same camera, accept only its visible overlay, then require native Hide/Cancel or tap-away to restore every pad and Bell. Pointing mode remains strict and unobstructed.
The existing placed-targeting gate exercises the new roster-preview native matrix on Chromium and WebKit. It clicks actual empty pads, all sixteen families on three portrait dimensions, the longest selected descriptions on four landscape/desktop dimensions, exact no-default after purchase/cancel and deliberate tower-first purchase. Existing placement-reswitch, native map, coast and layout tests retain actual press/geometry/no-payment evidence.
The strict core ceiling is 699 KiB (715776 bytes) and full non-audio ceiling 10.09 MiB (10580131 bytes), a measured small code/CSS increase with no new media. All current game and media data still match the previous release. Both budget boundary tests enforce the new exact values, not an exemption.

### Ordinary tower attack polish

The rendering-only pass preserves latched outlets, contact targets, timed flights, the bounded visual effect queue and final health-bar layer. All fifteen ordinary families visibly distinguish six grades; existing Ram nozzle and actual shove remain aligned (only modest wake width/crest styling). Keel-specific effects, map geometry, game/scores and media are unchanged. Strict core limit 702 KiB (718848 bytes); full non-audio remains 10.09 MiB. The native dual-engine placed-targeting lane now checks 90 actual paid releases from a normal Wave 30 checkpoint plus four custom Loom releases from the paid Iron Narrows Wave 12 checkpoint, 376 real Canvas2D frames with normal/reduced motion and high contrast, preserving endpoints and drawing state; each actual custom wire paints only its fired span. Full-board actual live and isolated comparison evidence is maintained separately in private QA journals.

Early-rank follow-up: visible shaft fletching on Harpoon, polished crescent edge with long-cast/backwash distinction on Ebbhook, stronger single-cut vs wide-weave contact shape on Tidal Loom, and double orbit for Deepwell II. No effect timing, game behavior, or additional contacts changed.

### Leviathan Keel outlet direction and branch wake

The targeting panel explains automatic outlets, updates each wave versus locked during play, covered or unscheduled gates, and direction toward the Bell. Numbered outlet origins and lane-aligned direction arrows follow the actual chosen route; crests use the exact existing damage cursor, with branch-specific trailing foam and symmetric housing activation. No altered targeting algorithms, damage, scores, upgrade prices or save data. The existing portrait matrix adds the native paid-refit direction test for both engines and its disposable QA artifacts. The combined authored source bytes are independently pinned to their original reviewed ordinary and Keel candidates; generated docs and worker were resealed together on the unchanged PR24 tree.

### Optional layered master attack visual pass

Keep the proven ordinary/Keel presentation as the reference. The later master-only effect experiment adds bounded directional crystal facets, returning blade ribbons, electrical tendrils along actual links, flame tongues and impact foam, thicker segmented Kelp/Kiln crests, directional relay/sound fronts, precise urchin/loom contact shards, a patrol wake and quiet Deepwell mark orbits. Early grades and branch logic remain intact; all existing real contacts, muzzle, flight timing, physics, queue limits, health layer and Keel-specific code unchanged. The master Ram calibrated nozzle is deliberately retained. Native paid release check still covers every grade, custom independent wires, normal/reduced/high-contrast; no additional targets. The modest strict 710 KiB core ceiling (727040 bytes) and full non-audio 10.10 MiB ceiling (10590617 bytes) accommodate richer procedural effects without new asset files. Representative paired actual gameplay clips and 3x dark/1x sunny region crowded benchmarks are archived privately, no personal saves. Compare phone-scale quality and approve only if the richer silhouettes are useful; no physical phone or local WebKit claim.

Three-standout mastery signature follow-up: Mortar Caldera and Wrecker use a short distinct evolving blast blossom within the existing actual splash radius, Prism Light Fan and Daybreak use contact-local faceted shatter, and Arc Sky Net and Thunderhead crackle across each true target (first accented, smaller subsequent contacts). No changed release timing, queue, route, muzzle, target count, damage or Keel-specific source. Actual 1x native paired clips verify all six mastery paths against the prior bolder candidate; crowded and sunny measured draw performance remains comparable. Strict 710 KiB/10.10 MiB limits unchanged.

### Optional Rank IV Keel crest integration

The independently reviewed Long Wake and Heavy Bow maxed shapes open from the actual gate and follow the exact existing downstream damage cursor. The optional board-only hunk curls the crest lip, varies trailing foam and distinguishes both mastery profiles. No changed outlet selection, launch tick, hit limit, damage, geometry or balance. The generated Board exactly matches the isolated reviewed candidate and the worker/manifest were deterministically resealed together with the accepted ordinary master signatures. Existing native Keel direction/refit matrix remains mandatory; independent 320/390/568 crest style witness passes separately. Strict 710 KiB/10.10 MiB caps remain unchanged.

Consolidated release: preserve the enlarged roster and full preview, direct pad-first selection, cleared hidden stale card, and stable title rail. The strict core guard is raised one KiB (711 KiB / 728064 bytes) for the exact combined payload; non-audio cap remains unchanged. Native coast, Hold, migration, drawer, Keel and ordinary paint checks remain enforced; no mechanics or media changes.

## Early Tempest pressure pilot
Only new ranked Tempest starts on Kitewater Reach, Gullhook and Slackwater Steps use the pressure pilot. Kitewater raises late health gradually by at most 12%, adds a delayed repeat to Wave 30, and reinforces Wave 32 with three Pearlbacks and two Menders. Gullhook and Slackwater change only Wave 32 (+2 Pearlbacks and +1 Mender each); Iron Narrows, the already difficult later Shore maps, all other difficulties, all bonus Freeplay schedules, routes, tower stats, and bosses remain untouched. Legacy unmarked watches retain the original score for their entire run; marked watches retain the current score across resume. A forward rollback must keep both decoders and preserve marked active watches; raw old code may reject or misinterpret changed active runs and is not a supported downgrade. Current core limit 714 KiB (731136 bytes strictly exclusive) accommodates the small data/decoder guard change while non-audio limit stays 10.10 MiB.

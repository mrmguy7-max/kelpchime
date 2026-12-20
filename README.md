<img src="docs/assets/icon-192.png" width="82" height="82" align="right" alt="">

# Kelpchime

**[Play Kelpchime](https://mrmguy7-max.github.io/kelpchime/)** · Tower defense across 18 islands and 113 waves. The bells have gone quiet. Keep the swimmers away from the last light.

The game runs entirely on your device. No ads, accounts, purchases, analytics or third-party runtime requests.

**Returning keeper?** Open the game online, allow the new edition to finish downloading, then close all Kelpchime windows and reopen. Look for **Difficulty** and a chart with **54 stars**. The new campaign starts fresh once. Your old campaign stays separate and your sound, speed, contrast and motion preferences carry over.

## Your first watch

1. Choose **Set sail**. Tap a **+** inside a bend. The bright parts of the channel show where the tower can fire. Build a Dart, then start the wave.
2. Tap the forecast to see which gates open, who’s coming and how much the wave pays. Ring the bell to push a pack back into range. Tap a site to hold time while you build, upgrade, sell or change aim.
3. Choose a specialty at rank III and master it at rank IV. A Prism can fire three beams with Light fan or focus a single boss-killing beam with Daybreak.
4. Finish with at least one heart to light the next bell. Keep every heart for three stars. If a wave breaks through, rewind to its starting budget and towers. Refit for free until you launch again.

| Tower | Best use | Rank IV choices |
| --- | --- | --- |
| Dart | Rapid hits for sprinters | Broadside fires three darts. Needle pierces armor. |
| Mortar | Splash damage on clustered schools | Caldera widens the blast. Wrecker pierces armor and stuns the main target. |
| Kelp | Buy time at a crowded bend | Stillwater slows by 72%. Red tide amplifies incoming damage. |
| Prism | Cut through thick shells | Light fan splits the beam. Daybreak deals 50% extra to bosses. |
| Arc | Jump between lanes and beyond the tower’s ring | Sky net links seven targets. Thunderhead stuns three. |
| Ember | Stop regeneration and block healing | Bonfire spreads the burn. Crucible melts armor. |

## Choose your waters

Change **Difficulty** on the main menu. Each mode has its own stars and resumable watches. Switching modes never changes a tower’s price or an existing watch’s rules.

| Difficulty | Enemy health, including bosses | Ordinary sale value |
| --- | --- | --- |
| Classic, the default | 100% | 100% of new spending before launch, plus 80% of deployed cost |
| Surge | 120% | 70%, including new purchases |
| Tempest | 140% | 50%, including new purchases |

Sales round down. On **Ferry Switch** during planning, and after **any rewind** until relaunch, every mode returns the full cost. A failed attempt’s bounties and sales disappear when you rewind.

Each island has its own budget. Bounties arrive immediately. Clear pay arrives once per completed wave, including the last. **Drydock** pays 58 shells per wave with no bounties. **Tollwater** pays 92 plus 20% of the launch balance, rounded down and capped at 40 extra shells. The result lists final-wave income, remaining balance and bell uses separately. Settings keeps the last win receipt for the current difficulty.

| Waters | What changes |
| --- | --- |
| Greencoast, 1–4 | Learn the bends, meet the first armored swimmers and link two inlets with Arc. |
| Ember Reefs, 5–8 | Switch banks, catch splitting pods, defend a fixed-pay harbor and intercept healers. |
| Aurora Sound, 9–12 | Manage fast sites, a five-site spiral, three gates and regenerating Pearlbacks. |
| Lantern Deep, 13–18 | Chase shifting gold sites, protect a single glass heart, earn interest and time twin bells. Survive Stormwall before taking on The Soundless. |

Choose 1×, 2× or 3× speed. Settings offers separate sound and music controls, reduced motion and high contrast. On a keyboard, use Tab and Enter to select, 1–6 to choose towers, Escape to cancel or pause, and P to pause or resume. Space launches or rings when the board has focus.

## Keep it on your phone

Open the [game](https://mrmguy7-max.github.io/kelpchime/) once online. Open **Install** and wait for **Ready offline**. If setup is incomplete, reconnect and use **Retry offline setup**.

- **Android** · Open directly in Chrome. Use the in-game install offer if available, or the browser menu’s Install app or Add to Home screen entry. Chrome controls when a prompt appears. A dismissed offer can be retried from that menu. [Chrome instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)
- **iPhone or iPad** · Open in Safari, choose Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add. [Apple instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

Open the installed app online once too. Some browsers keep separate storage for the Home Screen copy. Progress is local to that browser profile. Clearing site data or losing the device can remove it.

## Run and test

The static game in [docs](docs/) needs no build step. With Node 22 or newer, run `npm start` and open [the local project URL](http://127.0.0.1:4173/kelpchime/). Offline play requires HTTPS or localhost.

```sh
npm run check
npm run test:balance
npm ci --ignore-scripts --no-audit --no-fund
npx playwright install --with-deps --only-shell chromium webkit
npm run test:browser
npm run test:drydock
npm run test:expansion
npm run test:offline
npm run test:migration
npm run test:layout
npm run test:mutations
npm run test:campaign
```

The migration test needs a clone with the original release commit. [Verification notes](QA.md) cover the commands, evidence, limits and options for full campaigns on each difficulty. The strategy scripts contain spoilers.

## How the game fits together

- [Levels](docs/levels.js) define every bend, site, wave and budget. [Routes](docs/routes.js) provide the shared distance model for combat, range highlights and sprites.
- [Game](docs/game.js) advances in deterministic 30 Hz steps. [Clock](docs/clock.js) caps catch-up. [Catalog](docs/catalog.js) holds tower, creature and difficulty data.
- [LogBook](docs/storage.js) uses `kelpchime.v2.keeper` for preferences, charts and receipts. Each island has an independent `kelpchime.v2.<mode>.watch.<id>` slot. Original `kelpchime.keeper` and `kelpchime.watch.<id>` records remain untouched. Keep future changes additive or supply a migration.
- [Installation](docs/install.js) checks the service worker’s file inventory. After changing files in `docs/` or [the worker template](tools/worker.js), run `npm run seal` and `npm run check`. Commit the resulting `docs/sw.js` with its files. Each install caches an integrity-pinned set. An update waits for old tabs to close. Roll back a complete set including its matching worker.
- GitHub Pages publishes `main /docs` with project-relative identity, start URL and scope. Only this game’s exact cache prefix is eligible for cleanup.

## Design notes and credits

Three genre references informed different decisions. Distinct enemy abilities in [Kingdom Rush](https://www.ironhidegames.com/Games/kingdom-rush) suggested introducing one behavior at a time. The road and build-site variety in [Defense Grid](https://store.steampowered.com/app/18500/Defense_Grid_The_Awakening/) informed the changing gate geometry. The branching upgrades in [Bloons TD 6](https://store.steampowered.com/app/960090/BloonsTD6/?l=english) inspired a small set of readable final choices.

The campaign, maps, characters, music, sound effects and game code were made for Kelpchime. The title and ending are original canvas illustrations, with concept studies used during composition. The game draws its landscapes, characters and icons locally. Its sounds are synthesized with Web Audio. The checked-in app icons come from [the icon drawing script](tools/icons.mjs), with optional Sharp PNG palette compression.

The bundled type comes from the [DM Sans Project Authors](docs/assets/dm-sans-LICENSE.txt) and [Fraunces Project Authors](docs/assets/fraunces-LICENSE.txt). Both use the SIL Open Font License 1.1. Playwright and axe-core are used only during development.

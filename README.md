<img src="docs/assets/icon-192.png" width="82" height="82" align="right" alt="">

# Kelpchime

**[Play Kelpchime](https://mrmguy7-max.github.io/kelpchime/)** · A short tower defense voyage through 12 islands, 48 waves and three stretches of sea. The bells have gone quiet. Keep the swimmers away from the last light.

The game runs entirely on your device. There are no ads, accounts, purchases, analytics or third-party runtime requests.

## Your first watch

1. Choose **Set sail**. Tap a **+** inside the bend and preview a Dart. The bright channel sections show exactly where it can fire.
2. Build, then start the wave. A tap on the forecast shows the open gates, swimmer types and escape costs.
3. Ring once per wave to push swimmers back and stun them. Tap any site to stop time while you plan. You can upgrade, choose a specialty, change aim or sell.
4. Light the next bell by finishing with one heart or more. A perfect watch earns three stars. If a wave breaks through, rewind it and move every tower for a full refund.

The **Dart** catches sprinters. The **Mortar** clears a pack. **Kelp** slows a whole bend. The **Prism** cuts through armor. At the second upgrade, choose between two specialties. A Prism can split its fire or concentrate it into a boss beam.

| Waters | What changes |
| --- | --- |
| Greencoast, 1–4 | Hairpins reward coverage in two directions. Faster swimmers, armor and a second inlet change the opening. |
| Ember Reefs, 5–8 | Switch banks at no cost, catch splitting pods, manage a fixed-pay harbor and intercept healers at a crossing. |
| Aurora Sound, 9–12 | Gold sites reload faster. A five-site spiral leads into three-gate defenses and a boss that calls escorts and recharges the bell. |

You choose when to launch. Use **1×**, **2×** or **3×**, mute all sound or just music, and choose reduced motion and high contrast in Settings. On a keyboard, Tab and Enter select controls, 1–4 choose towers, Escape cancels or pauses, and P pauses or resumes. With the board focused, Space launches or rings.

## Keep it on your phone

Open the [game](https://mrmguy7-max.github.io/kelpchime/) once online. Open **Install** and wait for **Ready offline**. If setup is incomplete, reconnect and use **Retry offline setup**.

- **Android** · Open directly in Chrome. Use the in-game install offer if available, or the browser menu’s Install app or Add to Home screen entry. Chrome controls when a prompt appears. A dismissed offer can be retried from that menu. [Chrome instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=en)
- **iPhone or iPad** · Open in Safari, choose Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add. [Apple instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

Open the installed app online once too. Some browsers keep separate storage for the Home Screen copy. Progress is local to that browser profile. Clearing site data or losing the device can remove it.

## Run locally

Node 22 or newer is enough to serve and test the simulation. The static game in [docs](docs/) needs no package installation or build step.

```sh
npm start
npm run check
npm run test:balance
```

Open [the local project URL](http://127.0.0.1:4173/kelpchime/). Service workers require HTTPS or localhost.

For browser checks, use the pinned development dependencies.

```sh
npm ci
npx playwright install --with-deps --only-shell chromium webkit
npm run test:browser
npm run test:offline
npm run test:layout
npm run test:mutations
npm run test:campaign
```

[Verification notes](QA.md) describe the checks, test limits and ways to repeat the full campaign through real controls. The campaign plans contain spoilers.

## How the game fits together

- [Levels](docs/levels.js) contain every channel bend, site, wave and budget. [Routes](docs/routes.js) turn the bends into a single distance model shared by the simulation, range highlights and moving sprites.
- [Game](docs/game.js) advances in deterministic 30 Hz steps. [Clock](docs/clock.js) limits catch-up. The display can change size and animation speed independently. Combat has no random rolls.
- [LogBook](docs/storage.js) stores best stars and preferences under `kelpchime.keeper` and one resumable watch per island under `kelpchime.watch.<id>`. Save schema 1 is independent of the offline release. Older clients protect records with a newer schema. Keep changes additive or supply a migration.
- [Installation](docs/install.js) checks the service worker’s actual file inventory. After changing anything under `docs/` or [the worker template](tools/worker.js), run `npm run seal`, then `npm run check` and commit the new `docs/sw.js` together with the files. Each install caches an integrity-pinned set. The next edition waits for old tabs to close. Rolling back means restoring a complete earlier set including its worker.
- GitHub Pages publishes `main /docs` with project-relative app identity, start URL and scope. Only this game’s cache prefix is eligible for cleanup.

## Design notes and credits

Three genre references informed different decisions. Distinct enemy abilities in [Kingdom Rush](https://www.ironhidegames.com/Games/kingdom-rush) suggested introducing one behavior at a time. The road and build-site variety in [Defense Grid](https://store.steampowered.com/app/18500/Defense_Grid_The_Awakening/) informed the changing gate geometry. The branching upgrades in [Bloons TD 6](https://store.steampowered.com/app/960090/BloonsTD6/?l=english) inspired a small set of readable final choices.

The campaign, maps, characters, music, sound effects and game code were made for Kelpchime. The title and ending are original canvas illustrations, with concept studies used during composition. The game draws its landscapes, characters and icons locally. Its sounds are synthesized with Web Audio. The checked-in app icons come from [the icon drawing script](tools/icons.mjs), with optional Sharp PNG palette compression.

The bundled type comes from the [DM Sans Project Authors](docs/assets/dm-sans-LICENSE.txt) and [Fraunces Project Authors](docs/assets/fraunces-LICENSE.txt). Both use the SIL Open Font License 1.1. Playwright and axe-core are used only during development.

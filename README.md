<img src="docs/assets/icon-192.png" width="82" height="82" align="right" alt="">

# Kelpchime

[Play Kelpchime](https://mrmguy7-max.github.io/kelpchime/)

Guard the bell towers of four seas. Every island changes the route, the available towers or the way you spend shells. You can play offline after the first full load. Progress stays in this browser. There are no accounts, purchases, ads or analytics.

## First game

Choose **Set sail** and tap a plus sign near an inside bend. A Harpoon can cover two stretches of the current from the same post. Check the highlighted path, confirm the price and start the wave. The lettered gates mark entrances. Watch the arrows to see which bell tower each lane threatens.

- On a large landscape screen the panel shows every tower at once. Elsewhere, swipe the tower row or use its arrows to see more. Browsing keeps your choice. Tapping an empty site first previews the first available tower. **Build** confirms the purchase.
- Open the forecast to see the next wave. **Ring Bell** briefly pushes the school back so your towers get another shot. The ability recharges each wave.
- Pick a tower to upgrade, change its target or sell. It stays selected after each upgrade. Choose one of two specialties at rank III and master it at rank IV. Gold sites shorten ordinary reloads by 20%; the Keel has fixed recovery.
- Try Kelp against a rush and Prism against armor. Tide Ram aims ahead of swimmers on its own. To hold a lane, tap **Auto-aim** and choose a gate or set an angle. Tap that angle and choose **Auto** to track swimmers again. Chorus and Aiming Buoy need a nearby attacker to support.
- Bounties pay as swimmers fall. Clear pay arrives after every wave, including the last. Drydock and Tollwater use contracts and pay no kill bounties.
- Keep at least one heart to unlock the next island. Retrying a lost wave restores your towers and budget at the start of that wave. All difficulties give full refunds while preparing a retry or planning any wave at Ferry Switch.
- After a saved victory, choose six extra Freeplay waves or sail on. Freeplay starts with your surviving formation, hearts and balance. Resume Freeplay from the sea chart until you replay that island on the same difficulty. Win again for a fresh Freeplay run. Freeplay never changes your campaign stars.

## Practice and Rescue Watch

Both are available from the home screen. Start each wave yourself. **Reset** immediately restores the starting position. Use **Pause → Return to campaign** to leave. Reloading also ends the attempt. Your campaign, Freeplay and saved settings stay as you left them.

- **Practice** uses all 15 standard towers on Lace Reef at Classic difficulty. Try the opening with its usual 285 shells or take 5,000 shells into a single wave of armored escorts or splitting swarms. Compare the same formation across both experiments.
- **Rescue Watch** puts you in charge of Breakwater Mouth on Surge. You inherit two western towers, three hearts and 130 shells. Defend waves 5 and 6. Watch the short eastern channel. Check each gate’s escapes before you plan the second wave.

## Four seas

Each chart has six islands, each with its own recorded score. The Classic campaign includes 414 waves. Choose from 15 standard towers. Leviathan Keel opens at wave 12 or in Freeplay where a post has a valid outlet. Its crests follow the active channels; refit it between waves. The Field Guide covers all towers, 14 kinds of swimmers and the full paintings.

| Sea | Classic waves per island | Opening | Final island |
| --- | ---: | --- | --- |
| Shore | 12 | Kitewater Reach | Twin Inlets |
| Surface | 12 | Ferry Switch | Tide Moorings |
| Reef | 20 | Lace Reef | Pearl Beds |
| Abyss | 25 | Sunken Kiln | The Last Peal |

## Choose a difficulty

Each difficulty has its own chart. Surge adds six campaign waves per island (558 total); Tempest adds twelve (702 total). Both keep six optional Freeplay waves. Their four final islands add Breakwater Crown, Skiff, Choir Mantis and The Unmoored. Returning players can find their original harder watches and Freeplay under **Original campaign saves**. Sales round down, and the sale quote shows the exact partial refund.

| Mode | Enemy health | Ordinary refund |
| --- | ---: | --- |
| Classic | 100% | 100% on new spending before launch, 80% on deployed spending |
| Surge | 120% | 70% |
| Tempest | 140% | 50% |

## Controls

Change both pace controls on the main menu, in **Pause** or in **Pause → Settings**.

- **Pause while editing** starts on. Selecting a post holds the wave or countdown while you build or upgrade. Close the editor to resume. Cancel a held auto-start before closing the editor to keep waiting. Turn this setting off to keep playing during edits.
- **Auto-start** starts off. Choose **3 seconds** or **Instant** beside **Start wave**. Tap **Cancel** during a countdown to wait. Instant advances as soon as the wave ends. Start the first campaign and Freeplay waves yourself, along with retries and restored waves.

Use Settings to change game speed, adjust music and sound effects, reduce motion or increase contrast.

Use Tab to reach a site and Enter to select it. On a tower button, Left and Right move focus, Home and End jump to the first and last buttons, and Enter or Space selects. The shortcuts 1–9, 0, Q, W, E, R, T and Y follow the full island roster in order, even when scrolled. On the compass, arrows adjust a selected bearing. Escape cancels or pauses. P pauses and resumes. With the board focused, Space launches a wave or uses Ring Bell.

## Install and keep your game

Open the game online and check **Settings → Install & offline play** for offline readiness before disconnecting. Allow about 43 MB of storage for the game, plus temporary space for updates. In Android Chrome, use Install app or Add to Home screen when offered. In iPhone Safari, open Share and choose Add to Home Screen. Appearance and install eligibility depend on the device and browser.

The browser stores each edition separately on this device. The four-sea edition begins a fresh campaign and carries forward compatible settings. The previous campaign remains available if the earlier edition is restored. Keep using the same browser profile and origin. Clearing site data removes local saves. A session-only warning means the latest watch still needs storage space. Keep that window open while resolving it.

An update waits for the previous edition's tabs and standalone windows to close. Check that the watch is saved before closing. Then reopen online for the new version.

## Run locally

Use Node 22 or newer. Run `npm start` and open `http://127.0.0.1:4173/kelpchime/`. The game has no runtime packages. The development tools and browser checks are described in [QA.md](QA.md).

GitHub Pages serves `main /docs`. After changing the app or the worker template, run `npm run seal` and `npm run check`. Keep the generated worker in the same revision as its files. Preserve the relative start URL, ID and scope, the repository's security controls and `.nojekyll`.

## Design notes and credits

[Kingdom Rush](https://www.ironhidegames.com/Games/kingdom-rush) informed how new threats are introduced. [Defense Grid](https://store.steampowered.com/app/18500/Defense_Grid_The_Awakening/) informed the changing layouts and [Bloons TD 6](https://store.steampowered.com/app/960090/) the branching upgrade choices.

The campaigns, maps, characters, illustrations, music, effects and game code were made for Kelpchime. Field Guide paintings retain their scenery. The board uses smaller images and canvas animation. Music is recorded and short effects use Web Audio.

The bundled type comes from the [DM Sans Project Authors](docs/assets/dm-sans-LICENSE.txt) and [Fraunces Project Authors](docs/assets/fraunces-LICENSE.txt). Both use the SIL Open Font License 1.1. Playwright and axe-core are development dependencies.

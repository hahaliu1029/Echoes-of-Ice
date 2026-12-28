# English offline edition

Open **Echoes-of-Ice-en.html** in desktop Chrome with WebGL 2. The file contains the game, artwork and audio. Use **Settings → Save Data** to export or import a journey. The two editions read the same JSON format. A browser can keep separate local saves for different files.

## Rebuild

Run these commands from the project root with Node.js.

```sh
node tools/build.mjs
node tools/english.mjs
```

The second command reads the finished Chinese HTML and writes only the English file. The painted Chinese title stays in place. English text, typography and keepsake captions are applied at build time.

- [strings.mjs](../../tools/en/strings.mjs) pairs exact source fragments with English copy. Leading and trailing spaces matter around hotkeys and dynamic values. Use curly apostrophes in English strings.
- [layout.css](../../tools/en/layout.css) adjusts the Latin typography and narrow screens.
- [english.mjs](../../tools/english.mjs) handles the few context-dependent labels, sentence order and canvas typography. It stops on missing, duplicate or obsolete entries, ambiguous markup, remaining Chinese text or invalid inline scripts.

## Check in Google Chrome

The tests use the Chrome DevTools Protocol directly. They start a fresh headless desktop Chrome on loopback port 9477, switch the page offline and remove the temporary profile and downloads after the run. Use them one at a time. On systems without the standard macOS Chrome path, set `CHROME_PATH` to the local Chrome executable. The tested Node.js version is 24.13.0.

```sh
node tools/language-tests/check.mjs
node tools/language-tests/layout.mjs
node tools/language-tests/journey.mjs --extras
```

- **check.mjs** compares the embedded media and license, exports and imports real save files in both directions, checks invalid data and cancellation, verifies downloaded photo dimensions and exercises emulated touch input. It seeds a partially solved cave and a reunion with five relics.
- **layout.mjs** examines 17 screens at 12 viewport sizes, from 320 × 568 to 1920 × 1080. It sets up game states to check selected control bounds, horizontal overflow and overlaps. Long menus can scroll vertically.
- **journey.mjs** starts from the title screen and drives the player with keyboard and mouse events. It reads position telemetry for steering and uses the visible English captions to solve the cave. It checks reunion, camp travel and reload. The optional `--extras` route visits all six relics, opens Starlit Passage, tries the portrait controls and flies the 26-gate Raven Flight course. The player is steered using game coordinates, so the duration is unsuitable for estimating a first playthrough.

Append `--shots` to save selected JPEG frames in "qa/english/". For a quick check of the opening, Photo Mode and Settings, run `node tools/language-tests/preview.mjs --shots`. These checks use emulation for touch. They do not establish performance on a physical phone or test other browsers.

## Local verification

In an offline run with Google Chrome 160.0.8195.44, the English edition reached the reunion with zero in-game failures. Returning to the old camp and reloading also passed. The test read Mammoth, Bird and Reindeer from the three on-screen echoes. The main route took 192 seconds including travel after the reunion and reload.

From that save, six trips to the camps recovered all six relics. The test opened Starlit Passage, paused for Photo Mode, framed a portrait and returned to the valley. Raven Flight reached the finish with six of 26 rings hit and 938 points. The best-flight replay appeared on the next run and the save contained all 467 flight samples.

All 204 layout checks passed. The Chinese → English → Chinese file transfer preserved the partial puzzle, marker, collected relics and journal discoveries. Downloads included a 1440 × 2560 portrait and a 2560 × 1440 keepsake. All nine embedded media files matched the Chinese release byte for byte. The tests observed no page exceptions, console errors or HTTP requests. Chrome ran muted.

A repeat build produced the same English file. The verified SHA-256 values are below.

| Edition | SHA-256 |
| --- | --- |
| Chinese | `17b5ea6905b9b56d74a2ca97e3f013536fecdd8f1ca9d8e451af02a90babf285` |
| English | `b8c941a2ac830b9f00588b5556c8a4f63ca022ce68b3581b179205884b0f522f` |

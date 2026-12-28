# Echoes of Ice · 冰原回响

[Play in English](https://hahaliu1029.github.io/Echoes-of-Ice/en/) · [Watch the trailer](https://hahaliu1029.github.io/Echoes-of-Ice/watch/?lang=en) · [How to play](https://hahaliu1029.github.io/Echoes-of-Ice/watch/?film=guide&lang=en) · [简体中文](README.md)

[![A traveller with a torch meets a woolly mammoth at sunrise. Play Echoes of Ice.](docs/山口.jpg)](https://hahaliu1029.github.io/Echoes-of-Ice/en/)

Two sets of footprints cross the snow. The larger tracks stop at the pass. The smaller ones go on alone.

Answer the mother’s call with **Q**. Track down her calf, stand between it and a wolf pack, then listen for three voices in a cavern of blue ice. When a blizzard swallows the path, the calf takes the lead.

This is a short third-person 3D adventure for the browser. Allow around ten minutes for the story, a little longer to search the camps or take photos.

## Play online or offline

| | English | 简体中文 |
| --- | --- | --- |
| Browser | [Begin Journey](https://hahaliu1029.github.io/Echoes-of-Ice/en/) | [开始旅程](https://hahaliu1029.github.io/Echoes-of-Ice/) |
| Single HTML file | [Download](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-en.html) | [下载](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-zh.html) |

[All files, checksums and license notices](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest)

Open the downloaded file in a browser that supports WebGL 2. Desktop Chrome and headphones are recommended. Everything needed to play offline is included. Your browser keeps progress locally. Use **Settings → Save Data** to back up a journey before moving the file, clearing browser storage or changing devices. Both languages can read the same save file.

## In-game screenshots

| ![Kneel beside the calf and hold E to loosen the knot](docs/rescue-en.jpg) | ![A red warning appears as a wolf approaches](docs/fire-en.jpg) |
| :---: | :---: |
| **Tracks in Snow** · Free the calf by torchlight | **Wolves** · Wait for the red warning |
| ![Cross the ice beside the calf](docs/冰湖.jpg) | ![Golden light on a carving in the ice cave](docs/冰洞.jpg) |
| **The lake** · Look for a path between the cracks | **Blue Ice Cave** · Remember the order of the calls |
| ![Follow the calf through the blizzard](docs/trail-en.jpg) | ![Run toward the herd beneath the northern lights](docs/aurora-en.jpg) |
| **The ridge** · Let the calf lead you through the storm | **The valley** · An answer at last |

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move, run, jump | **W A S D**, hold **Shift**, press **Space** |
| Look around | Drag or use **Z / X**. Scroll to change the distance. |
| Find a bearing | Tap **R** to turn. Hold **W + R** on the lake to follow the pale ice. Steer to take over. |
| Call or defend | **Q**. Wait for the red warning before raising the torch. |
| Interact | Press **E** near an object. Hold while the progress indicator fills. |
| Journal and map | **M** |
| Photo mode | **P**. Drag to orbit, right-drag to pan, scroll to zoom, **B** for aspect ratio, **G** for grid, **H** to hide controls, **R** to reset and **Enter** to save a PNG. |
| Full screen, pause | **F**, **Esc** |

On touchscreens, move with the left stick and drag on the right to turn. Hold the gold arrow while moving forward to follow the shelf across the lake. Touch controls were tested in Chrome emulation. Performance on physical phones is unverified.

**Assist Mode** gives you more time on thin ice, in the cold and during the wolf encounter. Try the Performance preset if rendering slows down.

<details>
<summary>Hints for the cave and ridge</summary>

In the cave, listen with Q, then press E at each carving in the order it answered. On the ridge, light two fires, call the calf and stay close. Wait for it to brush away the drift before lighting the final fire.

</details>

## Beyond the pass

Return to camps from the Journal map. Find six relics to unlock **Starlit Passage**. Choose **Raven Flight** after the story to fly through 26 gold rings. Bank with **A / D**, climb or dive with **W / S**, and hold **Space** to boost. The blue trail replays your personal best.

[![Raven Flight, a post-story run through the frozen valley](docs/飞越.jpg)](https://hahaliu1029.github.io/Echoes-of-Ice/watch/?film=guide&lang=en)

## Build

Node.js 22.13 or newer is sufficient. The pinned Three.js build is included. No package installation is needed.

```sh
git clone --single-branch https://github.com/hahaliu1029/Echoes-of-Ice.git
cd Echoes-of-Ice
node tools/build.mjs
node tools/english.mjs
node tools/check.mjs
```

Open `Echoes-of-Ice-en.html` or `冰原回响.html`. To develop the Chinese source edition, serve the repository root with `python3 -m http.server 8080 --bind 127.0.0.1`. The English text and layout are applied at build time from [tools/en](tools/en).

[Contributing](CONTRIBUTING.md) · [Build and capture](docs/BUILD.md) · [Checks](docs/TESTING.md) · [Test scope](docs/VALIDATION.md) · [Changelog](CHANGELOG.md)

## Footage and credits

[56-second trailer, 1080p](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-Trailer.mp4) · [48-second gameplay guide, 1080p](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-Guide.mp4) · [WebVTT captions](web/captions)

The trailer contains scenes from the ending. It uses in-engine assets, directed camera moves and offline frame sampling. The gameplay guide shows the in-game HUD with a separate bilingual instruction strip. The clips were rendered offline at 30 fps.

The terrain, wildlife, characters and props are generated in code. Codex assisted with the implementation and documentation. ImageGen generated the title lettering. Sound generated the original instrumental cues and sound effects. See [references](docs/CREDITS.md) and [notices](NOTICE.md).

Released under the [Apache License, Version 2.0](LICENSE). The [attribution notice](NOTICE) and the [Three.js MIT license](vendor/three-LICENSE.txt) are included in both standalone editions.

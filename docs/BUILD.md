# 工程与复验

仓库收录源码、构建工具、运行时资产和关键检查工具。可直接游玩的两个独立文件由 [Releases](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest) 提供。下文供继续开发和复测时使用。

## 重新打包

需要 Node.js 22.13 或更新版本。除了游戏源码和运行时资产，构建器还会读取项目的 [Apache License 2.0](../LICENSE)、[NOTICE](../NOTICE) 和 [Three.js MIT 许可](../vendor/three-LICENSE.txt)。

```sh
node tools/build.mjs
node tools/english.mjs
node tools/check.mjs
```

英文打包器在构建时检查词条是否完整、是否过期以及脚本语法，并将相应的英文版式写进独立文件。两份成品都无需在线翻译。

在仓库根目录运行 `node tools/build.mjs`。打包器不安装依赖，使用本地引擎、代码、题字和八段压缩录音重建单文件。对应的源码入口是 [index.html](../index.html)，通过本地 HTTP 服务器浏览时分开载入。直接从磁盘打开源码入口会跳转到单文件，所以修改源码后要先重新打包。

| 关注点 | 主要文件 |
| --- | --- |
| 玩法、寻路、存档 | [game.js](../src/game.js)、[crossing.js](../src/crossing.js)、[footing.js](../src/footing.js)、[encounter.js](../src/encounter.js)、[records.js](../src/records.js) |
| 骨骼、站姿、触碰 | [hunter.js](../src/hunter.js)、[mammoth.js](../src/mammoth.js)、[family.js](../src/family.js) |
| 野生动物 | [caribou.js](../src/caribou.js)、[wildlife.js](../src/wildlife.js)、[wolf.js](../src/wolf.js) |
| 山谷、湖冰、积雪 | [ground.js](../src/ground.js)、[ice-detail.js](../src/ice-detail.js)、[impressions.js](../src/impressions.js) |
| 风雪、领路与生火 | [headwind.js](../src/headwind.js)、[snowdrift.js](../src/snowdrift.js)、[kindle.js](../src/kindle.js)、[memory-trail.js](../src/memory-trail.js) |
| 坍塌与冰门 | [stone.js](../src/stone.js)、 [calving.js](../src/calving.js)、[threshold.js](../src/threshold.js) |
| 雪松、营地与遗物 | [evergreen.js](../src/evergreen.js)、[flora.js](../src/flora.js)、[lodge.js](../src/lodge.js)、[hearth.js](../src/hearth.js)、[cache.js](../src/cache.js) |
| 天光、火焰、摄影 | [light.js](../src/light.js)、[ember.js](../src/ember.js)、[optics.js](../src/optics.js)、[photo.js](../src/photo.js)、[sightline.js](../src/sightline.js) |
| 手记、地图、输入 | [cabinet.js](../src/cabinet.js)、[miniature.js](../src/miniature.js)、[ui.js](../src/ui.js)、[main.js](../src/main.js) |
| 通关后 | [flight.js](../src/flight.js)、[courier.js](../src/courier.js)、[windlines.js](../src/windlines.js)、[offering.js](../src/offering.js)、[keepsake.js](../src/keepsake.js)、[migration.js](../src/migration.js) |
| 声音 | [audio.js](../src/audio.js)、[游戏录音](../assets/sound) |

场景坐标以米为单位。逻辑中的前进方向为 `d` 增大，在 Three.js 场景里对应 `z = -d`。移动、足印、阴影和落脚都用地面三角形高度。改变地形后应一起复查动物落脚、营地支撑和相机净空。

## 在独立 Chrome 中复测

本次环境用 Node.js 24 和本机 Google Chrome。测试脚本通过 Chrome 调试协议向单独的游戏页面发送输入。部分用例会改写这个测试浏览器的旅程，或把测试照片和记录写到 `qa`。应给测试使用独立的临时配置目录，避免覆盖日常浏览器的存档。

以下是 macOS 示例。先在单独的终端启动测试浏览器，调试端口仅绑定本机。关闭测试浏览器之后，可以删除该次创建的临时目录。

```sh
profile="$(mktemp -d -t ice-echoes)"
printf '%s\n' "$profile"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --user-data-dir="$profile" --remote-debugging-address=127.0.0.1 \
  --remote-debugging-port=9463 --no-first-run --no-default-browser-check \
  --disable-background-networking --disable-extensions --mute-audio \
  --headless=new --window-size=1440,900 --force-device-scale-factor=1 about:blank
```

再从工程目录执行需要的用例。初次编译着色器较慢时，可增大 `wait` 后的毫秒数。

```sh
node tools/chrome.mjs size:1248,722 nav:冰原回响.html wait:4800 run:journey.js log:
node tools/chrome.mjs size:1248,722 run:relic-run.js log:
node tools/chrome.mjs size:704,396 nav:冰原回响.html wait:4800 run:motion.js log:
node tools/chrome.mjs size:1280,720 nav:冰原回响.html wait:4800 run:flight-play.js log:
node tools/chrome.mjs size:1280,720 nav:冰原回响.html wait:4800 run:filmback.js log:
node tools/chrome.mjs size:944,568 nav:冰原回响.html wait:4800 run:glyph-walk.js log:
node tools/chrome.mjs size:1200,720 nav:冰原回响.html wait:4800 run:ice-lens.js log:
```

主线脚本读取位置来选择按键和视角，收集脚本会单独设置一个已通关、遗物为空的自由探索起点。运动检查会直接布置测试场景、固定时间步长。飞行用例会先解锁入口。这些用例和玩家自己走完全程的记录分开保存。

[英文版测试](../tools/language-tests/README.md)有独立的启动脚本，可离线检查英语界面、存档互导、剧情和附加模式。

## 实机影片

[镜头清单](../tools/screenplay.js)定义机位、剪辑点和播放速度。[渲染脚本](../tools/film.js)逐个采样真实三维场景，每帧合并多个时刻的光照、几何和倒影。片尾题字属于视频叠印。素材没有逐帧存到磁盘，渲染结果通过管道交给 FFmpeg 编码。相机位置、时间步长和画质与普通游玩不同，影片帧率不能代表实时性能。

重新生成预告需要支持 libx264 与 AAC 的 FFmpeg 和上面的测试浏览器。下面的命令会覆盖同名输出，修改剪辑前先保留想留下的版本。

```sh
node tools/chrome.mjs size:640,360 nav:冰原回响.html wait:4800 run:film-sound.js
node tools/score.mjs
node tools/chrome.mjs size:1920,1080 nav:冰原回响.html wait:4800 \
  'js:window.reel={"final":true,"sound":true,"width":1920,"scale":1.5}' run:film.js
node tools/score.mjs --master
node tools/scan.mjs --master
```

游戏有单独的实时混音。视频使用同组录音，根据实机事件时间另做剪辑和混音。仓库中的脚本自动采用游戏内的 MP3。发行影片使用同一组录音的无损原始版本，因此重新渲染不保证逐字节一致。

制作玩法介绍时，脚本在真实界面下方叠加双语操作条。拍摄使用与运动测试相同的场景，分别设置各章节的起始状态。

```sh
node tools/chrome.mjs size:1920,1080 nav:冰原回响.html wait:4800 run:guide.js
node tools/score.mjs --guide
node tools/scan.mjs --guide
```

## 静态站点

运行 `node tools/site.mjs --game-only` 生成两种语言的在线游戏入口。要一并打包视频，在根目录提供 `冰原回响 · 实机预告.mp4` 和 `冰原回响 · 玩法介绍.mp4`，再运行 `node tools/site.mjs`。也可以从 Releases 下载两支视频，按上述文件名保存。脚本会调用 FFmpeg 生成放映页用的 720p 视频。只改入口或字幕时，可以用 `node tools/site.mjs --reuse-video` 复用已经编码的在线影片。改动影片后请重新完整打包。

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory public
```

访问本机端口 8080 上的 `/`、`/en/` 或 `/watch/`。项目的 GitHub Pages 只使用静态文件。站点不需要用户账号、服务器端数据库或访问密钥。

## 在线版的首屏

[在线打包器](../tools/hosting.mjs)将象鸣、脚步、风声和两段短回音放进入口文件。五段较长的录音从同一站点并行获取，解码完一段就混入相应场景。网络慢时，主菜单、走路、回应和解谜都可以先用。首次加载时背景音乐可能稍后才响起。离线版始终内嵌八段完整录音。

在线放映页内嵌缩小的海报、题字和两部影片的双语字幕，保留独立的 WebVTT 文件供下载。在线 MP4 使用 1280 × 720、H.264、立体声 AAC 和前置索引。原片在 Releases 中保持 1920 × 1080。

[首屏资源](../web/initial)已随源码提供。更换题字、海报或原声后可用 `node tools/initial-media.mjs` 更新。该命令需要 cwebp 和 FFmpeg。完成后重新运行 `node tools/site.mjs` 与 `node tools/check-site.mjs`。预览时请从本机 HTTP 服务访问 `public` 目录。直接双击游玩请使用离线版。

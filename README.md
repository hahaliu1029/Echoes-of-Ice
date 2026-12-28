# 冰原回响 · Echoes of Ice

[进入冰原](https://hahaliu1029.github.io/Echoes-of-Ice/)　·　[看 56 秒预告](https://hahaliu1029.github.io/Echoes-of-Ice/watch/)　·　[48 秒学会玩法](https://hahaliu1029.github.io/Echoes-of-Ice/watch/?film=guide)　·　[English](README.en.md)

[![一名系红围巾的旅人举起火把，迎着山口的晨光与一头长毛猛犸象相遇。点击开始游戏](docs/山口.jpg)](https://hahaliu1029.github.io/Echoes-of-Ice/)

雪地里有两排脚印。大的一排停在了山口，小的一排独自往下走。

你是一个举着火把的旅人。按 **Q** 回应母象，循着脚印去找失散的小象。一路上，你得在狼群面前护住它，听懂冰洞里的三声回音。等风雪埋住了路，换它带你回家。

《冰原回响》是一段可以在浏览器里玩完的第三人称 3D 冒险。初次通关通常约十分钟。可以停下来拍照、在营地里翻找遗物，也可以先送小象回家，之后再回来。

## 选一个版本

| | 简体中文 | English |
| --- | --- | --- |
| 在线玩 | [开始旅程](https://hahaliu1029.github.io/Echoes-of-Ice/) | [Begin Journey](https://hahaliu1029.github.io/Echoes-of-Ice/en/) |
| 离线单文件 | [下载中文版](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-zh.html) | [Download in English](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-en.html) |

下载后用支持 **WebGL 2** 的浏览器打开 HTML 文件。游戏、题字、音乐和声音都装在里面。建议用桌面 Chrome 和耳机，岩画的回音会从不同方向传来。

进度保存在当前浏览器中。换设备、移动离线文件或切换在线与离线版本前，可以在「游戏设置 → 旅程存档」导出备份。两个语言版本可以互相导入存档。读档时，如果上次停在薄冰或狼群中，会回到附近的安全点。

## 走进山谷

| 想做什么 | 键鼠操作 |
| --- | --- |
| 走、跑、跳 | **W A S D** 移动，按住 **Shift** 跑，**空格** 跳 |
| 看周围 | 拖动鼠标或按 **Z / X** 转向，滚轮调整远近 |
| 追踪目标 | 点按 **R** 转向。过湖按住 **W + R** 顺厚冰转弯，侧移或拖动视角可以自己选路 |
| 呼唤、防守 | **Q** 发出回声。等狼伏低身子，出现举火提示时再按 |
| 解绳、回应岩画、点火 | 靠近后按 **E**，出现进度圈时按住直到填满 |
| 手记、拍照、全屏、暂停 | **M** 看地图与遗物，**P** 拍照，**F** 全屏，**Esc** 暂停或返回 |

触摸屏左侧摇杆推到外圈可以跑，右侧拖动转向。过湖长按顶部箭头，同时前推摇杆。触控已在 Chrome 模拟环境测试，尚未做实体手机验收。

如果反复失温，可以在「游戏设置」里打开轻松模式，它会放宽保温、薄冰和防守的时限。遇到卡顿可以把画质切到「流畅」。

| [![幼象踏上透亮的湖冰](docs/冰湖.jpg)](https://hahaliu1029.github.io/Echoes-of-Ice/watch/?film=guide) | [![岩画在蓝冰洞深处发光](docs/冰洞.jpg)](https://hahaliu1029.github.io/Echoes-of-Ice/watch/?film=guide) |
| --- | --- |
| 在厚冰上找路 | 听岩画的回声 |

<details>
<summary>需要线索时再展开</summary>

- **狼群**　第二头狼会佯攻。太早举火时，先放低火把，等下一次提示。
- **冰湖**　按 Q 看厚冰上的脚印。前面冰面隆起时可以跳过去，或者跟着小象绕行。
- **冰洞**　记住三块岩画回应的顺序，再走到对应的岩画面前按 E。忘了可以再呼唤一次。
- **山脊**　点亮两处火塘后按 Q，让小象带路。跟紧它就能取暖。等它用鼻子拨开雪，再点第三处火。

</details>

## 留下你的旅程

按 **P** 定格，拖动环绕，右键平移，滚轮变焦。按 **B** 切换画幅，**G** 打开构图线，**H** 隐藏面板，**R** 复位。按 **Enter** 或空格保存不带界面的 PNG。

通关后，手记里的立体地图可以带你重返营地。找到六件遗物，开启「星河迁徙」。也可以从主菜单进入「渡鸦飞越」，沿途穿过 26 道金环。按 **A / D** 左右转向，**W / S** 升降，**空格** 加速。蓝色航迹会重现你的最高分路线。

[![渡鸦穿过蓝冰洞中的金环](docs/飞越.jpg)](https://hahaliu1029.github.io/Echoes-of-Ice/en/)

## 本地构建

使用 Node.js 22.13 或更新版本。打包使用仓库内的 Three.js r160，无需下载 npm 依赖。

```sh
git clone --single-branch https://github.com/hahaliu1029/Echoes-of-Ice.git
cd Echoes-of-Ice
node tools/build.mjs
node tools/english.mjs
node tools/check.mjs
```

第一个打包命令生成 `冰原回响.html`，第二个从同一份成品生成 `Echoes-of-Ice-en.html`。构建后直接打开其中一个文件即可。开发时也可以在根目录运行 `python3 -m http.server 8080 --bind 127.0.0.1`，通过 `http://127.0.0.1:8080/` 预览未打包的中文源码。

- [工程与实机复测](docs/BUILD.md) 说明地形、角色、材质、声音和影片如何衔接。
- [自动检查](docs/TESTING.md) 和 [实测范围](docs/VALIDATION.md) 列出测试能覆盖什么、还存在哪些限制。
- [贡献指南](CONTRIBUTING.md)　·　[版本记录](CHANGELOG.md)　·　[提交问题](https://github.com/hahaliu1029/Echoes-of-Ice/issues/new/choose)

## 实机影片与来源

[下载实机预告 1080p](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-Trailer.mp4)　·　[下载双语玩法介绍 1080p](https://github.com/hahaliu1029/Echoes-of-Ice/releases/latest/download/Echoes-of-Ice-Guide.mp4)　·　[字幕](web/captions)

预告使用游戏内三维场景、编排机位和多次采样，包含结尾画面。玩法片保留游戏界面，按章节演示，底部另加操作说明。两支影片均为离线渲染，帧率不能代表设备上的实时表现。

代码、建模和文档制作使用了 Codex。三维角色、地貌、植被和营地由代码构建。中文题字由 ImageGen 生成，原创配乐和声音素材由 Sound 生成。制作依据及素材说明见[参考来源](docs/CREDITS.md)。

本项目采用 [MIT 许可证](LICENSE)。Three.js 采用自己的 [MIT 许可证](vendor/three-LICENSE.txt)。两份声明都嵌入离线文件，详见 [NOTICE](NOTICE.md)。

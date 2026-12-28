# 一起改进冰原回响 · Contributing

欢迎用中文或英文提问题和提交改动。遇到难以描述的画面问题，一张截图和到达该位置的方法往往最有帮助。

## 报告问题

请写清楚版本、浏览器、设备、画质、出现问题的章节和复现步骤。涉及冻结、穿模或提示被挡住时，附上最后一次正常的操作、相机朝向、是否按住 R 等细节。上传截图前，请遮住与游戏无关的信息。不要在公开讨论中附带浏览器配置、个人凭据或完整存档。

## 提交改动

1. 从 `main` 创建分支。使用 Node.js 22.13 或更新版本。无需安装 npm 包。
2. 修改 [src](src)、[index.html](index.html) 或 [style.css](style.css)。调整脚本顺序时同步更新 [check.mjs](tools/check.mjs)。改动文案时维护 [英文词表](tools/en/strings.mjs) 和 [英文版式](tools/en/layout.css)。
3. 运行下方命令。用独立浏览器配置打开两份 HTML，在受影响的章节实际操作。调整画面时，建议提交同机位的前后对比图。
4. 拉取请求里简述动机、具体修改、验证范围和没测到的设备。不要提交离线成品、个人存档、临时截图、录音工程或浏览器缓存。
5. 新素材请说明来源、改动和授权条件。贡献内容沿用本项目 Apache License 2.0。向其他贡献者反馈时聚焦能复现的行为和具体改进。

```sh
node tools/build.mjs
node tools/english.mjs
node tools/check.mjs
```

本地可运行 `python3 -m http.server 8080 --bind 127.0.0.1` 预览源码。详见[工程及实机测试](docs/BUILD.md)。

## English

Open a focused issue or pull request in English or Chinese. Include the release, device, browser, graphics preset, affected chapter and exact inputs. Note the direction you were facing if it matters. A screenshot or short clip is especially helpful for camera and collision problems. Remove unrelated information before uploading. Keep personal profiles, tokens and save files out of public issues.

Branch from `main`. Edit the source, then run the three commands above. Update the [English dictionary](tools/en/strings.mjs) and layout if you change the interface. Test both standalone builds in a clean browser profile. For a rendering fix, show the affected view before and after the change. State what you tested and what remains uncertain.

Keep exports and private production assets out of the patch. Explain the source and licensing of any new assets. Contributions are under the Apache License, Version 2.0. Please keep feedback respectful and specific.

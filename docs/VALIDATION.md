# 1.0 实测范围 · Test scope

测试环境为 Apple M4 Max、macOS、Google Chrome 160 和 WebGL 2，使用独立的 Chrome 临时配置。测试通过 Chrome 调试协议发送按键、鼠标和模拟触摸。结果只代表这台机器和下列样本。

## 怎样验证能玩完

| 检查 | 做法和结果 |
| --- | --- |
| 无攻略试玩 | 开发后期分三次让独立的 AI 评审只看画面、使用键鼠，各自走到团聚。三次结算计时是 9:45、8:12、10:50。它们涵盖不同修订版，含停留、重试和探索。这是对游戏时长的粗估，未做真人用户研究。 |
| 中文发行文件 | [主线路测](../tools/journey.js)读取位置选择方向，全程用按键和鼠标从主菜单走到结局，再回营地并刷新。42 个检查点通过，未触发重生。单独从通关后的探索状态出发，逐件拿到[六件遗物](../tools/relic-run.js)。 |
| 英文发行文件 | 从主菜单走到团聚，回营地补齐遗物，查看星河、进入拍照并完成飞行。中英互导存档保留解谜顺序、地图标记、遗物和手记记录。完成 204 项布局检查。详见[英文版复测说明](../tools/language-tests/README.md)。 |
| 交互 | 模拟触控覆盖菜单、摇杆、跳跃、地图、解绳、举火和火塘等。另测 49 种拍照构图或窗口组合，包含实际下载的 PNG。 |
| 引路和镜头 | 按 30、60、120 Hz 等条件分组模拟。厚冰路线 180 次抵达指定目标。山谷与冰洞的跟随引导 72 次抵达目标。冰洞相机检查 2,500 个位置，在所测范围内未见相机进入冰壁。 |
| 风雪里的幼象 | 对 138 次不同方向和速度的接近检查 13,524 帧。让幼象在玩家停步时选择能看清拨雪动作的位置。极端侧移和自由转动镜头仍可能挡住动作。 |
| 连续画面 | 15 个场景共渲染 10,965 帧，在 192 × 108 亮度图上逐帧比较，并记录位置、转角和 WebGL 错误。回看四处大幅机位变化，均发生在岩画解谜的叠化转场。未记录到 WebGL 错误。 |
| 视频 | 解码 1,680 帧预告和 1,440 帧玩法片，逐帧对比 320 × 180 的亮度和局部变化，放大检查告警附近画面。两片都以 1080p、30 fps 出片。影片使用游戏资产、独立剪辑和混音。 |

[自动检查](TESTING.md)验证构建和部分逻辑。[工程与复验](BUILD.md)列出了可在独立 Chrome 中运行的测试和影片渲染步骤。脚本会设置测试所需的初始条件，有的会重置测试配置中的旅程。

## 已知局限

- 在 1440 × 810 窗口测试四种画质和六个场景，每组采集 101 帧。24 组中有 14 组均值至少 55 fps。精细画质以 3100 × 1743 内部分辨率渲染，冰湖这一组只有 18.6 fps。自动画质下冰湖为 57.2 fps，标题画面为 27.6 fps。复测将自动、精细和流畅三档延长到每组 366 帧。六个场景的平均帧率范围分别为 43–53、40–60、54–60 fps。机器同时有其他负载，短时样本会波动，影片也无法反映实时帧率。遇到卡顿请切换到「流畅」并缩小窗口。
- 远景针叶、冰面亮边和细毛在移动时仍可能有细微闪烁。在冰洞紧贴墙面、把镜头推到极限或绕过跟随路线，可能出现短暂遮挡、毛发穿插或幼象追赶玩家的情况。
- 位置、镜头和网格检查使用有限的样本和容差。脚本只覆盖部分路线。场景采用风格化建模，枝叶、衣物、积雪、水面和动物行为都做了实时简化。
- 灰狼的蓄势动作、脚步和红色举火提示共同给出时机。当前版本没有单独的狼嚎。已检查数字混音，未在不同实体扬声器上验听。
- 触控为 Chrome 模拟。实体手机、Safari、Firefox、其他显卡、低端设备和长时间发热表现均未验证。不同浏览器对本地 HTML 存档的处理可能不同，请先导出再移动文件。

## English

Three independent AI playtests of successive builds reached the reunion using only the visible interface. The on-screen times ranged from 8:12 to 10:50. These are estimates, without a human playtest panel.

The final Chinese run used keyboard and mouse input with read-only steering telemetry. It passed 42 checkpoints, including travel and reload. The English run covered the full story, all six relics, Starlit Passage, Photo Mode and Raven Flight. Save transfer worked in both directions. Other scenarios set up specific encounters directly. The motion pass compared 10,965 rendered frames in 15 scenes. A separate pass decoded all 3,120 frames of the two films. Flagged transitions were examined with their surrounding frames.

Testing used desktop Chrome on an M4 Max. In a 1440 × 810 viewport, 14 of 24 short samples averaged at least 55 fps. The lake averaged 18.6 fps at the highest setting (3100 × 1743 internal) and 57.2 fps on Auto. A repeat with 366 frames per scene averaged 43–53 fps on Auto, 40–60 on High and 54–60 on Performance. Other workloads were running. Fine branches and ice edges can shimmer, extreme camera angles can obscure objects, and the calf can lag behind on shortcuts. Touch was emulated. Physical mobile devices, other browsers, other GPUs and speaker playback have not been verified.

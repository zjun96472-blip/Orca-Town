# Orca Town · 海滨小镇

![钟楼与海湾](screen/assets/celebration.jpg)

**[下载可直接打开的网页](https://github.com/zjun96472-blip/Orca-Town/releases/download/web-20261230/Orca-Town.html)**　·　[网页源码 ZIP](https://github.com/zjun96472-blip/Orca-Town/archive/refs/tags/web-20261230.zip)　·　[中英文杜比视界原片](https://github.com/zjun96472-blip/Orca-Town/releases/tag/film-dv-20261230)

这是 2026 年 12 月 30 日可运行的互动网页存档，包含海湾、街道、第三和第一人称、七栋可参观的建筑、普通话对白、烟花及画质设置。故事保留存档时的短篇版本。只使用模拟信件，进度保存在浏览器本地。

## 直接游玩

把 `Orca-Town.html` 下载到电脑再双击，或解压源码包后双击同名文件。建议用近期版本的 Chrome 或 Edge 并启用硬件加速。此文件已内嵌网页所需的模型、脚本、人物配音和图片，支持断网游玩。无需 Blender、Python 或本地服务器。

| 你想做的事 | 操作 |
| --- | --- |
| 在街上走动 | 点「第一人称」，用 WASD 移动，拖动画面环顾，V 切换视角 |
| 进屋 | 按 J 打开居民手册，选一栋建筑。也可以走到门前按 E |
| 自由参观 | 进屋后点地面或用 WASD 走动，Q 标出线索，Z 放大，L 切换晨昏 |
| 听故事 | 点主人或按 T。空格暂停，M 切换人声，1 或 2 回应，Esc 回到参观 |
| 拍照及调画质 | 打开画质设置。普通设备建议使用自动档。16∶9 视窗、100% 渲染比例下可选择 3840 × 2160 电影档，按 K 保存截图 |

## 编辑源码

`web/` 是独立静态站点。直接修改其中的 JS、CSS、HTML 或模型。在项目根目录运行以下命令，用浏览器打开 [本地网页](http://127.0.0.1:4176/) 或 [居民手册](http://127.0.0.1:4176/#visits)。

```sh
python3 -B serve.py --open
```

Windows 可用 `py -3 -B serve.py --open`。端口被占用时加 `--port 0` 自动分配。开发服务仅监听本机，按 Ctrl+C 停止。修改源码后运行 `python3 -B standalone.py` 重新生成单文件版。两条命令仅使用 Python 3.9 或更高版本的标准库。

- `web/main.js` 和 `web/scene.js` 负责界面、场景和渲染。`web/graphics.js` 负责动态分辨率和帧率限制。
- `web/walk.js` 和 `web/ground.js` 负责移动和碰撞。`web/interiors.js` 负责房间、镜头和角色动作。
- `web/chapters.js`、`web/visits.js`、`web/dialogue.js` 和 `web/cues.js` 负责故事、交互、配音和字幕时间。`web/rooms/` 存放室内 GLB、肖像和声音。
- Three.js 与附加模块在 `web/vendor/`，附 [MIT 许可](web/vendor/LICENSE)。运行时无需从网络安装依赖。
- 可用 Node.js 22 或更新版本运行 `npm test`。浏览器测试需要 Python Playwright 和 Chrome，可设置 `CHROME_BIN`。运行 `python3 -B tests/visits.py` 及 `python3 -B tests/offline.py`。

## 影片放映页

在 [影片存档](https://github.com/zjun96472-blip/Orca-Town/releases/tag/film-dv-20261230) 下载需要的 MOV 原片，按原名放入 `movies/`，再双击根目录的「播放中文版.html」或「Play in English.html」。两个页面可切换语言、字幕和章节，画廊图片使用网页尺寸。若浏览器不支持 HEVC，直接用兼容播放器打开 MOV。

| 成片 | 规格 |
| --- | --- |
| [Orca-Town-ZH.mov](https://github.com/zjun96472-blip/Orca-Town/releases/download/film-dv-20261230/Orca-Town-ZH.mov) | 普通话，36 秒，3840 × 2160，24 fps |
| [Orca-Town-EN.mov](https://github.com/zjun96472-blip/Orca-Town/releases/download/film-dv-20261230/Orca-Town-EN.mov) | 英语，36 秒，3840 × 2160，24 fps |

两部成片均为杜比视界 8.4，含立体声及 24 位 PCM 5.1。[SHA-256 校验值](movies/SHA256SUMS.txt) 可用于核对下载。影片和互动网页分别运行。仓库不含 Blender 工程、渲染序列、私人收件内容、账户凭据或远程渲染配置。

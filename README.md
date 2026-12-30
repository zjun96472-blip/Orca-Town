# Orca Town · 海滨小镇

[2026 年 12 月 30 日午间版 · 下载原片及校验文件](https://github.com/zjun96472-blip/Orca-Town/releases/tag/film-dv-20261230)

> 在海的那一边，有一座小镇。七个好朋友住在这里。

这是中文和英文两部独立成片的存档。两份 MOV 都保留了原始封装与逐帧杜比视界动态元数据。下载选定语言的 MOV 即可播放。

| 成片 | 完成时间（北京时间） | 字节 |
| --- | --- | ---: |
| [普通话版](https://github.com/zjun96472-blip/Orca-Town/releases/download/film-dv-20261230/Orca-Town-ZH.mov) | 12:01 | 383,777,507 |
| [English version](https://github.com/zjun96472-blip/Orca-Town/releases/download/film-dv-20261230/Orca-Town-EN.mov) | 12:08 | 381,563,097 |

- 36 秒。3840 × 2160，每秒 24 帧，共 864 帧。
- HEVC Main 10，Dolby Vision 8.4，HLG 兼容底层。
- 每版都有相应语言的字幕、AAC 立体声及 48 kHz 24 位 PCM 5.1 声轨。
- 在 Mac 上可以用 QuickTime Player 打开 MOV。显示效果及环绕声取决于设备和播放软件。

## 核对原片

将两份 MOV 和随附的 `SHA256SUMS.txt` 放入同一目录。在 Mac 终端中进入该目录并运行 `shasum -a 256 -c SHA256SUMS.txt`。在 Windows PowerShell 中运行 `Get-FileHash -Algorithm SHA256 *.mov` 并与下列值对照。

```text
8d70e31392c0c5cfb301beb6a53ba66266db8dede4590a2292b58d967751017d  Orca-Town-ZH.mov
6503d74c83e86c4667166a6da292e13bf74a9e65c4161d48b7ac7003bddae14c  Orca-Town-EN.mov
```

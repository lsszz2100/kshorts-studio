<div align="center">

# 🎬 K-Shorts Studio

**输入一行主题 → 脚本 · 韩语配音 · 场景图片 · 字幕 · 背景音乐，输出一条成品 9:16 短视频**

Windows 桌面应用 · Electron + React + TypeScript · FFmpeg / libass

![version](https://img.shields.io/badge/version-1.4.18-2563eb)
![platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0ea5e9)
![electron](https://img.shields.io/badge/Electron-React%20%2B%20Vite-8b5cf6)
![license](https://img.shields.io/badge/license-MIT-22c55e)
[![CI](https://github.com/lsszz2100/kshorts-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/lsszz2100/kshorts-studio/actions/workflows/ci.yml)

[English](README.md) · [한국어](README.ko.md) · **中文** · [日本語](README.ja.md)

<img src="docs/screenshots/dashboard.png" alt="K-Shorts Studio 控制台" width="860">

</div>

> 应用界面和生成的视频为韩语。完整说明见 [English](README.md) 和 [한국어](README.ko.md)。

---

## ⚡ 快速开始

1. **安装** — 从[最新发布](https://github.com/lsszz2100/kshorts-releases/releases/latest)下载 Windows 安装包并运行。支持 Windows 10/11 64 位，无需另外安装 Python 或 FFmpeg。
2. **打开「新建短视频」标签页** — 输入一行主题(历史、科学等)，选择模板和语音预设。
3. **一键开始渲染** — 应用会编写脚本、合成韩语配音、生成场景图片、烧录字幕、自动压低 BGM，并输出 9:16 MP4 和缩略图。
4. **导出或定时发布** — 导出成片，或开启 Auto-Pilot 定时渲染、上传 YouTube 并发布首条评论。

所有 API 密钥均为可选；没有密钥时，内置规则脚本、Edge-TTS 和免费图片引擎即可直接使用。

---

## 📌 目录

- [快速开始](#-快速开始)
- [样例输出](#-样例输出)
- [主要功能](#-主要功能)
- [制作流程](#-制作流程)
- [录音素材包](#-录音素材包)
- [安装](#安装)
- [开发](#-开发)
- [构建安装程序](#-构建安装程序)
- [许可密钥与管理员版](#-许可密钥与管理员版)
- [数据与安全](#-数据与安全)
- [目录结构](#-目录结构)
- [许可证](#-许可证)

---

## 🎞 样例输出

以下三帧取自**仅用免费引擎、无需任何 API 密钥**渲染的真实结果。脚本为“早上的10分钟改变一天。第一，喝一杯水。第二，写下今天要做的三件事。”（韩语），以 1080×1920 渲染。

<div align="center">
<img src="docs/screenshots/sample-frames.jpg" alt="真实渲染结果的三帧" width="720">

<sub>顶部标题条 · 3 秒钩子 · 每句一图 · 关键词高亮字幕</sub>
</div>

---

## ✨ 主要功能

| 模块 | 说明 |
|---|---|
| 🧠 **AI 脚本** | 使用 Gemini 或 OpenAI 密钥生成钩子脚本与场景拆分；没有密钥时使用内置规则脚本。一句话一个场景，最多 8 个场景。 |
| 🩺 **脚本开场诊断（Hook Doctor）** | 在本地检查首句、节奏、行动号召等 6 项内容，给出百分制评分和优先改进建议。 |
| 🗣 **韩语语音（TTS）** | 默认使用 Edge-TTS（免费）；配置 ElevenLabs 密钥后可使用带情感的音色。Edge-TTS 在首次使用时自动安装。 |
| 🖼 **场景图片 · 视频** | 免费图像生成（FLUX）、Gemini Imagen、DALL·E 3、Fal、Stability，或 Pexels/Pixabay 图库照片与视频。韩语脚本会先转成英文视觉关键词。 |
| 💬 **字幕 · 标题** | libass（ASS）字幕样式、逐词卡拉 OK 字幕、关键词高亮、弹出动画、顶部标题条、3 秒钩子。 |
| 🎵 **背景音乐 · 音效** | 使用自带脚本（`scripts/generate-bgm.js`、`scripts/generate-sfx.js`）合成的免版税音源。人声出现时背景音乐自动压低（侧链压缩）。 |
| 🔎 **项目库** | 搜索标题、脚本与提示词；按状态（已完成、进行中、已预约、已发布）和时长（30 秒以下、30～60 秒、60 秒以上）筛选；按创建日期、标题或时长排序；显示当前条目数与总时长；可把当前列表导出为 CSV（Excel 用 UTF-8）。 |
| ✂️ **长视频 → 短视频** | 从长视频中选取片段裁成 9:16 剪辑，可保留或去除原声并混入背景音乐。 |
| 📦 **批量生成** | 用 Excel 或列表一次制作多个主题，可选择同时渲染的数量。 |
| 🗓 **预约 · 自动发布** | 按时间或周期预约、自动上传 YouTube 并发布首条评论、发布日历、Telegram 通知。 |
| 🌏 **多语言** | 把标题和脚本翻译成英语、日语、西班牙语，用于海外频道。 |
| 🚀 **GPU 加速** | 自动检测 NVENC、QSV、AMF 编码器，没有时回退到 CPU（libx264）。 |

---

## 🔄 制作流程

```mermaid
flowchart LR
    A[一行主题] --> B[AI 脚本 · 场景拆分]
    B --> C[韩语语音 + 逐词时间轴]
    B --> D[每场景图片 · 视频]
    C --> E[生成 ASS 字幕]
    D --> F[FFmpeg 合成<br/>Ken Burns · 转场]
    E --> F
    G[BGM · 音效<br/>自动闪避] --> F
    F --> H[9:16 MP4 + 封面]
    H --> I[上传 YouTube · 首条评论]
```

---

## 🎧 录音素材包

本仓库的音乐和音效由自带脚本（`scripts/generate-bgm.js`、`scripts/generate-sfx.js`）合成。当需要录音素材时——铺在旁白下的长环境声、界面点击声、其他语言的人声——我们自产自销了可商用、无需署名的素材包：

- [Game Audio Kit Vol. 3](https://ranker41.gumroad.com/l/game-audio-kit-vol3) — 21 首环境/菜单音乐（60～180 秒，其中 20 首为循环版）、50 种界面与世界音效、7 种语言的 350 条界面语音和 84 条旁白。$5.99
- [Game Audio Kit — 完整合集](https://ranker41.gumroad.com/l/game-audio-kit-bundle) — Vol. 1 + 2 + 3，1,400 多个文件。$12
- [Vol. 1～4 完整合集（itch.io）](https://aiinnovationstudio.itch.io/game-audio-kit-complete-bundle) — 四个素材包一次下载（1.27 GB），最低 $12.99，可自愿多付。页面上有试听。
- [免费 Lo-fi 样例](https://ranker41.gumroad.com/l/free-lofi-bgm-sample) — 单曲“2AM Desk”，含完整版与无缝循环版。$0

均为自产商品，每个包都附许可文件。用免费曲先确认 FFmpeg 合成链路没有问题，再考虑购买。

---

## 安装

从[最新发布](https://github.com/lsszz2100/kshorts-releases/releases/latest)下载 Windows 安装程序并运行。

---

## 🛠 开发

**环境要求：** Node.js 20+，Windows 10/11 64 位。视频合成使用内置的 `ffmpeg-static`，无需另外安装 FFmpeg。

```bash
npm install
npm run build   # 构建界面（Vite）+ 主进程（Electron）
npm start       # 运行
```

| 命令 | 说明 |
|---|---|
| `npm run dev` | 以开发服务器运行（界面改动实时刷新） |
| `node scripts/test-features-runtime.js` | 功能测试（493 项） |
| `npx tsc --noEmit` | 类型检查 |

> 💡 Edge-TTS 在首次使用时自动安装到用户目录。若电脑没有 Python，还会一并安装内嵌 Python。

---

## 📦 构建安装程序

```bash
npm run dist:win   # 在 release/ 生成 NSIS 安装程序与 .sha256
```

`dist:win` 始终以**购买者版**（`KSHORTS_EDITION=buyer`）构建，购买者版不含管理员登录代码。

---

## 🔐 许可密钥与管理员版

- **普通登录：** 许可服务器验证密钥，并在每次制作时扣除令牌。服务器响应以 Ed25519 签名校验。
- **不在本仓库中的内容：** 服务器地址、服务器代码、签名私钥。服务器地址在构建时从 `admin.local.json` 的 `licenseServer` 或环境变量 `KSHORTS_LICENSE_SERVER` 注入；没有值时许可登录不可用。
- **管理员登录：** 源码中不含校验值。构建时从不会提交的 `admin.local.json` 或环境变量 `KSHORTS_ADMIN_FNV` 读取，没有值时管理员登录关闭。

```json
// admin.local.json（不提交，已列入 .gitignore）
{
  "adminKeyFnv": 0,
  "licenseServer": "https://your-license-server.example"
}
```

---

## 🛡 数据与安全

- 项目与设置保存在 Electron `userData` 目录下的 `kshorts-data` 中。
- API 密钥、令牌、机密和许可密钥使用系统安全存储（Windows DPAPI、Electron `safeStorage`）加密保存。
- 打包版本以开启 `webSecurity` 与 `sandbox` 的状态运行。
- 更新安装包只接受来自允许的主机、且 SHA-256 匹配的文件。
- 外部工具（ffmpeg、ffprobe）不经过 shell，直接以参数数组方式调用。

---

## 🗂 目录结构

```
kshorts-app/
├─ electron/          主进程（渲染管线、TTS、图像引擎、许可、更新）
│  ├─ main.ts
│  └─ preload.ts
├─ src/               界面（React + TypeScript + TailwindCSS）
│  ├─ components/     页面与弹窗
│  ├─ constants/      预设、音色、字幕样式
│  └─ hooks/
├─ public/
│  ├─ bgm/            免版税背景音乐（自行合成）
│  └─ sfx/            音效（自行合成）
├─ scripts/           构建、测试、音源生成与发布脚本
└─ docs/screenshots/  README 图片
```

---

## 📄 许可证

[MIT](LICENSE)

---

## ⭐ 如果有帮助

- 请点一下 **Star**。这是让其他创作者在 GitHub 搜索中找到本仓库的最大助力。
- 如果渲染失败或预设不对，请用 **Issue** 告诉我们。功能测试（`node scripts/test-features-runtime.js`，462 项）几秒钟就能跑完，当天即可确认并修复。

[![GitHub stars](https://img.shields.io/github/stars/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio) [![GitHub forks](https://img.shields.io/github/forks/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio/forks)

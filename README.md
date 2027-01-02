<div align="center">

# 🎬 K-Shorts Studio

**One topic line → script · Korean voice-over · scene images · subtitles · background music — a finished 9:16 short**

Windows desktop app · Electron + React + TypeScript · FFmpeg / libass

![version](https://img.shields.io/badge/version-1.4.18-2563eb)
![platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0ea5e9)
![electron](https://img.shields.io/badge/Electron-React%20%2B%20Vite-8b5cf6)
![license](https://img.shields.io/badge/license-MIT-22c55e)
[![CI](https://github.com/lsszz2100/kshorts-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/lsszz2100/kshorts-studio/actions/workflows/ci.yml)
[![GitHub stars](https://img.shields.io/github/stars/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio/forks)

**English** · [한국어](README.ko.md) · [中文](README.zh.md) · [日本語](README.ja.md)

[**⬇ Download for Windows (v1.4.18)**](https://github.com/lsszz2100/kshorts-releases/releases/latest) &nbsp;·&nbsp; [**⚡ Quick Start**](#-quick-start) &nbsp;·&nbsp; [**🖥 Screens**](#-screens)

<img src="docs/screenshots/sample-frames.jpg" alt="Three frames from a real render made with free engines — title bar, 3-second hook line and keyword-highlighted subtitles" width="860">

<sub>Three frames from a real render made with free engines only (no API keys). Input: one Korean topic sentence.</sub>

<img src="docs/screenshots/dashboard.png" alt="K-Shorts Studio dashboard" width="860">

<sub>The desktop app — script, voice, images, subtitles, BGM, YouTube upload and scheduling in one window.</sub>

</div>

> The app UI and the generated videos are in Korean. This README is in English; a Korean version is available at [README.ko.md](README.ko.md).

---

## ⚡ Quick Start

1. **Install** — download the Windows installer from the [latest release](https://github.com/lsszz2100/kshorts-releases/releases/latest) and run it. Windows 10/11 64-bit; no separate Python or FFmpeg install is needed.
2. **Open the "New Short" tab (새 쇼츠 만들기)** — type one topic line (for example a history or science topic) and pick a template and a voice preset.
3. **Press the one-click render button** — the app writes the script, synthesizes the Korean voice-over, generates the scene images, burns in the subtitles, adds BGM with automatic ducking and renders a 9:16 MP4 with a thumbnail.
4. **Save or schedule** — export the finished file, or turn on Auto-Pilot to schedule, upload to YouTube and post the first comment.

All API keys are optional: the built-in rule-based script, Edge-TTS and the free image engine work without a key.

### Why K-Shorts Studio

- **No API keys required.** The built-in rule-based script, Edge-TTS voice and a free image engine work out of the box; Gemini, OpenAI, ElevenLabs, Pexels, Pixabay and others are optional upgrades.
- **Runs locally on Windows.** Rendering uses the bundled FFmpeg (no separate install), detects NVENC/QSV/AMF GPU encoders and falls back to CPU. Keys and the license key are encrypted with the OS keystore (Windows DPAPI).
- **One sentence → one scene, up to 8 scenes.** Word-level karaoke subtitles, keyword highlighting, a top title bar and a 3-second hook intro are burned in with libass (ASS).
- **Batch and Auto-Pilot.** Queue topics from a list or spreadsheet, render in parallel, then schedule, upload to YouTube and post the first comment automatically — skipping topics already covered.
- **Hook Doctor.** Scores your script locally out of 100 across six checks (opening line, pacing, call to action…) and tells you what to fix before you render.
- **Long-form → shorts and translation.** Cut segments of a landscape video into 9:16, and translate titles and scripts into English, Japanese and Spanish.

---

## 📌 Contents

- [Quick Start](#-quick-start)
- [Why K-Shorts Studio](#why-k-shorts-studio)
- [Sample output](#-sample-output)
- [Screens](#-screens)
- [Features](#-features)
- [Pipeline](#-pipeline)
- [Recorded audio packs](#-recorded-audio-packs)
- [Install](#install)
- [Development](#-development)
- [Building the installer](#-building-the-installer)
- [License keys and admin edition](#-license-keys-and-admin-edition)
- [Data and security](#-data-and-security)
- [Project layout](#-project-layout)
- [Contributing](#-contributing)
- [License](#-license)

---

## 🎞 Sample output

Three frames from a real render made **with free engines only (no API keys)**. The input script was *"Ten minutes in the morning change your day. First, drink a glass of water. Second, write down three things to do today."* (in Korean), rendered at 1080×1920.

<div align="center">
<img src="docs/screenshots/sample-frames.jpg" alt="Three frames from a real render" width="720">

<sub>Top title bar · 3-second hook · one image per sentence · keyword-highlighted subtitles</sub>
</div>

---

## 🖥 Screens

<table>
<tr>
<td width="50%" valign="top">

### ✍️ Auto short creation
Pick or type a topic and get a script, hook lines and thumbnail copy. One-click presets set the voice, subtitles, art style and background music together.

<img src="docs/screenshots/create.png" alt="Short creation screen">

</td>
<td width="50%" valign="top">

### 🎥 Video → Shorts
Upload a landscape video and cut selected segments into 9:16 shorts. Keep or remove the original audio and add BGM and a title.

<img src="docs/screenshots/video-to-shorts.png" alt="Video to shorts screen">

</td>
</tr>
<tr>
<td width="50%" valign="top">

### ⚡ Scheduled publishing (Auto-Pilot)
At a set time and interval it plans a topic, renders, uploads to YouTube and posts the first comment. Topics already covered are skipped.

<img src="docs/screenshots/autopilot.png" alt="Auto-Pilot screen">

</td>
<td width="50%" valign="top">

### 🎨 Templates and voice presets
Choose combinations of voice, subtitle font, subtitle style, art style and BGM. Ships with 8 Korean voices, 13 art styles and 5 fonts.

<img src="docs/screenshots/presets.png" alt="Templates and voices screen">

</td>
</tr>
<tr>
<td colspan="2" valign="top">

### 🔑 AI and engine settings
All API keys are optional. Without keys the app uses a built-in rule-based script and a free image engine; with keys it can use Gemini, OpenAI, ElevenLabs, Pexels, Pixabay and more. GPU encoders (NVENC, QSV) are detected automatically.

<div align="center"><img src="docs/screenshots/settings.png" alt="AI and engine settings screen" width="720"></div>

</td>
</tr>
</table>

---

## ✨ Features

| Area | Details |
|---|---|
| 🧠 **AI script** | Hook script and scene split with a Gemini or OpenAI key; a built-in rule-based script without keys. One sentence becomes one scene, up to 8 scenes. |
| 🩺 **Hook Doctor** | Scores your script locally out of 100 using six checks, including the opening line, pacing, and call to action. Suggests what to improve first. |
| 🗣 **Korean TTS** | Edge-TTS (free) by default, ElevenLabs voices with a key. Edge-TTS installs itself on first use. |
| 🖼 **Scene images and video** | Free image generation (FLUX), Gemini Imagen, DALL·E 3, Fal, Stability, or Pexels/Pixabay stock photos and clips. Korean script lines are turned into English visual keywords first. |
| 💬 **Subtitles and titles** | libass (ASS) styles, word-level karaoke subtitles, keyword highlighting, pop-up animation, top title bar, 3-second hook intro. |
| 🎵 **Music and SFX** | Royalty-free tracks synthesized by the project (`scripts/generate-bgm.js`, `scripts/generate-sfx.js`). Music is ducked automatically under speech (sidechain compression). |
| 🔎 **Project library** | Search titles, scripts and prompts; filter by status (done, in progress, scheduled, published) and by duration (under 30 s, 30–60 s, 60 s+); sort by creation date, title or duration; see the count and total runtime for the current filter; export the visible list to CSV (Excel-ready, UTF-8). |
| ✂️ **Long-form → shorts** | Cut segments of a long video into 9:16 clips, keeping or removing the original audio and mixing BGM. |
| 📦 **Batch creation** | Create many topics at once from a spreadsheet or list, with a selectable number of parallel renders. |
| 🗓 **Scheduling and auto-publish** | Time/interval scheduling, YouTube auto-upload and first comment, publishing calendar, Telegram notifications. |
| 🌏 **Multilingual** | Translate titles and scripts into English, Japanese and Spanish for overseas channels. |
| 🚀 **GPU acceleration** | Detects NVENC, QSV and AMF encoders and falls back to CPU (libx264). |

---

## 🔄 Pipeline

```mermaid
flowchart LR
    A[One topic line] --> B[AI script · scene split]
    B --> C[Korean voice + word timings]
    B --> D[Images / clips per scene]
    C --> E[ASS subtitles]
    D --> F[FFmpeg compose<br/>Ken Burns · transitions]
    E --> F
    G[BGM · SFX<br/>auto ducking] --> F
    F --> H[9:16 MP4 + thumbnail]
    H --> I[YouTube upload · first comment]
```

---

## 🎧 Recorded audio packs

The music and SFX in this repository are synthesized by its own scripts (`scripts/generate-bgm.js`, `scripts/generate-sfx.js`). When a video needs recorded material instead — ambience and UI sound effects, or voice lines in other languages — we publish royalty-free packs that allow commercial use without attribution:

- [Free Game Audio Sample](https://ranker41.gumroad.com/l/game-audio-kit-vol4) — 26 game SFX and 12 Korean voice lines, MP3 + WAV. $0
- [Game Audio Kit Vol. 3](https://ranker41.gumroad.com/l/game-audio-kit-vol3) — 50 ambience and UI SFX, 350 UI voice lines and 84 trailer narration lines in seven languages (968 files). $4.99
- [Game Audio Kit — Complete Bundle](https://ranker41.gumroad.com/l/game-audio-kit-bundle) — Vol. 1 + 2 + 3, 987 sounds in 1,974 files. $6.99 — also as a [Vol. 1–3 bundle on itch.io](https://aiinnovationstudio.itch.io/game-audio-kit-complete-bundle), $6.99 minimum.

These are our own products and each pack ships a license file. The free sample is enough to check whether the audio survives your FFmpeg chain before buying anything.

---

## Install

Download the Windows installer from the [latest release](https://github.com/lsszz2100/kshorts-releases/releases/latest) and run it.

---

## 🛠 Development

**Requirements:** Node.js 20+, Windows 10/11 64-bit. Video rendering uses the bundled `ffmpeg-static`, so no separate FFmpeg install is needed.

```bash
npm install
npm run build   # renderer (Vite) + main process (Electron)
npm start       # run
```

| Command | Description |
|---|---|
| `npm run dev` | Run with the dev server (live UI reload) |
| `node scripts/test-features-runtime.js` | Feature tests (460+ checks) |
| `npx tsc --noEmit` | Type check |

> 💡 Edge-TTS is installed into the user folder on first use. If the PC has no Python, an embedded Python is installed as well.

---

## 📦 Building the installer

```bash
npm run dist:win   # writes the NSIS installer and a .sha256 file to release/
```

`dist:win` always builds the **buyer edition** (`KSHORTS_EDITION=buyer`), which contains no admin-login code.

---

## 🔐 License keys and admin edition

- **Regular login:** the license server checks the key and deducts tokens per video. Server responses are verified with Ed25519 signatures.
- **Not in this repository:** the server address, the server code and the signing private key. The server address is injected at build time from `licenseServer` in `admin.local.json` or the `KSHORTS_LICENSE_SERVER` environment variable. Without it, license login does not work.
- **Admin login:** no verification value lives in the source. It is read at build time from `admin.local.json` (not committed) or the `KSHORTS_ADMIN_FNV` environment variable; without it, admin login is disabled.

```json
// admin.local.json (not committed, listed in .gitignore)
{
  "adminKeyFnv": 0,
  "licenseServer": "https://your-license-server.example"
}
```

---

## 🛡 Data and security

- Projects and settings are stored under `kshorts-data` in the Electron `userData` folder.
- API keys, tokens, secrets and the license key are encrypted with the OS key store (Windows DPAPI via Electron `safeStorage`).
- Packaged builds run with `webSecurity` and `sandbox` enabled.
- Update installers are accepted only from allowed hosts and only when the SHA-256 matches.
- External tools (ffmpeg, ffprobe) are run with argument arrays, never through a shell.

---

## 🗂 Project layout

```
kshorts-app/
├─ electron/          main process (render pipeline, TTS, image engines, license, updates)
│  ├─ main.ts
│  └─ preload.ts
├─ src/               renderer (React + TypeScript + TailwindCSS)
│  ├─ components/     pages and modals
│  ├─ constants/      presets, voices, subtitle styles
│  └─ hooks/
├─ public/
│  ├─ bgm/            royalty-free background music (synthesized)
│  └─ sfx/            sound effects (synthesized)
├─ scripts/           build, test, audio generation and release scripts
└─ docs/screenshots/  README images
```

---

## 🤝 Contributing

- **Found a render bug or a missing preset?** Open an [issue](https://github.com/lsszz2100/kshorts-studio/issues) with the topic, the chosen engines and the log line — reproducible reports get fixed fastest.
- **Pull requests** should keep `node scripts/test-features-runtime.js` green and `npx tsc --noEmit` clean.
- This is a Windows-first desktop app with a Korean UI; suggestions for English UI strings are welcome in issues before large PRs.

---

## 📄 License

[MIT](LICENSE)

---

## ⭐ If this saves you a render

- **Star the repository.** Stars are how other creators find it in GitHub search, and they are the first thing a new visitor checks.
- **Open an issue** when a render fails or a preset misses. The feature suite (`node scripts/test-features-runtime.js`, 460+ checks) runs in seconds, so a fix can be verified the same day.

[![GitHub stars](https://img.shields.io/github/stars/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio) [![GitHub forks](https://img.shields.io/github/forks/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio/forks)

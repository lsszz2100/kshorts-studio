<div align="center">

# 🎬 K-Shorts Studio

**テーマを1行入れると、台本 · 韓国語ナレーション · シーン画像 · 字幕 · BGM まで入った 9:16 ショート動画に**

Windows デスクトップアプリ · Electron + React + TypeScript · FFmpeg / libass

![version](https://img.shields.io/badge/version-1.4.18-2563eb)
![platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0ea5e9)
![electron](https://img.shields.io/badge/Electron-React%20%2B%20Vite-8b5cf6)
![license](https://img.shields.io/badge/license-MIT-22c55e)
[![CI](https://github.com/lsszz2100/kshorts-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/lsszz2100/kshorts-studio/actions/workflows/ci.yml)

[English](README.md) · [한국어](README.ko.md) · [中文](README.zh.md) · **日本語**

<img src="docs/screenshots/dashboard.png" alt="K-Shorts Studio ダッシュボード" width="860">

</div>

> アプリの画面と生成される動画は韓国語です。全文は [English](README.md) と [한국어](README.ko.md) にあります。

---

## ⚡ クイックスタート

1. **インストール** — [最新リリース](https://github.com/lsszz2100/kshorts-releases/releases/latest)から Windows 用インストーラーをダウンロードして実行します。Windows 10/11 64bit 対応で、Python や FFmpeg の別途インストールは不要です。
2. **「新しいショートを作成」タブを開く** — トピックを 1 行入力し(歴史や科学など)、テンプレートとボイスプリセットを選びます。
3. **ワンクリックでレンダリング開始** — 台本の作成、韓国語音声の合成、シーン画像の生成、字幕の焼き込み、BGM の自動ダッキングを行い、9:16 の MP4 とサムネイルを書き出します。
4. **保存または予約** — 完成したファイルを書き出します。Auto-Pilot をオンにすると、決まった時刻にレンダリングと YouTube へのアップロード、最初のコメント投稿まで自動で行います。

API キーはすべて任意です。キーがなくても、ルールベースの台本、Edge-TTS、無料の画像エンジンですぐに動きます。

---

## 📌 目次

- [クイックスタート](#-クイックスタート)
- [サンプル出力](#-サンプル出力)
- [主な機能](#-主な機能)
- [制作の流れ](#-制作の流れ)
- [録音音源パック](#-録音音源パック)
- [インストール](#インストール)
- [開発](#-開発)
- [インストーラーのビルド](#-インストーラーのビルド)
- [ライセンスキーと管理者版](#-ライセンスキーと管理者版)
- [データとセキュリティ](#-データとセキュリティ)
- [フォルダー構成](#-フォルダー構成)
- [ライセンス](#-ライセンス)

---

## 🎞 サンプル出力

API キーなしの**無料エンジンだけで**レンダリングした実際の結果から 3 コマを抜き出しました。台本は「朝の10分が一日を変える。一つ目、水を一杯飲む。二つ目、今日やることを3つ書く。」（韓国語）で、1080×1920 で書き出しました。

<div align="center">
<img src="docs/screenshots/sample-frames.jpg" alt="実際のレンダリング結果の3コマ" width="720">

<sub>上部のタイトルバー · 3秒フック · 1文ごとのシーン画像 · キーワード強調字幕</sub>
</div>

---

## ✨ 主な機能

| 項目 | 内容 |
|---|---|
| 🧠 **AI 台本** | Gemini または OpenAI のキーでフック台本とシーン分割を作成。キーがなければ内蔵のルールベース台本を使用。1文が1シーンになり、最大8シーン。 |
| 🩺 **台本のフック診断（Hook Doctor）** | 冒頭の一文、テンポ、行動の呼びかけなど6項目を端末上でチェックし、100点満点のスコアと優先して改善したい点を表示します。 |
| 🗣 **韓国語音声（TTS）** | 既定は Edge-TTS（無料）、ElevenLabs のキーがあれば感情表現のある音声も使用可能。Edge-TTS は初回利用時に自動でインストールされます。 |
| 🖼 **シーン画像・動画** | 無料画像生成（FLUX）、Gemini Imagen、DALL·E 3、Fal、Stability、Pexels/Pixabay のストック写真・動画から選択。韓国語の台本は英語のビジュアルキーワードに変換して渡します。 |
| 💬 **字幕・タイトル** | libass（ASS）字幕スタイル、単語単位のカラオケ字幕、キーワード強調、ポップアップアニメーション、上部タイトルバー、3秒フック。 |
| 🎵 **BGM・効果音** | 自作スクリプト（`scripts/generate-bgm.js`、`scripts/generate-sfx.js`）で合成したロイヤリティフリー音源。ナレーション区間では BGM の音量が自動で下がります（サイドチェインダッキング）。 |
| 🔎 **プロジェクトライブラリ** | タイトル・台本・プロンプトを検索し、状態（完了・進行中・予約・公開済み）と動画の長さ（30秒未満・30〜60秒・60秒以上）で絞り込みます。作成日・タイトル・長さで並べ替え、現在の件数と合計時間を表示し、表示中の一覧を CSV（Excel 用 UTF-8）で書き出せます。 |
| ✂️ **長尺 → ショート** | 長い動画から区間を選んで 9:16 クリップに切り出し。元の音声の残す・消す、BGM ミックスに対応。 |
| 📦 **一括生成** | Excel やリストから複数のテーマをまとめて制作。同時レンダリング数を選択可能。 |
| 🗓 **予約・自動投稿** | 時刻・周期の予約、YouTube への自動アップロードと最初のコメント、投稿カレンダー、Telegram 通知。 |
| 🌏 **多言語** | タイトルと台本を英語・日本語・スペイン語に翻訳し、海外チャンネル向けの文面を作成。 |
| 🚀 **GPU アクセラレーション** | NVENC・QSV・AMF エンコーダーを自動検出し、なければ CPU（libx264）でレンダリング。 |

---

## 🔄 制作の流れ

```mermaid
flowchart LR
    A[テーマ1行] --> B[AI 台本 · シーン分割]
    B --> C[韓国語音声 + 単語タイミング]
    B --> D[シーンごとの画像 · 動画]
    C --> E[ASS 字幕生成]
    D --> F[FFmpeg 合成<br/>ケンバーンズ · トランジション]
    E --> F
    G[BGM · 効果音<br/>自動ダッキング] --> F
    F --> H[9:16 MP4 + サムネイル]
    H --> I[YouTube アップロード · 最初のコメント]
```

---

## 🎧 録音音源パック

このリポジトリの音楽と効果音は自前のスクリプト（`scripts/generate-bgm.js`、`scripts/generate-sfx.js`）で合成しています。録音された素材が必要なとき — ナレーションの下に敷く長めのアンビエンス、UI クリック音、他言語の音声 — のために、出典表示なしで商用利用できるパックを自ら制作・販売しています。

- [Game Audio Kit Vol. 3](https://ranker41.gumroad.com/l/game-audio-kit-vol3) — アンビエンス・メニュー音楽 21 曲（60〜180秒、うち20曲はループ編集）、UI・ワールド効果音 50 種、7言語の UI 音声 350 本とナレーション 84 本。$5.99
- [Game Audio Kit — 統合バンドル](https://ranker41.gumroad.com/l/game-audio-kit-bundle) — Vol. 1 + 2 + 3、1,400 ファイル以上。$12
- [Vol. 1〜4 統合バンドル（itch.io）](https://aiinnovationstudio.itch.io/game-audio-kit-complete-bundle) — 4 パック全体を1回で（1.27 GB）、最低 $12.99 で追加金額も選択可能。ページでデモを試聴できます。
- [無料ローファイサンプル](https://ranker41.gumroad.com/l/free-lofi-bgm-sample) — 「2AM Desk」1曲、フル版とシームレスループ。$0

いずれも自社制作で、各パックにライセンスファイルが付属します。無料曲1つで FFmpeg の合成経路に問題がないかを先に確認できます。

---

## インストール

[最新リリース](https://github.com/lsszz2100/kshorts-releases/releases/latest) から Windows インストーラーをダウンロードして実行します。

---

## 🛠 開発

**必要なもの:** Node.js 20 以上、Windows 10/11 64 ビット。動画合成は `ffmpeg-static` に同梱されるため、別途 FFmpeg をインストールする必要はありません。

```bash
npm install
npm run build   # 画面（Vite）+ メインプロセス（Electron）をビルド
npm start       # 実行
```

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発サーバーで実行（画面の変更を即時反映） |
| `node scripts/test-features-runtime.js` | 機能テスト（493 項目） |
| `npx tsc --noEmit` | 型チェック |

> 💡 Edge-TTS は初回利用時にユーザーフォルダーへ自動インストールされます。PC に Python がない場合は組み込み Python も一緒にインストールします。

---

## 📦 インストーラーのビルド

```bash
npm run dist:win   # release/ に NSIS インストーラーと .sha256 を生成
```

`dist:win` は常に**購入者版**（`KSHORTS_EDITION=buyer`）でビルドします。購入者版には管理者ログインのコードは入りません。

---

## 🔐 ライセンスキーと管理者版

- **通常ログイン:** ライセンスサーバーがキーを確認し、制作のたびにトークンを差し引きます。サーバーの応答は Ed25519 署名で検証します。
- **このリポジトリに含まれないもの:** サーバーアドレス、サーバーコード、署名用の秘密鍵。サーバーアドレスはビルド時に `admin.local.json` の `licenseServer` または環境変数 `KSHORTS_LICENSE_SERVER` から注入します。値がなければライセンスログインは動作しません。
- **管理者ログイン:** ソースに検証値を持ちません。ビルド時にコミットしない `admin.local.json` または環境変数 `KSHORTS_ADMIN_FNV` から読み、値がなければ管理者ログインは無効になります。

```json
// admin.local.json（コミットしない・.gitignore に登録済み）
{
  "adminKeyFnv": 0,
  "licenseServer": "https://your-license-server.example"
}
```

---

## 🛡 データとセキュリティ

- プロジェクトと設定は Electron の `userData` フォルダー配下の `kshorts-data` に保存されます。
- API キー、トークン、シークレット、ライセンスキーは OS の安全な保管場所（Windows DPAPI、Electron `safeStorage`）で暗号化して保存します。
- パッケージ版は `webSecurity` と `sandbox` を有効にしたまま実行します。
- 更新インストーラーは許可されたホストから取得し、SHA-256 が一致したときにのみ適用します。
- 外部ツール（ffmpeg、ffprobe）はシェルを介さず引数配列で実行します。

---

## 🗂 フォルダー構成

```
kshorts-app/
├─ electron/          メインプロセス（レンダリングパイプライン、TTS、画像エンジン、ライセンス、更新）
│  ├─ main.ts
│  └─ preload.ts
├─ src/               画面（React + TypeScript + TailwindCSS）
│  ├─ components/     ページとモーダル
│  ├─ constants/      プリセット、音声、字幕スタイル
│  └─ hooks/
├─ public/
│  ├─ bgm/            ロイヤリティフリー BGM（自作合成）
│  └─ sfx/            効果音（自作合成）
├─ scripts/           ビルド・テスト・音源生成・リリース用スクリプト
└─ docs/screenshots/  README 用画像
```

---

## 📄 ライセンス

[MIT](LICENSE)

---

## ⭐ 役に立ったら

- **Star** をお願いします。GitHub 検索で他のクリエイターがこのリポジトリを見つける最大の助けになります。
- レンダリングが失敗したりプリセットがずれたりしたら **Issue** で知らせてください。機能テスト（`node scripts/test-features-runtime.js`、462 項目）が数秒で回るので、同じ日のうちに確認して直せます。

[![GitHub stars](https://img.shields.io/github/stars/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio) [![GitHub forks](https://img.shields.io/github/forks/lsszz2100/kshorts-studio?style=social)](https://github.com/lsszz2100/kshorts-studio/forks)

# live-transcribe

リアルタイム文字起こしアプリ。

## 構成

| 役割 | 技術 |
|------|------|
| フロントエンド | Next.js / React |
| STT (音声→テキスト) | whisper.cpp (外部サーバー) |
| 音声変換 | ffmpeg |

## セットアップ

### 1. 依存関係

```bash
pnpm install
brew install ffmpeg
```

### 2. 環境変数

`.env.example` をコピーして設定する。

```bash
cp .env.example .env
```

```env
WHISPER_URL=http://localhost:8080   # whisper.cpp サーバーの URL
```

### 3. whisper.cpp をセットアップ

**live-transcribe とは別のディレクトリ**に置く。

```bash
# ~/WorkDir/ など並列のディレクトリに
git clone https://github.com/ggerganov/whisper.cpp
cd whisper.cpp

# ビルド（Metal 加速 on macOS）
cmake -B build -DGGML_METAL=ON
cmake --build build -j

# モデルをダウンロード（base 推奨）
bash models/download-ggml-model.sh base
```

モデルの選択肢：`tiny`（最速）→ `base` → `small`（高精度）

### 4. アプリを起動

```bash
pnpm dev
```

`pnpm dev` で Next.js と whisper.cpp サーバーを同時起動する。http://localhost:3000 を開く。

whisper.cpp の場所・モデル・ポートを変えたい場合は環境変数で上書き（既定値は `$HOME/WorkDir/whisper.cpp` / `models/ggml-base.bin` / `8080`）：

```bash
WHISPER_DIR=/path/to/whisper.cpp WHISPER_MODEL=models/ggml-small.bin pnpm dev
```

個別に起動したい場合は `pnpm dev:next` / `pnpm dev:whisper` も使える。

## 使い方

| 操作 | 動作 |
|------|------|
| マイクボタン / スペースキー | 録音開始・停止 |
| 連続ボタン | 無音検出で自動停止し、続けて録音を再開する |
| 待機時間スライダー | 連続モードで無音と判定するまでの時間 |
| バブルをクリック | テキストを編集 |
| 履歴をコピーボタン | 文字起こしをクリップボードにコピー |

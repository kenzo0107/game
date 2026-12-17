# サッカー作戦盤

縦長フィールドのサッカー作戦盤 Web アプリ。アーケードではクイズだけを遊べる形で公開している。

**Demo**: https://kenzo0107.github.io/game/soccer-tactics-board/

単体リポジトリ `kenzo0107/soccer-tactics-board` から移した。今後はこのディレクトリが正で、Android 版の変更もここへ移植する。

## 2 つの遊び方

| 形 | 起動 | 内容 |
|---|---|---|
| クイズだけ（既定・アーケード版） | `npm run dev` | 起動するとクイズ一覧が開き、選ぶとすぐ出題する。終わると一覧に戻る |
| 編集機能あり | `npm run dev:editor` | 選手の配置・ステップ保存・アニメーション・保存/JSON/GIF 書き出しも使える |

ビルド時に `VITE_QUIZ_ONLY=false` を付けると編集機能ありになる。

## 機能

- **レッスン「サッカーのきそちしき」**: スペイン流ポジショナルプレーのコンセプト 17 本を小学生向けに言い換えた教材（参考資料との対応は `docs/lesson-sources.md`）
- **クイズ**: 盤面をタップして場所を答える問題と、動きを指でなぞって答える問題。カウントダウン、ハート、制限時間とタイムボーナス、コンボ、星 3 段階の評価とレッスンごとのハイスコア
- **BGM・効果音**: WebAudio で合成。コンボが続くほど楽器が増える。右上のスピーカーボタンで消音
- **3D 表示**: 右上の「3D」ボタンでスタジアム風の 3D 表示に切り替え。3D のままクイズにも答えられる
- **編集機能**（編集機能ありのときだけ）: 選手・ボール・マーカー・吹き出しの配置、ドラッグ&ドロップ、回転、ステップ保存と再生、プリセット、ブラウザ保存、JSON 入出力、GIF 書き出し

## 開発

```bash
npm install
npm run dev          # クイズだけ
npm run dev:editor   # 編集機能あり
npm run typecheck    # 型チェック
npm test             # クイズの点数計算などのテスト
```

アーケードへの公開は、リポジトリ直下の `build.sh` が `vite build` を実行して行う。

## 構成

```
soccer-tactics-board/
├─ index.html
├─ vite.config.ts
├─ docs/
│  ├─ lesson-sources.md        # レッスン ⇔ 参考資料の対応表
│  └─ 3d-model-attribution.md  # 3D モデルのライセンス表記
├─ public/
│  ├─ models/*.glb             # 3D 表示の選手・ボールモデル
│  ├─ presets/*.json           # プリセット（lesson-*.json はクイズ付き）
│  └─ sounds/                  # クイズ正解時の効果音
└─ src/
   ├─ main.ts                  # アプリ初期化・UI イベント・クイズ画面
   ├─ quiz.ts                  # クイズの判定・進行・点数・記録
   ├─ board3d/                 # 3D 表示（three.js）
   │  └─ addons.ts             # three の addons 読み込み（build.sh の共有 three から外すため別ファイル）
   └─ …                        # 描画・操作・アニメーション・GIF など
```

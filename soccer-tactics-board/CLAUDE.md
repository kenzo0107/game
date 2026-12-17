# サッカー作戦盤（game/soccer-tactics-board）

## 前提

- 返答・報告は日本語で行う。
- Web 版サッカー作戦盤の正はこのディレクトリ。単体リポジトリ `kenzo0107/soccer-tactics-board` は更新しない（2026-12-17 に一本化）。
- Android 版 `~/ghq/github.com/kenzo0107/soccer-tactics-board-android` の機能を後追いで移植する関係。新機能を頼まれたら、まず Android 版に同じ機能があるか確認し、データ・文言・挙動をそちらに合わせる。

## Android 版との同期

- レッスン JSON（`public/presets/lesson-*.json`）・正解効果音（`public/sounds/quiz-correct.wav`）・`docs/lesson-sources.md` は Android 版が正。こちらで直さず、Android 側を直してコピーする。
- 盤面の論理座標は両者とも 320x510（FIELD_Y=16, FIELD_HEIGHT=460）で同一。Android の `assets/presets/*.json` はそのまま `public/presets/` にコピーできる。
- Android 側の読みどころ: `data/Models.kt`（クイズの判定）、`state/BoardViewModel.kt`（クイズ進行）、`ui/LessonQuizPanel.kt`（文言・UI）、`res/values-ja/strings.xml`。

## アーケードで公開するための決まり

- 既定は「クイズだけ」。編集機能ありは `npm run dev:editor`、またはビルド時に `VITE_QUIZ_ONLY=false`。編集用の要素は HTML から消さず、`.quiz-only` クラスで隠す（各処理が要素の存在を前提にしているため）。
- three の addons（`three/addons/...`）の読み込みは `src/board3d/addons.ts` だけに書く。リポジトリ直下の `build.sh` は three 本体を読むファイルを共有 three の材料にし、そこにサブパス読み込みがあるとビルドが失敗する。コメントに `from 'three'` という文字列を書いても同じく引っかかる。
- この作戦盤は three を共有版に任せず同梱する（`vite.config.ts` で external にしない）。GLTFLoader などが共有版に無い three の内部 API を使うため。
- 公開 URL: https://kenzo0107.github.io/game/soccer-tactics-board/（`/game/` は kenzo0107/game の GitHub Pages が配信する。ブログ側 kenzo0107.github.io に置いても公開されない）

## 検証

```bash
npm run typecheck
npm test
cd .. && mise exec node@22 -- ./build.sh   # アーケード全体のビルド（CI と同じ Node 22）
```

## push

- `origin`（HTTPS）は仕事用アカウントで 403 になるため、`git push git@github.com-private:kenzo0107/game.git main` で push する。
- main への push で GitHub Actions（`.github/workflows/deploy.yml`）が `build.sh` を実行して Pages にデプロイする。push 後は `gh run list -R kenzo0107/game` で成否を確認する。

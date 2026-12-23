#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

OUT_DIR="site"

GAMES=(
  "lake-runner|vite|SHINOBI|3D アスレチック|A・B の 2つの ボタンで、よるの みずうみに そびえる てっこつの とりでに いどめ！まるたの おか・まわる ほねばしら・さかながれの すいそう・とびうつり バー… さいごは てっとうを のぼりきれ。"
  "neji-watari|static|ネジまるの からくり わたり|アスレチック アクション|ぜんまいが きれる まえに ゴールの ベルへ！はぐるま・ふりこ・じしゃくレール… よるの おもちゃこうぼうを ジャンプで わたりきろう。"
  "dokkoi-souko|static|どっこい そうこ|パズル|にもつを おして ぜんぶ ★の うえへ！ おすことは できても ひっぱれない。かどに つめたら おしまい…？ 18 ステージの はこおし パズル。"
  "judge-flick|vite|フリック ジャッジ|サッカー 判断|この場面、どうする？ まわりを見て、フリックで パス・ドリブル・シュート。いい判断を つないで ゴールを めざせ！"
  "awa-kero|static|あわあわケロ|アクション|しゃぼんだまで てきを とじこめて、さわって パチン！くっついた あわを まとめて わって こうとくてんを ねらおう。"
  "eigo-nazotoki|static|えいごで なぞとき|えいかいわ アドベンチャー|しまや まちの ひとたちに えいごで はなしかけて、たからさがしや はんにんさがしに ちょうせん！🎤 で こえに だすと ⭐ が もらえるよ。"
  "mahjong|static|麻雀せんせい|テーブル|せんせいが となりで ずっと おしえてくれる 麻雀。どの牌を切ると 手がどう進むか、どれが危ないかが ひとめで わかるよ。"
  "gyugyu-bus|static|ぎゅうぎゅうバス|パズル|バスを タップして のりばへ だそう。ぐるぐる あるく おきゃくさんが おなじ いろの バスに のって、まんいんに なったら しゅっぱつ！"
  "block-drop|static|ブロックおとし|パズル|おちてくる ブロックを まわして ならべよう。よこ 1れつ そろうと きえるよ。つみあがる まえに どんどん けそう！"
  "slime-pop|static|スライムポップ|パズル|ふたつ くっついた スライムを おとして、おなじ いろを 4つ つなげよう。ポン！と きえて れんさを ねらえ！"
  "hoshi-kuttsuke|static|ほしくっつけ|パズル|おなじ ほしを ぶつけると くっついて おおきく なるよ。ほしくずから はじめて、めざせ たいよう！"
  "sora-ace|static|そらのエース|よこスクロール シューティング|ふたばの ひこうきで てきの きちへ！ちゅうがえりで たまを よけ、ばくだんを おとして、さいごは かっそうろに ちゃくりく。"
  "mogura-hori|static|もぐらの たからほり|アクション|つちを ほって ほうせきを あつめよう。いわの したを ほって ドスン！てきを まとめて つぶせば 大とくてん。"
  "chuta-meiro|static|ちゅうたの チーズめいろ|アクション|ねこを よけながら めいろの チーズを ぜんぶ たべよう。はっぱを たべると ねこが ぐっすり ねちゃうよ！"
  "hoshi-block|static|ほしぞら ブロックくずし|アクション|ながれぼしを はねかえして ブロックを ぜんぶ こわそう。バーの はしに あてて ねらいうち！"
  "hanabi-tanken|static|ポンの はなび たんけん|アクション パズル|はなびで はこを こわして おばけを やっつけよう。かくれた とびらを みつけたら つぎの へやへ！"
  "mamore-kichi|static|まもれ！ ひみつきち|アクション シューティング|おもちゃの せんしゃで ひみつきちを まもろう。かべを うまく つかって てきを むかえうて！"
  "nemuri-no-tou|static|ねむりの とう|RPG|あさを たべてしまった まおうを たおしに いこう。むらで したくして、レベルを あげて、とうの てっぺんへ！"
  "basket-shoot|static|バスケ シュート|スポーツ|スワイプでシュート！60 秒でなんてん とれるか挑戦。3P ラインの外からは 3 てん。"
  "marubatsu|static|まるばつゲーム|テーブル|3つならべたら勝ち！CPU の強さを選ぶか、ふたりで対戦しよう。"
  "reversi|static|リバーシ|テーブル|はさんで うらがえして じぶんの色を ふやそう。かどを とれば つよいよ！CPU とも ふたりでも あそべる。"
  "yonmoku|static|四目ならべ|テーブル|コインを おとして、たて・よこ・ななめに 4つ ならべたら 勝ち！CPU とも ふたりでも あそべる。"
  "hoshi-shogi|static|ほしの しょうぎ|テーブル|たいようを まもって すすめ！4×5 マスの ちいさな うちゅうで、とった こまを つかって たたかう ミニ将棋。"
  "babanuki|static|ババぬき|テーブル|ねこ・いぬ・うさぎと トランプしょうぶ。さいごまで ババを もっていたら まけ！"
  "shinkei|static|しんけいすいじゃく|テーブル|おなじ 数字の カードを みつけよう。ばしょを おぼえて、CPU より たくさん とれるかな？"
  "ice|static|ギリギリ こおりすべり|タイミング|ゲージを みて すべりだし、1かいだけの ブレーキで こおりの はしっこ ギリギリに ピタッ！つよく おすほど ボーナス。"
  "bowling|vite|ボーリング|3D スポーツ|100 ピンをなぎ倒せ！ストライクをねらって高スコアを目指そう。"
  "penalty-kick|static|サッカー PK|スポーツ|スワイプで上下左右の6コースへ蹴り分け。キーパーを破ってゴールを決めろ！"
  "pilot|vite|パイロット|3D フライト|操縦桿を握って大空へ。リングをくぐって滑走路に着陸しよう！スカイダイビングやロケットベルトもある全7ステージ。"
  "nawabari|tsc|ナワバリバトル|対戦アクション|インクを塗って陣地を広げろ。最後に多く塗ったほうが勝ち！"
  "soccer-throw-in|static|サッカー スローイン|3D スポーツ|長押しでパワー、上下スライドで角度。指を離してどこまで投げられるか挑戦！"
  "jump-runner|static|ジャンプランナー|ランアクション|カゲノオウにうばわれた「いろのタネ」をとりもどせ！タップでジャンプ、下スワイプでスライディング。"
)

TOOLS_DIR="tools"

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"
cp -r thumbnails "$OUT_DIR/thumbnails"
cp "$TOOLS_DIR/icon.svg" "$OUT_DIR/icon.svg"

(cd "$TOOLS_DIR" && npm ci)
ESBUILD="$PWD/$TOOLS_DIR/node_modules/.bin/esbuild"
THREE_VERSION=$(node -p "require('./$TOOLS_DIR/node_modules/three/package.json').version")

THREE_IMPORT_PATTERN="from ?[\"']three[\"']"
declare -A three_games=()
three_sources=()
source_list=$(mktemp)
trap 'rm -f "$source_list"' EXIT
for entry in "${GAMES[@]}"; do
  name=${entry%%|*}
  find "$name" \( -path "$name/node_modules" -o -path "$name/dist" \) -prune -o -type f \
    \( -name '*.ts' -o -name '*.tsx' -o -name '*.mts' -o -name '*.js' -o -name '*.jsx' -o -name '*.mjs' \) -print0 >"$source_list"
  while IFS= read -r -d '' file; do
    found=0
    grep -qE "$THREE_IMPORT_PATTERN" "$file" || found=$?
    case $found in
      0) three_sources+=("$file"); three_games[$name]=1 ;;
      1) ;;
      *) echo "$file を読めなかった" >&2; exit 1 ;;
    esac
  done <"$source_list"
done
(( ${#three_sources[@]} > 0 )) || { echo "three を使うゲームが見つからない" >&2; exit 1; }
node "$TOOLS_DIR/build-three.mjs" "$OUT_DIR/vendor/three.js" "${three_sources[@]}"
# 共有版はビルドごとに含む名前が変わるため、HTTP キャッシュに残った旧版と新しいゲームが組み合わさらないよう名前を変える
three_hash=$(node -e "process.stdout.write(require('crypto').createHash('sha256').update(require('fs').readFileSync(process.argv[1])).digest('hex').slice(0, 10))" "$OUT_DIR/vendor/three.js")
mv "$OUT_DIR/vendor/three.js" "$OUT_DIR/vendor/three.$three_hash.js"
SHARED_THREE_URL="../vendor/three.$three_hash.js"

check_three_version() {
  local actual=$1 where=$2
  [[ $actual == "$THREE_VERSION" ]] || { echo "$where: three $actual が共有版 $THREE_VERSION と一致しない" >&2; exit 1; }
}

use_shared_three() {
  local html=$1
  if grep -q '<script type="importmap">' "$html"; then
    URL=$SHARED_THREE_URL perl -pi -e 's#"three":\s*"[^"]*"#"three": "$ENV{URL}"#' "$html"
  else
    URL=$SHARED_THREE_URL perl -0pi -e 's#<head>#<head>\n  <script type="importmap">{ "imports": { "three": "$ENV{URL}" } }</script>#' "$html"
  fi
  grep -q "\"three\": \"$SHARED_THREE_URL\"" "$html" || { echo "$html: import map を設定できなかった" >&2; exit 1; }
}

minify_assets() {
  find "$1" -maxdepth 1 -type f \( -name '*.js' -o -name '*.css' \) -print0 |
    while IFS= read -r -d '' file; do
      "$ESBUILD" "$file" --minify --charset=utf8 --log-level=warning --allow-overwrite --outfile="$file"
    done
}

cp -r shared "$OUT_DIR/shared"
minify_assets "$OUT_DIR/shared"

links=""
stage=0
for entry in "${GAMES[@]}"; do
  IFS='|' read -r name type title genre desc <<<"$entry"
  echo "==> $name ($type)"
  dest="$OUT_DIR/$name"

  case "$type" in
    vite)
      # npm run build の tsc は未使用変数などでも失敗するため、公開用には型チェックを挟まない
      # minify は設定に terser を指定していても未インストールなことがあるため、Vite 8 に同梱される oxc に固定する
      (cd "$name" && npm ci && ARCADE_SHARED_THREE=1 npx vite build --base=./ --minify oxc --outDir "../$dest" --emptyOutDir)
      ;;
    tsc)
      (cd "$name" && npm ci && npm run build)
      mkdir -p "$dest"
      cp "$name/index.html" "$name"/*.js "$dest/"
      minify_assets "$dest"
      ;;
    static)
      mkdir -p "$dest"
      cp "$name"/*.html "$dest/"
      find "$name" -maxdepth 1 \( -name '*.js' -o -name '*.css' \) -exec cp {} "$dest/" \;
      if [[ -d "$name/art" ]]; then
        rsync -a --include='*/' --include='*.png' --include='*.webp' --exclude='*' "$name/art/" "$dest/art/"
      fi
      minify_assets "$dest"
      ;;
    *)
      echo "unknown type: $type" >&2
      exit 1
      ;;
  esac

  [[ -f "$dest/index.html" ]] || { echo "missing $dest/index.html" >&2; exit 1; }
  # 依存の書き方ではなく出力に three の import が残っているかで判定し、import map の入れ忘れを防ぐ
  if grep -rqE --include='*.js' "$THREE_IMPORT_PATTERN" "$dest"; then
    [[ -n ${three_games[$name]:-} ]] || { echo "$name: 出力は three を読むが、共有版を作るときに参照元が見つからなかった" >&2; exit 1; }
    if [[ -f "$name/node_modules/three/package.json" ]]; then
      check_three_version "$(node -p "require('./$name/node_modules/three/package.json').version")" "$name"
    fi
    if grep -q 'three@' "$dest/index.html"; then
      check_three_version "$(grep -oE 'three@[0-9.]+' "$dest/index.html" | head -1 | cut -d@ -f2)" "$name/index.html"
    fi
    use_shared_three "$dest/index.html"
  fi
  # トップを経由せずゲームのページを直接開いた場合でもオフライン対応が有効になるよう、各ページで登録する
  perl -0pi -e 's#</head>#  <link rel="manifest" href="../manifest.webmanifest" />\n</head>#' "$dest/index.html"
  perl -0pi -e "s#</body>#  <script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' });</script>\n</body>#" "$dest/index.html"
  grep -q "serviceWorker" "$dest/index.html" || { echo "$dest/index.html: Service Worker を登録できなかった" >&2; exit 1; }
  [[ -f "thumbnails/$name.svg" ]] || { echo "missing thumbnails/$name.svg" >&2; exit 1; }
  stage=$((stage + 1))
  stage_label=$(printf '%02d' "$stage")
  links+="      <a class=\"card\" href=\"./$name/\">
        <div class=\"thumb\">
          <span class=\"stage\">STAGE $stage_label</span>
          <img src=\"./thumbnails/$name.svg\" alt=\"\" loading=\"lazy\" />
        </div>
        <div class=\"body\">
          <span class=\"genre\">$genre</span>
          <h2>$title</h2>
        </div>
      </a>"$'\n'
done

BUILD_VERSION=$(git rev-parse --short HEAD)
BUILD_DATE=$(TZ=Asia/Tokyo git log -1 --format=%cd --date=format-local:'%Y-%m-%d %H:%M')

cat >"$OUT_DIR/index.html" <<EOF
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>GAME ARCADE</title>
    <meta name="theme-color" content="#07051a" />
    <link rel="manifest" href="./manifest.webmanifest" />
    <link rel="icon" href="./icon.svg" type="image/svg+xml" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=DotGothic16&family=Press+Start+2P&display=swap" rel="stylesheet" />
    <style>
      :root {
        --bg: #07051a;
        --panel: #15103a;
        --edge: #3a2f86;
        --text: #f4f1ff;
        --muted: #a9a2d6;
        --pink: #ff3ea5;
        --cyan: #29e7ff;
        --yellow: #ffd23f;
        --px: 4px;
      }
      * { box-sizing: border-box; }
      /* ブラウザ標準の引っ張って更新と自前の処理が二重に動かないよう、標準の挙動を止める */
      html, body { overscroll-behavior-y: none; }
      html { background: var(--bg); }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: "DotGothic16", system-ui, sans-serif;
        color: var(--text);
        background:
          radial-gradient(900px 500px at 15% -10%, rgba(255, 62, 165, 0.28), transparent 60%),
          radial-gradient(900px 500px at 100% 0%, rgba(41, 231, 255, 0.22), transparent 60%),
          var(--bg);
        overflow-x: hidden;
      }
      #stars { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -2; image-rendering: pixelated; }
      body::before {
        content: "";
        position: fixed;
        inset: auto -50% -40% -50%;
        height: 60vh;
        background:
          linear-gradient(transparent 0 calc(100% - 2px), rgba(255, 62, 165, 0.5) 0) 0 0 / 100% 48px,
          linear-gradient(90deg, transparent 0 calc(100% - 2px), rgba(41, 231, 255, 0.4) 0) 0 0 / 48px 100%;
        transform: perspective(400px) rotateX(62deg);
        mask-image: linear-gradient(to top, #000 10%, transparent 90%);
        animation: grid 2.4s linear infinite;
        pointer-events: none;
        z-index: -1;
      }
      @keyframes grid { to { background-position: 0 48px, 0 0; } }
      body::after {
        content: "";
        position: fixed;
        inset: 0;
        background:
          repeating-linear-gradient(rgba(0, 0, 0, 0.22) 0 1px, transparent 1px 3px),
          radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.55));
        pointer-events: none;
        z-index: 100;
      }

      .hud {
        position: sticky;
        top: 0;
        z-index: 10;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 16px;
        font-family: "Press Start 2P", monospace;
        font-size: 0.65rem;
        background: rgba(7, 5, 26, 0.85);
        border-bottom: var(--px) solid var(--edge);
        backdrop-filter: blur(6px);
      }
      .hud .label { color: var(--pink); margin-right: 8px; }
      .hud .value { color: var(--yellow); }
      .hud button {
        font: inherit;
        color: var(--cyan);
        background: none;
        border: 2px solid currentColor;
        padding: 6px 10px;
        cursor: pointer;
      }
      .hud button[aria-pressed="false"] { color: var(--muted); }

      .wrap { max-width: 1120px; margin: 0 auto; padding: 0 16px 80px; }
      header { text-align: center; padding: 64px 0 48px; }
      h1 {
        margin: 0 0 28px;
        font-family: "Press Start 2P", monospace;
        font-size: clamp(1.7rem, 8vw, 4.4rem);
        line-height: 1.25;
        color: var(--yellow);
        text-shadow: 4px 4px 0 var(--pink), 8px 8px 0 #000;
        animation: float 2s steps(4) infinite alternate;
      }
      @keyframes float { to { transform: translateY(-8px); } }
      .insert {
        font-family: "Press Start 2P", monospace;
        font-size: 0.8rem;
        letter-spacing: 0.2em;
        color: var(--cyan);
        background: none;
        border: 0;
        padding: 8px;
        cursor: pointer;
        animation: blink 1s steps(2) infinite;
      }
      .insert.has-credit { color: var(--yellow); }
      @keyframes blink { 50% { opacity: 0; } }
      .lead { margin: 16px 0 0; color: var(--muted); font-size: 1.05rem; }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(190px, 100%), 1fr));
        gap: 24px 18px;
      }
      .card {
        --edge-color: var(--edge);
        position: relative;
        display: flex;
        flex-direction: column;
        margin: var(--px);
        background: var(--panel);
        color: inherit;
        text-decoration: none;
        box-shadow:
          0 calc(var(--px) * -1) 0 0 var(--edge-color),
          0 var(--px) 0 0 var(--edge-color),
          calc(var(--px) * -1) 0 0 0 var(--edge-color),
          var(--px) 0 0 0 var(--edge-color),
          calc(var(--px) * 3) calc(var(--px) * 3) 0 0 #000;
        transition: transform 0.12s steps(2);
      }
      .card:hover, .card:focus-visible {
        --edge-color: var(--accent);
        transform: translate(calc(var(--px) * -1), calc(var(--px) * -1));
        outline: none;
      }
      .card:nth-child(6n+1) { --accent: #4fa3ff; --g1: #1e3c8a; --g2: #4fa3ff; }
      .card:nth-child(6n+2) { --accent: #ff3ea5; --g1: #7a1fa2; --g2: #ff3ea5; }
      .card:nth-child(6n+3) { --accent: #ffb02e; --g1: #b33a00; --g2: #ffb02e; }
      .card:nth-child(6n+4) { --accent: #3ee08f; --g1: #0b6b3a; --g2: #3ee08f; }
      .card:nth-child(6n+5) { --accent: #29e7ff; --g1: #005f7a; --g2: #29e7ff; }
      .card:nth-child(6n+6) { --accent: #c084fc; --g1: #4c1d95; --g2: #c084fc; }
      .thumb {
        position: relative;
        display: grid;
        place-items: center;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        background: linear-gradient(135deg, var(--g1), var(--g2));
        border-bottom: var(--px) solid #000;
      }
      .stage {
        position: absolute;
        z-index: 1;
        top: 10px;
        left: 10px;
        padding: 6px 8px;
        font-family: "Press Start 2P", monospace;
        font-size: 0.55rem;
        color: #fff;
        background: rgba(0, 0, 0, 0.55);
      }
      .thumb img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: transform 0.3s steps(3);
      }
      .card:hover .thumb img, .card:focus-visible .thumb img { transform: scale(1.08); }
      .thumb::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(rgba(0, 0, 0, 0.16) 50%, transparent 0) 0 0 / 100% 4px;
        pointer-events: none;
      }
      .body { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px 14px; flex: 1; }
      .genre {
        align-self: flex-start;
        padding: 3px 8px;
        font-size: 0.7rem;
        color: #000;
        background: var(--accent);
      }
      h2 { position: relative; margin: 2px 0 0; font-weight: 400; font-size: 1.15rem; word-break: keep-all; overflow-wrap: anywhere; }
      /* 行内に置くと見えないあいだも幅をとってタイトルを折り返させるため、余白側に浮かせる */
      h2::before { content: "▶"; position: absolute; right: 100%; top: 0.35em; margin-right: 2px; font-size: 0.6em; color: var(--accent); visibility: hidden; }
      .card:hover h2::before, .card:focus-visible h2::before {
        visibility: visible;
        animation: blink 0.6s steps(2) infinite;
      }
      .card:active { transform: translate(var(--px), var(--px)); }
      footer {
        margin-top: 64px;
        text-align: center;
        font-family: "Press Start 2P", monospace;
        font-size: 0.6rem;
        line-height: 2;
        color: var(--muted);
        letter-spacing: 0.15em;
      }
      .keys { color: var(--cyan); }
      .pull {
        position: fixed;
        top: 0;
        left: 50%;
        z-index: 20;
        padding: 10px 14px;
        font-size: 0.95rem;
        white-space: nowrap;
        color: var(--yellow);
        background: var(--panel);
        box-shadow: 0 0 0 var(--px) var(--edge), calc(var(--px) * 2) calc(var(--px) * 2) 0 var(--px) #000;
        transform: translate(-50%, -150%);
        pointer-events: none;
      }
      .pull.back { transition: transform 0.2s ease-out; }
      .pull.offline { color: var(--pink); }
      @media (hover: none) { .keys, h2::before { display: none; } }
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after { animation: none !important; transition: none !important; }
      }
    </style>
  </head>
  <body>
    <canvas id="stars" aria-hidden="true"></canvas>
    <div class="pull" id="pull" aria-live="polite"></div>
    <div class="hud">
      <div><span class="label">1P</span><span class="label">CREDIT</span><span class="value" id="credit">00</span></div>
      <button type="button" id="sound" aria-pressed="true">♪ ON</button>
    </div>
    <div class="wrap">
      <header>
        <h1>GAME<br />ARCADE</h1>
        <button type="button" class="insert" id="insert">INSERT COIN</button>
        <p class="lead">― SELECT YOUR GAME ―</p>
      </header>
      <main class="grid" id="games">
$links      </main>
      <footer>
        <div class="keys">← ↑ → ↓ SELECT · ENTER START</div>
        <div>${#GAMES[@]} GAMES · © GAME ARCADE</div>
        <div>VER $BUILD_VERSION · $BUILD_DATE</div>
      </footer>
    </div>
    <script>
      (function () {
        var audio = null;
        var soundOn = true;
        try { soundOn = localStorage.getItem("arcadeSound") !== "off"; } catch (e) {}

        function beep(notes, type) {
          if (!soundOn) return;
          try {
            audio = audio || new (window.AudioContext || window.webkitAudioContext)();
            if (audio.state === "suspended") audio.resume();
            var t = audio.currentTime;
            notes.forEach(function (n) {
              var osc = audio.createOscillator();
              var gain = audio.createGain();
              osc.type = type || "square";
              osc.frequency.value = n[0];
              gain.gain.setValueAtTime(0.06, t + n[1]);
              gain.gain.exponentialRampToValueAtTime(0.001, t + n[1] + n[2]);
              osc.connect(gain).connect(audio.destination);
              osc.start(t + n[1]);
              osc.stop(t + n[1] + n[2]);
            });
          } catch (e) {}
        }
        var sfx = {
          move: function () { beep([[880, 0, 0.05]]); },
          coin: function () { beep([[988, 0, 0.08], [1319, 0.08, 0.3]]); },
          start: function () { beep([[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.25]]); },
        };

        var soundButton = document.getElementById("sound");
        function renderSound() {
          soundButton.setAttribute("aria-pressed", String(soundOn));
          soundButton.textContent = soundOn ? "♪ ON" : "♪ OFF";
        }
        renderSound();
        soundButton.addEventListener("click", function () {
          soundOn = !soundOn;
          try { localStorage.setItem("arcadeSound", soundOn ? "on" : "off"); } catch (e) {}
          renderSound();
          sfx.move();
        });

        var credit = 0;
        var creditEl = document.getElementById("credit");
        var insert = document.getElementById("insert");
        insert.addEventListener("click", function () {
          credit = Math.min(credit + 1, 99);
          creditEl.textContent = String(credit).padStart(2, "0");
          insert.textContent = "PRESS START";
          insert.classList.add("has-credit");
          sfx.coin();
        });

        var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
        var grid = document.getElementById("games");
        cards.forEach(function (card) {
          card.addEventListener("mouseenter", sfx.move);
          card.addEventListener("focus", sfx.move);
          card.addEventListener("click", function (e) {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            sfx.start();
            setTimeout(function () { location.href = card.href; }, soundOn ? 450 : 0);
          });
        });

        document.addEventListener("keydown", function (e) {
          var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: "up", ArrowDown: "down" }[e.key];
          if (!step) return;
          e.preventDefault();
          var cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
          var current = cards.indexOf(document.activeElement);
          var next;
          if (current < 0) next = 0;
          else if (step === "up") next = current - cols;
          else if (step === "down") next = current + cols;
          else next = current + step;
          if (next >= 0 && next < cards.length) {
            cards[next].focus();
            cards[next].scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
        });

        var canvas = document.getElementById("stars");
        var ctx = canvas.getContext("2d");
        var stars = [];
        function resize() {
          canvas.width = Math.ceil(innerWidth / 3);
          canvas.height = Math.ceil(innerHeight / 3);
          stars = [];
          var count = Math.round(canvas.width * canvas.height / 180);
          for (var i = 0; i < count; i++) {
            stars.push({ x: Math.random() * canvas.width | 0, y: Math.random() * canvas.height | 0, p: Math.random() * 6.28, s: 0.5 + Math.random() * 2 });
          }
        }
        var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        function draw(time) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          stars.forEach(function (s) {
            var a = still ? 0.7 : 0.35 + 0.65 * Math.abs(Math.sin(s.p + time / 1000 * s.s));
            ctx.fillStyle = "rgba(255, 255, 255, " + a.toFixed(2) + ")";
            ctx.fillRect(s.x, s.y, 1, 1);
          });
          if (!still) requestAnimationFrame(draw);
        }
        resize();
        addEventListener("resize", function () { resize(); if (still) draw(0); });
        requestAnimationFrame(draw);

        var pull = document.getElementById("pull");
        var PULL_TRIGGER = 70;
        var PULL_MAX = 120;
        var pullStartY = null;
        var pullDistance = 0;
        var refreshing = false;

        function placePull(offset) {
          pull.style.transform = "translate(-50%, calc(-150% + " + offset + "px))";
        }
        function hidePull() {
          pull.classList.add("back");
          placePull(0);
        }
        // navigator.onLine は回線につながっていなくても true になることがあるため、Service Worker の更新確認が通信できるかで判定する
        function checkOnline() {
          if (!navigator.onLine) return Promise.reject();
          if (!("serviceWorker" in navigator)) return Promise.resolve();
          return navigator.serviceWorker.getRegistration().then(function (reg) { return reg && reg.update(); });
        }
        function refresh() {
          refreshing = true;
          pull.classList.add("back");
          placePull(PULL_TRIGGER);
          pull.textContent = "こうしんちゅう…";
          checkOnline().then(function () {
            location.reload();
          }, function () {
            pull.textContent = "オフラインなので こうしん できません";
            pull.classList.add("offline");
            setTimeout(function () { hidePull(); refreshing = false; }, 1500);
          });
        }

        document.addEventListener("touchstart", function (e) {
          if (refreshing || scrollY > 0 || e.touches.length !== 1) return;
          pullStartY = e.touches[0].clientY;
          pullDistance = 0;
          pull.classList.remove("back", "offline");
        }, { passive: true });
        document.addEventListener("touchmove", function (e) {
          if (pullStartY === null) return;
          var dy = e.touches[0].clientY - pullStartY;
          if (dy <= 0 || scrollY > 0) {
            pullStartY = null;
            hidePull();
            return;
          }
          e.preventDefault();
          pullDistance = Math.min(dy * 0.5, PULL_MAX);
          pull.textContent = pullDistance >= PULL_TRIGGER ? "↑ はなして こうしん" : "↓ ひっぱって こうしん";
          placePull(pullDistance);
        }, { passive: false });
        document.addEventListener("touchend", function () {
          if (pullStartY === null) return;
          pullStartY = null;
          if (pullDistance >= PULL_TRIGGER) refresh();
          else hidePull();
        });
        document.addEventListener("touchcancel", function () {
          pullStartY = null;
          hidePull();
        });
      })();
    </script>
    <script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');</script>
  </body>
</html>
EOF
cat >"$OUT_DIR/manifest.webmanifest" <<'EOF'
{
  "name": "GAME ARCADE",
  "short_name": "ARCADE",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#07051a",
  "theme_color": "#07051a",
  "icons": [{ "src": "icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any" }]
}
EOF
touch "$OUT_DIR/.nojekyll"
node "$TOOLS_DIR/build-sw.mjs" "$OUT_DIR"
echo "==> built ${#GAMES[@]} games into $OUT_DIR/"

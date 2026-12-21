import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));

export function repeatStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'rp-1',
      caption: '中の 味方（IH）の 前に 相手の MF が いて、パスの 通り道を ふさいでいる',
      holder: 'h4',
      positions: at({ h4: [-8, -22], h6: [-1, -15], h8: [-16, -6], h9: [0, 6], a9: [2, -20], a8: [-12, -10], a6: [6, -8] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中の 味方' }, h8: { name: 'IH', role: 'まん中と サイドの あいだの 味方' } },
      options: [
        { kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'rp-2' }, note: 'となりの 味方へ。ここから パスを くり返して 相手を 動かそう' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: 'MF が 通り道に いた。まだ 相手は 動いていない' },
      ],
    },
    {
      id: 'rp-2',
      caption: '相手の MF が ボールに つられて、少し 中へ 寄ってきた',
      holder: 'h6',
      positions: at({ h4: [-8, -22], h6: [-1, -15], h8: [-16, -6], h9: [0, 6], a9: [1, -18], a8: [-9, -10], a6: [5, -9] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'next', beat: 'rp-3' }, note: 'もう一度 戻す パスリピート！ ボールが 行ったり 来たり するたびに、MF は もっと 中へ 引き出される' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: 'MF は まだ IH の 近くに いた。もう 1本 くり返そう' },
      ],
    },
    {
      id: 'rp-3',
      caption: 'MF が ボールを 取りに 中まで 出てきた！ その うしろは？',
      holder: 'h4',
      positions: at({ h4: [-8, -22], h6: [-1, -15], h8: [-16, -6], h9: [0, 6], a9: [-2, -20], a8: [-5, -12], a6: [5, -9] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'rp-4' }, note: 'パスリピートで MF を 中へ 動かして、あいた IH へ！ 相手を 動かしてから 前へ' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'rp-2' }, note: 'くり返しすぎた。相手が 動いた しゅん間を 使おう' },
      ],
    },
    {
      id: 'rp-4',
      caption: 'IH が 前を 向いた！ いちばん 前の FW へ',
      holder: 'h8',
      positions: at({ h4: [-8, -20], h6: [-1, -12], h8: [-15, -4], h9: [-2, 8], a9: [-4, -18], a8: [-7, -9], a6: [4, -6] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'clear' }, note: 'リピートで 時間を 作り、相手を 動かし、あいた 場所から 前へ 進んだ！' }],
    },
  ];
  return {
    id: 'repeat',
    title: 'パスを くり返して 動かす',
    theme: 'パスリピートで 相手を 引き出す',
    tip: 'ふさがれていても あわてない。となりの 味方と パスを 何度か くり返すと、相手は ボールに つられて 寄ってくる。相手が 動いたら、その うしろが あく。そこへ 出そう。',
    mission: { goal: 'IH から FW へ とどけろ！', key: 'くり返して、相手が 動いたら 前へ' },
    book: [
      { pages: '48-49', title: 'パスリピートの 概念', text: 'パスを くり返すと 時間が 生まれ、相手が 反応して 動く。相手を いる 場所から 動かすと、スペースと フリーの 味方が 生まれる。' },
      { pages: '28-29', title: 'それぞれの「GIVER」の 役割', text: '動いて 相手を 連れ出す「動員役」、フリーな 味方との パスで 相手を 誘い出す「誘発役」。ボールに さわらなくても 味方を 助けられる。' },
    ],
    players: roster(['h4', 'h6', 'h8', 'h9'], ['a9', 'a8', 'a6']),
    start: 'rp-1',
    beats: byId(beats),
  };
}

export function passAndGoStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'pg-1',
      caption: 'CB が ボールを 持った。外の SB は フリー',
      holder: 'h4',
      positions: at({ h4: [-8, -30], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [0, -24], a11: [-16, -19], a8: [-4, -11] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中の 味方' }, h2: { name: 'SB', role: 'サイドの 味方' } },
      options: [{ kind: 'pass', to: 'h2', grade: 'good', result: { type: 'next', beat: 'pg-2' }, note: 'SB へ。相手の ウイングが SB へ 寄せに 出た' }],
    },
    {
      id: 'pg-2',
      caption: 'SB に 相手の ウイングが 寄せてきた。光る CB は どこで 助ける？',
      holder: 'h2',
      mover: 'h4',
      positions: at({ h4: [-8, -30], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [-2, -27], a11: [-20, -20], a8: [-5, -11] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h4', spot: { x: -15, y: -16 }, grade: 'cool', result: { type: 'next', beat: 'pg-3' }, note: 'パス＆ゴー！ 寄せてきた ウイングの うしろ（前）へ 走って 高さを 取った。CB の 前進は 相手の びっくり' },
        { kind: 'support', to: 'h4', spot: { x: -12, y: -34 }, grade: 'good', result: { type: 'next', beat: 'pg-2b' }, note: 'うしろに 下がって 深さを 取った。安全に 戻せるけど、前には 進めていない' },
      ],
    },
    {
      id: 'pg-2b',
      caption: 'うしろの CB へ 戻した。反対の CB は フリー',
      holder: 'h4',
      positions: at({ h4: [-12, -34], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [-4, -27], a11: [-19, -24], a8: [-5, -11] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'good', result: { type: 'clear' }, note: '深さを 使って 反対へ 運び直した。次は 前へ 走る パス＆ゴーも ためそう' }],
    },
    {
      id: 'pg-3',
      caption: 'CB が ウイングの うしろへ 走りこんだ！',
      holder: 'h2',
      positions: at({ h4: [-15, -16], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [-4, -26], a11: [-24, -18.8], a8: [-6, -10] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'next', beat: 'pg-4' }, note: '壁パスの ように 返した！ ウイングは 2人を 同時に 見られない' }],
    },
    {
      id: 'pg-4',
      caption: 'CB が 前を 向いて 内側で 受けた。MF が 寄せてくる',
      holder: 'h4',
      positions: at({ h4: [-15, -15], h5: [8, -30], h2: [-24, -20], h8: [-4, -4], a9: [-4, -25], a11: [-23, -17.5], a8: [-11, -6] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: 'CB → SB → CB → 中へ。うしろの 選手が 前へ 出て、もう 1人 多く なった！' }],
    },
  ];
  return {
    id: 'pass-and-go',
    title: 'CB の パス＆ゴー',
    theme: 'SB に 出したら、CB も 動く',
    tip: 'CB は SB へ 出して 終わりじゃない。うしろに 下がって 深さを 取れば 安全に やり直せる。寄せてきた 相手の うしろへ 走れば、壁パスで 前へ 出られる。',
    mission: { goal: 'CB が 前へ 出て 中へ つなげ！', key: '出したら、走る' },
    book: [
      { pages: '58-59', title: 'CB が SB に 与える ふたつの サポート', text: '① うしろの 深さ：SB に 出した あと 下がり、戻す コースを 作る。② 高さの 確保：寄せた 相手の 背中（前）へ 走る パス＆ゴー。' },
    ],
    players: roster(['h4', 'h5', 'h2', 'h8'], ['a9', 'a11', 'a8']),
    start: 'pg-1',
    beats: byId(beats),
  };
}

export function newLineStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'nl-1',
      caption: 'CB 2人に 相手の FW が 2人。光る ボランチ（VO）は どこへ 動く？',
      holder: 'h4',
      mover: 'h6',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [0, -20], h2: [-22, -16], h8: [-8, -8], a9: [-5, -25], a10: [5, -25], a8: [1, -17] }),
      tags: { h6: { name: 'VO', role: 'ボランチ：まん中で 守りと 攻めを つなぐ 味方' }, h4: { name: 'CB', role: 'うしろの まん中の 味方' }, h5: { name: 'CB', role: 'うしろの まん中の 味方' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: -13, y: -30 }, grade: 'cool', result: { type: 'next', beat: 'nl-2' }, note: 'CB の 横まで 下りて、3人の 新しい ラインを 作った！ 相手の FW 2人では 3人を 見られない' },
        { kind: 'support', to: 'h6', spot: { x: 1, y: -21 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'まん中に 残ると、うしろの MF に ぴったり つかれていた' },
      ],
    },
    {
      id: 'nl-2',
      caption: '3人の ラインが できた。下りた VO は フリー！',
      holder: 'h4',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [-13, -30], h2: [-22, -16], h8: [-8, -8], a9: [-5, -25], a10: [4, -26], a8: [-2, -16] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'nl-3' }, note: '新しい ラインの VO へ。相手の FW が 迷いながら 寄せてくる' }],
    },
    {
      id: 'nl-3',
      caption: '相手の FW が VO へ 出てきた！ その 背中に あいた 場所は？',
      holder: 'h6',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [-13, -30], h2: [-22, -16], h8: [-8, -14], a9: [-9, -28], a10: [3, -27], a8: [-1, -15] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: '寄せてきた FW の 背中へ！ 新しい ラインで 相手を 誘い出し、うしろの スペースを 使った' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 'nl-2' }, note: '戻した。FW の 背中が あいていた' },
      ],
    },
  ];
  return {
    id: 'new-line',
    title: '新しい ラインを 作る',
    theme: '下りて 3人で 並ぶ',
    tip: 'うしろが 2対2 だと 前へ 運べない。まん中の ボランチ（VO）が CB の 横まで 下りれば、3対2。相手の FW が 寄せてきたら、その 背中が あく。',
    mission: { goal: '寄せてきた FW の 背中へ！', key: 'うしろへ 下りて、ひとり 増やす' },
    book: [
      { pages: '62-63', title: '「新ライン」の 形成', text: 'MF が 高さを 落として CB と 新しい ラインを 作る。相手が プレスに 出てきたら、その 背中に スペースが できる。下りるときは うしろ歩きで、まわりを 見ながら。' },
    ],
    players: roster(['h4', 'h5', 'h6', 'h2', 'h8'], ['a9', 'a10', 'a8']),
    start: 'nl-1',
    beats: byId(beats),
  };
}

export function shortComboStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'sc-1',
      caption: '反対の ウイングが 外から 寄せてくる。光る CB は どこで 受ける？',
      holder: 'h4',
      mover: 'h5',
      positions: at({ h4: [-5, -30], h5: [8, -30], h6: [0, -18], h8: [4, -12], a9: [-4, -24], a11: [13, -24], a8: [-3, -13], a6: [9, -12] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中の 味方' }, h5: { name: 'CB', role: 'うしろの まん中の 味方' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h5', spot: { x: 2, y: -32 }, grade: 'cool', result: { type: 'next', beat: 'sc-2' }, note: 'ボールの 味方へ 近づいて きょりを 縮めた！ 寄せる 相手の 走る きょりが 長く なる' },
        { kind: 'support', to: 'h5', spot: { x: 11, y: -31 }, grade: 'risky', result: { type: 'lost', by: 'a11', how: 'pressed' }, note: '外に 開くと、寄せてきた ウイングに すぐ つかまった' },
      ],
    },
    {
      id: 'sc-2',
      caption: 'CB どうしが 近づいた。となりへ',
      holder: 'h4',
      positions: at({ h4: [-5, -30], h5: [2, -32], h6: [0, -18], h8: [4, -12], a9: [-4, -25], a11: [11, -26], a8: [-3, -13], a6: [8, -12] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'good', result: { type: 'next', beat: 'sc-3' }, note: '短い パス。相手の ウイングは まだ 遠い' }],
    },
    {
      id: 'sc-3',
      caption: '相手が 寄せきる 前に、2本目！ MF の 間に フリーマンが いる',
      holder: 'h5',
      positions: at({ h4: [-5, -30], h5: [2, -32], h6: [-4, -19], h8: [3, -14], a9: [-3, -27], a11: [8, -28], a8: [-4, -14], a6: [9, -13] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: '短い 2本で 相手の 間の フリーマンへ！ きょりを 縮めると、相手の プレスが 間に合わない' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 'sc-2' }, note: '戻した。相手が 寄せきる 前に 前へ 出せた' },
      ],
    },
  ];
  return {
    id: 'short-combo',
    title: '近づいて 2本で 前へ',
    theme: '短い きょりの コンビネーション',
    tip: '外から 強く 寄せてくる 相手には、わざと 味方に 近づこう。きょりが 短いと パスは すぐ 届き、相手が 寄せる きょりは 長く なる。2本目で 相手の 間の フリーマンへ。',
    mission: { goal: '相手の 間の フリーマンへ！', key: '開かずに、近づく' },
    book: [
      { pages: '64-65', title: '前進するための「短距離」コンビネーション', text: 'CB どうし、ボランチどうしが きょりを 縮めると、相手の プレスに 出る きょりが 広がる。受け手の 遠い ほうの 足へ 出し、2本目で フリーマンを 使う。' },
    ],
    players: roster(['h4', 'h5', 'h6', 'h8'], ['a9', 'a11', 'a8', 'a6']),
    start: 'sc-1',
    beats: byId(beats),
  };
}

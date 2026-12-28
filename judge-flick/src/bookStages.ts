import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));

export function repeatStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'rp-1',
      caption: '前への 道が ふさがれている',
      holder: 'h4',
      positions: at({ h4: [-8, -22], h6: [-1, -15], h8: [-16, -6], h9: [0, 6], a4: [-0.7, 2], a9: [2, -20], a8: [-12, -10], a6: [6, -8] }),
      options: [
        { kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'rp-2' }, note: 'となりの 味方へ。ここから パスを くり返して 相手を 動かそう' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '相手が 通り道に いた。まだ 相手は 動いていない' },
      ],
    },
    {
      id: 'rp-2',
      caption: '少し 中へ 寄ってきた',
      holder: 'h6',
      positions: at({ h4: [-8, -22], h6: [-1, -15], h8: [-16, -6], h9: [0, 6], a4: [-0.7, 2], a9: [1, -18], a8: [-9, -10], a6: [5, -9] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'next', beat: 'rp-3' }, note: 'もう一度 戻す パスリピート！ ボールが 行ったり 来たり するたびに、相手は もっと 中へ 引き出される' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '相手は まだ 味方の 近くに いた。もう 1本 くり返そう' },
      ],
    },
    {
      id: 'rp-3',
      caption: '中まで 出てきた！ その うしろは？',
      holder: 'h4',
      positions: at({ h4: [-8, -22], h6: [-1, -15], h8: [-16, -6], h9: [0, 6], a4: [-0.7, 2], a9: [-2, -20], a8: [-5, -12], a6: [5, -9] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'rp-4' }, note: 'パスリピートで 相手を 中へ 動かして、あいた 味方へ！ 相手を 動かしてから 前へ' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'rp-2' }, note: 'くり返しすぎた。相手が 動いた しゅん間を 使おう' },
      ],
    },
    {
      id: 'rp-4',
      caption: '前を 向いた！ いちばん 前の 味方が あいた',
      holder: 'h8',
      positions: at({ h4: [-8, -20], h6: [-1, -12], h8: [-15, -4], h9: [-4, 7], a4: [-0.3, 2.5], a9: [-4, -18], a8: [-7, -9], a6: [4, -6] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'clear' }, note: 'リピートで 時間を 作り、相手を 動かし、あいた 場所から 前へ 進んだ！' }],
    },
  ];
  return {
    id: 'repeat',
    title: 'パスを くり返して 動かす',
    theme: 'パスリピートで 相手を 引き出す',
    tip: 'ふさがれていても あわてない。となりの 味方と パスを 何度か くり返すと、相手は ボールに つられて 寄ってくる。相手が 動いたら、その うしろが あく。そこへ 出そう。',
    mission: { goal: 'いちばん 前の 味方へ とどけろ！', key: 'くり返して、相手が 動いたら 前へ' },
    book: [
      { pages: '48-49', title: 'パスリピートの 概念', text: 'パスを くり返すと 時間が 生まれ、相手が 反応して 動く。相手を いる 場所から 動かすと、スペースと フリーの 味方が 生まれる。' },
      { pages: '28-29', title: 'それぞれの「GIVER」の 役割', text: '動いて 相手を 連れ出す「動員役」、フリーな 味方との パスで 相手を 誘い出す「誘発役」。ボールに さわらなくても 味方を 助けられる。' },
    ],
    players: roster(['h4', 'h6', 'h8', 'h9'], ['a4', 'a9', 'a8', 'a6']),
    start: 'rp-1',
    beats: byId(beats),
  };
}

export function passAndGoStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'pg-1',
      caption: '外の SB が フリー',
      holder: 'h4',
      positions: at({ h4: [-8, -30], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [0, -24], a11: [-16, -19], a8: [-4, -11] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h2: { name: 'SB', role: 'サイド' } },
      options: [{ kind: 'pass', to: 'h2', grade: 'good', result: { type: 'next', beat: 'pg-2' }, note: 'SB へ。相手の ウイングが SB へ 寄せに 出た' }],
    },
    {
      id: 'pg-2',
      caption: 'SB が 寄せられた。CB は どこで 助ける？',
      holder: 'h2',
      mover: 'h4',
      positions: at({ h4: [-8, -30], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [-2, -27], a11: [-20, -20], a8: [-5, -11] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h4', spot: { x: -15.5, y: -19.5 }, grade: 'cool', result: { type: 'next', beat: 'pg-3' }, note: 'パス＆ゴー！ 寄せてきた ウイングの うしろ（前）へ 走って 高さを 取った。CB の 前進は 相手の びっくり' },
        { kind: 'support', to: 'h4', spot: { x: -12, y: -34 }, grade: 'good', result: { type: 'next', beat: 'pg-2b' }, note: 'うしろに 下がって 深さを 取った。安全に 戻せるけど、前には 進めていない' },
      ],
    },
    {
      id: 'pg-2b',
      caption: 'うしろへ 戻した。反対の CB は フリー',
      holder: 'h4',
      positions: at({ h4: [-12, -34], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [-4, -27], a11: [-19, -24], a8: [-5, -11] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'good', result: { type: 'clear' }, note: '深さを 使って 反対へ 運び直した。次は 前へ 走る パス＆ゴーも ためそう' }],
    },
    {
      id: 'pg-3',
      caption: 'CB が 走っている！ どこへ 返す？',
      holder: 'h2',
      positions: at({ h4: [-15.5, -19.5], h5: [8, -30], h2: [-24, -22], h8: [-6, -6], a9: [-4, -26], a11: [-24, -18.8], a8: [-6, -10] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h4', space: { x: -15, y: -13 }, grade: 'cool', result: { type: 'next', beat: 'pg-4' }, note: '走る 先の スペースへ、壁パスの ように 返した！ ウイングは 2人を 同時に 見られない' }],
    },
    {
      id: 'pg-4',
      caption: '内側で 前を 向いた。MF が 寄せてくる',
      holder: 'h4',
      positions: at({ h4: [-15, -13], h5: [8, -30], h2: [-24, -20], h8: [-4, -4], a9: [-4, -25], a11: [-23, -17.5], a8: [-11, -6] }),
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
      caption: 'うしろは 2対2。ボランチは どこへ？',
      holder: 'h4',
      mover: 'h6',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [0, -20], h2: [-22, -16], h8: [-8, -8], a9: [-5, -25], a10: [5, -25], a8: [1, -17] }),
      tags: { h6: { name: 'ボランチ', role: 'まん中で 守りと 攻めを つなぐ' }, h4: { name: 'CB', role: 'うしろの まん中' }, h5: { name: 'CB', role: 'うしろの まん中' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: -13, y: -30 }, grade: 'cool', result: { type: 'next', beat: 'nl-2' }, note: 'CB の 横まで 下りて、3人の 新しい ラインを 作った！ 相手の FW 2人では 3人を 見られない' },
        { kind: 'support', to: 'h6', spot: { x: 1, y: -21 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'まん中に 残ると、うしろの MF に ぴったり つかれていた' },
      ],
    },
    {
      id: 'nl-2',
      caption: '3人に なった。ボランチは フリー！',
      holder: 'h4',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [-13, -30], h2: [-22, -16], h8: [-8, -8], a9: [-5, -25], a10: [4, -26], a8: [-2, -16] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'nl-3' }, note: '新しい ラインの ボランチ へ。相手の FW が 迷いながら 寄せてくる' }],
    },
    {
      id: 'nl-3',
      caption: 'FW が 出てきた！ その 背中は？',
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
    tip: 'うしろが 2対2 だと 前へ 運べない。まん中の ボランチが CB の 横まで 下りれば、3対2。相手の FW が 寄せてきたら、その 背中が あく。',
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
      caption: '外から 寄せてくる。CB は どこで 受ける？',
      holder: 'h4',
      mover: 'h5',
      positions: at({ h4: [-5, -30], h5: [8, -30], h6: [0, -18], h8: [4, -12], a9: [-4, -24], a11: [13, -24], a8: [-3, -13], a6: [9, -12] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h5: { name: 'CB', role: 'うしろの まん中' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h5', spot: { x: 2, y: -32 }, grade: 'cool', result: { type: 'next', beat: 'sc-2' }, note: 'ボールの 味方へ 近づいて きょりを 縮めた！ 寄せる 相手の 走る きょりが 長く なる' },
        { kind: 'support', to: 'h5', spot: { x: 11, y: -31 }, grade: 'risky', result: { type: 'lost', by: 'a11', how: 'pressed' }, note: '外に 開くと、寄せてきた ウイングに すぐ つかまった' },
      ],
    },
    {
      id: 'sc-2',
      caption: '近づいた。となりへ',
      holder: 'h4',
      positions: at({ h4: [-5, -30], h5: [2, -32], h6: [0, -18], h8: [4, -12], a9: [-4, -25], a11: [11, -26], a8: [-3, -13], a6: [8, -12] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'good', result: { type: 'next', beat: 'sc-3' }, note: '短い パス。相手の ウイングは まだ 遠い' }],
    },
    {
      id: 'sc-3',
      caption: '寄せきる 前に 2本目！ MF の 間へ',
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

export function outsideBlockStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ob-1',
      caption: '守りが かたい。MF は どこへ？',
      holder: 'h2',
      mover: 'h8',
      positions: at({ h2: [-16, 10], h8: [-10, 22], h11: [-30, 31], h9: [0, 34], a2: [-25, 29], a4: [-8, 32], a6: [-8, 18], a8: [1, 20] }),
      tags: { h2: { name: 'SB', role: 'いまは 内側に いる' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' }, h11: { name: 'WG', role: 'ウイング：サイドの いちばん 前で 幅を 取る' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -22, y: 22 }, grade: 'cool', result: { type: 'next', beat: 'ob-2' }, note: '守りの ブロックの 外へ 出た！ SB・MF・WG で 3つの 高さが できた' },
        { kind: 'support', to: 'h8', spot: { x: -9, y: 24 }, grade: 'risky', result: { type: 'lost', by: 'a6', how: 'pressed' }, note: 'ライン間に とどまると、相手の MF と CB に はさまれた' },
      ],
    },
    {
      id: 'ob-2',
      caption: 'SB は 出られない！',
      holder: 'h2',
      positions: at({ h2: [-16, 10], h8: [-22, 22], h11: [-30, 31], h9: [0, 34], a2: [-26, 28], a4: [-8, 32], a6: [-9, 18], a8: [0, 20] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'ob-3' }, note: 'ブロックの 外で フリーの MF へ。相手の SB は 2人の 間で 迷っている' }],
    },
    {
      id: 'ob-3',
      caption: '前を 向いた。SB が 出てきた',
      holder: 'h8',
      positions: at({ h2: [-16, 12], h8: [-22, 22], h11: [-30, 32], h9: [0, 34], a2: [-21, 27], a4: [-8, 32], a6: [-11, 19], a8: [-1, 21] }),
      turnsTo: { x: 0, y: 1 },
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'clear' }, note: 'SB が 出たら、その 外の ウイングが フリー！ 3つの 高さで 相手の SB を こわした' }],
    },
  ];
  return {
    id: 'outside-block',
    title: 'ブロックの 外へ',
    theme: '外で 3つの 高さを 作る',
    tip: 'ライン間が せまくて 受けられない ときは、守りの ブロックの 外へ 出よう。ボールの 味方・自分・大外の ウイングが ちがう 高さに 並ぶと、相手の SB は だれに 出るか 迷う。',
    mission: { goal: '大外の ウイングへ とどけろ！', key: 'せまい 中より、ブロックの 外' },
    book: [
      { pages: '80-81', title: '守備ブロックの 外で 3つの 高さを 生み出す', text: 'ライン間で 受けられない ときは ブロックの 外へ。ボールの 味方と 大外の 固定役の 間で 3つの 高さを 作ると、相手の SB は 外へ 出られない。' },
    ],
    players: roster(['h2', 'h8', 'h11', 'h9'], ['a2', 'a4', 'a6', 'a8']),
    start: 'ob-1',
    beats: byId(beats),
  };
}

export function dribblerStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'db-1',
      caption: 'ウイングが 1対1。前は あいている',
      holder: 'h7',
      positions: at({ h7: [24, 30], h8: [12, 24], h9: [4, 38], a3: [21, 34], a6: [6, 28], a5: [6, 40], a4: [-2, 40], gk: [0, 51] }),
      tags: { h7: { name: 'WG', role: 'ウイング：サイドの いちばん 前' } },
      options: [
        { kind: 'dribble', dir: { x: 0.15, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'db-2' }, note: '深い 位置まで 運んだ！ 相手は ゴールを 守ろうと 下がり、目が ボールに 集まる' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'ゴール前の FW には CB が ついていた' },
      ],
    },
    {
      id: 'db-2',
      caption: '深くまで 来た！ みんな 下がった',
      holder: 'h7',
      positions: at({ h7: [25, 45], h8: [12, 37], h9: [3, 45], a3: [25, 41.5], a6: [7, 31], a5: [5, 47], a4: [-2, 46], gk: [3, 49.5] }),
      curves: { h7: { x: 29, y: 37 } },
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'db-3' }, note: 'ななめ うしろへ マイナスの パス！ 下がった 相手の 前に あいた 場所' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'ゴール前の FW は CB に はさまれていた' },
      ],
    },
    {
      id: 'db-3',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h7: [25, 46], h8: [12, 38], h9: [3, 45], a3: [23, 43], a6: [9, 33], a5: [6, 46.5], a4: [-2, 46], gk: [4, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '運ぶ ドリブルで 相手を 下げ、あいた 場所へ マイナス。ドリブルは 味方の ための 武器' }],
    },
  ];
  return {
    id: 'dribbler',
    title: 'ドリブラーの 武器',
    theme: '運んで 下げて、マイナス',
    tip: 'ドリブルが 得意な 選手は、相手の 目を 集める 力が ある。ぬくことだけ 考えず、深くまで 運んで 相手を 下げよう。下がった 相手の 前に、マイナスの パスの 場所が あく。',
    mission: { goal: '運んで、マイナスで ゴール！', key: '相手を 下げてから、ななめ うしろへ' },
    book: [
      { pages: '102-103', title: '「ドリブラータイプ」が 理解すべき 3つの コンセプト', text: '① 運ぶ ドリブルで 深くまで 行き、下がった 相手の 前へ マイナスの パス。② ウイング＋オーバーラップで 2対1。③ ゴール前の キックフェイントで 相手を 中に 集め、脇を 使う。' },
    ],
    players: roster(['h7', 'h8', 'h9'], ['a3', 'a6', 'a5', 'a4', 'gk'], 'gk'),
    start: 'db-1',
    beats: byId(beats),
  };
}

export function roleChangeStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'rc-1',
      caption: 'ボールが 来なかった！ MF は どうする？',
      holder: 'h7',
      mover: 'h8',
      positions: at({ h7: [26, 34], h8: [17, 45], h9: [2, 43], a3: [22, 38], a6: [10, 34], a5: [13, 45], a4: [1, 46], gk: [2, 50] }),
      tags: { h7: { name: 'WG', role: 'ウイング：大外で 幅を 取る' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: 28, y: 43 }, grade: 'cool', result: { type: 'next', beat: 'rc-2' }, note: '止まらずに 外へ ふくらんだ！ ウイングと 役わりを 入れかえる（ロールチェンジ）' },
        { kind: 'support', to: 'h8', spot: { x: 16, y: 46 }, grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: '「来なかった…」と 止まると、CB に つかまれた まま' },
      ],
    },
    {
      id: 'rc-2',
      caption: 'MF が 外へ 出た。つぎは 中へ 運ぶ',
      holder: 'h7',
      positions: at({ h7: [26, 34], h8: [28, 43], h9: [2, 43], a3: [23, 38], a6: [10, 34], a5: [12, 44], a4: [1, 46], gk: [3, 50] }),
      timeLimit: 3.5,
      options: [{ kind: 'dribble', dir: { x: -1, y: 0.1 }, grade: 'cool', result: { type: 'next', beat: 'rc-3' }, note: '中へ 運んで 相手を 中へ 集めた。外の MF から 相手が はなれる' }],
    },
    {
      id: 'rc-3',
      caption: '中へ 寄った！ 外は？',
      holder: 'h7',
      positions: at({ h7: [17, 35], h8: [27, 43], h9: [2, 43], a3: [16, 38.5], a6: [12, 36], a5: [10, 43], a4: [1, 46], gk: [3, 50] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'rc-4' }, note: '外で フリーの MF へ！ 入れかわった 2人に、相手は ついていけない' }],
    },
    {
      id: 'rc-4',
      caption: '深くまで 来た。ウイングが 走りこむ',
      holder: 'h8',
      positions: at({ h7: [10, 39], h8: [27, 44], h9: [-1, 45], a3: [19, 37], a6: [12, 34], a5: [7, 45], a4: [-2, 46.5], gk: [5, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'rc-5' }, note: '走りこんだ ウイングへ マイナス！ 2人とも 止まらなかったから 生まれた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'ゴール前の FW には CB が ついていた' },
      ],
    },
    {
      id: 'rc-5',
      caption: 'フリー！ 決めよう',
      holder: 'h7',
      positions: at({ h7: [10, 40], h8: [27, 45], h9: [-1, 45], a3: [20, 39], a6: [12, 35], a5: [7, 45.5], a4: [-2, 46.5], gk: [5, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'ボールが 来なくても 止まらない。役わりを 入れかえて、相手の 守りを ずらした' }],
    },
  ];
  return {
    id: 'role-change',
    title: '止まらずに 入れかわる',
    theme: 'ロールチェンジ',
    tip: '裏へ 走って ボールが 来なくても、止まっては いけない。外へ ふくらめば、ウイングと 役わりを 入れかえられる。ウイングは 中へ 運び、パスの あとも 止まらず 走りこもう。',
    mission: { goal: '入れかわって ゴール！', key: '来なかったら、外へ ふくらむ' },
    book: [
      { pages: '124-125', title: '「ロールチェンジ」の 理解', text: '裏へ 抜けて ボールが 来なかったら、止まらずに 外へ ふくらむ。ウイングは 中へ 持ち出して 相手を 中に 集め、外で フリーに なった 味方へ。パスの あとも 中へ 走り続ける。' },
    ],
    players: roster(['h7', 'h8', 'h9'], ['a3', 'a6', 'a5', 'a4', 'gk'], 'gk'),
    start: 'rc-1',
    beats: byId(beats),
  };
}

export function crossStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'cr-1',
      caption: 'ウイングが ゴールラインへ 走る',
      holder: 'h8',
      positions: at({ h8: [-18, 26], h11: [-29, 34], h9: [0, 42], h7: [12, 38], a2: [-24, 38], a6: [-10, 30], a4: [-2, 45], a5: [6, 45], gk: [0, 51] }),
      tags: { h8: { name: 'MF', role: 'うしろから 2番目の 幅に いる' }, h11: { name: 'WG', role: 'いちばん 外の 幅（最終幅）に いる' } },
      options: [{ kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'cr-2' }, note: 'ゴールラインの 深い 位置（アシストゾーン）へ！ いちばん ゴールが 生まれやすい 場所' }],
    },
    {
      id: 'cr-2',
      caption: 'アシストゾーン！ ニア・ファー・マイナス、どこ？',
      holder: 'h11',
      positions: at({ h8: [-12, 37], h11: [-18, 46], h9: [-6, 45], h7: [7, 44], a2: [-22, 42], a6: [-8, 33], a4: [-5, 47], a5: [3, 47.5], gk: [-3, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'cr-3' }, note: 'うしろから 走りこんだ MF へ マイナス！ ゴールへ 戻る DF は 守りにくい' },
        { kind: 'pass', to: 'h7', grade: 'good', result: { type: 'next', beat: 'cr-3b' }, note: 'ファーへ 走りこんだ 反対の ウイングへ。ニアの FW と かぶらずに 入れた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'ニアの FW には CB が ついていた' },
      ],
    },
    {
      id: 'cr-3',
      caption: 'マイナスだ！ 決めよう',
      holder: 'h8',
      positions: at({ h8: [-12, 38], h11: [-18, 47], h9: [-6, 46], h7: [7, 45], a2: [-21, 43], a6: [-9, 34], a4: [-5, 47.5], a5: [3, 48], gk: [-4, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '深い 位置から マイナス。ニア・ファー・マイナスに 分かれて 入ったから 生まれた' }],
    },
    {
      id: 'cr-3b',
      caption: 'ファーだ！ 決めよう',
      holder: 'h7',
      positions: at({ h8: [-12, 38], h11: [-18, 47], h9: [-6, 46], h7: [7, 44], a2: [-21, 43], a6: [-9, 34], a4: [-5, 47.5], a5: [7, 47], gk: [1, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'ニアと ファーに 分かれて 入ったので、ファーが あいた' }],
    },
  ];
  return {
    id: 'cross',
    title: 'クロスの 3つの ゾーン',
    theme: 'アシストゾーンから 送る',
    tip: 'クロスは どこから 上げるかが 大事。ゴールラインの 深い 位置（アシストゾーン）まで 行けば、ゴールへ 戻る DF は 守りにくい。中の 味方は ニア・ファー・マイナスに 分かれて、かぶらずに 入ろう。',
    mission: { goal: 'アシストゾーンから ゴール！', key: '深く 入って、かぶらずに 待つ' },
    book: [
      { pages: '106-107', title: '多くの ゴールチャンスを 生み出す「クロス」', text: 'クロスが 生まれる 3つの ゾーンは、コーナー・アシスト（ゴールラインの 深い 位置）・コーナーの うしろ。キーマンは、いちばん 外の 幅の ウイングと、2番目の 幅の MF。' },
      { pages: '200-201', title: '「クロスフィニッシュ」ロンド ①', text: 'パスを つないでから サイドへ。エリアに 入る 味方は かぶらない ように（ニアは FW、ファーは ウイング、マイナスは どちらも）。' },
    ],
    players: roster(['h8', 'h11', 'h9', 'h7'], ['a2', 'a6', 'a4', 'a5', 'gk'], 'gk'),
    start: 'cr-1',
    beats: byId(beats),
  };
}

export function desmarqueStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ds-1',
      caption: '裏へ 行く ふりで、CB が 下がった！ どこで 受ける？',
      holder: 'h6',
      mover: 'h9',
      positions: at({ h6: [1, 13], h8: [-8, 18], h9: [7.5, 31], h11: [-16, 28], a2: [-14.9, 26.8], a6: [11, 16], a8: [-4, 18], a4: [5.5, 33.2], a5: [-6, 35], gk: [0, 51] }),
      from: at({ h9: [6, 26.5], a4: [4, 29.2] }),
      tags: { h9: { name: 'FW', role: 'いちばん 前' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h9', spot: { x: 7, y: 23.5 }, onRun: { positions: at({ a4: [6.8, 28.5], a5: [-6, 34.5] }), shoulderChecks: ['h9'] }, grade: 'cool', result: { type: 'next', beat: 'ds-2' }, note: '裏へ 行く ふりで CB を 下げてから、手前に 出た（アポージョ）！ 足元へ パスが 来た' },
        { kind: 'support', to: 'h9', spot: { x: 7.5, y: 39 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'CB は 裏を 守りに 下がって いる。そのまま 裏へ 走ると、パスの 通り道に CB が いた' },
      ],
    },
    {
      id: 'ds-2',
      caption: 'CB が ついて きた！ 背中に ぴったり',
      holder: 'h9',
      positions: at({ h6: [1, 15], h8: [-8, 19], h9: [7, 23.5], h11: [-16, 29], a2: [-14.5, 28.4], a6: [11, 16], a8: [-4.5, 19.6], a4: [7, 26], a5: [-5.5, 34], gk: [0, 51] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'next', beat: 'ds-3' }, note: '止めて、すぐ 落とした！ CB を 前に 引き出した まま' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '背中の CB に 取られた' },
      ],
    },
    {
      id: 'ds-3',
      caption: 'CB が 出て、裏が あいた！ MF は どこへ？',
      holder: 'h6',
      mover: 'h8',
      positions: at({ h6: [2, 16], h8: [-7, 20], h9: [7, 23.5], h11: [-16, 29], a2: [-14.9, 28], a6: [10, 17], a8: [-4, 18.5], a4: [7, 26], a5: [-5.5, 34], gk: [0, 51] }),
      shows: ['h9', 'a4'],
      tags: { h8: { name: 'MF', role: 'FW の うしろから 走る' }, h9: { name: 'FW', role: 'CB を つり出した' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -2, y: 30.5 }, onRun: { via: { x: -5.5, y: 27 }, positions: at({ h11: [-16, 30], a2: [-14.9, 29], a8: [-4, 20] }) }, grade: 'cool', result: { type: 'next', beat: 'ds-4' }, note: 'FW が CB を つり出して あけた 裏へ、弧を えがいて ぬけた（ルプトゥーラ）！' },
        { kind: 'support', to: 'h8', spot: { x: -4, y: 22.5 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: '相手の MF の そばで 足元に もらうと、すぐ つめられた。あいて いるのは CB の 裏だよ' },
      ],
    },
    {
      id: 'ds-4',
      caption: '裏へ ぬけた！ 決めよう',
      holder: 'h8',
      positions: at({ h6: [2, 18], h8: [3, 35.5], h9: [7, 25], h11: [-16, 33], a2: [-14.5, 32.6], a6: [9, 20], a8: [-2, 23], a4: [5.8, 29.5], a5: [-1.5, 36], gk: [1, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'FW が 寄って CB を つり出し、あいた 裏へ MF が ぬけた。2人の 動きで マークを はずして ゴール' }],
    },
  ];
  return {
    id: 'desmarque',
    title: 'マークを はずす',
    theme: 'アポージョと ルプトゥーラ',
    tip: '相手に マークされている ときは、ただ 待っても パスは 来ない。裏へ 行く ふりで 相手を 下げてから、手前に 出て 足元で もらう（アポージョ）。相手が ついて きたら、その うしろが あく。そこへ 別の 味方が 弧を えがいて ぬける（ルプトゥーラ）。',
    mission: { goal: 'マークを はずして ゴール！', key: '1人が 寄って つり出し、もう1人が 裏へ ぬける' },
    book: [
      { pages: '30-31', title: '「サポート」と「デスマルケ」の 差別化', text: 'マークされている ときに はずす 動きが デスマルケ。相手の 背中へ ぬける ルプトゥーラと、ボールへ 寄る アポージョが ある。' },
      { pages: '34-35', title: '戦術意図から 見る 6つの サポートタイプ', text: '安全・継続・前進・超える・背後を 取る・固定。ボールの 味方の ようすで、どの サポートが いいかは 変わる。' },
    ],
    players: roster(['h6', 'h8', 'h9', 'h11'], ['a2', 'a6', 'a8', 'a4', 'a5', 'gk'], 'gk'),
    start: 'ds-1',
    beats: byId(beats),
  };
}

export function threeZoneStage(): Stage {
  const tags = {
    m1: { name: 'まん中', role: 'うしろに 相手が いる' },
    m2: { name: '3人目', role: '前を 向いて もらって、前へ 出す' },
    f1: { name: '前', role: '最後に とどけたい ところ' },
  };
  const beats: Beat[] = [
    {
      id: 'tz-1',
      caption: '前への 道が ふさがれた！ だれに 出す？',
      holder: 'c1',
      positions: at({ c1: [0, -11], m1: [4, 0], m2: [-7, -5], f1: [0, 12], p1: [-0.2, 2.5], p2: [4.8, 3], p3: [-3.3, -7.6] }),
      tags,
      shut: 'f1',
      timeLimit: 4.5,
      options: [
        { kind: 'pass', to: 'm1', grade: 'good', result: { type: 'next', beat: 'tz-2' }, note: 'まん中へ 縦パス！ 前の 道を ふさいで いた 相手が、ボールへ 寄って いく' },
        { kind: 'pass', to: 'f1', grade: 'risky', result: { type: 'lost', by: 'p1' }, note: '前への 道には 相手が いた。先に まん中へ 出して、相手を 動かそう' },
        { kind: 'pass', to: 'm2', grade: 'risky', result: { type: 'lost', by: 'p3' }, note: '3人目への 道にも 相手が いた。あいて いるのは まん中' },
      ],
    },
    {
      id: 'tz-2',
      caption: '前を 向けない！ 3人目は どこへ？',
      holder: 'm1',
      mover: 'm2',
      positions: at({ c1: [0, -11], m1: [4, 0], m2: [-7, -5], f1: [0, 12], p1: [2.1, 2.8], p2: [4.4, 1.6], p3: [-2.8, -7.4] }),
      tags,
      thoughts: { p2: 'ダメ！' },
      shows: ['f1'],
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'm2', spot: { x: -1.5, y: -3 }, grade: 'cool', result: { type: 'next', beat: 'tz-3' }, note: 'まん中の 味方から 見える ところへ 走った！ 落としを 前向きで もらえる' },
        { kind: 'support', to: 'm2', spot: { x: -4, y: 6 }, grade: 'risky', result: { type: 'lost', by: 'p1' }, note: '相手の 向こうへ 走ると、前を 向けない 味方からは 出せない。見える ところへ 走ろう' },
      ],
    },
    {
      id: 'tz-3',
      caption: '3人目が 前を 向いた！ どこが あいた？',
      holder: 'm2',
      positions: at({ c1: [0, -11], m1: [4, 0], m2: [-1.5, -3], f1: [0, 12], p1: [2.6, 2.4], p2: [4, 1.6], p3: [-1.6, -6.4] }),
      tags: { m1: tags.m1, f1: tags.f1 },
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'f1', grade: 'cool', result: { type: 'clear' }, note: '前へ とどいた！ 相手が まん中へ 寄って、前を 向いた 3人目からの 道が あいて いた' },
        { kind: 'pass', to: 'm1', grade: 'risky', result: { type: 'lost', by: 'p2', how: 'pressed' }, note: '背中に 相手が いる 味方へ 戻すと、寄せられた。前を 向けた 自分が 前へ 出そう' },
        { kind: 'pass', to: 'c1', grade: 'risky', result: { type: 'lost', by: 'p3' }, note: '戻す 道には 相手が いる。せっかく 前を 向けたなら 前を 見よう' },
      ],
    },
  ];
  return {
    id: 'three-zone',
    title: '前を 向けない 味方を 助ける',
    theme: '3人目に なって もらう',
    tip: 'まん中で もらった 味方の 背中に 相手が いると、前を 向けない。そんな ときは、3人目が 味方から 見える ところへ 走ろう。3人目は 前を 向いて もらえる。相手は まん中へ 寄って いるから、前への 道が あく。',
    mission: { goal: '「前」の 味方へ とどけろ！', key: '3人目が、味方から 見える ところへ 走る' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '198-199', title: '「3ゾーン」ロンド', text: '手前の ゾーン（6対2）から まん中の ゾーン（4対2）を 必ず 通して FW へ。SB と MF は 縦パスを 予想して、3人目として 落としを もらう 準備を する。' },
      { pages: '150-151', title: 'ロンドの 4つの 実施タイプ ②', text: '試合の ポジション（CB・SB・MF・FW）に 立って 行う ロンド。中央に 線を 引くと、ねらいが はっきりする。' },
      { pages: '154-155', title: '目的に 応じて スペースを 調整する', text: '横に 長い 四角は、相手 FW の うしろで MF を 組み立てに 関わらせる ため。せまいほど 決める スピードは 速く なる。' },
    ],
    players: roster(['c1', 'm1', 'm2', 'f1'], ['p1', 'p2', 'p3']),
    start: 'tz-1',
    cones: [
      { x: -12, y: -12 },
      { x: 12, y: -12 },
      { x: 12, y: 12 },
      { x: -12, y: 12 },
    ],
    beats: byId(beats),
  };
}

export function diagonalPassStage(): Stage {
  const tags = {
    m1: { name: '3人目', role: '前を 向いて もらって、向こうへ 出す' },
    t2: { name: '向こう', role: '最後に とどけたい ところ' },
  };
  const beats: Beat[] = [
    {
      id: 'dp-1',
      caption: 'まっすぐは ふさがれた！ ダイレクトで どこへ？',
      holder: 'b1',
      oneTouch: true,
      positions: at({ b1: [-4, -12], b2: [5, -12.5], t1: [5, 5], t2: [-5, 15.5], m1: [-6.2, -0.5], d1: [-4.9, -5], d2: [4.5, -7], d3: [-4, 8], d4: [7, 8.5] }),
      tags,
      shows: ['t2', 'm1'],
      shut: 't2',
      options: [
        { kind: 'pass', to: 't1', grade: 'cool', result: { type: 'next', beat: 'dp-2' }, note: 'ダイレクトの ななめの パスが 相手 2人の 間を 通った！ 1回で 前へ 進めた' },
        { kind: 'pass', to: 't2', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: 'まっすぐの 道には 相手が いる。ななめなら 相手の 間を 通せる' },
        { kind: 'pass', to: 'm1', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '3人目は まだ 相手の うしろに かくれている。先に ななめへ 出して、相手を 動かそう' },
        { kind: 'pass', to: 'b2', grade: 'risky', result: { type: 'lost', by: 'd2', how: 'pressed' }, note: '横へ 出すと、相手に 寄せられた。ダイレクトで ななめ前へ 出そう' },
      ],
    },
    {
      id: 'dp-2',
      caption: 'うしろから 相手！ ダイレクトで だれへ？',
      holder: 't1',
      oneTouch: true,
      positions: at({ b1: [-4, -12], b2: [5, -12.5], t1: [5, 5], t2: [-5, 15.5], m1: [-4, 2.5], d1: [-3, -2.5], d2: [4, -2.5], d3: [1, 9], d4: [6, 7.2] }),
      tags,
      shows: ['t2'],
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'm1', grade: 'cool', result: { type: 'next', beat: 'dp-3' }, note: '上がってきた 3人目へ ダイレクトで 落とした！ 3人目は 前を 向いて もらえる' },
        { kind: 'pass', to: 't2', grade: 'risky', result: { type: 'lost', by: 'd3' }, note: '寄って きた 相手が 道に いる。前を 向ける 3人目へ 落とそう' },
        { kind: 'pass', to: 'b1', grade: 'ok', result: { type: 'next', beat: 'dp-1' }, note: 'ダイレクトで 安全に 戻した。でも、前を 向ける 3人目が 上がって きて いた' },
      ],
    },
    {
      id: 'dp-3',
      caption: '道が あいた！ ダイレクトで どこへ？',
      holder: 'm1',
      oneTouch: true,
      positions: at({ b1: [-4, -12], b2: [5, -12.5], t1: [5, 5], t2: [-5, 15.5], m1: [-4, 2.5], d1: [-3.6, -1.2], d2: [2, -0.5], d3: [1.2, 7.5], d4: [5, 7.5] }),
      tags,
      shows: ['t2'],
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 't2', grade: 'cool', result: { type: 'clear' }, note: 'ぜんぶ ダイレクトで 向こうへ とどいた！ 右へ 寄った 相手は、もどる 時間が ない' },
        { kind: 'pass', to: 'b1', grade: 'risky', result: { type: 'lost', by: 'd1' }, note: '戻す 道には 追ってきた 相手が いる。せっかく あいた 向こうを 見よう' },
        { kind: 'pass', to: 't1', grade: 'risky', result: { type: 'lost', by: 'd4', how: 'pressed' }, note: '相手が 寄って いる ほうへ 戻すと、つかまって しまう。あいた 向こうを 見よう' },
      ],
    },
  ];
  return {
    id: 'diagonal-pass',
    title: 'ななめの パスで 前へ',
    theme: 'まっすぐが だめなら、ななめから',
    tip: '向こうの 味方へ とどけたいのに、まっすぐの 道には 相手が いる。そんな ときは、相手と 相手の 間へ ななめに 出そう。相手が そっちへ 寄るので、相手の うしろから 上がってきた 3人目へ 落とせば、ふさがれて いた 向こうへの 道が あく。ぜんぶ 止めずに ダイレクトで つなげば、相手は もどる 時間が ない。',
    mission: { goal: '「向こう」の 味方へ とどけろ！', key: 'ダイレクトで、ななめから 前へ' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '192-193', title: '「斜めのパス＆サポート誘発」ロンド', text: '2つの ゾーンに 分けた 4対4＋2フリーマン。ななめの パスと、3つの 高さで 待つ 3人目で 前へ 進む。間に合わない ときは 落として やり直す。' },
      { pages: '144-145', title: 'ロンドを 通して 獲得できる 要素は？', text: '体の 向き、サポートの 高さ、受ける 前に 見ること、3人目の 動き。ロンドで 起こる 場面は 試合でも 起こる。' },
      { pages: '146-147', title: 'ロンドと フエゴ・デ・ポシシオンの 違い', text: 'ロンドは せまい 場所と 少ない 人数で 行う。だから 決める スピードが 速く なる。' },
    ],
    players: roster(['b1', 'b2', 't1', 't2', 'm1'], ['d1', 'd2', 'd3', 'd4']),
    start: 'dp-1',
    kickFrom: 'b2',
    cones: [
      { x: -12, y: -13 },
      { x: 11, y: -13 },
      { x: 11, y: 17.5 },
      { x: -12, y: 17.5 },
    ],
    beats: byId(beats),
  };
}

export function dynamicRondoStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'dy-1',
      caption: '上は 見られている。どっちへ つなぐ？',
      holder: 'l1',
      positions: at({ l1: [-14, -3], l2: [-8, -7], l3: [-8, 7], c: [0, 0], r1: [14, 2], r2: [10, -5], d1: [-9, -2], d2: [-10, 2], d3: [-3, -3.5] }),
      tags: { c: { name: 'F', role: 'フリーマン：2つの ゾーンを つなぐ' } },
      options: [
        { kind: 'pass', to: 'l2', grade: 'good', result: { type: 'next', beat: 'dy-2' }, note: 'まず 同じ ゾーンで つなぐ。相手が みんな 左に 集まってくる' },
        { kind: 'pass', to: 'l3', grade: 'risky', result: { type: 'lost', by: 'd2' }, note: '上への 通り道には 相手が いた。あいている 下の 味方へ つなごう' },
      ],
    },
    {
      id: 'dy-2',
      caption: '3人とも 左に 集まった！ 反対へ 運ぶには？',
      holder: 'l2',
      positions: at({ l1: [-14, -3], l2: [-8, -7], l3: [-8, 7], c: [0, 0], r1: [14, 2], r2: [10, -5], d1: [-10.5, -5], d2: [-8, -1.5], d3: [-2.5, -5.6] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'c', grade: 'cool', result: { type: 'next', beat: 'dy-3' }, note: 'まん中の フリーマンへ。ここから 反対へ ひらける' },
        { kind: 'pass', to: 'r1', grade: 'risky', result: { type: 'lost', by: 'd3' }, note: '遠い 反対へ 直接は、とちゅうの 相手に カットされた' },
      ],
    },
    {
      id: 'dy-3',
      caption: '右の ゾーンは がら空き！',
      holder: 'c',
      positions: at({ l1: [-14, -3], l2: [-8, -7], l3: [-8, 7], c: [0, 0], r1: [14, 2], r2: [10, -5], d1: [-7, -2], d2: [-4, 2.5], d3: [-2, -3] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'r1', grade: 'cool', result: { type: 'clear' }, note: '相手を 左に 集めてから サイドチェンジ！ 遠くに いた 味方が 主役に なった' },
        { kind: 'pass', to: 'r2', grade: 'cool', result: { type: 'clear' }, note: '相手を 左に 集めてから サイドチェンジ！ 反対の ゾーンは がら空きだった' },
      ],
    },
  ];
  return {
    id: 'dynamic-rondo',
    title: '集めてから 反対へ',
    theme: '2つの ゾーンの ロンド',
    tip: '同じ ゾーンで つなぐと、相手は ボールの ほうへ 集まる。集まりきったら、まん中を 通して 反対の ゾーンへ。遠くの 味方も、反対へ 出す 選択肢を 作って プレーに 関わっている。',
    mission: { goal: '反対の ゾーンへ とどけろ！', key: '集めて、まん中を 通して、反対へ' },
    clearHeadline: 'ロンド クリア！',
    book: [
      { pages: '148-149', title: 'ロンドの 4つの 実施タイプ ①', text: 'ベーシックロンドは ボールを 持ち続ける 練習。ダイナミックロンドは ゾーンを 2つに 分け、相手を 片方に 引きつけてから サイドチェンジする。' },
      { pages: '18-19', title: '3つの スペースと その 関係', text: 'ボールの 近く（介入）、少し はなれた ところ（相互支援）、遠く（協働）。遠い 選手も サイドチェンジの 選択肢として プレーに 関わっている。' },
      { pages: '22-23', title: '6つの 攻撃的 戦術意図', text: '固定・保持・前進・遅らせる・監視・フィニッシュ。「何の ために その プレーを するか」を 決めてから、動きを 選ぶ。' },
      { pages: '204-205', title: 'おわりに', text: '頭で サッカーを 理解する くせを つけ、ピッチで 失敗と 成功を たくさん 積もう。' },
    ],
    players: roster(['l1', 'l2', 'l3', 'c', 'r1', 'r2'], ['d1', 'd2', 'd3']),
    start: 'dy-1',
    cones: [
      { x: -15, y: -8 },
      { x: 15, y: -8 },
      { x: 15, y: 8 },
      { x: -15, y: 8 },
    ],
    beats: byId(beats),
  };
}

export function overlapStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ov-1',
      caption: 'ウイングが 1対1。SB は どこを 走る？',
      holder: 'h7',
      mover: 'h2',
      positions: at({ h7: [24, 32], h2: [20, 22], h8: [10, 26], h9: [2, 40], a3: [22, 36], a6: [10, 31], a5: [8, 42], a4: [-2, 42], gk: [0, 51] }),
      tags: { h7: { name: 'WG', role: 'ウイング：サイドの いちばん 前' }, h2: { name: 'SB', role: 'サイドの うしろ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: 29, y: 38 }, grade: 'cool', result: { type: 'next', beat: 'ov-2' }, note: 'ウイングの 外を 大きく 追い越した（オーバーラップ）！ 相手の SB 1人に 2人で 2対1' },
        { kind: 'support', to: 'h2', spot: { x: 15, y: 33 }, grade: 'risky', result: { type: 'lost', by: 'a6', how: 'pressed' }, note: '内側へ 走ると、相手の MF の 近くに 入って つかまった' },
      ],
    },
    {
      id: 'ov-2',
      caption: 'SB は ウイングから はなれられない！',
      holder: 'h7',
      positions: at({ h7: [24, 33], h2: [29, 38], h8: [10, 28], h9: [2, 40], a3: [23, 35.5], a6: [11, 31], a5: [8, 42], a4: [-2, 42], gk: [0, 51] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'ov-3' }, note: '追い越した SB へ！ 細かい タッチで 相手を 止めておいたから、外が あいた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '目の前の SB に つっこんで 取られた。外に 味方が いた' },
      ],
    },
    {
      id: 'ov-3',
      caption: '深くまで 来た！ うしろから MF',
      holder: 'h2',
      positions: at({ h7: [20, 38], h2: [28, 45], h8: [12, 37], h9: [3, 45], a3: [25, 41], a6: [9, 33], a5: [5, 47], a4: [-2, 46], gk: [3, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'ov-4' }, note: 'マイナスの パス！ ゴールへ 戻る DF の 前が あいていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'ゴール前の FW には CB が ついていた' },
      ],
    },
    {
      id: 'ov-4',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h7: [20, 39], h2: [28, 46], h8: [12, 38], h9: [3, 45], a3: [24, 42], a6: [9, 34], a5: [6, 46.5], a4: [-2, 46], gk: [4, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '細かい タッチで 止めて、外を 追い越して 2対1。サイドを こわして ゴール' }],
    },
  ];
  return {
    id: 'overlap',
    title: '外を 追い越して 2対1',
    theme: 'ウイング＋オーバーラップ',
    tip: 'ウイングが 1対1 なら、うしろの 味方は 外を 大きく 追い越そう。ウイングが 細かい タッチで 相手を その 場に 止めておけば、相手の SB 1人に 2人で 勝てる。',
    mission: { goal: '2対1 で サイドを こわせ！', key: '内より、外を 大きく' },
    book: [
      { pages: '102-103', title: '「ドリブラータイプ」② 2対1＋オーバーラップ', text: '相手を 止める 細かい タッチと、外を 大きく 追い越す オーバーラップで 2対1 を 作る。レーンを またぐ 大きな 追い越しの ほうが 効果が 大きい。' },
    ],
    players: roster(['h7', 'h2', 'h8', 'h9'], ['a3', 'a6', 'a5', 'a4', 'gk'], 'gk'),
    start: 'ov-1',
    beats: byId(beats),
  };
}

export function kickFeintStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'kf-1',
      caption: '打つ コースが ふさがれている',
      holder: 'h10',
      positions: at({ h10: [5, 33], h7: [14, 36], h9: [-6, 40], a6: [8, 30], a5: [5, 38], a4: [-1, 39], a3: [17, 42], gk: [3, 49] }),
      options: [
        { kind: 'dribble', dir: { x: -1, y: 0.15 }, grade: 'cool', result: { type: 'next', beat: 'kf-2' }, note: 'キックフェイント！ 打つ ふりに DF が とびこみ、みんな まん中に 集まった' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'まん中を 通す パスは、集まった DF に カットされた' },
      ],
    },
    {
      id: 'kf-2',
      caption: 'まん中に 集まった！ その 脇は？',
      holder: 'h10',
      positions: at({ h10: [1, 34], h7: [12, 39], h9: [-6, 41], a6: [6, 31], a5: [3.5, 37.5], a4: [-2, 38], a3: [17, 43], gk: [1, 49] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'kf-3' }, note: '集まった DF の 脇へ！ キックフェイントで 作った スペース' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'まん中の FW には DF が 集まっていた' },
      ],
    },
    {
      id: 'kf-3',
      caption: 'フリー！ 決めよう',
      holder: 'h7',
      positions: at({ h7: [12, 40], h10: [1, 35], h9: [-6, 42], a6: [6, 32], a5: [6, 39], a4: [-1, 39.5], a3: [17, 44], gk: [6, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '打つ ふりで まん中に 集めて、脇から ゴール' }],
    },
  ];
  return {
    id: 'kick-feint',
    title: '打つ ふりで 集める',
    theme: 'キックフェイントで DF の 脇を あける',
    tip: 'ゴール前では、相手は まん中を 守ることを いちばんに 考える。打つ ふり（キックフェイント）を すると、DF は まん中に とびこんで 集まる。その 脇に あいた 味方を 使おう。',
    mission: { goal: 'DF の 脇から ゴール！', key: '打つ ふりで、まん中に 集める' },
    book: [
      { pages: '102-103', title: '「ドリブラータイプ」③ キックフェイント＋DF 脇の スペース', text: 'ゴール前の 正面での キックフェイントは、相手を まん中に 集める。相手の 守りの 脇に できた スペースを 使う。' },
    ],
    players: roster(['h10', 'h7', 'h9'], ['a6', 'a5', 'a4', 'a3', 'gk'], 'gk'),
    start: 'kf-1',
    beats: byId(beats),
  };
}

export function voComboStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'vc-1',
      caption: 'となりは 遠い。ボランチは どこで 受ける？',
      holder: 'h6',
      mover: 'h8',
      positions: at({ h6: [-2, -14], h8: [7, -10], h10: [2, 2], a10: [-1, -9], a8: [8, -6], a6: [-6, -4] }),
      tags: { h6: { name: 'ボランチ', role: 'まん中の うしろより' }, h8: { name: 'ボランチ', role: 'まん中の うしろより' }, h10: { name: 'F', role: 'フリーマン：相手の 間で 待つ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: 2, y: -13 }, grade: 'cool', result: { type: 'next', beat: 'vc-2' }, note: 'ボールの 味方へ 近づいた！ きょりが 短いと、相手は 寄せきれない' },
        { kind: 'support', to: 'h8', spot: { x: 8, y: -9 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'はなれた ままだと、相手の MF に すぐ 寄せられた' },
      ],
    },
    {
      id: 'vc-2',
      caption: '近づいた。遠い ほうの 足へ',
      holder: 'h6',
      positions: at({ h6: [-2, -14], h8: [2, -13], h10: [2, 2], a10: [-2, -10], a8: [7, -7], a6: [-6, -4] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'vc-3' }, note: '相手から 遠い 足へ 短い パス。受けた ボールを 取られない' }],
    },
    {
      id: 'vc-3',
      caption: '寄せきる 前に 2本目！ 間の フリーマンへ',
      holder: 'h8',
      positions: at({ h6: [-2, -14], h8: [2, -13], h10: [2, 2], a10: [0, -10.5], a8: [6, -8], a6: [-5, -4] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'clear' }, note: '近い 2人で 相手を 引きつけて、間の フリーマンへ 縦パス！' }],
    },
  ];
  return {
    id: 'vo-combo',
    title: 'ボランチの 近い コンビ',
    theme: 'ボランチどうしの 短い パス',
    tip: 'まん中の せまい 場所でも、ボランチどうしが 近づけば パスは 取られにくい。相手から 遠い ほうの 足へ 出して、寄せきられる 前に 2本目で 相手の 間の フリーマンへ。',
    mission: { goal: '間の フリーマンへ 縦パス！', key: '近づいて、遠い 足へ' },
    book: [
      { pages: '64-65', title: '前進するための「短距離」コンビネーション（ボランチ間）', text: 'ボランチどうしが きょりを 縮め、相手から 遠い 足へ パスを 送る。つぎの ラインへの 縦パスを カットされないためにも、受け手の 遠い 足へ 出すことが 大事。' },
    ],
    players: roster(['h6', 'h8', 'h10'], ['a10', 'a8', 'a6']),
    start: 'vc-1',
    beats: byId(beats),
  };
}

export function decoyLineStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'dl-1',
      caption: 'FW に つかれている。ボランチは どう 動く？',
      holder: 'h4',
      mover: 'h6',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [0, -20], h8: [3, -8], a9: [0, -17.5], a10: [-8, -26], a8: [9, -8] }),
      tags: { h6: { name: 'ボランチ', role: 'まん中の うしろより' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: 12, y: -28 }, grade: 'cool', result: { type: 'next', beat: 'dl-2' }, note: 'CB の 横まで 下りた！ ついてきた FW ごと、まん中から いなくなった' },
        { kind: 'support', to: 'h6', spot: { x: 0, y: -21 }, grade: 'risky', result: { type: 'lost', by: 'a9', how: 'pressed' }, note: 'まん中に 残ると、ついている FW に 取られた' },
      ],
    },
    {
      id: 'dl-2',
      caption: 'FW が ついていった！ まん中へ MF が 下りる',
      holder: 'h4',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [12, -28], h8: [2, -15], a9: [10, -25], a10: [-8, -26], a8: [9, -9] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: 'ボランチが 囮に なって あけた まん中へ！ 下りた 選手が 受けなくても、味方に 場所を プレゼントできる' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'dl-3' }, note: '下りた ボランチ へ。でも FW が ついてきている' },
      ],
    },
    {
      id: 'dl-3',
      caption: 'FW が 寄せてきた',
      holder: 'h6',
      positions: at({ h4: [-5, -30], h5: [5, -30], h6: [12, -28], h8: [2, -15], a9: [10, -25.5], a10: [-6, -27], a8: [8, -10] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'good', result: { type: 'next', beat: 'dl-2' }, note: '戻して やり直し。こんどは あいた まん中を 使おう' }],
    },
  ];
  return {
    id: 'decoy-line',
    title: '下りて 場所を あける',
    theme: '新しい ラインの 囮',
    tip: 'ボランチが 下りて 新しい ラインを 作ると、マークしていた 相手は ついていくか 迷う。ついていったら、まん中が あく。下りた 選手が 受けなくても、あいた 場所を 味方が 使えば いい。',
    mission: { goal: 'あいた まん中へ とどけろ！', key: '下りた 味方は 囮。あいた 場所を 見る' },
    book: [
      { pages: '62-63', title: '「新ライン」の 形成 ② 下りた 選手が 囮に なる', text: '高さを 落とした 選手が 囮に なり、相手の 守りを 分ける。味方が 受ける ための スペースと 時間を 作る。' },
    ],
    players: roster(['h4', 'h5', 'h6', 'h8'], ['a9', 'a10', 'a8']),
    start: 'dl-1',
    beats: byId(beats),
  };
}

export function repeatFinishStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'rf-1',
      caption: 'FW は つかれている。まずは となりへ',
      holder: 'h6',
      positions: at({ h6: [-4, 24], h8: [-13, 30], h9: [-2, 34.5], h11: [-25.5, 34], a8: [-2.6, 29], a2: [-23.7, 35.4], a4: [-12.4, 34], a5: [-2.5, 36.3], a3: [5, 36.3], a7: [14, 35.5], gk: [0, 50] }),
      tags: { h8: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      options: [{ kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'rf-2' }, note: 'となりの MF へ。うしろの 5人は 安心して 前へ 出てくる' }],
    },
    {
      id: 'rf-2',
      caption: '5人から 1人 出てきた！',
      holder: 'h8',
      oneTouch: true,
      positions: at({ h6: [-4, 24], h8: [-13, 30], h9: [-2, 34.5], h11: [-25.5, 34], a8: [-3, 29.5], a2: [-23.7, 35.4], a4: [-12.2, 32], a5: [-2.7, 36.3], a3: [4.5, 36.3], a7: [13.5, 35.5], gk: [-0.5, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'next', beat: 'rf-3' }, note: 'ワンタッチで 戻す パスリピート！ 出てきた DF は もう 戻れない' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '寄せてきた DF に つかまった' },
      ],
    },
    {
      id: 'rf-3',
      caption: 'その 背中が あいた！ FW が 走る',
      holder: 'h6',
      positions: at({ h6: [-4, 24], h8: [-13, 31], h9: [-4, 34.7], h11: [-25.5, 34.5], a8: [-1.8, 29.5], a2: [-23.5, 35.8], a4: [-10.8, 32], a5: [-2.8, 36.4], a3: [4, 36.3], a7: [13, 35.5], gk: [-0.5, 50] }),
      timeLimit: 3,
      opening: { at: { x: -8, y: 41 }, radius: 3 },
      options: [{ kind: 'pass', to: 'h9', space: { x: -8, y: 41 }, grade: 'cool', result: { type: 'next', beat: 'rf-4' }, note: '出てきた DF の 背中へ！ パスの くり返しで 5人の 列に 穴を あけた' }],
    },
    {
      id: 'rf-4',
      caption: '背中で 受けた！ 決めよう',
      holder: 'h9',
      curves: { h9: { x: -9.5, y: 35 } },
      positions: at({ h6: [-4, 26], h8: [-13, 32], h9: [-8, 41], h11: [-24.5, 36.5], a8: [-2.5, 32], a2: [-20.5, 38], a4: [-10.5, 35.5], a5: [-4.6, 41], a3: [3, 40], a7: [12, 38.5], gk: [-3, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '5人で 守る 相手も、パスを くり返せば 1人が 出てくる。その 背中を ついた' }],
    },
  ];
  return {
    id: 'repeat-finish',
    title: '5人の 守りに 穴を あける',
    theme: 'ゴール前の パスリピート',
    tip: 'うしろに 5人 並ぶ 相手は、人数が 多いので 安心して 前へ 出てくる。となりと パスを くり返して 1人を 引き出し、その 背中へ 走りこもう。',
    mission: { goal: '出てきた DF の 背中から ゴール！', key: 'くり返して、1人を 引き出す' },
    book: [
      { pages: '48-49', title: 'パスリピートの 多様な 活用方法 ②', text: '相手の 最終ラインが 5人の ときは、カバーが 多いので DF が 安心して 前へ 出てくる。パスリピートで 出てきた DF の うしろに スペースと フリーの 味方が できる。' },
    ],
    players: roster(['h6', 'h8', 'h9', 'h11'], ['a8', 'a2', 'a4', 'a5', 'a3', 'a7', 'gk'], 'gk'),
    start: 'rf-1',
    beats: byId(beats),
  };
}

export function fixWidthStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fx-1',
      caption: 'ウイングは もらいに 寄る？ それとも？',
      holder: 'h6',
      mover: 'h11',
      positions: at({ h6: [-4, 12], h10: [-14, 25], h11: [-28, 32], h9: [0, 36], a2: [-22, 36], a6: [-6, 24], a8: [-1.5, 23], a4: [-5, 36.5], a5: [1.6, 37.4], a3: [10, 37], gk: [-0.5, 50.5] }),
      tags: { h11: { name: 'WG', role: 'ウイング：サイドの いちばん 前' }, h10: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -30, y: 35 }, grade: 'cool', draws: { ids: ['a2'], headline: 'DF を ひきつけた！' }, result: { type: 'next', beat: 'fx-2' }, note: 'SB が 大外まで ついてきて、中が あいた！ 高く 止まった ウイング（固定役）から はなれられない' },
        { kind: 'support', to: 'h11', spot: { x: -18, y: 22 }, onRun: { positions: at({ a2: [-16.3, 22.4] }) }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '寄ると SB も ついてきて、パスカットを ねらわれた。味方の MF の 場所も せまくなった' },
      ],
    },
    {
      id: 'fx-2',
      caption: 'SB は 外に 止まった。MF が 間に いる',
      holder: 'h6',
      positions: at({ h6: [-4, 12], h10: [-14, 25], h11: [-30, 35], h9: [0, 36], a2: [-29.3, 37.2], a6: [-6, 24], a8: [-1.5, 23], a4: [-5, 36.5], a5: [1.6, 37.4], a3: [10, 37], gk: [-0.5, 50.5] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'fx-3' }, note: 'SB と 相手の MF の 間の 味方へ！ 外で 止まった ウイングが 作った 場所' }],
    },
    {
      id: 'fx-3',
      caption: 'SB が 寄せてきた！ あいたのは どこ？',
      holder: 'h10',
      positions: at({ h6: [-4, 14], h10: [-14, 26], h11: [-30, 36], h9: [0, 36], a2: [-16.5, 30.5], a6: [-8, 23], a8: [-1, 24], a4: [-5, 33.5], a5: [1.4, 37.4], a3: [8, 37], gk: [-1, 50.5] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'clear' }, note: 'SB が 出たら、その 外の ウイングが フリー！ ボールに さわらなくても、止まって いたから 生まれた' }],
    },
  ];
  return {
    id: 'fix-width',
    title: '大外で 止まる',
    theme: '幅の 固定役',
    tip: 'ボールが 来ないと、ついつい 寄って もらいに 行きたく なる。でも ウイングが 大外で 高く 止まると、相手の SB は はなれられない。そのぶん 内側の 味方に 場所が できる。',
    mission: { goal: '止まった ウイングで 相手を こわせ！', key: '寄らずに、大外で 待つ' },
    book: [
      { pages: '28-29', title: 'GIVER ① 固定役', text: '相手を その 場に 固定して、前へ プレスに 出られない ようにする。ボールに さわらなくても 味方に 時間と 場所を プレゼントできる。' },
      { pages: '34-35', title: '6つの サポートタイプ ⑥ 固定サポート（幅）', text: '大外で 幅を 取る サポート。ボールから 遠くに いても、プレーに 関わっている。' },
    ],
    players: roster(['h6', 'h10', 'h11', 'h9'], ['a2', 'a4', 'a5', 'a3', 'a6', 'a8', 'gk'], 'gk'),
    start: 'fx-1',
    beats: byId(beats),
  };
}

export function supportTypeStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'st-1',
      caption: 'CB が つめられた！ ボランチは どこで 助ける？',
      holder: 'h4',
      mover: 'h6',
      positions: at({ h4: [-6, -22], h6: [2, -12], h8: [12, -6], a9: [-5, -19.5], a8: [11, -16], a6: [2, -4] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h6: { name: 'ボランチ', role: 'まん中の うしろより' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: 4, y: -24 }, grade: 'cool', result: { type: 'next', beat: 'st-2' }, note: '安全サポート！ つめられた 味方の 横で、すぐ 出せる 逃げ道に なった' },
        { kind: 'support', to: 'h6', spot: { x: 2, y: -6 }, grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '前で 待っても、つめられた 味方は 遠くへ 出せない。とちゅうで 相手に ひっかかった' },
      ],
    },
    {
      id: 'st-2',
      caption: '横の ボランチへ',
      holder: 'h4',
      positions: at({ h4: [-6, -22], h6: [4, -24], h8: [12, -6], a9: [-5, -20], a8: [11, -16], a6: [2, -4] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'st-3' }, note: 'つめられる 前に 横へ 逃がした' }],
    },
    {
      id: 'st-3',
      caption: 'ボランチは フリー。MF は どこで 受ける？',
      holder: 'h6',
      mover: 'h8',
      positions: at({ h4: [-6, -22], h6: [4, -24], h8: [12, -6], a9: [-4, -21], a8: [11, -16], a6: [2, -4] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: 14, y: -4 }, grade: 'cool', result: { type: 'next', beat: 'st-4' }, note: '前進サポート！ フリーの 味方には、相手の 列を こえた 先で 待つ' },
        { kind: 'support', to: 'h8', spot: { x: 9, y: -19 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'フリーの 味方の そばへ 寄ると、相手の MF 1人に 2人とも 見られた' },
      ],
    },
    {
      id: 'st-4',
      caption: '列の 先の MF へ',
      holder: 'h6',
      positions: at({ h4: [-6, -22], h6: [4, -24], h8: [14, -4], a9: [-3, -21], a8: [12, -17], a6: [3, -5] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: 'つめられたら 安全に、フリーなら 前へ。味方の ようすで サポートを 選んだ！' }],
    },
  ];
  return {
    id: 'support-type',
    title: '助け方を 選ぶ',
    theme: '安全サポートと 前進サポート',
    tip: 'ボールの 味方が つめられていたら、すぐ 出せる 横や うしろで 助けよう（安全）。だれにも つめられていなければ、相手の 列を こえた 先で 待とう（前進）。正しい サポートは 味方の ようすで 変わる。',
    mission: { goal: '安全に 逃がして、前へ 進め！', key: '味方の ようすで、助け方を 変える' },
    book: [
      { pages: '34-35', title: '戦術意図から 見る 6つの サポートタイプ', text: '安全・継続・前進・超える・背後を 取る・固定。チームの プレーモデルや、ボールを 持つ 選手の ようすで、優先する サポートは 変わる。' },
      { pages: '22-23', title: '6つの 攻撃的 戦術意図', text: '「保持する」ための サポートか、「前進する」ための サポートか。同じ 動きでも、ねらいが ちがえば 大事な ことも 変わる。' },
    ],
    players: roster(['h4', 'h6', 'h8'], ['a9', 'a8', 'a6']),
    start: 'st-1',
    beats: byId(beats),
  };
}

export function keeperResetStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'kr-1',
      caption: '走った CB に ついてきた！',
      holder: 'h2',
      positions: at({ h1: [-4, -46], h4: [-15, -16], h5: [10, -32], h2: [-24, -22], h8: [2, -8], a9: [-14, -18], a11: [-22, -18.5], a8: [4, -14] }),
      tags: { h1: { name: 'GK', role: 'ゴールキーパー：いちばん うしろ' }, h4: { name: 'CB', role: 'うしろの まん中' }, h2: { name: 'SB', role: 'サイド' } },
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'next', beat: 'kr-2' }, note: 'GK へ 戻して やり直し！ FW が CB に ついていったので、うしろは 人が 足りない' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a9', how: 'pressed' }, note: 'CB には FW が ぴったり ついていた。ついてきたら、うしろが あいている' },
      ],
    },
    {
      id: 'kr-2',
      caption: 'GK が 受けた。FW は 戻れない',
      holder: 'h1',
      positions: at({ h1: [-4, -46], h4: [-15, -17], h5: [10, -32], h2: [-24, -23], h8: [2, -8], a9: [-12, -20], a11: [-21, -21], a8: [5, -15] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'good', result: { type: 'next', beat: 'kr-3' }, note: 'フリーの 反対の CB へ。ボールの 場所を 変えて 組み立て直した' }],
    },
    {
      id: 'kr-3',
      caption: '反対の CB が 前を 向いた。前は？',
      holder: 'h5',
      positions: at({ h1: [-4, -46], h4: [-14, -18], h5: [10, -30], h2: [-24, -23], h8: [4, -10], a9: [-8, -24], a11: [-20, -22], a8: [11, -17] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: 'CB が 動いて 相手を 連れていき、GK を 使って 反対から 前へ。うしろへの パスは にげじゃない' }],
    },
  ];
  return {
    id: 'keeper-reset',
    title: 'GK で 組み立て直す',
    theme: 'ついてきたら、うしろを 使う',
    tip: '前へ 走った CB に 相手が ついてきたら、ムリに 出さない。相手が 前へ 出た ぶん、うしろは 人が 少ない。GK へ 戻して、反対から 組み立て直そう。',
    mission: { goal: 'GK を 使って 反対から 前へ！', key: '相手が ついてきたら、うしろへ' },
    book: [
      { pages: '58-59', title: 'CB が SB に 与える サポート ② 高さの 確保', text: '前へ 走った CB に 相手が ついてこなければ 自分が 受ける。ついてきたら、GK への バックパスで 攻撃を 組み立て直す。' },
    ],
    players: roster(['h1', 'h4', 'h5', 'h2', 'h8'], ['a9', 'a11', 'a8']),
    start: 'kr-1',
    beats: byId(beats),
  };
}

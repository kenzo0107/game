import { at, roster, type Spots } from './stageKit';
import type { Beat, Stage } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));

function wallThreeStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd1-1',
      caption: '3対3。どう こえる？',
      holder: 'h8',
      positions: at({ h8: [-8, -4], h6: [6, -8], h9: [3, 8], a8: [-8, 0], a6: [5, -4], a4: [3, 11.5] }),
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'bd1-2' }, note: 'FW に 当てた。2人で 1人を こえる 壁パスの 始まり' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '1人で 前の 相手に ぶつかった。3対3 では 1人で こえるのは むずかしい' },
      ],
    },
    {
      id: 'bd1-2',
      caption: 'FW に 入った。出した MF は 走る？ 残る？',
      holder: 'h9',
      mover: 'h8',
      positions: at({ h8: [-8, -4], h6: [6, -6], h9: [3, 8], a8: [-4.5, -1], a6: [4.5, -2.5], a4: [3, 11] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -7.5, y: 3 }, grade: 'cool', result: { type: 'next', beat: 'bd1-3' }, note: '出して すぐ 前へ！ 相手が ボールを 見た すきに、背中を ぬけた' },
        { kind: 'support', to: 'h8', spot: { x: -8.5, y: -8 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '出した あと うしろに 残った。相手の かげに かくれて、返しの パスが 通らない' },
      ],
    },
    {
      id: 'bd1-3',
      caption: 'MF が 走っている！ FW は どこへ 返す？',
      holder: 'h9',
      positions: at({ h8: [-7.5, 3], h6: [6, -4], h9: [3, 8], a8: [-4.5, 1], a6: [4, -1], a4: [3, 10.5] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', space: { x: -6, y: 11 }, grade: 'cool', result: { type: 'clear' }, note: '走る 先の スペースへ 返した！ MF は 止まらずに 追いついた。人数は 同じでも、2人の 連けいで 1人を こえた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '持ちすぎた。優位には 寿命が ある。相手が 戻って、2対1 が 消えた' },
      ],
    },
  ];
  return {
    id: 'bd-wall3',
    title: '同じ 人数を 壁パスで くずす',
    theme: '人数が 同じでも 優位は 作れる',
    tip: '3対3 は 人数が 同じで、味方が あまらない。それでも 2人の 連けい（壁パス）なら 1人を こえられる。ただし 優位には 寿命が ある。持ちすぎると 相手が 戻って 消えるので、すぐ 使おう。',
    mission: { goal: '壁パスで 相手の MF を こえろ！', key: '出して 走る、返すのは 前の スペース' },
    book: [
      { pages: '20-21', title: 'かけ算で 見る 5つの 優位性', text: '3対3 の 同じ 人数でも、3人の 連けい（グループ優位）が 上なら 優位に なる。作った 優位には「寿命」が あり、早く 見つけて 使わないと 消えてしまう。' },
    ],
    players: roster(['h8', 'h6', 'h9'], ['a8', 'a6', 'a4']),
    start: 'bd1-1',
    beats: byId(beats),
  };
}

function soloStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd2-1',
      caption: '左は せまい。右は ドリブル名人の 1対1',
      holder: 'h6',
      positions: at({ h6: [-4, 2], h8: [-12, 14], h7: [24, 18], h9: [2, 28], a8: [-11, 17], a6: [-5, 10], a3: [21.5, 22], a4: [3, 31], gk: [0, 50.5] }),
      tags: { h6: { name: 'ボランチ', role: 'まん中の うしろより' }, h7: { name: 'WG', role: 'ウイング：ドリブルが とても 得意' } },
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'bd2-2' }, note: 'ドリブルが とても 得意な ウイングに 1対1 を プレゼント！ 人数が 同じでも、1人の 力で 上回れば 有利に なる' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'せまい 左は 相手が ぴったり ついていた' },
      ],
    },
    {
      id: 'bd2-2',
      caption: '1対1。外へ？ 中へ？ どっちへ ぬく？',
      holder: 'h7',
      positions: at({ h6: [-2, 6], h8: [-10, 18], h7: [24, 19], h9: [2, 30], a8: [-9, 20], a6: [-2, 14], a3: [21.5, 22.5], a4: [6, 33], gk: [0.5, 50.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: 0.4, y: 1 }, duel: 'a3', grade: 'cool', result: { type: 'next', beat: 'bd2-3' }, note: '相手が 足を 出した しゅん間に、あいている 外から ぬいた！ 1人の 力で 上回る、これが 質的優位' },
        { kind: 'dribble', dir: { x: 1, y: 0.2 }, duel: 'a3', grade: 'cool', result: { type: 'next', beat: 'bd2-3' }, note: '相手が 足を 出した しゅん間に、あいている 外から ぬいた！ 1人の 力で 上回る、これが 質的優位' },
        { kind: 'dribble', dir: { x: -0.7, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '相手の いる ほうへ つっこんで 取られた。相手の 体ではなく、わきを ぬこう' },
        { kind: 'dribble', dir: { x: -1, y: 0 }, duel: 'a3', grade: 'good', result: { type: 'next', beat: 'bd2-4' }, note: 'あいている 中へ 切りこんで ぬいた！ ただ、中は 相手が 多いので すぐ 次の 相手が 来る' },
      ],
    },
    {
      id: 'bd2-3',
      caption: 'ぬいた！ CB が 出てきた。その うしろは？',
      holder: 'h7',
      positions: at({ h6: [0, 12], h8: [-9, 18], h7: [28, 27], h9: [2, 33], a8: [-8, 20.5], a6: [0, 18], a3: [24.5, 24], a4: [21, 35.5], gk: [1.5, 50.5] }),
      curves: { h7: { x: 26, y: 21 }, a3: { x: 26, y: 20 } },
      timeLimit: 3,
      opening: { at: { x: 3, y: 40 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 3, y: 40 }, grade: 'cool', result: { type: 'next', beat: 'bd2-5' }, note: '出てきた CB の うしろへ スルーパス！ 1対1 で 勝つと、ほかの 相手も 動かされる' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'もう ぬいた あとだ。出てきた CB に つかまった' },
      ],
    },
    {
      id: 'bd2-4',
      caption: '中へ ぬいた！ CB が 出てきた。その うしろは？',
      holder: 'h7',
      positions: at({ h6: [0, 8], h8: [-9, 21], h7: [15.5, 20.5], h9: [2.5, 27.5], a8: [-8.5, 23.5], a6: [7, 14], a3: [20.5, 21], a4: [12, 27.5], gk: [1, 50.5] }),
      curves: { h7: { x: 22, y: 18 }, a3: { x: 21.5, y: 19.5 } },
      timeLimit: 3,
      opening: { at: { x: 0, y: 36 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 0, y: 36 }, grade: 'cool', result: { type: 'next', beat: 'bd2-6' }, note: '出てきた CB の うしろへ スルーパス！ 1対1 で 勝つと、ほかの 相手も 動かされる' },
        { kind: 'dribble', dir: { x: -0.1, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'もう ぬいた あとだ。出てきた CB に つかまった' },
      ],
    },
    {
      id: 'bd2-5',
      caption: 'FW が 飛びこんで きた！ 頭で 決めよう',
      holder: 'h9',
      header: true,
      positions: at({ h6: [0, 17], h8: [-10, 25], h7: [27, 31], h9: [3, 40], a8: [-8, 27], a6: [2, 23], a3: [23, 28], a4: [17, 39], gk: [1.5, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '1対1 で ぬいて、スルーパスに ダイビングヘッド！ 1人の 力が、味方の チャンスに なった' }],
    },
    {
      id: 'bd2-6',
      caption: 'FW が 飛びこんで きた！ 頭で 決めよう',
      holder: 'h9',
      header: true,
      positions: at({ h6: [0, 13], h8: [-10, 27], h7: [16, 25], h9: [0, 36], a8: [-8, 29], a6: [1, 20], a3: [18, 25], a4: [7, 32], gk: [1, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '1対1 で ぬいて、スルーパスに ダイビングヘッド！ 1人の 力が、味方の チャンスに なった' }],
    },
  ];
  return {
    id: 'bd-solo',
    title: '1対1 で ぬく',
    theme: 'ドリブルが とても 得意な 味方に 1対1 を',
    tip: '人数が 同じでも、ドリブルが とても 得意な 味方の 1対1 なら 有利（質的優位）。大事なのは、1対1 を する 場所と 状況。ここは 相手の 陣地の サイドで、近くに ほかの 相手も いないから、勝負する チャンス。うけたら にげずに、相手の いない ほうへ。相手が 足を 出した しゅん間に タップで ぬく！ ぬいたら、出てきた CB の うしろへ ふわりと スルーパス。FW が 頭から 飛びこんで 決める！',
    mission: { goal: 'スルーパスで ゴール！', key: 'ドリブル名人に、1対1 を わたす' },
    book: [
      { pages: '20-21', title: '5つの 優位性 ⑤ 質的優位', text: '人数が 同じでも、選手 1人の 力が 相手より 上なら 有利に なる。図の「抜く ドリブル」は、相手の 正面ではなく わきを 通っている。' },
      { pages: '102-103', title: '「ドリブラータイプ」が 理解すべき 3つの コンセプト', text: 'ドリブルが 得意な 選手ほど、目の前の 相手を ぬくことだけに 必死に なるのは 危ない。相手の 目を 自分に 集めれば、味方に スペースが できる。' },
    ],
    players: roster(['h6', 'h8', 'h7', 'h9'], ['a8', 'a6', 'a3', 'a4', 'gk'], 'gk'),
    start: 'bd2-1',
    beats: byId(beats),
  };
}

function separateStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd3-1',
      caption: 'CB の 前に 集まっている。MF は どこへ？',
      holder: 'h4',
      mover: 'h8',
      positions: at({ h4: [0, -20], h8: [-5, -8], h10: [5, -8], h9: [0, 6], a8: [-3, -5], a6: [3, -5], a4: [0, 9] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' }, h10: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -18, y: -8 }, grade: 'cool', result: { type: 'next', beat: 'bd3-2' }, note: 'はなれる サポート！ 外へ 広がると、相手は ついていくか 中に 残るか 迷う' },
        { kind: 'support', to: 'h8', spot: { x: -4, y: -9 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'まん中に 集まった まま。相手 1人に すぐ つかまった' },
      ],
    },
    {
      id: 'bd3-2',
      caption: '1人 ついてきた。もう 1人の MF は？',
      holder: 'h4',
      mover: 'h10',
      positions: at({ h4: [0, -20], h8: [-18, -8], h10: [5, -8], h9: [0, 6], a8: [-10, -6], a6: [3, -5], a4: [0, 9] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h10', spot: { x: 18, y: -8 }, grade: 'cool', result: { type: 'next', beat: 'bd3-3' }, note: '反対へも 広がった。相手と 相手の きょりが 広がる（分断）' },
        { kind: 'support', to: 'h10', spot: { x: 5, y: -10 }, grade: 'risky', result: { type: 'lost', by: 'a6', how: 'pressed' }, note: 'まん中に 残ると、相手の MF に つかまった' },
      ],
    },
    {
      id: 'bd3-3',
      caption: '左は ついてきて、右は 残った。どこが あいた？',
      holder: 'h4',
      positions: at({ h4: [0, -20], h8: [-18, -8], h10: [18, -8], h9: [-3, -2], a8: [-13, -7], a6: [6, -6], a4: [-2, 4] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'clear' }, note: '外へ ついていった 相手の 内側が あいた。まん中を 通して 前進！' },
        { kind: 'pass', to: 'h10', grade: 'good', result: { type: 'clear' }, note: '中に 残った 相手の 外へ。ボールを 保持できた。まん中の 前進も ねらえた' },
      ],
    },
  ];
  return {
    id: 'bd-separate',
    title: '広がって 分ける',
    theme: 'はなれる サポートで 固定と 分断',
    tip: 'ボールの 前に 集まると、相手は 少ない 人数で 守れる。外へ 広がろう。相手が ついてきたら 内側が あく（前進）。相手が 中に 残ったら 外が あく（保持）。相手の 反応を 見て えらぼう。',
    mission: { goal: '広がって、あいた ほうへ！', key: 'ついてきたら 中、残ったら 外' },
    book: [
      { pages: '24-25', title: '「固定」と「分断」', text: 'はなれる サポートで 相手を 外へ 引っぱる（固定）と、相手と 相手の 間が 広がる（分断）。ついてくれば 中を 通して 前進、中を 守れば 外で 保持する。' },
    ],
    players: roster(['h4', 'h8', 'h10', 'h9'], ['a8', 'a6', 'a4']),
    start: 'bd3-1',
    beats: byId(beats),
  };
}

function fourthManStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd4-1',
      caption: 'いまは フリー。パスの 道が あいて いるのは だれ？',
      holder: 'h4',
      positions: at({ h4: [-8, -18], h9: [-8, 0], h6: [6, -10], h11: [-24, 3], a5: [-8, 3.5], a6: [0, -13], a3: [-19.5, -2] }),
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'bd4-2' }, note: 'まん中の 道が あいていた！ 相手は 受ける 味方の うしろに いるから、足元へ 通る' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'good', result: { type: 'next', beat: 'bd4-1b' }, note: 'フリーだから 前へ 運んだ。相手が 出てくるまで、道を 見る 時間が できる' },
        { kind: 'pass', to: 'h6', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '右の 道には 相手が 立っていた。あいていたのは まん中' },
        { kind: 'pass', to: 'h11', grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '左の 道には 相手が 立っていた。あいていたのは まん中' },
      ],
    },
    {
      id: 'bd4-1b',
      caption: '相手が 出てきた！ あいて いる 道は どこ？',
      holder: 'h4',
      positions: at({ h4: [-8, -12], h9: [-8, 1], h6: [6, -9], h11: [-24, 4], a5: [-8, 4.5], a6: [-4, -11.5], a3: [-19.5, 0.5] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'bd4-2' }, note: '運んで 相手を 引きつけ、あいている まん中へ 通した！' },
        { kind: 'pass', to: 'h6', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '右の 道には 相手が 立っていた。あいていたのは まん中' },
        { kind: 'pass', to: 'h11', grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '左の 道には 相手が 立っていた。あいていたのは まん中' },
      ],
    },
    {
      id: 'bd4-2',
      caption: '背中に 相手！ 前を 向ける 味方が 近い',
      holder: 'h9',
      positions: at({ h4: [-8, -14], h9: [-8, 0.5], h6: [2, -6], h11: [-24, 2.5], a5: [-8, 3], a6: [-2, -10], a3: [-20, 1] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'next', beat: 'bd4-3' }, note: '前を 向いた 味方へ 落とした。これで 3人目まで つながった' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '背中に 相手が いるのに 前を 向こうとして 取られた' },
      ],
    },
    {
      id: 'bd4-3',
      caption: '相手の うしろが あいた。4人目は どこへ？',
      holder: 'h6',
      mover: 'h11',
      positions: at({ h4: [-8, -14], h9: [-8, 1], h6: [2, -5], h11: [-24, 3], a5: [-8, 3.5], a6: [-1, -9.5], a3: [-20, 1] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -8, y: 15 }, grade: 'cool', result: { type: 'clear' }, through: at({ h4: [-6, -14], h9: [-11, 0], a5: [-7, 6], a6: [0, -9], a3: [-14, 8] }), note: '4人目の 動き！ 走りだすと 同時に パスが 出た。味方が 相手を 連れ出して あけた 場所で 受けて、前進！' },
        { kind: 'support', to: 'h11', spot: { x: -21.5, y: -1 }, grade: 'risky', result: { type: 'lost', by: 'a3', how: 'pressed' }, note: '足もとへ 寄ると、相手に つかまった。あいた 場所が あった' },
      ],
    },
  ];
  return {
    id: 'bd-fourth',
    title: '4人目で 前へ',
    theme: 'ボールなしの GIVER と 4人目',
    tip: 'さいしょは フリー。あわてず、だれへの 道が あいているか 見よう（前へ 運んでも いい）。右と 左の 道には 相手が 立っているけれど、まん中の 道は あいている。まん中に 下りた 味方は、相手を 連れてきて うしろに 場所を 作る。ボールに さわらなくても 味方を 助ける GIVER だ。ボールが 回る あいだに、4人目が その 場所へ 走りこもう。',
    mission: { goal: '4人目が あいた 場所で 受けろ！', key: '連れ出して あけ、4人目が 使う' },
    book: [
      { pages: '26-27', title: '選手間の 関係性と ふたつの「GIVER」', text: 'ボールを 持つ 人と 受ける 人の 間に、時間と 場所を プレゼントする GIVER が いる。ボールなしで 助ける GIVER が いると、3人目・4人目の 動きで 受けられる。' },
    ],
    players: roster(['h4', 'h9', 'h6', 'h11'], ['a5', 'a6', 'a3']),
    start: 'bd4-1',
    beats: byId(beats),
  };
}

function continueStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd5-1',
      caption: 'SB の 前が ふさがれた。CB は どこで 助ける？',
      holder: 'h2',
      mover: 'h4',
      positions: at({ h2: [-24, -18], h4: [-12, -16], h5: [6, -28], h6: [-4, -16], h3: [24, -18], a11: [-22, -15], a9: [-9, -13], a8: [-4, -11], a7: [2, -9] }),
      tags: { h2: { name: 'SB', role: 'サイド' }, h4: { name: 'CB', role: 'うしろの まん中' }, h5: { name: 'CB', role: '反対の うしろ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h4', spot: { x: -16, y: -27 }, grade: 'cool', result: { type: 'next', beat: 'bd5-2' }, note: '安全サポート！ ななめ うしろに 下がって、つまった SB の 逃げ道に なった' },
        { kind: 'support', to: 'h4', spot: { x: -15, y: -13 }, grade: 'risky', result: { type: 'lost', by: 'a9', how: 'pressed' }, note: '前で 待つと、相手の FW の すぐ そば。つまった 味方は そこへ 出せない' },
      ],
    },
    {
      id: 'bd5-2',
      caption: 'うしろの CB へ 逃がそう',
      holder: 'h2',
      positions: at({ h2: [-24, -18], h4: [-16, -27], h5: [8, -27], h6: [-3, -18], h3: [25, -16], a11: [-23, -15.5], a9: [-11, -20], a8: [-3, -13], a7: [2.5, -10] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h4', grade: 'good', result: { type: 'next', beat: 'bd5-3' }, note: 'つまる 前に うしろへ。ボールを 失わずに すんだ' }],
    },
    {
      id: 'bd5-3',
      caption: 'FW が 出てきた。反対の CB が 開いている',
      holder: 'h4',
      positions: at({ h2: [-24, -17], h4: [-16, -27], h5: [12, -24], h6: [-2, -20], h3: [26, -14], a11: [-22, -16], a9: [-13, -23], a8: [-2, -14], a7: [3, -11] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h5', grade: 'cool', result: { type: 'next', beat: 'bd5-4' }, note: '反対へ！ 継続サポートの CB へ つないで、相手の いない ほうへ ボールを 動かした' },
        { kind: 'pass', to: 'h6', grade: 'good', result: { type: 'clear' }, note: 'FW が 出てきた ぶん、まん中の ボランチ への 道が あいた。これも 前進' },
      ],
    },
    {
      id: 'bd5-4',
      caption: '反対は 広い！ SB が 上がる',
      holder: 'h5',
      positions: at({ h2: [-24, -16], h4: [-14, -26], h5: [12, -24], h6: [-1, -19], h3: [26, -12], a11: [-20, -17], a9: [-8, -23], a8: [1, -15], a7: [6, -12] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: 'つまったら うしろで 安全に、そこから 反対へ。ボールを 動かしながら 前進の チャンスを 見つけた！' }],
    },
  ];
  return {
    id: 'bd-continue',
    title: 'うしろで つないで 反対へ',
    theme: '安全サポートと 継続サポート',
    tip: '前を ふさがれた 味方には、ななめ うしろで 助けよう（安全サポート）。うしろで 受けたら、反対の 味方が 待っている（継続サポート）。ボールを 動かして、あいた ほうから 前へ。',
    mission: { goal: 'うしろを 通して 反対へ！', key: 'つまったら うしろ、そこから 反対' },
    book: [
      { pages: '36-37', title: '安全サポートと 継続サポート', text: '安全サポートは、つめられた 味方に 逃げ道を 作る。継続サポートは、ボールを 保持しながら 前進の チャンスを 探す。うしろの 味方に 相手が 出てきたら、まん中への 道も あく。' },
    ],
    players: roster(['h2', 'h4', 'h5', 'h6', 'h3'], ['a11', 'a9', 'a8', 'a7']),
    start: 'bd5-1',
    beats: byId(beats),
  };
}

function onLineStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd6-1',
      caption: 'FW と MF の 間。ボランチは どこで 受ける？',
      holder: 'h4',
      mover: 'h6',
      positions: at({ h4: [-4, -24], h6: [0, -19], h8: [-9, -1], h9: [2, 8], a9: [-8, -14], a10: [6, -14], a8: [-5, -5], a6: [6, -5], a4: [2.6, 10], a5: [1.6, 5.8] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h6: { name: 'ボランチ', role: 'まん中の うしろより' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: -1, y: -14 }, grade: 'cool', draws: { ids: ['a9', 'a10'], headline: 'FW 2人を ひきつけた！', sideOn: 'ボールを 見ながら、左右も 目の はしで' }, result: { type: 'next', beat: 'bd6-2' }, note: '間に 立つと、FW が 中へ 寄って 外が あく！ FW 2人と 同じ 線の 上（ライン上）なら、うしろの MF とは まだ はなれていて、前を 向く 場所が ある' },
        { kind: 'support', to: 'h6', spot: { x: 0, y: -8 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'MF の すぐ 前まで 行きすぎた。受けた しゅん間に 寄せられた' },
      ],
    },
    {
      id: 'bd6-2',
      caption: 'ライン上の ボランチへ',
      holder: 'h4',
      positions: at({ h4: [-4, -24], h6: [-1, -14], h8: [-9, -1], h9: [2, 8], a9: [-5, -14.5], a10: [3, -14.5], a8: [-5, -5], a6: [6, -5], a4: [2.6, 10], a5: [1.6, 5.8] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h6', grade: 'good', result: { type: 'next', beat: 'bd6-3' }, note: 'FW の 間を 通した' }],
    },
    {
      id: 'bd6-3',
      caption: 'うしろは 遠い。どっちへ トラップする？',
      holder: 'h6',
      positions: at({ h4: [-4, -24], h6: [-1, -14], h8: [-9, -0.5], h9: [2, 8], a9: [-5, -16], a10: [3, -16], a8: [-5, -5], a6: [6, -5], a4: [2.6, 10], a5: [1.6, 5.8] }),
      timeLimit: 3,
      options: [
        { kind: 'touch', dir: { x: 0.2, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'bd6-4' }, note: 'ターン！ ライン上で 受けたから、前を 向く 場所が あった' },
        { kind: 'touch', dir: { x: -1, y: -0.3 }, grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '戻ってきた FW の ほうへ トラップして しまった' },
      ],
    },
    {
      id: 'bd6-4',
      caption: '前を 向いた！ でも 味方には 相手が ついている',
      holder: 'h6',
      positions: at({ h4: [-4, -24], h6: [0, -12], h8: [-9, 0], h9: [2, 8], a9: [-4, -16], a10: [4, -16], a8: [-5, -5], a6: [6, -5], a4: [2.6, 10], a5: [1.6, 5.8] }),
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'bd6-5' }, note: '運ぶ ドリブル！ 相手の 目の 前に 出ていくと、相手は ボールが 気に なって 中へ 寄る。その すきに、左の 味方が 外へ 開いた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5' }, note: 'FW は 前と うしろから CB 2人に はさまれていて、パスの 道が なかった' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '左の 味方は MF の かげに いて、パスの 道が なかった。先に 運んで、MF を 中へ ひきつけよう' },
      ],
    },
    {
      id: 'bd6-5',
      caption: 'MF が 寄ってきた！ 左の 味方が 外へ 開いた',
      backSteps: ['h8'],
      holder: 'h6',
      positions: at({ h4: [-4, -22], h6: [0, -7], h8: [-16, 0.5], h9: [2, 8], a9: [-3, -14], a10: [4, -14], a8: [-2, -3], a6: [4, -3], a4: [2.6, 10], a5: [1.6, 5.8] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: 'ライン上で 受けて ターン、運んで 相手を 中へ 集め、あいた 外へ。前進サポートの お手本！' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '寄ってきた MF に つかまった。引きつけたら はなそう' },
      ],
    },
  ];
  return {
    id: 'bd-online',
    title: 'ライン上で 受けて ターン',
    theme: '前進サポート',
    tip: '相手の FW と 同じ 線の 上（ライン上）で 受けよう。FW 2人の 間に 立つだけで、2人を 中へ ひきつけられる。下がる あいだに 左右へ フリックして、ボールを 見たまま 両側の FW を 目の はしに 入れよう。うしろの MF から はなれているので、前を 向ける。前を 向いたら 運ぶ。相手の 目の 前に 出ると、相手は 気に なって 寄ってくる。その とき 外へ 開いた 味方が フリーに なる。',
    mission: { goal: 'ライン上で ターンして、外へ！', key: 'うしろの 相手と、きょりを 取る' },
    book: [
      { pages: '38-39', title: '前進サポートと 超えるサポート', text: 'ライン上の 前進サポートは、2列目の 相手と きょりが あるので ターンして 前へ 運べる。相手の 目の 前に 出ることで、相手を 内側に 固定する 効果も ある。' },
    ],
    players: roster(['h4', 'h6', 'h8', 'h9'], ['a9', 'a10', 'a8', 'a6', 'a4', 'a5']),
    start: 'bd6-1',
    beats: byId(beats),
  };
}

function fakeOutsideStage(): Stage {
  const fwd: Spots = { h4: [-10, -28], h3: [26, -20], h8: [10, -8], a9: [-2, -22], a6: [-6, -10] };
  const beats: Beat[] = [
    {
      id: 'bd7-1',
      caption: 'MF への 道は せまい。どっちへ トラップする？',
      holder: 'h5',
      positions: at({ ...fwd, h5: [10, -26], a11: [13, -15], a8: [7, -13] }),
      tags: { h5: { name: 'CB', role: 'うしろの まん中' }, h3: { name: 'SB', role: 'サイドで 幅を 取る' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      timeLimit: 3.5,
      options: [
        { kind: 'touch', dir: { x: 1, y: 0.3 }, grade: 'cool', result: { type: 'next', beat: 'bd7-2' }, note: '体と 顔を 外へ 向けた。相手は「外へ 出す」と 思って 外へ ずれる' },
        { kind: 'touch', dir: { x: -1, y: 0.2 }, grade: 'ok', result: { type: 'next', beat: 'bd7-2b' }, note: '内へ 向いた。相手は まん中を しめた まま' },
      ],
    },
    {
      id: 'bd7-2',
      caption: 'ウイングが 外へ ずれた！ 間は？',
      holder: 'h5',
      positions: at({ ...fwd, h5: [11, -25.5], a11: [18, -17], a8: [6, -12] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: '見せかけて 縦！ 外を 見せた ぶん、相手の 間が 広がった' },
        { kind: 'pass', to: 'h3', grade: 'good', result: { type: 'clear' }, note: '外へ つないだ。でも 相手の 間が 広がって、縦も あいていた' },
      ],
    },
    {
      id: 'bd7-2b',
      caption: '間は せまい まま。どこへ？',
      holder: 'h5',
      positions: at({ ...fwd, h5: [9, -25.5], a11: [12, -15], a8: [8, -13] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h3', grade: 'good', result: { type: 'clear' }, note: '間が せまい ときは むりに 縦を ねらわず、外へ。体の 向きで 相手を 動かせば 縦も ねらえた' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a11' }, note: '相手の 間が せまく、縦パスを カットされた' },
      ],
    },
  ];
  return {
    id: 'bd-fake',
    title: '見せかけて 縦',
    theme: 'パスコースを かくす',
    tip: '受ける とき、体と 顔を 外の 味方へ 向けよう。相手は 外へ 出すと 思って ずれる。相手と 相手の 間が 広がったら 縦へ。広がらなければ、そのまま 外へ。',
    mission: { goal: '外を 見せて、縦へ 通せ！', key: '体の 向きで だまし、間を 見る' },
    book: [
      { pages: '44-45', title: 'パスコースを 隠す', text: '体と 顔の 向きで うその パスコースを 見せ、本当に 行きたい ほうへ 出す。外へ 向けば 相手の 間が 広がる。縦パスを 出す 前に、間が 十分 広いかを 見る。' },
    ],
    players: roster(['h5', 'h4', 'h3', 'h8'], ['a11', 'a8', 'a9', 'a6']),
    start: 'bd7-1',
    kickFrom: 'h4',
    beats: byId(beats),
  };
}

function carryGapStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd8-1',
      caption: 'SB への 道が ふさがれた。前には 2人の 間',
      holder: 'h4',
      positions: at({ h4: [-6, -24], h2: [-26, -16], h8: [-12, 0], h5: [10, -28], a9: [-17, -18.5], a10: [2, -17], a8: [-10, -3] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h2: { name: 'SB', role: 'サイド' } },
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'bd8-2' }, note: '人では なく、相手と 相手の 間へ 運んだ。2人とも ボールが 気に なって 中へ しぼる' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '外の 道は FW が ふさいでいた。先に 相手を 動かそう' },
      ],
    },
    {
      id: 'bd8-2',
      caption: '2人とも 中へ しぼった！ 外は？',
      holder: 'h4',
      positions: at({ h4: [-6, -19], h2: [-26, -14], h8: [-12, 0], h5: [10, -26], a9: [-9, -15.5], a10: [-2, -15], a8: [-10, -3] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'clear' }, note: '間へ 運んで 相手を 中へ 集め、あいた 外の SB へ！ 運ぶ ドリブルで 外を あけた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a10' }, note: '集まった 相手の 中へ つっこんで しまった' },
      ],
    },
  ];
  return {
    id: 'bd-carry-gap',
    title: '間へ 運んで 外を あける',
    theme: '相手と 相手の 間へ 運ぶ',
    tip: '外の 味方への 道が ふさがれていたら、相手と 相手の 間へ 運ぼう。人に 向かうのでは なく「間」に 向かうと、2人とも 中へ しぼる。外が あいたら すぐ 出そう。',
    mission: { goal: '間へ 運んで、外の SB へ！', key: '人より、間へ 運ぶ' },
    book: [
      { pages: '54-55', title: '固定する ための 運ぶドリブル ③ 相手の 間（縦）', text: '人に 向かうのでは なく、相手と 相手の 間に 向かって 運ぶ。相手は 内側に しぼり、守りが 分かれる。' },
    ],
    players: roster(['h4', 'h2', 'h8', 'h5'], ['a9', 'a10', 'a8']),
    start: 'bd8-1',
    beats: byId(beats),
  };
}

function carrySideStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd9-1',
      caption: '前への 道が ない。横へ 運んで、どこを ねらう？',
      holder: 'h5',
      positions: at({ h5: [8, -22], h4: [-12, -26], h8: [-8, -6], h10: [12, -4], a6: [-3, -12], a8: [10, -7], a9: [-9.3, -24.3], a10: [12, -18] }),
      tags: { h5: { name: 'CB', role: 'うしろの まん中' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' } },
      options: [
        { kind: 'dribble', dir: { x: -1, y: 0 }, grade: 'cool', result: { type: 'next', beat: 'bd9-2' }, note: '横へ 運んで、2人の 間に 入った！ 追ってきた 相手は「まかせる？」、前の 相手は「行く？」。マークの 受け渡しを ミスした すきに、前への 道が あく' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '相手の MF が 通り道に いた。先に 横へ 運んで 2人の 間を ねらい、受け渡しの ミスを さそおう' },
      ],
    },
    {
      id: 'bd9-2',
      caption: '相手が 受け渡しで 迷っている！ 今だ、前へ',
      holder: 'h5',
      positions: at({ h5: [1, -21], h4: [-12, -26], h8: [-12.5, -8.5], h10: [12, -4], a6: [-1.3, -16], a8: [9, -7], a9: [-8.8, -23.6], a10: [8, -19] }),
      thoughts: { a10: 'まかせる？', a6: '行く？' },
      backSteps: ['h8'],
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: '受け渡しの ミスを ついて、前の MF へ！ MF も 広がって 下がり、パスの 道を 作っていた' },
        { kind: 'dribble', dir: { x: -1, y: 0 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '運びすぎて、相手が「自分が 行く」と 決めて しまった。迷って いる うちに 出そう' },
      ],
    },
  ];
  return {
    id: 'bd-carry-side',
    title: '横へ 運んで 迷わせる',
    theme: '相手を 迷わせる ドリブル',
    tip: '前の 味方への 道が ふさがれていたら、横へ 運んで 相手 2人の 間を ねらおう。追ってきた 相手は「ついて いく？ まかせる？」、前の 相手は「出る？ 味方を 見る？」と 迷う。どちらが 行くか 決まらず、マークの 受け渡しを ミスしたら、その すきに 前へ 出そう。横へ 運ぶのは、この ミスを さそう ため。味方は 少し 広がりながら 下がって、パスの 道を 作ろう。',
    mission: { goal: '受け渡しの ミスを さそって 前へ！', key: '横へ 運んで、2人の 間を ねらう' },
    book: [
      { pages: '54-55', title: '固定する ための 運ぶドリブル ④ 相手の 間（横）', text: '横に 向かって 運ぶと、相手は 出るべきか ついていくべきか 迷う。プレスに 出た 相手の うしろで 受けられる。' },
    ],
    players: roster(['h5', 'h4', 'h8', 'h10'], ['a6', 'a8', 'a9', 'a10']),
    start: 'bd9-1',
    beats: byId(beats),
  };
}

function holdTwoStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd10-1',
      caption: 'FW が 1人で 来る。うしろに MF',
      holder: 'h4',
      positions: at({ h4: [-4, -24], h5: [12, -28], h8: [-12, -6], h6: [10, -4], a9: [-4, -19], a6: [1, -8], a8: [-9, -3] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h6: { name: 'ボランチ', role: 'まん中' } },
      options: [
        { kind: 'dribble', dir: { x: 0.5, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'bd10-2' }, note: 'FW の 横を 運んで こえた！ 1人目を こえた' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'MF には 相手が ついていた' },
      ],
    },
    {
      id: 'bd10-2',
      caption: 'FW を こえた。MF は まだ 待っている',
      holder: 'h4',
      positions: at({ h4: [0, -17], h5: [12, -24], h8: [-12, -5], h6: [10, -4], a9: [-3, -20], a6: [1, -8], a8: [-9, -2] }),
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'bd10-3' }, note: '相手の MF に 向かって さらに 運んだ。相手の MF は 出るしか ない' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'bd10-3b' }, note: 'つながった。でも 相手の MF が まだ 動いていないので、ボランチに すぐ 寄せられる' },
      ],
    },
    {
      id: 'bd10-3',
      caption: 'MF が 出てきた！ 2人を 引きつけた',
      holder: 'h4',
      positions: at({ h4: [0, -12], h5: [4, -24], h8: [-12, -4], h6: [10, -4], a9: [-2, -16], a6: [0, -8.5], a8: [-8, -2] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'clear' }, note: '1人目を こえ、2人目を 引き出して から パス。2人を 固定して 味方に 場所を 作った！' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '出てきた 相手の MF に つかまった。引きつけたら はなそう' },
      ],
    },
    {
      id: 'bd10-3b',
      caption: '寄ってきた。前を 向いている CB へ',
      holder: 'h6',
      positions: at({ h4: [0, -15], h5: [12, -22], h8: [-12, -4], h6: [10, -4], a9: [-3, -19], a6: [7, -5], a8: [-8, -2] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h4', grade: 'good', result: { type: 'next', beat: 'bd10-2' }, note: '戻して やり直し。こんどは 相手の MF を 引き出してから' }],
    },
  ];
  return {
    id: 'bd-hold2',
    title: '2人を 引きつけて パス',
    theme: '運んで こえて、次も 固定',
    tip: '1人目の 相手を 運んで こえたら、すぐ 出さない。次の ラインの 相手に 向かって 運ぼう。その 相手が 出てきたら、2人を 引きつけた ことに なる。そこで フリーの 味方へ。',
    mission: { goal: '2人を 引きつけて ボランチ へ！', key: 'こえても、もう 1人 引き出す' },
    book: [
      { pages: '54-55', title: '固定する ための 運ぶドリブル ② 向かい合う 相手＋次の ライン', text: '向かい合う 相手を 運んで こえた あと、次の ラインで 待つ 相手（カバー）に 向かって 運ぶ。2人を 固定してから、味方に 時間と 場所を わたす。' },
    ],
    players: roster(['h4', 'h5', 'h8', 'h6'], ['a9', 'a6', 'a8']),
    start: 'bd10-1',
    beats: byId(beats),
  };
}

function keeperDirectStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd11-1',
      caption: '1人ずつ マークされた。前へ 出せない',
      holder: 'h4',
      positions: at({ h1: [0, -47], h4: [-14, -34], h5: [14, -34], h6: [2, -22], h8: [-14, -12], h10: [12, -10], a9: [-12, -30], a11: [-20, -27], a10: [12, -31], a8: [2, -19], a6: [-2, -6], a7: [6, 0] }),
      tags: { h1: { name: 'GK', role: 'ゴールキーパー：いちばん うしろ' }, h4: { name: 'CB', role: 'うしろの まん中' }, h6: { name: 'ボランチ', role: 'まん中' } },
      options: [
        { kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'next', beat: 'bd11-2' }, note: 'GK へ バックパス。にげでは なく、相手を 前へ さそい出す わな' },
        { kind: 'pass', to: 'h6', grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'ボランチ には うしろから ぴったり ついていた' },
      ],
    },
    {
      id: 'bd11-2',
      caption: 'みんな 出てきた！ その うしろは？',
      holder: 'h1',
      positions: at({ h1: [0, -47], h4: [-16, -36], h5: [16, -36], h6: [-1, -18], h8: [-14, -12], h10: [12, -10], a9: [-4, -38], a11: [-15, -34], a10: [14.5, -34.5], a8: [3, -27], a6: [-2, -7], a7: [6, -1] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'next', beat: 'bd11-3' }, note: 'GK から 相手の うしろの ボランチへ 直接！ 前へ 出た 相手を まとめて こえた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a11', how: 'pressed' }, note: 'CB には 相手が 寄せきっていた' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a10', how: 'pressed' }, note: '反対の CB にも 相手が ついていた' },
      ],
    },
    {
      id: 'bd11-3',
      caption: '前を 向いた！ 前は 3対2',
      holder: 'h6',
      positions: at({ h1: [0, -46], h4: [-16, -34], h5: [16, -34], h6: [-1, -17], h8: [-14, -10], h10: [12, -8], a9: [-5, -36], a11: [-15, -32], a10: [14, -32], a8: [3, -24], a6: [-2, -6], a7: [6, 0] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'clear' }, note: 'バックパスで 相手を 前へ 出し、その うしろの フリーマンを 使って 前進！' },
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'clear' }, note: '3対2 で 前進。どちらの MF も あいていた' },
      ],
    },
  ];
  return {
    id: 'bd-gk-direct',
    title: 'GK から 相手の うしろへ',
    theme: 'バックパスで さそい出す',
    tip: '前へ 出す 道が ないときの GK への バックパスは、にげじゃない。相手が GK へ 寄せに 出ると、その うしろに フリーの 味方が 生まれる。GK から 直接 そこへ 出そう。',
    mission: { goal: 'GK から うしろの ボランチ へ！', key: 'さそい出して、うしろを 使う' },
    book: [
      { pages: '60-61', title: 'GK への バックパスが チームに もたらす 効果', text: 'つまった ときは GK への バックパスで、相手の プレスを こちらの ゴールの ほうへ さそい出す。前がかりに なった 相手の ブロックの うしろで、フリーマンを 見つける。' },
    ],
    players: roster(['h1', 'h4', 'h5', 'h6', 'h8', 'h10'], ['a9', 'a11', 'a10', 'a8', 'a6', 'a7']),
    start: 'bd11-1',
    beats: byId(beats),
  };
}

function sbSpaceStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd12-1',
      caption: 'ウイングの うしろで、SB は どう 受ける？',
      holder: 'h4',
      mover: 'h2',
      positions: at({ h4: [-10, -24], h2: [-24, -14], h11: [-16, 12], h8: [-6, -4], a11: [-17, -19], a2: [-22, 6], a8: [-4, 0] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h2: { name: 'SB', role: 'サイド' }, h11: { name: 'WG', role: 'ウイング：サイドの 前' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: -26, y: -4 }, grade: 'cool', result: { type: 'next', beat: 'bd12-2' }, note: '前の スペースへ 走りながら 受ける。パスは 足もとでは なく、その 先へ' },
        { kind: 'support', to: 'h2', spot: { x: -23, y: -16 }, grade: 'risky', result: { type: 'lost', by: 'a11', how: 'pressed' }, note: '止まって 足もとで 待つと、戻ってきた ウイングに 寄せられた' },
      ],
    },
    {
      id: 'bd12-2',
      caption: 'SB が 前へ 走り出した',
      holder: 'h4',
      positions: at({ h4: [-10, -24], h2: [-26, -4], h11: [-16, 13], h8: [-6, -3], a11: [-20, -17], a2: [-22, 7], a8: [-4, 1] }),
      timeLimit: 3.5,
      opening: { at: { x: -25, y: 0 }, radius: 3 },
      options: [{ kind: 'pass', to: 'h2', space: { x: -25, y: 0 }, grade: 'cool', result: { type: 'next', beat: 'bd12-3' }, note: 'SB の 前の スペースへ。走ったまま 受けて、ウイングを 置きざりに した' }],
    },
    {
      id: 'bd12-3',
      caption: 'SB が 出てきた！ その うしろに WG',
      holder: 'h2',
      positions: at({ h4: [-10, -20], h2: [-25, 0], h11: [-14, 12], h8: [-6, 0], a11: [-22, -8], a2: [-22, 8], a8: [-3, 4] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'clear' }, note: '前の スペースで 受けたから、勢いの まま 次の ラインも こえられた！' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '出てきた SB に つかまった' },
      ],
    },
  ];
  return {
    id: 'bd-sb-space',
    title: 'SB の 前の スペースへ',
    theme: '足もとより、その 先へ',
    tip: 'SB が 相手の うしろの 高さに いても、止まって 足もとで 受けると 相手が 戻って 間に合う。前の スペースへ 走りながら 受けよう。パスも その 先へ。',
    mission: { goal: '前の スペースで 受けて、WG へ！', key: '止まらず、前で 受ける' },
    book: [
      { pages: '66-67', title: 'ビルドアップの キーマン SB の 3つの 高さ', text: '相手の 背中の 高さを 取っても、パスが 手前（足もと）に 入ると 相手の 戻りが 間に合って しまう。前進したい ときは、背中の 先の スペースで 受ける。' },
    ],
    players: roster(['h4', 'h2', 'h11', 'h8'], ['a11', 'a2', 'a8']),
    start: 'bd12-1',
    beats: byId(beats),
  };
}

function squareThreeStage(): Stage {
  const square: Spots = { a9: [-18, -16], a10: [-2, -16], a8: [-18, 0], a6: [-2, 0] };
  const beats: Beat[] = [
    {
      id: 'bd13-1',
      caption: '4人の 四角形。MF は どこで 受ける？',
      holder: 'h4',
      mover: 'h8',
      positions: at({ ...square, h4: [-14, -27], h2: [-28, -14], h6: [6, -24], h8: [-10, -6], a11: [-19, -23] }),
      tags: { h4: { name: 'CB', role: 'うしろの まん中' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' }, h2: { name: 'SB', role: 'サイド' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -14, y: -11 }, grade: 'cool', result: { type: 'next', beat: 'bd13-2' }, note: 'CB の まっすぐ 前の 小四角形③！ 縦パスが すぐ 届き、外の SB にも 近い' },
        { kind: 'support', to: 'h8', spot: { x: -6, y: -12 }, grade: 'risky', result: { type: 'lost', by: 'a10', how: 'pressed' }, note: '小四角形①は 相手の FW に 近く、ななめの パスは 時間が かかる。FW が 寄せてきた' },
        { kind: 'support', to: 'h8', spot: { x: -14, y: -3 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: '奥の 小四角形④は 相手の MF に 近い。SB への 落としも カットされやすい' },
      ],
    },
    {
      id: 'bd13-2',
      caption: '小四角形③へ 縦パス',
      holder: 'h4',
      positions: at({ ...square, h4: [-14, -27], h2: [-28, -14], h6: [6, -24], h8: [-14, -11], a11: [-19, -24] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'bd13-3' }, note: 'まっすぐ 縦に 入った。短い 時間で 届く' }],
    },
    {
      id: 'bd13-3',
      caption: '背中に MF！ ウイングは 戻れていない',
      holder: 'h8',
      positions: at({ a9: [-18, -16], a10: [-4, -15], a8: [-15, -6], a6: [-3, -2], h4: [-14, -25], h2: [-28, -14], h6: [6, -22], h8: [-14, -11], a11: [-20, -21] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'clear' }, note: '近くの SB へ 落とした！ ボールが 速く 回ると、ウイングの 戻りが 間に合わない' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '背中の 相手の MF に 取られた' },
      ],
    },
  ];
  return {
    id: 'bd-square3',
    title: '小四角形③で 受ける',
    theme: 'まっすぐ 前で、速く 回す',
    tip: '相手 4人の 四角形の 中にも、受ける 場所は いろいろ。ボールの まっすぐ 前（③）なら 縦パスが すぐ 届き、外の 味方へも 近い。ボールを 速く 回すと、相手は 戻りが 間に合わない。',
    mission: { goal: '③で 受けて、外の SB へ！', key: 'ななめより、まっすぐ 前' },
    book: [
      { pages: '74-75', title: '各小四角形における サポートの ポイント ②', text: '①は ななめの パスで 時間が かかり、外の 味方とも 遠い。③は 縦に まっすぐ パスが 入るので、速い ボール回しで 相手の ウイングの 戻りを 間に合わせない。④は 落としを カットされやすい。' },
    ],
    players: roster(['h4', 'h2', 'h6', 'h8'], ['a9', 'a10', 'a8', 'a6', 'a11']),
    start: 'bd13-1',
    beats: byId(beats),
  };
}

function nextSquareStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'bd14-1',
      caption: '1列 前の 四角形。MF は どこへ？',
      holder: 'h6',
      mover: 'h8',
      positions: at({ h6: [-4, -2], h8: [-2, 20], h11: [-26, 8], h4: [8, -12], a8: [-12, 8], a6: [2, 8], a2: [-14, 22], a4: [1, 23], a9: [-2, -8] }),
      tags: { h6: { name: 'ボランチ', role: 'まん中' }, h8: { name: 'MF', role: 'まん中と サイドの あいだ' }, h11: { name: 'WG', role: 'ウイング：サイドの 前' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h8', spot: { x: -6, y: 15 }, grade: 'cool', result: { type: 'next', beat: 'bd14-2' }, note: '四角形の まん中へ 下りた。相手の MF と DF の どちらからも はなれている' },
        { kind: 'support', to: 'h8', spot: { x: 0, y: 20 }, grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'DF の すぐ 前で 待つと、受けた しゅん間に 寄せられた' },
      ],
    },
    {
      id: 'bd14-2',
      caption: '四角形の 中で フリー',
      holder: 'h6',
      positions: at({ h6: [-4, -2], h8: [-6, 15], h11: [-26, 9], h4: [8, -12], a8: [-11, 9], a6: [2, 9], a2: [-14, 21], a4: [0, 22], a9: [-2, -7] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'bd14-3' }, note: '相手の MF の 列を こえて、四角形の 中へ' }],
    },
    {
      id: 'bd14-3',
      caption: '寄ってきた。WG が 外へ 走る',
      holder: 'h8',
      positions: at({ h6: [-3, 2], h8: [-6, 15], h11: [-22, 20], h4: [8, -8], a8: [-8, 11], a6: [0, 11], a2: [-15, 22], a4: [-2, 19], a9: [-2, -4] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'clear' }, note: '四角形の 中で 引きつけて、外の スペースの 3人目へ！ 1列 前でも 同じ 考え方で 前進できた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '前の DF に つかまった' },
      ],
    },
  ];
  return {
    id: 'bd-next-square',
    title: '1列 前の 四角形',
    theme: '相手の MF と DF の 間でも 小四角形',
    tip: '相手の FW と MF の 間だけで なく、MF と DF の 間（1列 前）にも 四角形が ある。その まん中で 受けて 相手を 引きつけ、外の スペースへ 走る 3人目に 出そう。',
    mission: { goal: '1列 前の 四角形から、外の WG へ！', key: 'まん中で 受けて、3人目へ' },
    book: [
      { pages: '70-71', title: 'ハイプレスを かわす ための 5つの「小四角形」', text: '前進の じくの 四角形でも、1列 前の 四角形でも 考え方は 同じ。中の 選手を 通して、外に できた スペースを 3人目が 使う。中で 受ける 位置しだいで、次の ラインの 相手に 取られやすく なる。' },
    ],
    players: roster(['h6', 'h8', 'h11', 'h4'], ['a8', 'a6', 'a2', 'a4', 'a9']),
    start: 'bd14-1',
    beats: byId(beats),
  };
}

export const buildStages: Stage[] = [wallThreeStage(), soloStage(), separateStage(), fourthManStage(), continueStage(), onLineStage(), fakeOutsideStage(), carryGapStage(), carrySideStage(), holdTwoStage(), keeperDirectStage(), sbSpaceStage(), squareThreeStage(), nextSquareStage()];

import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));

function blindZoneStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn1-1',
      caption: 'SB は ボールばかり 見ている。ウイングは どこへ？',
      holder: 'h8',
      mover: 'h11',
      positions: at({ h8: [-12, 28], h11: [-29, 33], h9: [1, 40], a2: [-20, 34], a6: [-5, 31], a4: [-8, 40.5], a5: [4, 41], a3: [14, 39], gk: [0, 50] }),
      tags: { h8: { name: 'MF', role: 'ボールを 持つ' }, h11: { name: 'WG', role: 'いちばん 外の 幅に いる' }, a2: { name: 'SB', role: 'ボールを 見ている' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -17, y: 41 }, grade: 'cool', result: { type: 'next', beat: 'fn1-2' }, note: 'SB の 背中へ！ ボールを 見ている SB には 見えない 場所（死角）' },
        { kind: 'support', to: 'h11', spot: { x: -29, y: 35.5 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'SB の 前で 足元に もらうと、すぐ 寄せられた' },
      ],
    },
    {
      id: 'fn1-2',
      caption: '背中に 入った！ CB と SB の 間へ',
      holder: 'h8',
      positions: at({ h8: [-12, 28.5], h11: [-17, 40.5], h9: [1, 40.5], a2: [-21, 34.5], a6: [-5, 31.5], a4: [-7.5, 41], a5: [4, 41], a3: [13, 39.5], gk: [-1, 50] }),
      timeLimit: 3,
      opening: { at: { x: -15, y: 45 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h11', space: { x: -15, y: 45 }, grade: 'cool', result: { type: 'next', beat: 'fn1-3' }, note: 'CB と SB の 間へ！ 足元では なく 背中へ 出したから、ラインを 一気に こえた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'まん中の FW には CB が ついていた' },
        { kind: 'dribble', dir: { x: 0.2, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a6' }, note: '持ちすぎて、まん中の 相手に つかまった' },
      ],
    },
    {
      id: 'fn1-3',
      caption: '背中で 受けた！ 決めよう',
      holder: 'h11',
      positions: at({ h8: [-11, 31], h11: [-15, 45], h9: [1, 43], a2: [-19, 38], a6: [-6, 33], a4: [-10, 43], a5: [3, 44], a3: [12, 41], gk: [-4, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '幅が あったから、深さ（背中）を つけた' }],
    },
  ];
  return {
    id: 'fn-blind',
    title: '死角へ 抜ける',
    theme: 'SB の 背中は 見えない',
    tip: 'ボールが 反対から 来ると、相手の SB は ボールばかり 見る。その 背中は 見えない 場所（死角）。いちばん 外の 味方は 背中へ 走り、パスは 足元では なく CB と SB の 間へ 出そう。',
    mission: { goal: 'SB の 背中から ゴール！', key: '足元より、CB と SB の 間' },
    book: [
      { pages: '114-115', title: '最終幅が 相手の「死角」ゾーンに デスマルケ', text: 'ボールを 見ている SB の 背中は 死角。幅が あるから 深さを つける。パスは 足元では なく CB と SB の 間へ 出すと、一気に ラインを こえられる。' },
    ],
    players: roster(['h8', 'h11', 'h9'], ['a2', 'a6', 'a4', 'a5', 'a3', 'gk'], 'gk'),
    start: 'fn1-1',
    beats: byId(beats),
  };
}

function hideRunStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn2-1',
      caption: 'MF の うしろに DF。どう 動く？',
      holder: 'h7',
      mover: 'h8',
      positions: at({ h7: [26, 37], h8: [15, 35], h9: [2, 42], h10: [6, 28], a3: [27.5, 40], a8: [14, 38.5], a6: [5, 32], a4: [8, 44], a5: [-1, 44.5], gk: [2, 50] }),
      tags: { h7: { name: 'WG', role: 'ボールを 持つ ウイング' }, h8: { name: 'MF', role: '裏を ねらう' }, a8: { name: 'DF', role: 'マークしている' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h8', spot: { x: 20, y: 36 }, grade: 'cool', result: { type: 'next', beat: 'fn2-2' }, note: '足元で もらう ふり！ DF は 前へ ついてきた' },
        { kind: 'support', to: 'h8', spot: { x: 17, y: 44 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'いきなり 裏へ 走ると、見ていた DF が いっしょに 下がって ついてきた' },
      ],
    },
    {
      id: 'fn2-2',
      caption: 'DF が 前へ つられた！ 今だ',
      holder: 'h7',
      mover: 'h8',
      positions: at({ h7: [26, 37.5], h8: [20, 36.3], h9: [2, 42.5], h10: [7, 30], a3: [27.5, 40.5], a8: [18.5, 38.8], a6: [5.5, 32.5], a4: [8.5, 44], a5: [-0.5, 44.5], gk: [2.5, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'support', to: 'h8', spot: { x: 19, y: 44.5 }, grade: 'cool', result: { type: 'next', beat: 'fn2-3' }, note: 'ゆっくりから 一気に 速く！ DF の 背中へ 抜けた' },
        { kind: 'support', to: 'h8', spot: { x: 22.5, y: 36 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: '足元で 待ったままだと、DF に うしろから 寄せられた' },
      ],
    },
    {
      id: 'fn2-3',
      caption: '背中へ 抜けた！ 出そう',
      holder: 'h7',
      positions: at({ h7: [26, 37.5], h8: [19.5, 43], h9: [2, 43], h10: [8, 32], a3: [27, 40.5], a8: [18, 39.5], a6: [5.5, 33], a4: [9, 44.5], a5: [0, 45], gk: [3, 50] }),
      timeLimit: 3,
      opening: { at: { x: 19, y: 47 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h8', space: { x: 19, y: 47 }, grade: 'cool', result: { type: 'next', beat: 'fn2-4' }, note: 'アシストゾーンへ！ 足元と 見せて 裏を とった' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '目の前の SB に つっこんで 取られた' },
      ],
    },
    {
      id: 'fn2-4',
      caption: 'アシストゾーン！ DF は 下がっていく',
      holder: 'h8',
      positions: at({ h7: [25, 39], h8: [19, 47], h9: [6, 47.5], h10: [12.5, 37], a3: [25, 44], a8: [14, 45.5], a6: [7, 36.5], a4: [7.5, 48.8], a5: [-2, 48], gk: [5, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'fn2-5' }, note: 'マイナスへ！ ゴールへ 下がる DF の 前が あいていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'ニアの FW には CB が ついていた' },
      ],
    },
    {
      id: 'fn2-5',
      caption: 'マイナスだ！ 決めよう',
      holder: 'h10',
      positions: at({ h7: [25, 39.5], h8: [19, 47.5], h9: [6, 48], h10: [12.5, 37.5], a3: [24.5, 44.5], a8: [14.5, 46], a6: [7.5, 36.5], a4: [7.5, 49], a5: [-2, 48.3], gk: [5, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '足元と 見せて 裏へ。DF を だまして 深くまで 行けた' }],
    },
  ];
  return {
    id: 'fn-hide-run',
    title: '足元と 見せて 裏へ',
    theme: '走る ねらいを かくす',
    tip: 'いきなり 裏へ 走ると、DF も いっしょに 下がる。まず ボールへ 寄って「足元で もらう」と 思わせ、DF が 前へ つられたら 一気に 背中へ。ゆっくり→速く の リズムが 大事。',
    mission: { goal: 'アシストゾーンから ゴール！', key: '寄る ふりで、DF を 前へ つる' },
    book: [
      { pages: '116-117', title: 'アシストゾーンを 征服するための 重要な ポイント ③', text: '走りだす 前に ボールへ 寄る ふりや、ゆっくり→速く の リズムで、裏へ 抜ける ねらいを かくす。アシストゾーンへ 入ると、DF は 下がるので マイナスの クロスが 使える。' },
      { pages: '120-121', title: '壁パスの 活用（NOTAS）', text: '足元で 受けると 見せるために、一度 ボールへ 近づいてから 抜けると、DF を だませる。' },
    ],
    players: roster(['h7', 'h8', 'h9', 'h10'], ['a3', 'a8', 'a6', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn2-1',
    beats: byId(beats),
  };
}

function arcRunStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn3-1',
      caption: 'MF は アシストゾーンへ どう 走る？',
      holder: 'h7',
      mover: 'h8',
      positions: at({ h7: [25, 31], h8: [12, 33], h9: [1, 42], h10: [4, 28], a3: [26.5, 34.5], a8: [13, 36.5], a6: [4, 31.5], a4: [9, 43], a5: [0, 43.5], gk: [2, 50] }),
      tags: { h7: { name: 'WG', role: 'ボールを 持つ ウイング' }, h8: { name: 'MF', role: 'アシストゾーンへ 走る' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h8', spot: { x: 17, y: 43.5 }, grade: 'cool', result: { type: 'next', beat: 'fn3-2' }, note: '外へ ふくらんでから 中へ 曲がる 走り！ 体が ゴールを 向いたまま 受けられる' },
        { kind: 'support', to: 'h8', spot: { x: 9, y: 41.5 }, grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'まっすぐ まん中へ 走ると、CB の 前に 入って つかまった' },
      ],
    },
    {
      id: 'fn3-2',
      caption: '弧を 描いて 入った！ 出そう',
      holder: 'h7',
      curves: { h8: { x: 21, y: 36 } },
      positions: at({ h7: [25, 31.5], h8: [17, 43.5], h9: [1, 43], h10: [5, 30], a3: [26.5, 35], a8: [13, 38], a6: [4.5, 32], a4: [9, 44], a5: [0, 44.5], gk: [3, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'fn3-3' }, note: 'アシストゾーンへ！ ゴールを 向いて 受けたから、次の クロスが かんたん' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '目の前の SB に つっこんで 取られた' },
      ],
    },
    {
      id: 'fn3-3',
      caption: 'CB が 出てきた！ マイナスは ふさがれている',
      holder: 'h8',
      positions: at({ h7: [24, 34], h8: [17.5, 46.5], h9: [5, 46.3], h10: [10, 37], a3: [25.5, 38], a8: [12, 40.5], a6: [6, 34], a4: [12.5, 44], a5: [3, 44.5], gk: [5, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'fn3-4' }, note: 'DF と GK の 間へ！ DF は マイナスを 閉じに 前へ 出たので、うしろが あいた' },
        { kind: 'pass', to: 'h10', grade: 'risky', result: { type: 'lost', by: 'a8' }, note: 'マイナスの コースには DF が 立っていた' },
      ],
    },
    {
      id: 'fn3-4',
      caption: 'DF と GK の 間だ！ 決めよう',
      holder: 'h9',
      positions: at({ h7: [23, 36], h8: [17.5, 47], h9: [4, 47.5], h10: [10, 38], a3: [25, 41], a8: [11.5, 41.5], a6: [6.5, 35], a4: [11.5, 44.5], a5: [3.5, 45], gk: [6.5, 49.8] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '曲がって 走って、CB を 外へ 引き出した。ゴール前が あいた' }],
    },
  ];
  return {
    id: 'fn-arc-run',
    title: '曲がって アシストゾーンへ',
    theme: '曲線ランニング',
    tip: 'アシストゾーンへは、まっすぐ ではなく 外へ ふくらんでから 中へ 曲がって 走ろう。ゴールを 向いたまま 受けられる。CB が 外へ 出てきて、DF が マイナスを 閉じたら、DF と GK の 間が ねらい目。',
    mission: { goal: 'DF と GK の 間から ゴール！', key: '曲がって 走り、DF の 動きを 見る' },
    book: [
      { pages: '116-117', title: 'アシストゾーンを 征服するための 重要な ポイント ①', text: '曲線を 描いて 抜け出すと、体の 向きが 整って クロスが かんたんに なる。アシストゾーンを 使うと CB が 外へ 出てきて、DF は マイナスを 閉じるか 中を 閉じるか 迷い、DF と GK の 間が あく。' },
    ],
    players: roster(['h7', 'h8', 'h9', 'h10'], ['a3', 'a8', 'a6', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn3-1',
    beats: byId(beats),
  };
}

function carryInnerLapStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn4-1',
      caption: '前に SB。ウイングは どう 動かす？',
      holder: 'h7',
      positions: at({ h7: [28, 34], h8: [16, 26], h9: [1, 42], h10: [8, 30], a3: [26, 38], a8: [13, 31], a4: [10, 42], a5: [1, 43], gk: [1, 50] }),
      tags: { h7: { name: 'WG', role: 'いちばん 外の 幅（最終幅）' }, h8: { name: 'MF', role: 'うしろから 2番目の 幅' } },
      timeLimit: 4,
      options: [
        { kind: 'dribble', dir: { x: -1, y: 0.1 }, grade: 'cool', result: { type: 'next', beat: 'fn4-2' }, note: '横へ 運ぶ！ SB は ついてきて、CB も ボールへ 寄ってきた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: 'まっすぐ SB に つっこんで 取られた' },
      ],
    },
    {
      id: 'fn4-2',
      caption: 'SB が ついてきた！ 内側を 追い越していく',
      holder: 'h7',
      positions: at({ h7: [22.5, 34.5], h8: [25, 37], h9: [-0.5, 42], h10: [9, 31], a3: [20.5, 37], a8: [13, 32], a4: [11, 41.5], a5: [1.5, 43], gk: [2, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'fn4-3' }, note: 'SB が いなくなった 外の 奥へ！ インナーラップで アシストゾーンに 入った' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: 'まだ 前に いる SB に つかまった' },
      ],
    },
    {
      id: 'fn4-3',
      caption: 'アシストゾーン！ うしろから 走ってくる',
      holder: 'h8',
      positions: at({ h7: [19, 37], h8: [27, 45], h9: [4, 45.5], h10: [13.5, 36], a3: [28.5, 41], a8: [9, 33], a4: [10, 45], a5: [-1, 46], gk: [3, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'fn4-4' }, note: 'マイナスへ！ 下がる DF の 前が あいていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: 'ゴール前への パスは CB に カットされた' },
      ],
    },
    {
      id: 'fn4-4',
      caption: 'フリー！ 決めよう',
      holder: 'h10',
      positions: at({ h7: [18, 38], h8: [27, 46], h9: [1, 46], h10: [14, 37], a3: [28, 43], a8: [10, 34.5], a4: [10, 45.5], a5: [-1, 46.5], gk: [3, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '横へ 運んで SB を 動かし、内側から 追い越した。サイドを こわした' }],
    },
  ];
  return {
    id: 'fn-carry-lap',
    title: '横へ 運んで 追い越す',
    theme: 'インナーラップの タイミング ①',
    tip: 'いちばん 外の 味方が 横へ（中へ）運ぶと、相手の SB は ついてくる。そのとき、うしろから 2番目の 幅の 味方が 走りこめば、SB の いた 場所が あいている。',
    mission: { goal: 'アシストゾーンから ゴール！', key: '横に 運んで、SB を 動かす' },
    book: [
      { pages: '118-119', title: 'インナーラップの 活用と ふたつの タイミング ①', text: 'いちばん 外の 幅の 選手が 横へ 運ぶ ドリブルを すると、相手は ついてくる。その タイミングで、うしろから 2番目の 幅の 選手が 追い越して アシストゾーンへ 入る。' },
    ],
    players: roster(['h7', 'h8', 'h9', 'h10'], ['a3', 'a8', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn4-1',
    beats: byId(beats),
  };
}

function wallPassStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn5-1',
      caption: '前に SB。中へ 当てよう',
      holder: 'h11',
      positions: at({ h11: [-28, 33], h10: [-19, 30], h9: [-2, 42], h8: [2, 34], a2: [-25, 36], a8: [-16, 27], a4: [-10, 42], a5: [0, 43], gk: [-2, 50] }),
      tags: { h11: { name: 'WG', role: 'いちばん 外' }, h10: { name: 'MF', role: '壁に なる' } },
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'fn5-2' }, note: '中の 味方に 当てて、すぐ 走る！ 壁パスの 1本目' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '目の前の SB に つっこんで 取られた' },
      ],
    },
    {
      id: 'fn5-2',
      caption: 'SB は ボールを 見た！ 走ったのは その 背中',
      holder: 'h10',
      oneTouch: true,
      positions: at({ h11: [-26.5, 38], h10: [-19, 30.5], h9: [-2, 42.5], h8: [2, 35], a2: [-25.5, 36.5], a8: [-16.5, 28], a4: [-10, 42], a5: [0, 43], gk: [-2, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', space: { x: -23, y: 45 }, grade: 'cool', result: { type: 'next', beat: 'fn5-3' }, note: 'ダイレクトで 前の スペースへ！ WG が 走って 追いついた。2人で SB を こえた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '持って 前を 向こうとして、うしろの 相手に つかまった' },
      ],
    },
    {
      id: 'fn5-3',
      caption: 'アシストゾーン！ CB が 出てきた',
      holder: 'h11',
      positions: at({ h11: [-23, 45], h10: [-17, 33], h9: [-6, 46], h8: [-12, 37], a2: [-25, 41.5], a8: [-16, 30], a4: [-13, 44.5], a5: [-1.5, 46], gk: [-4, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'fn5-4' }, note: 'マイナスへ！ CB が 外へ 出たので、ゴール前の 手前が あいていた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'ゴール前の FW には CB が ついていた' },
      ],
    },
    {
      id: 'fn5-4',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h11: [-23, 46], h10: [-17, 34], h9: [-6, 47], h8: [-12, 37.5], a2: [-24.5, 43], a8: [-16, 31], a4: [-12.5, 45], a5: [-1, 46.5], gk: [-5, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '壁パスで SB を こえ、アシストゾーンから マイナス' }],
    },
  ];
  return {
    id: 'fn-wall-pass',
    title: '壁パスで アシストゾーンへ',
    theme: '2人で SB を こえる',
    tip: 'いちばん 外の 味方は、中の 味方に 当てて すぐ 走ろう。SB は ボールを 目で 追うので、その 背中で ダイレクトで 返して もらえる。かんたんな 形だから、何度も くり返して 身に つけよう。',
    mission: { goal: '壁パスから ゴール！', key: '当てたら、すぐ 走る' },
    book: [
      { pages: '120-121', title: '壁パスの 活用 ①', text: '2人で 行う 壁パス（ワンツー）は、アシストゾーンへ 入る ための よく ある 形。シンプルだから、練習で くり返せば だれでも 使える。' },
    ],
    players: roster(['h11', 'h10', 'h9', 'h8'], ['a2', 'a8', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn5-1',
    beats: byId(beats),
  };
}

function bigWallPassStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn6-1',
      caption: '前は SB に ふさがれている',
      holder: 'h7',
      positions: at({ h7: [27, 39], h2: [19, 29], h9: [2, 43], h8: [10, 35], a3: [26.5, 42.5], a8: [17, 35], a4: [10, 44], a5: [1, 44.5], gk: [2, 50] }),
      tags: { h7: { name: 'WG', role: 'ボールを 持つ ウイング' }, h2: { name: 'SB', role: 'うしろ' } },
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'fn6-2' }, note: 'うしろへ 戻す！ 相手は「やり直すのか」と ほっと する' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '目の前の SB に つっこんで 取られた' },
      ],
    },
    {
      id: 'fn6-2',
      caption: 'ほっとして 出てきた。ウイングが 裏へ！',
      holder: 'h2',
      positions: at({ h7: [24, 41], h2: [19.5, 29.5], h9: [0, 41.5], h8: [10, 34], a3: [26, 41.5], a8: [16, 34], a4: [11, 42], a5: [2, 42.5], gk: [2, 49] }),
      timeLimit: 3,
      opening: { at: { x: 22, y: 47 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h7', space: { x: 22, y: 47 }, grade: 'cool', result: { type: 'next', beat: 'fn6-3' }, note: '走った ウイングへ！ 大きな 壁パスで、相手の マークが 間に合わない' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '持ちすぎて、寄せてきた 相手に つかまった' },
      ],
    },
    {
      id: 'fn6-3',
      caption: '深くで 受けた！ FW が 走りこむ',
      holder: 'h7',
      positions: at({ h7: [22, 47], h2: [20, 32], h9: [3, 46.5], h8: [12, 38], a3: [25, 44], a8: [13, 36], a4: [15, 44.5], a5: [5, 44], gk: [4, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'fn6-4' }, note: 'DF と GK の 間へ！ 前へ 出た DF は 戻りきれない' },
      ],
    },
    {
      id: 'fn6-4',
      caption: '合わせた！ 決めよう',
      holder: 'h9',
      positions: at({ h7: [22, 47.5], h2: [20, 33], h9: [2, 47.5], h8: [12, 39], a3: [24.5, 45], a8: [13, 37], a4: [14.5, 45], a5: [4.5, 44.5], gk: [4.5, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'うしろへ 戻して 相手を ほっと させ、その すきに 裏を とった' }],
    },
  ];
  return {
    id: 'fn-big-wall',
    title: '戻して 裏へ',
    theme: '大きな 壁パス',
    tip: 'ウイングが うしろへ 戻すと、相手は「やり直すのかな」と ほっと して 前へ 出る。その しゅん間に 裏へ 走れば、だれが つくか 決まらず フリーに なれる。',
    mission: { goal: '大きな 壁パスから ゴール！', key: '戻した しゅん間に 裏へ' },
    book: [
      { pages: '120-121', title: '壁パスの 活用 ② バックパスを 活用', text: 'ウイングからの バックパスを 使った「大きな 壁パス」。相手は やり直すと 思って 安心する。その しゅん間に 背中へ 走ると、マークの 受け渡しが むずかしい。' },
    ],
    players: roster(['h7', 'h2', 'h9', 'h8'], ['a3', 'a8', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn6-1',
    beats: byId(beats),
  };
}

function brokenLineCrossStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn7-1',
      caption: '奪った！ 最終ラインは くずれている',
      holder: 'h11',
      positions: at({ h11: [-22, 26], h9: [-3, 36], h8: [-8, 22], a2: [-20, 32], a4: [-7, 33.5], a5: [3, 38], a3: [12, 33], gk: [0, 48] }),
      tags: { h11: { name: 'WG', role: 'ボールを 奪った' }, h9: { name: 'FW', role: 'ラインの 背中へ 走る' } },
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'fn7-2' }, note: 'くずれている うちに すぐ クロス！ 戻りながら 守るのは むずかしい' },
        { kind: 'dribble', dir: { x: 0.2, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '深くまで 運ぼうとして、戻ってきた SB に つかまった。その 間に ラインも 整った' },
      ],
    },
    {
      id: 'fn7-2',
      caption: '背中で 受けた！ 決めよう',
      holder: 'h9',
      positions: at({ h11: [-21, 28], h9: [-3, 44], h8: [-7, 25], a2: [-19, 34], a4: [-6, 37], a5: [1, 42], a3: [10, 36], gk: [-1, 48.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '相手が 整う 前に、早めの クロスで 背中を ついた' }],
    },
  ];
  return {
    id: 'fn-broken-line',
    title: '奪って すぐ クロス',
    theme: 'くずれた ラインを つく',
    tip: 'ボールを 奪った しゅん間は、相手の 最終ラインが ななめに ずれて くずれている。深くまで 運ぶより、整う 前に 早めの クロスで その 背中を ねらおう。',
    mission: { goal: 'くずれた ラインの 背中から ゴール！', key: '整う 前に、すぐ 上げる' },
    book: [
      { pages: '126-127', title: '後方ゾーンからの クロスタイプ ②', text: 'ボールを 奪った あとなど、相手の 最終ラインの 形が くずれている ときは、深くまで 運ばずに 早めに クロス。相手が 整っていたら、無理を しない。' },
    ],
    players: roster(['h11', 'h9', 'h8'], ['a2', 'a4', 'a5', 'a3', 'gk'], 'gk'),
    start: 'fn7-1',
    beats: byId(beats),
  };
}

function cutInSignalStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn8-1',
      caption: '深くまで 運んだ。前に SB',
      holder: 'h7',
      positions: at({ h7: [24, 40], h11: [-17, 35], h9: [4, 41], a3: [25, 43.5], a2: [-12, 41], a4: [1, 46.5], a5: [6, 46], gk: [3, 50] }),
      tags: { h7: { name: 'WG', role: 'ききあしと 反対の サイドの ウイング' }, h11: { name: 'WG', role: '反対の サイド' } },
      timeLimit: 4,
      options: [
        { kind: 'dribble', dir: { x: -1, y: -0.4 }, grade: 'cool', result: { type: 'next', beat: 'fn8-2' }, note: '中へ 切り返して、ききあしに 持ちかえた！ これが 中の 味方への 合図' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: 'ゴールラインへ つっこんで、SB に 取られた' },
      ],
    },
    {
      id: 'fn8-2',
      caption: '切り返した！ 反対の ウイングは どこへ？',
      holder: 'h7',
      mover: 'h11',
      positions: at({ h7: [21, 38], h11: [-16, 36], h9: [4, 42], a3: [23.5, 41.5], a2: [-12, 41.5], a4: [1, 47.5], a5: [6, 47], gk: [3, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -8, y: 45.5 }, grade: 'cool', result: { type: 'next', beat: 'fn8-3' }, note: 'ボールを 見ている SB の 背中へ！ ファーポストが あいた' },
        { kind: 'support', to: 'h11', spot: { x: -6, y: 38 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'ボールへ 寄ると、SB の 前で 見つかって つかまった' },
      ],
    },
    {
      id: 'fn8-3',
      caption: 'SB の 背中だ！ ファーへ 上げよう',
      holder: 'h7',
      positions: at({ h7: [21, 38.5], h11: [-8, 45.5], h9: [4, 42.5], a3: [23.5, 41.5], a2: [-12, 42], a4: [1.5, 48], a5: [6, 47.5], gk: [3, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'fn8-4' }, note: 'ファーへ！ 切り返しを 合図に、ぴったりの タイミングで 走りこんだ' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'まん中の FW には CB が 寄せてきた' },
      ],
    },
    {
      id: 'fn8-4',
      caption: 'ファーだ！ 決めよう',
      holder: 'h11',
      positions: at({ h7: [21, 39], h11: [-5, 47.5], h9: [4, 43.5], a3: [23, 42], a2: [-11, 44], a4: [1.5, 48.3], a5: [5.5, 48], gk: [1, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '切り返しが 合図。ボールを 見ていた SB の 背中から ゴール' }],
    },
  ];
  return {
    id: 'fn-cut-in',
    title: '切り返しが 合図',
    theme: 'ききあしと 反対の ウイング',
    tip: 'ききあしと 反対の サイドの ウイングは、深くまで 行ったら 中へ 切り返して クロスを 上げる。その 切り返しが 合図。中の 味方は ボールを 見ている SB の 背中、ファーポストへ 走ろう。',
    mission: { goal: 'ファーから ゴール！', key: '切り返しを 合図に 走る' },
    book: [
      { pages: '128-129', title: '逆足活用', text: 'ききあしと 反対の サイドの ウイングが 中へ 切り返した しゅん間は、エリアの 中の 味方が 走りこむ はっきりした 合図。ねらい目は、ボールを 見ている 反対の SB の 背中。' },
    ],
    players: roster(['h7', 'h11', 'h9'], ['a3', 'a2', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn8-1',
    beats: byId(beats),
  };
}

function backThenFrontStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn9-1',
      caption: '寄せられながら クロス。FW は どう 動く？',
      holder: 'h7',
      mover: 'h9',
      positions: at({ h7: [22, 43], h9: [2, 41], h8: [-6, 34], a3: [21, 45.5], a8: [10, 38], a5: [2, 44], a4: [-5, 45], gk: [2, 50] }),
      tags: { h7: { name: 'WG', role: 'クロスを 上げる' }, h9: { name: 'FW', role: 'ゴール前で 動く' }, a5: { name: 'DF', role: 'マークしている' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h9', spot: { x: 0, y: 47 }, grade: 'cool', result: { type: 'next', beat: 'fn9-2' }, note: 'まず DF の 背中へ。DF は うしろを 気にして いっしょに 下がった' },
        { kind: 'support', to: 'h9', spot: { x: 4, y: 42.5 }, grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'その 場で 待つと、DF に ぴったり マークされた' },
      ],
    },
    {
      id: 'fn9-2',
      caption: 'DF が 下がった！ その 前は？',
      holder: 'h7',
      mover: 'h9',
      positions: at({ h7: [22, 43], h9: [0, 47], h8: [-5, 36], a3: [21, 45.5], a8: [11, 39], a5: [0.5, 48.6], a4: [-5, 47], gk: [2, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'support', to: 'h9', spot: { x: 7, y: 44 }, grade: 'cool', result: { type: 'next', beat: 'fn9-3' }, note: 'DF の 前へ 戻る！ 下がった DF の 前の ニアが あいた' },
        { kind: 'support', to: 'h9', spot: { x: -2, y: 48.8 }, grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: '奥に いたままでは、DF と GK に はさまれた' },
      ],
    },
    {
      id: 'fn9-3',
      caption: 'ニアで フリー！ 上げよう',
      holder: 'h7',
      positions: at({ h7: [22, 43], h9: [7, 44], h8: [-4, 38], a3: [21, 45.5], a8: [11, 39], a5: [0, 48.5], a4: [-5, 47], gk: [2.5, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'fn9-4' }, note: '寄せられている ときは ニアへ！ 短い クロスなら ねらいが ずれにくい' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '寄せてきた SB に つかまった' },
      ],
    },
    {
      id: 'fn9-4',
      caption: 'ニアだ！ ダイレクトで 決めよう',
      holder: 'h9',
      oneTouch: true,
      positions: at({ h7: [22, 43.5], h9: [7, 44.3], h8: [-4, 39], a3: [20.5, 45.5], a8: [10, 40], a5: [-1, 48], a4: [-5, 47], gk: [3, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '背中へ 行って DF を 下げ、前へ 戻って マークを はずした' }],
    },
  ];
  return {
    id: 'fn-back-front',
    title: '背中へ 行って 前へ',
    theme: 'ゴールデンゾーンの 動き出し',
    tip: 'ゴール前では、DF の 見ている ほうと 反対へ 動こう。DF が うしろを 気にして 下がったら、その 前が あく。エリアの 中では さわる 回数を 少なく、ダイレクトで シュート！',
    mission: { goal: 'ニアから ダイレクトで ゴール！', key: 'DF と 反対へ 動く' },
    book: [
      { pages: '134-135', title: '「ゴールデンゾーン」における 5つの 動き出し', text: 'ゴールエリアの 正面は いちばん 点が 入る ゴールデンゾーン。DF 前→背中、背中→前、マイナスへ など、相手の 見ていない ほうへ 動いて マークを はずす。クロスの 味方が 寄せられている ときは ニアを ねらう。' },
    ],
    players: roster(['h7', 'h9', 'h8'], ['a3', 'a8', 'a5', 'a4', 'gk'], 'gk'),
    start: 'fn9-1',
    beats: byId(beats),
  };
}

function farWingerStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn10-1',
      caption: 'クロスが 来る。反対の ウイングは？',
      holder: 'h7',
      mover: 'h11',
      positions: at({ h7: [24, 44.5], h9: [6, 43.5], h11: [-21, 35], a3: [24, 41], a2: [-12.5, 42], a4: [4.5, 48], a5: [-3.5, 48], gk: [3, 50] }),
      tags: { h11: { name: 'WG', role: '大外に いる 反対の ウイング' }, a2: { name: 'SB', role: 'ボールを 見ている' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -11, y: 45.5 }, grade: 'cool', result: { type: 'next', beat: 'fn10-2' }, note: 'サボらずに 走った！ ボールを 見ている SB の 背中が あいていた' },
        { kind: 'support', to: 'h11', spot: { x: -12, y: 39.5 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'SB の 前へ 入ると、目の前で つかまった' },
      ],
    },
    {
      id: 'fn10-2',
      caption: 'SB の 背中へ 入った！',
      holder: 'h7',
      positions: at({ h7: [24, 44.5], h9: [6, 43.5], h11: [-11, 45.5], a3: [24, 41.5], a2: [-12.5, 42.5], a4: [4.5, 48], a5: [-3.5, 48], gk: [3, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'fn10-3' }, note: 'ファーの 大外へ！ SB は ボールしか 見ていなかった' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'ニアの FW には CB が ついていた' },
      ],
    },
    {
      id: 'fn10-3',
      caption: 'ファーで フリー！ 決めよう',
      holder: 'h11',
      positions: at({ h7: [24, 45], h9: [6, 44.5], h11: [-9, 46.3], a3: [23.5, 42.5], a2: [-11, 44], a4: [4, 48.3], a5: [-3.5, 48.3], gk: [1, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '遠くの ウイングも プレーに 関わっている。サボらず 走って ゴール' }],
    },
  ];
  return {
    id: 'fn-far-winger',
    title: '大外の ウイングも 走る',
    theme: 'ゴールデンゾーンの 動き出し ⑤',
    tip: '反対の サイドから クロスが 来るとき、大外の ウイングは「どうせ 来ない」と サボりがち。でも 相手の SB は ボールばかり 見ている。その 背中へ 走れば フリーに なれる。',
    mission: { goal: 'ファーの 大外から ゴール！', key: 'サボらず、SB の 背中へ' },
    book: [
      { pages: '134-135', title: '「ゴールデンゾーン」における 5つの 動き出し ⑤', text: '大外の 反対の ウイングは、走ることを サボりがち。ボールを 見ている 相手の SB の 背中には スペースが できている。' },
    ],
    players: roster(['h7', 'h9', 'h11'], ['a3', 'a2', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn10-1',
    beats: byId(beats),
  };
}

function secondWaveStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn11-1',
      caption: 'FW が DF を 連れていく。うしろは まだ 遠い',
      holder: 'h7',
      positions: at({ h7: [24, 38], h9: [3, 41], h8: [-2, 27], a3: [24, 41.5], a5: [3.5, 43.5], a4: [-4, 43], a6: [6, 33], gk: [1, 50] }),
      tags: { h9: { name: 'FW', role: 'DF を 下げる 動員役' }, h8: { name: 'MF', role: 'うしろから 着く 2段目' } },
      timeLimit: 4,
      options: [
        { kind: 'dribble', dir: { x: 0.6, y: -0.3 }, grade: 'cool', result: { type: 'next', beat: 'fn11-2' }, note: 'あわてず 1回 持ち直した（パウサ）。うしろの 味方が 着く 時間が できた' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: '急いで 上げても、FW には DF が ついていた' },
      ],
    },
    {
      id: 'fn11-2',
      caption: 'DF は 下がった！ 2段目に 着いた',
      holder: 'h7',
      positions: at({ h7: [25.5, 37], h9: [2, 46], h8: [-1, 38], a3: [24, 41], a5: [2.5, 47.5], a4: [-4, 46.5], a6: [6, 34], gk: [2, 49.5] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'fn11-3' }, note: '2段目へ！ 下がる DF の 前は がらあき' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'FW は DF を 連れていく 役。そこには DF が ついていた' },
      ],
    },
    {
      id: 'fn11-3',
      caption: '2段目で フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h7: [25.5, 37.5], h9: [2, 46.5], h8: [-1, 38.5], a3: [23.5, 41], a5: [2.5, 47.5], a4: [-4, 46.5], a6: [5, 34.5], gk: [2, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'エリアに「いる」より「着く」。うしろから 着いたから フリーだった' }],
    },
  ];
  return {
    id: 'fn-second-wave',
    title: '2段目に 着く',
    theme: '深さと 2段目',
    tip: 'FW が ゴールへ 走って DF を 下げると、その 手前（2段目）が あく。ボールの 味方は あわてず 1回 持ち直して（パウサ）、うしろの 味方が 着く 時間を 作ろう。',
    mission: { goal: '2段目から ゴール！', key: 'エリアに「いる」より「着く」' },
    book: [
      { pages: '136-137', title: '「深さ」と「2段目」を 攻撃する', text: 'エリアに「いる」より「着く」。深さを ねらう 味方が DF を 下げると、手前に スペースが できる。クロスの 味方が パウサで 時間を あげると、うしろから 走りこむ 味方が フリーに なる。' },
    ],
    players: roster(['h7', 'h9', 'h8'], ['a3', 'a5', 'a4', 'a6', 'gk'], 'gk'),
    start: 'fn11-1',
    beats: byId(beats),
  };
}

function oneVsOneStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'fn12-1',
      caption: 'ウイングが 1対1。FW は どう 動く？',
      holder: 'h11',
      mover: 'h9',
      positions: at({ h11: [-24, 32], h9: [-8, 36], a2: [-22, 35.5], a4: [-7, 39.5], a5: [3, 44], gk: [0, 50] }),
      tags: { h11: { name: 'WG', role: 'SB と 1対1' }, h9: { name: 'FW', role: 'ゴール前' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h9', spot: { x: -2, y: 43 }, grade: 'cool', result: { type: 'next', beat: 'fn12-2' }, note: 'ボールから はなれて エリアへ！ CB も 連れていき、1対1 を そのまま 残した' },
        { kind: 'support', to: 'h9', spot: { x: -16, y: 34 }, grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'ボールへ 寄ると CB も ついてきて、ウイングの 通り道を ふさいだ' },
      ],
    },
    {
      id: 'fn12-2',
      caption: '1対1 の まま。外へ？ 中へ？ どっちへ ぬく？',
      holder: 'h11',
      positions: at({ h11: [-24, 32.5], h9: [-2, 43], a2: [-22, 36], a4: [-5, 44], a5: [3, 45], gk: [0, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: -0.35, y: 1 }, duel: 'a2', grade: 'cool', result: { type: 'next', beat: 'fn12-3' }, note: 'あいている 外から ぬいた！ まわりに 相手が いないから 勝負できた' },
        { kind: 'dribble', dir: { x: -1, y: 0.2 }, duel: 'a2', grade: 'cool', result: { type: 'next', beat: 'fn12-3' }, note: 'あいている 外から ぬいた！ まわりに 相手が いないから 勝負できた' },
        { kind: 'dribble', dir: { x: 0.7, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '相手の いる ほうへ つっこんで 取られた。相手の 体ではなく、わきを ぬこう' },
        { kind: 'dribble', dir: { x: 1, y: 0 }, duel: 'a2', grade: 'good', result: { type: 'next', beat: 'fn12-5' }, note: 'あいている 中へ 切りこんで ぬいた！ ただ、中は 相手が 多いので すぐ 次の 相手が 来る' },
      ],
    },
    {
      id: 'fn12-3',
      caption: 'ぬいた！ FW が 待っている',
      holder: 'h11',
      positions: at({ h11: [-26, 44.5], h9: [-1, 45], a2: [-23.5, 40.5], a4: [-7, 47.8], a5: [3.5, 46.5], gk: [-1, 49.5] }),
      curves: { h11: { x: -28, y: 36 }, a2: { x: -27, y: 33 } },
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'fn12-4' }, note: 'ゴール前へ！ FW は クロスに 合わせる 準備が できていた' },
      ],
    },
    {
      id: 'fn12-4',
      caption: '合わせた！ 決めよう',
      holder: 'h9',
      positions: at({ h11: [-26, 45], h9: [-0.5, 46], a2: [-23.5, 42], a4: [-7, 48], a5: [3.5, 47], gk: [-2, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'FW が 寄らなかったから、サイドの 1対1 が 生きた' }],
    },
    {
      id: 'fn12-5',
      caption: '中へ ぬいた！ CB が 出てきた',
      holder: 'h11',
      positions: at({ h11: [-16.5, 34.5], h9: [-3, 45], a2: [-22, 35.5], a4: [-8, 38.5], a5: [1, 46], gk: [-1, 50] }),
      curves: { h11: { x: -22, y: 31.5 }, a2: { x: -20, y: 33 } },
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'fn12-6' }, note: 'CB が 出て あいた FW へ！ はなれて 待っていたから 通った' },
      ],
    },
    {
      id: 'fn12-6',
      caption: 'FW が フリー！ 決めよう',
      holder: 'h9',
      positions: at({ h11: [-15.5, 36], h9: [-2.5, 45.5], a2: [-20, 36.5], a4: [-9.5, 37.5], a5: [1, 47], gk: [-1.5, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'FW が 寄らなかったから、サイドの 1対1 が 生きた' }],
    },
  ];
  return {
    id: 'fn-one-v-one',
    title: '1対1 には 寄らない',
    theme: 'エリアに 集中する FW',
    tip: 'サイドで ウイングが 1対1 なら、FW は ボールに 寄らない。寄ると CB も ついてきて、ウイングの ドリブルの 道を ふさぐ。FW は エリアへ はなれて、クロスを 待つ 準備を しよう。1対1 は、相手が 足を 出した しゅん間に タップで ぬく！',
    mission: { goal: '1対1 を 生かして ゴール！', key: 'FW は はなれて、エリアで 待つ' },
    book: [
      { pages: '138-139', title: 'サイドの 状況を 固定し エリア内に 専念する', text: 'サイドが 2対2・2対1・1対1 の とき、FW が 寄ると ウイングの ドリブルの 道を ふさぎ、相手も 連れてきて 有利が 消える。FW は エリアへ はなれて、クロスに そなえる。' },
    ],
    players: roster(['h11', 'h9'], ['a2', 'a4', 'a5', 'gk'], 'gk'),
    start: 'fn12-1',
    beats: byId(beats),
  };
}

export const finishStages: Stage[] = [
  blindZoneStage(),
  hideRunStage(),
  arcRunStage(),
  carryInnerLapStage(),
  wallPassStage(),
  bigWallPassStage(),
  brokenLineCrossStage(),
  cutInSignalStage(),
  backThenFrontStage(),
  farWingerStage(),
  secondWaveStage(),
  oneVsOneStage(),
];

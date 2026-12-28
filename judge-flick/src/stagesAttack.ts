import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));

function threeLaneStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at1-1',
      caption: '奪った！ 3つの レーンに 分かれて 走る',
      holder: 'h8',
      positions: at({ h8: [0, 12], h7: [14, 15], h11: [-14, 15], h6: [-3, 3], a4: [-5, 30], a5: [5, 30], gk: [0, 50] }),
      tags: { h8: { name: 'MF', role: 'まん中の レーンで ボールを 運ぶ' }, h7: { name: 'WG', role: '右の レーンを 走る' }, h11: { name: 'WG', role: '左の レーンを 走る' } },
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'at1-2' }, note: 'まん中の レーンで 運んだ！ 右にも 左にも 出せるから、DF は どちらを 守るか 決められない' },
      ],
    },
    {
      id: 'at1-2',
      caption: '1人 出てきた。もう 1人は 左に ついた',
      holder: 'h8',
      positions: at({ h8: [0, 22], h7: [13, 26], h11: [-12, 27], h6: [-2, 12], a4: [-10.5, 29], a5: [1.5, 26.5], gk: [0, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'at1-3' }, note: 'DF が ボールに 出た しゅん間に、フリーの 右へ！ 3対2 の 1人を 使えた' },
        { kind: 'pass', to: 'h11', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: '左の WG には DF が ついていた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a5' }, note: '出てきた DF に つっこんで 取られた。ひきつけたら パス' },
      ],
    },
    {
      id: 'at1-3',
      caption: 'エリアの 近くだ。うしろからも 走ってきた',
      holder: 'h7',
      positions: at({ h8: [3, 30], h7: [14, 36], h11: [-10, 36], h6: [3, 24], a4: [-4, 39], a5: [5, 33], gk: [4, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'next', beat: 'at1-4' }, note: 'うしろから 走ってきた 味方へ マイナスの パス！ 前の 選手は DF を 引きつけている' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: 'まん中の 味方には DF が 戻っていた' },
      ],
    },
    {
      id: 'at1-4',
      caption: 'フリー！ 決めよう',
      holder: 'h6',
      positions: at({ h8: [3, 36], h7: [15, 38], h11: [-10, 40], h6: [3, 26], a4: [-6, 41], a5: [6, 35], gk: [3, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '3つの レーンに 分かれて、うしろの 味方も いっしょに 走ったから 生まれた ゴール' }],
    },
  ];
  return {
    id: 'at-lanes',
    title: '3つの レーンで カウンター',
    theme: 'まん中で 運び、両はしで 走る',
    tip: 'カウンターでは、ボールを 持つ 人は まん中の レーンで 運ぼう。ほかの 2人は 右と 左の レーンに 分かれて、少しずつ はなれながら 走る。はなれすぎると ゴールから 遠くなるよ。うしろの 味方も いっしょに 走ると、マイナスの パスが 使える。',
    mission: { goal: '3対2 で ゴールを うばえ！', key: 'まん中で 運んで、出てきたら パス' },
    book: [
      { pages: '92-93', title: '速攻における 3レーンの 活用と 3対2の 打開策', text: 'ボールを 持つ 人は まん中の レーンで 運び、まわりは ちがう レーンに 分かれて はなれながら 走る。うしろの 選手も こぼれ球や マイナスの パスに そなえて いっしょに 走る。' },
    ],
    players: roster(['h8', 'h7', 'h11', 'h6'], ['a4', 'a5', 'gk'], 'gk'),
    start: 'at1-1',
    beats: byId(beats),
  };
}

function sameSideStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at2-1',
      caption: '前には SB が いる。中の MF は フリーだ',
      holder: 'h7',
      positions: at({ h7: [28, 22], h10: [8, 23], h9: [-2, 33], a2: [22, 30], a3: [12, 34], a4: [4, 35], a5: [-5, 36], gk: [0, 50] }),
      tags: { h7: { name: 'WG', role: '右の 外で 攻める' }, h10: { name: 'MF', role: 'まん中に いる' }, a2: { name: 'SB', role: 'サイドを 守る' } },
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'at2-2' }, note: '中へ パス！ SB は ボールに つられて、中へ 寄っていく' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '前で 待つ SB に 取られた。先に 中へ 寄せよう' },
      ],
    },
    {
      id: 'at2-2',
      caption: 'SB が 中へ 寄った！ 外の 前が がら空きだ',
      holder: 'h10',
      positions: at({ h7: [28, 29], h10: [8, 24], h9: [-2, 34], a2: [13, 33], a3: [6, 34], a4: [-1, 35], a5: [-8, 36], gk: [0, 50] }),
      timeLimit: 3.5,
      opening: { at: { x: 27, y: 37 }, radius: 4 },
      tags: { a2: { name: 'SB', role: '中へ つられた' } },
      options: [
        { kind: 'pass', to: 'h7', space: { x: 27, y: 37 }, grade: 'cool', result: { type: 'next', beat: 'at2-3' }, note: 'WG の 前へ パス！ SB は 中に いるから、だれも 間に合わない' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '中には DF が 集まっていて、つかまった' },
      ],
    },
    {
      id: 'at2-3',
      caption: 'まわりに だれも いない！ ゴールへ 向かおう',
      holder: 'h7',
      positions: at({ h7: [27, 37], h10: [8, 29], h9: [-2, 38], a2: [18, 37], a3: [8, 40], a4: [0, 41], a5: [-6, 41], gk: [2, 50] }),
      shows: ['a2', 'a3', 'gk'],
      tags: { a2: { name: 'SB', role: 'あわてて 追いかける' } },
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: -7, y: 8 }, grade: 'cool', result: { type: 'next', beat: 'at2-4' }, note: 'フリーで ゴールの 近くまで 運べた！ CB が あわてて 出てくる' },
      ],
    },
    {
      id: 'at2-4',
      caption: 'CB が 出てきた。MF も 走ってくる',
      holder: 'h7',
      positions: at({ h7: [20, 45], h10: [9, 36], h9: [-2, 44], a2: [22, 40.5], a3: [14, 46], a4: [1, 46], a5: [-5, 45], gk: [4, 49.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'at2-5' }, note: 'ななめ うしろへ パス！ DF は みんな ゴール前へ 戻り、MF が フリーに なった' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '出てきた CB に コースを ふさがれた' },
      ],
    },
    {
      id: 'at2-5',
      caption: 'フリー！ 決めよう',
      holder: 'h10',
      positions: at({ h7: [20, 45.5], h10: [9, 36], h9: [-3, 44.5], a2: [20, 41], a3: [12, 44], a4: [-0.5, 46], a5: [-5, 45], gk: [4, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'SB を 中へ 寄せて、あいた 外から 一気に くずした' }],
    },
  ];
  return {
    id: 'at-same-side',
    title: '中へ 寄せて 外へ',
    theme: '中へ パスして、外の 前を あける',
    tip: '外の WG の 前に SB が いると、そのままでは 進めない。いちど 中の MF へ パスすると、SB は ボールに つられて 中へ 寄る。その あいだに WG が 前へ 走り、あいた 外で パスを もらおう。SB が いないので、フリーで ゴールへ 向かえる。',
    mission: { goal: 'あいた 外から ゴール！', key: '中へ パスして、SB を 寄せる' },
    book: [
      { pages: '82-83', title: '対スライド術', text: '外から 中へ 横パスを して、相手の DF が 横に ずれる ときに、もう一度 同じ 外へ パスする。中へは 1つ レーンを とばして 出すと、相手は もっと 大きく ずれる。' },
    ],
    players: roster(['h7', 'h10', 'h9'], ['a2', 'a3', 'a4', 'a5', 'gk'], 'gk'),
    start: 'at2-1',
    beats: byId(beats),
  };
}

function offsideDropStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at3-1',
      caption: 'FW が わざと オフサイドの 位置に いる',
      holder: 'h6',
      positions: at({ h6: [0, 8], h9: [2, 37], h10: [-6, 21], h8: [10, 18], a6: [2, 16], a4: [-4, 33], a5: [6, 33], gk: [0, 50] }),
      tags: { h9: { name: 'FW', role: 'いちばん 前' }, h10: { name: 'MF', role: 'まん中' } },
      options: [
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'offside' }, note: 'オフサイド！ FW は DF より 前に いた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'at3-2' }, note: 'あわてず 運んだ。FW が うしろに いるので、DF は こわくて 下がっていく' },
      ],
    },
    {
      id: 'at3-2',
      caption: 'DF が 下がった！ その 前が あいた',
      holder: 'h6',
      positions: at({ h6: [0, 13], h9: [2, 40], h10: [-5, 27], h8: [11, 22], a6: [3, 19], a4: [-4, 37], a5: [6, 37], gk: [0, 50] }),
      timeLimit: 3.5,
      opening: { at: { x: -4, y: 28 }, radius: 4 },
      options: [
        { kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'next', beat: 'at3-3' }, note: 'DF が 下がって できた すきまの MF へ！ FW は ボールに さわらずに 場所を 作った' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'offside' }, note: 'まだ オフサイドの 位置。FW の 仕事は DF を 下げる こと' },
      ],
    },
    {
      id: 'at3-3',
      caption: '前を 向いた！ FW が 間へ 戻ってきた',
      holder: 'h10',
      positions: at({ h6: [0, 15], h9: [1, 35], h10: [-5, 28], h8: [12, 26], a6: [4, 22], a4: [-4, 37], a5: [6, 37], gk: [0, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'clear' }, note: 'フリーの 右へ 広げた！ オフサイドを 使って DF を 下げたから、前を 向けた' },
      ],
    },
  ];
  return {
    id: 'at-offside-drop',
    title: 'オフサイドで DF を 下げる',
    theme: 'わざと 前に 立って すきまを 作る',
    tip: 'FW が DF より 前（オフサイドの 位置）に 立つと、パスは もらえない。でも DF は うしろの FW が 気になって 下がる。DF が 下がると、その 前に すきまが できる。そこで 味方が 受ければ いい。',
    mission: { goal: 'DF の 前の すきまを 使え！', key: 'FW へ ではなく、下がった 前へ' },
    book: [
      { pages: '104-105', title: 'FW が 習得必須な オフサイド活用術 ①④', text: 'FW が オフサイドの 位置に 立つと、相手は 注目して ラインを 下げる。DF の 前に すきまが でき、ほかの 味方が ボールを 受けられる。' },
    ],
    players: roster(['h6', 'h9', 'h10', 'h8'], ['a6', 'a4', 'a5', 'gk'], 'gk'),
    start: 'at3-1',
    beats: byId(beats),
  };
}

function offsideLookStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at4-1',
      caption: 'DF から 見えていない。FW は どう 動く？',
      holder: 'h8',
      mover: 'h9',
      positions: at({ h8: [-2, 20], h9: [3, 38], h11: [-20, 28], a4: [2, 35], a5: [-7, 35], a6: [5, 22], gk: [0, 50] }),
      tags: { h9: { name: 'FW', role: 'いちばん 前' }, a4: { name: 'CB', role: 'まん中を 守る' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h9', spot: { x: 2, y: 31 }, grade: 'cool', result: { type: 'next', beat: 'at4-2' }, note: 'DF の うしろから、いきなり 前に 出てきた！ DF は あわてて 前へ 反応する' },
        { kind: 'support', to: 'h9', spot: { x: 5, y: 42 }, grade: 'risky', result: { type: 'lost', by: 'a4', how: 'offside' }, note: 'オフサイドの 位置に いたままでは、パスを もらえない' },
      ],
    },
    {
      id: 'at4-2',
      caption: 'CB が つめてきた',
      holder: 'h8',
      mover: 'h9',
      positions: at({ h8: [-2, 21], h9: [2, 31], h11: [-20, 29], a4: [2, 33.5], a5: [-7, 34.5], a6: [5, 23], gk: [0, 50] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h9', spot: { x: -2, y: 34.5 }, grade: 'cool', result: { type: 'next', beat: 'at4-3' }, note: 'CB が 前に 出た しゅん間、また 見えない 背中へ まわった！ CB は FW を 見失った' },
        { kind: 'support', to: 'h9', spot: { x: 1, y: 26 }, grade: 'ok', result: { type: 'next', beat: 'at4-2b' }, note: 'もっと 寄った。受けられるけど、CB を うしろに 背負ったまま' },
      ],
    },
    {
      id: 'at4-2b',
      caption: 'CB も ついてきた',
      holder: 'h8',
      positions: at({ h8: [-2, 21], h9: [1, 26], h11: [-20, 29], a4: [1, 28.5], a5: [-7, 34], a6: [5, 23], gk: [0, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h11', grade: 'good', result: { type: 'clear' }, note: 'CB が FW に ついてきたので、外の 味方へ。次は 背中へ もう一度 まわって みよう' },
      ],
    },
    {
      id: 'at4-3',
      caption: '背中から 走り出した！',
      holder: 'h8',
      positions: at({ h8: [-2, 22], h9: [-2, 34.5], h11: [-20, 30], a4: [2, 34], a5: [-7, 35], a6: [5, 24], gk: [0, 50] }),
      timeLimit: 3,
      opening: { at: { x: -3, y: 43 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: -3, y: 43 }, grade: 'cool', result: { type: 'next', beat: 'at4-4' }, note: '走り出した FW の 前へ スルーパス！ 見えない → 見える → 見えない で DF を まよわせた' },
      ],
    },
    {
      id: 'at4-4',
      caption: 'ぬけた！ 決めよう',
      holder: 'h9',
      positions: at({ h8: [-2, 26], h9: [-3, 43], h11: [-20, 34], a4: [0, 40], a5: [-6, 40], a6: [4, 27], gk: [1, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'オフサイドの 位置を 使って DF を まよわせ、ぬけ出して ゴール' }],
    },
  ];
  return {
    id: 'at-offside-look',
    title: '見えない 場所から 出て 消える',
    theme: 'オフサイドの 位置から 戻って ぬける',
    tip: 'DF の うしろ（オフサイドの 位置）に いる FW は、DF から 見えない。そこから いきなり DF の 前に 出ると、DF は あわてて 前に つめる。その しゅん間に また 背中へ まわって 走り出せば、DF は FW を 見失う。',
    mission: { goal: 'DF を まよわせて ぬけ出せ！', key: '見えない → 見える → 見えない' },
    book: [
      { pages: '104-105', title: 'FW が 習得必須な オフサイド活用術 ②', text: 'オフサイドの 位置から いきなり DF の 前に 現れ、DF が 前に 反応した タイミングで もう一度 裏へ ぬけ出す。オフサイドの 位置に いる FW を 相手に すると、DF は 裏に 残るか 足元で 受けるか 読めず、いつも 迷っている。' },
    ],
    players: roster(['h8', 'h9', 'h11'], ['a4', 'a5', 'a6', 'gk'], 'gk'),
    start: 'at4-1',
    beats: byId(beats),
  };
}

function offsideEarlyStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at5-1',
      caption: 'WG が 運ぶ。FW は 先に 入っている',
      holder: 'h7',
      positions: at({ h7: [26, 30], h9: [3, 42], h8: [10, 28], a2: [22, 33], a4: [2, 38], a5: [-6, 38], gk: [1, 50] }),
      tags: { h7: { name: 'WG', role: 'サイドを 運ぶ' }, h9: { name: 'FW', role: 'いちばん 前' } },
      options: [
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'offside' }, note: 'オフサイド！ FW は DF より 前で、ボールより 前に いた' },
        { kind: 'dribble', dir: { x: 0.15, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'at5-2' }, note: 'ゴールラインまで 運んだ！ ボールが FW より 深く 行けば、FW は オフサイドじゃ なくなる' },
      ],
    },
    {
      id: 'at5-2',
      caption: 'DF は 戻っている とちゅう。FW は もう エリア！',
      holder: 'h7',
      positions: at({ h7: [27, 45], h9: [3, 43], h8: [12, 36], a2: [25, 41.5], a4: [6, 40.5], a5: [-3, 41], gk: [4, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'next', beat: 'at5-3' }, note: 'DF より 先に エリアに 入っていた FW へ！ 戻る DF は 間に 合わない' },
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'at5-3b' }, note: 'うしろから 来た 味方へ マイナス。FW が DF を ゴール前に 引きつけている' },
      ],
    },
    {
      id: 'at5-3',
      caption: 'フリー！ 決めよう',
      holder: 'h9',
      positions: at({ h7: [27, 46], h9: [3, 44], h8: [12, 38], a2: [24, 43], a4: [6, 42.5], a5: [-3, 42.5], gk: [5, 50] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'オフサイドの 位置に いたから、戻る DF より 先に ゴール前に 着けた' }],
    },
    {
      id: 'at5-3b',
      caption: 'マイナスだ！ 決めよう',
      holder: 'h8',
      positions: at({ h7: [27, 46], h9: [2, 45], h8: [12, 37], a2: [24, 43], a4: [5, 44], a5: [-3, 44], gk: [6, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'FW が ゴール前で DF を 引きつけたから、うしろが あいた' }],
    },
  ];
  return {
    id: 'at-offside-early',
    title: 'DF より 先に エリアへ',
    theme: 'オフサイドの 位置で 待って 先に 着く',
    tip: 'ボールより 前で DF より 前に いると オフサイド。でも 味方が ゴールラインまで 運べば、ボールより うしろに なるので オフサイドじゃ なくなる。前で 待っていた FW は、戻ってくる DF より 先に ゴール前に いる。',
    mission: { goal: '先に エリアに いて ゴール！', key: '運んでから、中へ' },
    book: [
      { pages: '104-105', title: 'FW が 習得必須な オフサイド活用術 ③', text: 'オフサイドの 位置を 取っておくと、ゴールへ 戻る 相手よりも 先に エリアの 中に 入れる。ゴール前で 場所の 有利（位置的 優位）が 生まれる。' },
    ],
    players: roster(['h7', 'h9', 'h8'], ['a2', 'a4', 'a5', 'gk'], 'gk'),
    start: 'at5-1',
    beats: byId(beats),
  };
}

function secondLineStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at6-1',
      caption: 'CB は FW に、SB は WG に ついた。MF は？',
      holder: 'h6',
      mover: 'h10',
      positions: at({ h6: [2, 18], h10: [10, 25], h9: [3, 31], h11: [24, 34], a4: [3, 33.5], a5: [-5, 38], a2: [18, 37], gk: [0, 50] }),
      from: at({ h9: [4, 39], a4: [4, 41] }),
      tags: { h10: { name: 'MF', role: '2列目から 走る' }, h9: { name: 'FW', role: '下りて 相手を 連れてくる' }, h11: { name: 'WG', role: '外で 幅を 取る' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h10', spot: { x: 11, y: 36 }, grade: 'cool', result: { type: 'next', beat: 'at6-2' }, note: 'ボールの 味方が 前を 向いているのを 見て、CB が いなくなった 背中へ 走り出した！' },
        { kind: 'support', to: 'h10', spot: { x: 6, y: 27 }, grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: 'FW の 近くへ 寄ると、FW と かぶって CB に まとめて 守られた' },
      ],
    },
    {
      id: 'at6-2',
      caption: 'MF が 走りこむ！',
      holder: 'h6',
      positions: at({ h6: [2, 19], h10: [11, 36], h9: [3, 30], h11: [24, 35], a4: [3, 32.5], a5: [-4, 39], a2: [18, 38], gk: [0, 50] }),
      opening: { at: { x: 11, y: 43 }, radius: 3.5 },
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h10', space: { x: 11, y: 43 }, grade: 'cool', result: { type: 'next', beat: 'at6-3' }, note: 'CB が いなくなった 背中へ スルーパス！ FW が 連れ出し、WG が 止め、MF が 使った' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: '下りた FW には CB が ぴったり ついてきていた' },
      ],
    },
    {
      id: 'at6-3',
      caption: 'ゴール前だ！ 決めよう',
      holder: 'h10',
      positions: at({ h6: [2, 22], h10: [11, 43], h9: [3, 32], h11: [24, 37], a4: [5, 38], a5: [-2, 43], a2: [16, 41], gk: [6, 48.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '前の 選手が 動いて 作った 場所に、うしろの 選手が 飛び出して ゴール' }],
    },
  ];
  return {
    id: 'at-second-line',
    title: '2列目から 飛び出す',
    theme: 'FW が 連れ出した 場所を 使う',
    tip: 'FW が 下りると、CB が ついてくる。その 背中が あく。そこへ 2列目の MF が 走りこもう。WG は 外で がまんして 止まると、SB が 中へ 来られない。走り出すのは、ボールを 持つ 味方が 前を 向いて 出せる ときだ。',
    mission: { goal: '2列目から ゴール前へ！', key: 'FW が 連れ出したら、背中へ' },
    book: [
      { pages: '88-89', title: '最終ラインにおける 固定／動員役＋2列目からの 抜け出し', text: 'FW が 高さを 落として 相手を 前へ 連れ出す（動員役）。できた 背中の スペースへ、2列目の MF が ぬけ出す。WG は 外で がまんして 幅を 取る（固定役）。MF は ボールの 味方が 出せる ようすかを 見て 走り出す。' },
    ],
    players: roster(['h6', 'h10', 'h9', 'h11'], ['a4', 'a5', 'a2', 'gk'], 'gk'),
    start: 'at6-1',
    beats: byId(beats),
  };
}

function layBackStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at7-1',
      caption: 'FW が 深くへ 走り出した',
      holder: 'h6',
      positions: at({ h6: [6, 24], h9: [8, 36], h8: [2, 30], a4: [5, 40], a5: [-4, 42], a6: [0, 27], gk: [2, 50] }),
      tags: { h9: { name: 'FW', role: 'いちばん 前' }, h8: { name: 'MF', role: 'うしろから 走る' } },
      opening: { at: { x: 12, y: 44 }, radius: 3 },
      options: [
        { kind: 'pass', to: 'h9', space: { x: 12, y: 44 }, grade: 'good', result: { type: 'next', beat: 'at7-2' }, note: '深く 走った FW へ。CB が ついてきた' },
      ],
    },
    {
      id: 'at7-2',
      caption: '角度が ない。CB も 内側に いる',
      holder: 'h9',
      positions: at({ h6: [6, 26], h9: [12, 44], h8: [5, 37], a4: [10, 45.5], a5: [-3, 45], a6: [2, 32], gk: [8, 49.5] }),
      opening: { at: { x: 5, y: 38 }, radius: 3 },
      timeLimit: 3,
      options: [
        { kind: 'shoot', grade: 'risky', result: { type: 'lost', by: 'a4', how: 'pressed' }, note: '角度の ない ところから むりに 打って、CB に ブロックされた' },
        { kind: 'pass', to: 'h8', grade: 'cool', result: { type: 'next', beat: 'at7-3' }, note: 'むりに 打たずに ななめ うしろへ 落とした！ CB が FW に ついて いったので、その 前が あいていた' },
      ],
    },
    {
      id: 'at7-3',
      caption: 'フリー！ 決めよう',
      holder: 'h8',
      positions: at({ h6: [6, 27], h9: [12, 45], h8: [5, 38], a4: [10, 45], a5: [-3, 45], a6: [3, 34], gk: [7, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '裏へ 走った 味方に 合わせて、うしろから 走りこんで ゴール' }],
    },
  ];
  return {
    id: 'at-lay-back',
    title: 'むりに 打たずに 落とす',
    theme: '裏へ 走った 味方に 合わせる',
    tip: '深く 走って 受けると、ゴールへの 角度が なくなる ことが 多い。むりに 打つと DF に 当たる。DF が ついてきて いるなら、その 前が あいている。ななめ うしろへ 落とせば、走りこんだ 味方が 打てる。',
    mission: { goal: '落としから ゴール！', key: '角度が なければ、ななめ うしろへ' },
    book: [
      { pages: '98-99', title: '裏への デスマルケへと 連動する 動き', text: '味方が エリアの 深い 位置へ 走ると、ついていった DF の 背中に スペースが できる。2列目の 選手が そこへ 走りこむ。深く 受けた 選手は 角度が なければ むりに 打たず、ななめ うしろへ 落とす。' },
    ],
    players: roster(['h6', 'h9', 'h8'], ['a4', 'a5', 'a6', 'gk'], 'gk'),
    start: 'at7-1',
    beats: byId(beats),
  };
}

function doubleRunStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at8-1',
      caption: '1人目が CB を 連れていった。2人目は？',
      holder: 'h7',
      mover: 'h10',
      positions: at({ h7: [22, 22], h9: [13, 37.5], h10: [-1, 33], a2: [18, 38], a4: [10, 39.5], a5: [-6, 38], gk: [0, 50] }),
      from: at({ h9: [5, 35], a4: [4, 39] }),
      tags: { h7: { name: 'WG', role: 'ボールを 持つ' }, h9: { name: 'FW1', role: '1人目に 走った' }, h10: { name: 'FW2', role: '2人目に 走る' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h10', spot: { x: 1, y: 37.5 }, grade: 'cool', result: { type: 'next', beat: 'at8-2' }, note: 'CB と CB の 間が 広がった ところへ 走った！ 2つ目の ルプトゥーラ' },
        { kind: 'support', to: 'h10', spot: { x: -7, y: 30 }, grade: 'risky', result: { type: 'lost', by: 'a5', how: 'pressed' }, note: '広がった すきまとは 逆へ 動いて、もう 1人の CB に つかまった' },
      ],
    },
    {
      id: 'at8-2',
      caption: '間に 入った！ 奥の FW2 が 見えるか？',
      holder: 'h7',
      positions: at({ h7: [22, 22], h9: [13, 37.5], h10: [1, 37.5], a2: [18, 38], a4: [10, 39.5], a5: [-6, 38], gk: [0, 50] }),
      opening: { at: { x: 0, y: 45 }, radius: 3 },
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h10', space: { x: 0, y: 45 }, grade: 'cool', result: { type: 'next', beat: 'at8-3' }, note: '奥の FW2 へ！ 1人目が 広げた CB の 間を、2人目が 使った' },
      ],
    },
    {
      id: 'at8-3',
      caption: 'ぬけた！ 決めよう',
      holder: 'h10',
      positions: at({ h7: [22, 25], h9: [14, 40], h10: [0, 45], a2: [18, 40], a4: [7, 42], a5: [-3, 42], gk: [-1.5, 49.5] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: '2人で 続けて 走る ダブル・ルプトゥーラで ゴール' }],
    },
  ];
  return {
    id: 'at-double-run',
    title: '2人目の 裏ぬけ',
    theme: 'ダブル・ルプトゥーラ',
    tip: '1人目の FW が 外へ 走ると、CB が ついていって CB どうしの 間が 広がる。2人目の FW は、その 広がった 間へ 続けて 走ろう。逆へ 動くと せっかくの すきまが 使えない。ボールを 持つ 人は、奥の 2人目まで 見ておこう。',
    mission: { goal: '広がった CB の 間から ゴール！', key: '1人目に 続いて、間へ' },
    book: [
      { pages: '94-95', title: 'ダブル・ルプトゥーラの 動き', text: '1人目の ルプトゥーラで 相手の CB の 間が 広がる。2人目が それに 続いて その 間を ねらう。2人目が 逆へ 動いたり、ボールを 持つ 人が 奥の 選手に 気づかなかったり すると 使えない。' },
    ],
    players: roster(['h7', 'h9', 'h10'], ['a2', 'a4', 'a5', 'gk'], 'gk'),
    start: 'at8-1',
    beats: byId(beats),
  };
}

function arriveSquareStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at9-1',
      caption: '四角形の すきまが ある。WG は どう 入る？',
      holder: 'h6',
      mover: 'h7',
      positions: at({ h6: [4, 4], h7: [24, 20], h2: [24, 6], h9: [4, 34], a8: [6, 13], a3: [19, 26], a4: [8, 29] }),
      tags: { h7: { name: 'WG', role: 'サイドの 前' }, h2: { name: 'SB', role: 'サイドの うしろ' }, a3: { name: 'SB', role: 'サイドを 守る' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h7', spot: { x: 14, y: 20 }, grade: 'cool', result: { type: 'next', beat: 'at9-2' }, note: '外から 中へ 走って、うしろを 見ながら 四角形に たどり着いた！ 相手は 急に 入ってきた WG に まよう' },
        { kind: 'support', to: 'h7', spot: { x: 10, y: 11 }, grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: 'ボールに 寄りすぎて、相手の MF の 前に 入った' },
      ],
    },
    {
      id: 'at9-2',
      caption: '走りながら 入ってきた！ 出るのが おくれた',
      holder: 'h6',
      shoulderChecks: ['h7'],
      positions: at({ h6: [4, 4], h7: [14, 20], h2: [26, 10], h9: [4, 34], a8: [6, 13], a3: [18, 25], a4: [8, 29] }),
      opening: { at: { x: 14, y: 21 }, radius: 2.5 },
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'at9-3' }, note: 'WG は トラップと 同時に 前を 向いた！ 走りながら うしろを 見て、相手が まだ 遠いと わかっていたから' },
      ],
    },
    {
      id: 'at9-3',
      caption: '相手の SB が 中へ 寄って、外が あいた！',
      holder: 'h7',
      turnsTo: { x: 0, y: 1 },
      positions: at({ h6: [4, 7], h7: [14, 20.5], h2: [27, 26], h9: [4, 35], a8: [7, 15], a3: [15.5, 24.5], a4: [8, 30] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'clear' }, note: 'WG が 中へ 入って あけた 外を、上がってきた 味方へ！ スピードに 乗って 前へ 進んだ' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a3' }, note: '寄せてきた SB に つっこんで 取られた' },
      ],
    },
  ];
  return {
    id: 'at-arrive-square',
    title: '四角形に たどり着く',
    theme: '「いる」より 走って「着く」',
    tip: 'はじめから 相手の 間の 四角形に 立っていると、相手は マークを 決めやすい。外から 中へ 走って、パスが 出る ときに たどり着こう。相手は 出るのが おくれるし、走りながら うしろを 見て おけば、パスの 来る ほうを 向いて 待ち、トラップと 同時に 前を 向ける。WG が 中へ 入ると 相手の SB も 中へ 引っぱられ、あいた 外を 味方の SB が 上がれる。',
    mission: { goal: '四角形に 着いて 前へ！', key: '外から 中へ、走って 着く' },
    book: [
      { pages: '76-77', title: '四角形に「いる」でなく「到着する」', text: 'はじめから 四角形に いると、相手は マークを 合わせやすい。外から 中へ 動いて 四角形に たどり着くと、相手の 反応が おくれ、走りながら スピードを 持って 受けられる。' },
      { pages: '84-85', title: '相手から 遠い 足へ', text: 'プレスに 来る 相手から 遠い ほうの 足で パスを 出したり 受けたり すると、相手は ボールに さわりにくい。' },
    ],
    players: roster(['h6', 'h7', 'h2', 'h9'], ['a8', 'a3', 'a4']),
    start: 'at9-1',
    beats: byId(beats),
  };
}

function goYourselfStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at10-1',
      caption: '外には WG。SB と CB の 間が あいている',
      holder: 'h8',
      positions: at({ h8: [14, 28], h7: [28, 36], h6: [6, 20], a2: [22, 37], a4: [8, 40], a5: [-2, 41], gk: [1, 50] }),
      tags: { h8: { name: 'MF', role: 'うしろから 2番目の 幅に いる' }, h7: { name: 'WG', role: 'いちばん 外の 幅に いる' }, a2: { name: 'SB', role: 'サイドを 守る' } },
      options: [
        { kind: 'dribble', dir: { x: 0.25, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'at10-2' }, note: 'SB と CB の 間へ 運んだ！ SB は 中へ 来るか、外の WG を 見るか 決めないと いけない' },
      ],
    },
    {
      id: 'at10-2',
      caption: 'SB は 中へ 来ない！',
      holder: 'h8',
      positions: at({ h8: [16, 35], h7: [27, 39.5], h6: [6, 24], a2: [25, 38.5], a4: [7, 41], a5: [-2, 42], gk: [2, 50] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h7', grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'SB は 外の WG を 先に 守っていた。WG へ 出すと すぐ 寄せられた' },
        { kind: 'dribble', dir: { x: -0.2, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'at10-3' }, note: 'SB が 来ないなら、自分で ゴールへ！ 間の 道は あいたまま' },
      ],
    },
    {
      id: 'at10-3',
      caption: 'エリアに 入った！ 決めよう',
      holder: 'h8',
      positions: at({ h8: [14, 41], h7: [27, 41], h6: [6, 28], a2: [24, 40], a4: [6, 41], a5: [-1, 43], gk: [7, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'SB が 外を 守るなら 中が あく。相手を 見て 自分で 決めた' }],
    },
  ];
  return {
    id: 'at-go-yourself',
    title: 'SB が 来なければ 自分で',
    theme: '間へ 運んで、相手を 見て 決める',
    tip: 'SB と CB の 間へ 運ぶと、SB は 中へ 来るか、外の WG を 守るか 決めないと いけない。中へ 来たら 外の WG へ。でも SB が 外に 残ったら、間の 道は あいたまま。自分で ゴールへ 向かおう。',
    mission: { goal: 'あいた 間から 自分で ゴール！', key: '来たら 外、来なければ 自分で' },
    book: [
      { pages: '108-109', title: '後ろから 2番目の 幅の 運ぶドリブル（固定）＋ 最終幅に 利益を 与える', text: 'MF が CB と SB の 間へ 運んで SB を 中に 固定し、外の WG へ。もし SB が 中へ 来ないで 外の マークを 優先したら、自分で ゴールへ 向かって シュートを ねらえる。' },
    ],
    players: roster(['h8', 'h7', 'h6'], ['a2', 'a4', 'a5', 'gk'], 'gk'),
    start: 'at10-1',
    beats: byId(beats),
  };
}

function directWideStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at11-1',
      caption: '奪った！ 外の WG は フリー',
      holder: 'h8',
      positions: at({ h8: [-2, 18], h11: [-26, 30], h10: [-8, 30], a2: [-17, 22], a6: [-3, 27], a4: [-4, 38], a5: [6, 34], gk: [-1, 50] }),
      tags: { h11: { name: 'WG', role: 'いちばん 外' }, h10: { name: 'MF', role: '中' }, a2: { name: 'SB', role: '前に 出たまま' } },
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'at11-2' }, note: '相手が くずれている うちに、一気に 外へ！ 戻りながら 守るのは むずかしい' },
        { kind: 'pass', to: 'h10', grade: 'ok', result: { type: 'clear' }, note: '中を 通すのは、相手が 並んでいる ときの 方法。今は その 間に 相手が 戻ってしまう' },
      ],
    },
    {
      id: 'at11-2',
      caption: 'SB が うしろから 追ってくる',
      holder: 'h11',
      positions: at({ h8: [-2, 22], h11: [-24, 34], h10: [-8, 33], a2: [-19, 27], a6: [-3, 29], a4: [-5, 40], a5: [4, 37], gk: [-2, 50] }),
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: 1, y: 0.7 }, grade: 'cool', result: { type: 'next', beat: 'at11-3' }, note: '外から 中へ 寄りながら ゴールへ 近づいた！ シュートまで スムーズ' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'ok', result: { type: 'clear' }, note: '外を まっすぐ。前には 進めたけど、ゴールからは はなれたまま' },
      ],
    },
    {
      id: 'at11-3',
      caption: 'ゴールに 近づいた！ 決めよう',
      holder: 'h11',
      positions: at({ h8: [-2, 26], h11: [-17, 38.5], h10: [-8, 36], a2: [-21, 33], a6: [-4, 32], a4: [-6, 44], a5: [2, 42], gk: [-4, 49] }),
      options: [{ kind: 'shoot', grade: 'good', result: { type: 'shot' }, note: 'くずれた 相手を 一気に 外から こわして ゴール' }],
    },
  ];
  return {
    id: 'at-direct-wide',
    title: 'くずれていたら 一気に 外へ',
    theme: '中を 通すか、すぐ 外か',
    tip: '相手の 守りが 並んでいる ときは、中を 通してから 外へ 出すと 外が あく。でも ボールを うばった すぐあとの ように 相手が くずれている ときは、まわり道は いらない。一気に 外へ 出そう。受けた 外の 味方は、中へ 寄りながら ゴールへ 近づこう。',
    mission: { goal: '一気に 外から ゴール！', key: 'くずれていたら、すぐ 外' },
    book: [
      { pages: '86-87', title: '「幅」を 活用するための「中」の 活用', text: '相手の 最終ラインが 並んでいる ときは 中を 通して 外を あける。逆に 相手の ラインが くずれている ときは、まっすぐ 外の 選手を 使って 一気に ゴールへ 向かう。外の 選手は 中へ きょりを 縮めて ゴールに 近づく。' },
    ],
    players: roster(['h8', 'h11', 'h10'], ['a2', 'a6', 'a4', 'a5', 'gk'], 'gk'),
    start: 'at11-1',
    beats: byId(beats),
  };
}

function diagonalRunStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at12-1',
      caption: 'ボランチが 顔を 上げた！ WG は どう 走る？',
      holder: 'h6',
      mover: 'h11',
      positions: at({ h6: [-6, 18], h11: [-24, 30], h3: [-28, 20], a2: [-22, 33], a4: [-9, 38], a5: [2, 38], a7: [-17, 16] }),
      tags: { h6: { name: 'ボランチ', role: 'ボールを 持つ まん中' }, h11: { name: 'WG', role: 'サイドの 前' }, h3: { name: 'SB', role: 'サイドの うしろ' }, a2: { name: 'SB', role: 'サイドを 守る' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -14, y: 37 }, grade: 'cool', result: { type: 'next', beat: 'at12-2' }, note: 'CB と SB の 間へ ななめに 走った！ SB は 中へ ついていくか 迷う' },
        { kind: 'support', to: 'h11', spot: { x: -25, y: 26 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: '足元へ 寄ると、SB が そのまま ついてきて 寄せられた' },
      ],
    },
    {
      id: 'at12-2',
      caption: 'SB が 中へ ついた！ 外が あいた',
      holder: 'h6',
      positions: at({ h6: [-6, 18], h11: [-14, 36], h3: [-28, 28], a2: [-17, 35.5], a4: [-9, 38.5], a5: [1, 38], a7: [-18, 18] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: 'WG が SB を 中へ 連れていって あいた 外へ！ 上がってきた SB が フリー' },
        { kind: 'pass', to: 'h11', grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'WG には SB が ついていった。あいたのは 外' },
      ],
    },
  ];
  return {
    id: 'at-diagonal-run',
    title: 'ななめに 走って 外を あける',
    theme: '動員役の WG',
    tip: 'WG が 外から CB と SB の 間へ ななめに 走ると、相手の SB は 中へ ついていくか、外に 残るか 迷う。ついていけば 外が あく。走り出すのは、ボールを 持つ 味方が 前を 向いて 顔を 上げた とき。早すぎると パスが 出せない。',
    mission: { goal: '外を あけて 味方の SB へ！', key: '顔が 上がったら、ななめに 走る' },
    book: [
      { pages: '90-91', title: 'フィニッシュへと 向かう ために 重要な「動員役 WG」の 存在 ②', text: 'WG が 相手の CB と SB の 間へ ななめに 走って 相手を 連れていき、外を あける。相手の SB は 中を 守るか 外を 守るか 迷う。走り出すのは、ボールを 持つ 味方が 時間と スペースを もって 顔を 上げた とき。' },
    ],
    players: roster(['h6', 'h11', 'h3'], ['a2', 'a4', 'a5', 'a7']),
    start: 'at12-1',
    beats: byId(beats),
  };
}

function throwInStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'at13-1',
      caption: 'スローイン。WG は どう 動く？',
      holder: 'h3',
      throwIn: true,
      mover: 'h11',
      positions: at({ h3: [-34.6, 20], h11: [-27, 27], h8: [-24, 15], a2: [-26, 29.5], a8: [-20, 19] }),
      tags: { h3: { name: 'SB', role: 'スローインを 投げる' }, h11: { name: 'WG', role: 'サイドの 前' }, a2: { name: 'SB', role: 'マークしている' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -29, y: 23 }, grade: 'cool', result: { type: 'next', beat: 'at13-2' }, note: 'まず 投げる 人の ほうを 向いて 寄った！ 相手は「受けるぞ」と 思って ついてくる' },
        { kind: 'support', to: 'h11', spot: { x: -25, y: 34 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'いきなり まっすぐ 裏へ 走ると、SB も いっしょに 走って ついてきた' },
      ],
    },
    {
      id: 'at13-2',
      caption: 'SB が 寄ってきた！ WG は つぎに どこへ？',
      holder: 'h3',
      throwIn: true,
      mover: 'h11',
      positions: at({ h3: [-34.6, 20], h11: [-29, 23], h8: [-24, 15], a2: [-27.5, 25.5], a8: [-21, 19] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h11', spot: { x: -31, y: 30 }, grade: 'cool', result: { type: 'next', beat: 'at13-3' }, note: 'くるっと 円を 描いて SB の 背中へ！ 寄ってきた SB を 置き去りに した' },
        { kind: 'support', to: 'h11', spot: { x: -30, y: 20 }, grade: 'ok', result: { type: 'next', beat: 'at13-2b' }, note: 'もっと 寄った。受けられるけど、SB を 背負ったまま' },
      ],
    },
    {
      id: 'at13-2b',
      caption: 'SB が ついてきた。中の MF は フリー',
      holder: 'h3',
      throwIn: true,
      positions: at({ h3: [-34.6, 20], h11: [-30, 20], h8: [-24, 15], a2: [-28.5, 22], a8: [-21, 19] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'clear' }, note: 'フリーの MF へ 投げた。次は 寄ってから くるっと 背中へ まわって みよう' },
        { kind: 'pass', to: 'h11', grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: 'SB を 背負ったまま 受けて、すぐ うしろから 寄せられた' },
      ],
    },
    {
      id: 'at13-3',
      caption: 'SB の 背中へ まわった！',
      holder: 'h3',
      throwIn: true,
      positions: at({ h3: [-34.6, 20], h11: [-31, 30], h8: [-23, 17], a2: [-28, 26], a8: [-21, 20] }),
      curves: { h11: { x: -33, y: 26 } },
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h11', grade: 'cool', result: { type: 'next', beat: 'at13-4' }, note: '走る WG の 前へ 投げた！ 円を 描いた ぶん、スピードに 乗って 受けられる' },
        { kind: 'pass', to: 'h8', grade: 'ok', result: { type: 'clear' }, note: 'フリーの MF へ つないだ。でも SB の 背中へ まわった WG が あいていた' },
      ],
    },
    {
      id: 'at13-4',
      caption: '置き去りに した！ 中の MF へ',
      holder: 'h11',
      positions: at({ h3: [-32, 22], h11: [-30, 36], h8: [-20, 24], a2: [-28.5, 30], a8: [-20, 21] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'clear' }, note: '寄って、まわって、ぬける。スローインからでも 相手を 置き去りに できた' },
      ],
    },
  ];
  return {
    id: 'at-throw-in',
    title: 'スローインで くるっと',
    theme: '円形ムーヴメント',
    tip: 'ただ まっすぐ 走っても、相手は いっしょに ついてくる。まず 投げる 人の ほうを 向いて 寄ると、相手は「受けるぞ」と 思って 寄ってくる。そこで くるっと 円を 描いて 背中へ まわれば、ぶつからずに 大きく 加速して ぬけ出せる。',
    mission: { goal: 'スローインから SB を 置き去りに！', key: '寄って、くるっと、ぬける' },
    book: [
      { pages: '96-97', title: '円形ムーヴメントの 動き', text: 'まず 正対して「受けるぞ」と 見せ、相手を 自分へ 引き出す。くるりと 円を 描いて ぶつからずに 抜け出し、大きく 加速する。スローインや、落としの パスの あとにも 使える。' },
    ],
    players: roster(['h3', 'h11', 'h8'], ['a2', 'a8']),
    start: 'at13-1',
    beats: byId(beats),
  };
}

export const attackStages: Stage[] = [
  arriveSquareStage(),
  sameSideStage(),
  directWideStage(),
  secondLineStage(),
  diagonalRunStage(),
  threeLaneStage(),
  doubleRunStage(),
  throwInStage(),
  layBackStage(),
  offsideDropStage(),
  offsideLookStage(),
  offsideEarlyStage(),
  goYourselfStage(),
];

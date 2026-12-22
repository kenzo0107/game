import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));

function watchStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'wt-1',
      caption: 'とられた！ FW が フリー。どうする？',
      holder: 'a4',
      mover: 'h6',
      positions: at({ h5: [10, 14], h6: [6, 30], h7: [22, 38], h9: [1, 41], h10: [9, 38], h11: [-10, 40], gk: [1, 51], a2: [-9, 44.5], a3: [20, 41], a4: [4, 45], a6: [12, 34], a9: [-6, 16], a11: [11, 17] }),
      tags: { a9: { name: 'FW', role: 'パスを 待っている' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h6', spot: { x: -4.5, y: 20.8 }, grade: 'good', result: { type: 'next', beat: 'wt-2' }, note: '走って 戻って、ぎりぎり とり返した！ はじめから そばに いれば、もっと 楽だった' },
        { kind: 'support', to: 'h6', spot: { x: 5, y: 40 }, grade: 'risky', result: { type: 'lost', by: 'a9', how: 'escaped' }, note: 'FW を フリーに したまま 前へ 出たら、そこへ 出された' },
      ],
    },
    {
      id: 'wt-2',
      caption: 'ぎりぎり とり返した！ つなごう',
      holder: 'h6',
      positions: at({ h5: [10, 14], h6: [-4.5, 20.8], h7: [11, 27], h9: [1, 40], h10: [4, 33], h11: [-12, 38], gk: [1, 51], a2: [-10, 42], a3: [18, 37], a4: [3, 44], a6: [10, 39], a9: [-6, 17.5], a11: [11, 17] }),
      timeLimit: 4,
      options: [{ kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'next', beat: 'wt-3' }, note: 'つないで、もう一度 攻撃！' }],
    },
    {
      id: 'wt-3',
      caption: 'また 攻撃！ 前には もう 4人。自分は どこへ？',
      holder: 'h7',
      mover: 'h6',
      positions: at({ h5: [10, 14], h6: [2, 26], h7: [16, 30], h9: [2, 43], h10: [6, 32], h11: [-9, 41], gk: [1, 51], a2: [-9, 44.5], a3: [20, 38], a4: [4, 45.5], a6: [10, 39], a9: [-6, 16], a11: [11, 17] }),
      tags: { a9: { name: 'FW', role: 'だれも 見て いない' }, h5: { name: 'CB', role: 'もう 1人の 相手を 見ている' } },
      timeLimit: 5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: -3, y: 16 }, grade: 'cool', result: { type: 'next', beat: 'wt-4' }, note: '攻めは 前の 4人に まかせて、FW の そばへ！ つながっても とられても 大丈夫。これが「監視する」' },
        { kind: 'support', to: 'h6', spot: { x: 3, y: 38 }, grade: 'risky', result: { type: 'lost', by: 'a9', how: 'escaped', via: 'a4' }, note: '攻めたい 気持ちは いい！ でも 前は 4人で 足りて いた。うしろが 1人に なり、フリーの FW へ 出された' },
      ],
    },
    {
      id: 'wt-4',
      caption: 'また とられた！ どうする？',
      holder: 'a4',
      mover: 'h6',
      positions: at({ h5: [10, 14], h6: [-3, 16], h7: [17, 35], h9: [1, 41], h10: [6, 32], h11: [-10, 40], gk: [1, 51], a2: [-9, 44.5], a3: [20, 41], a4: [4, 45], a6: [10, 35], a9: [-6, 16.5], a11: [11, 17] }),
      tags: { a9: { name: 'FW', role: 'パスを 待っている' } },
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h6', spot: { x: -4.5, y: 20.8 }, grade: 'cool', result: { type: 'next', beat: 'wt-5' }, note: 'そばに いたから、すぐ とり返せた！' },
        { kind: 'support', to: 'h6', spot: { x: 5, y: 26 }, grade: 'risky', result: { type: 'lost', by: 'a9', how: 'escaped' }, note: 'FW から はなれたら、フリーに なって パスが 通った' },
      ],
    },
    {
      id: 'wt-5',
      caption: 'すぐ とり返した！ 前へ',
      holder: 'h6',
      positions: at({ h5: [10, 14], h6: [-4.5, 20.8], h7: [22, 36], h9: [1, 40], h10: [4, 31], h11: [-12, 38], gk: [1, 51], a2: [-10, 42], a3: [20, 41], a4: [3, 44], a6: [10, 34], a9: [-6, 17.5], a11: [11, 17] }),
      timeLimit: 4,
      options: [{ kind: 'pass', to: 'h10', grade: 'cool', result: { type: 'clear' }, note: 'そなえて いたから、すぐ とり返して また 攻められた！' }],
    },
  ];
  return {
    id: 'df-watch',
    title: '攻めながら 見はる',
    theme: '奪われる 前の そなえ',
    tip: 'とられてから 走ると、ぎりぎりに なる。攻めている ときも、とられた ときに そなえて「監視」する 人が いる。この 場面では、前に 味方が 4人 いて、うしろの FW が フリー。だから 自分は FW の そばに 残ろう。パスが つながれば そのまま 攻め、とられても すぐ とり返せる。',
    mission: { goal: 'カウンターを ふせいで、もう一度 攻めろ！', key: '攻めている ときから、残った 相手を 見はる' },
    clearHeadline: 'そなえ バッチリ！',
    book: [{ pages: '22-23', title: '6つの 攻撃的 戦術意図 ⑤ 監視する', text: '「監視する」は、チームが 攻撃している ときに、相手の 切り替え（ボールを とって すぐの 攻め）に そなえて 立つこと。' }],
    players: roster(['h5', 'h6', 'h7', 'h9', 'h10', 'h11'], ['gk', 'a2', 'a3', 'a4', 'a6', 'a9', 'a11'], 'gk'),
    start: 'wt-1',
    kickFrom: 'h7',
    beats: byId(beats),
  };
}

function reactStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'rc-1',
      caption: 'とられた！ どうする？',
      holder: 'a1',
      mover: 'h1',
      positions: at({ h1: [-10, -3], h2: [-3, 10], h3: [10, 2], h4: [2, -10], a1: [-3, 0], a2: [4, 4] }),
      timeLimit: 3.5,
      options: [
        { kind: 'support', to: 'h1', spot: { x: -4.8, y: -0.6 }, grade: 'cool', result: { type: 'next', beat: 'rc-2' }, note: 'とられた しゅん間に 足を 止めず、すぐ ボールへ！ 相手は あわてて いる' },
        { kind: 'support', to: 'h1', spot: { x: -10.5, y: -9 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'escaped' }, note: 'ボールから はなれて しまい、相手は ゆっくり 味方へ つないだ' },
      ],
    },
    {
      id: 'rc-2',
      caption: 'もう 1人へ 出したい みたい。どうする？',
      holder: 'a1',
      mover: 'h2',
      positions: at({ h1: [-4.8, -0.6], h2: [-1, 7], h3: [10, 2], h4: [2, -10], a1: [-3, 0], a2: [4, 4] }),
      timeLimit: 3.5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: 0.8, y: 2.2 }, grade: 'cool', result: { type: 'next', beat: 'rc-3' }, note: '2人目も すぐに 動いて、パスの 通り道で とり返した！' },
        { kind: 'support', to: 'h2', spot: { x: -3, y: 10.5 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'escaped' }, note: '1人だけが がんばっても、まわりが 動かないと パスで にげられる' },
      ],
    },
    {
      id: 'rc-3',
      caption: 'とり返した！ どこで もらう？',
      holder: 'h2',
      mover: 'h4',
      positions: at({ h1: [-10, 1], h2: [0.8, 2.2], h3: [10, 3], h4: [2, -10], a1: [-2.2, 0.6], a2: [3.6, 4.6] }),
      timeLimit: 4,
      options: [
        { kind: 'support', to: 'h4', spot: { x: 9.5, y: -9 }, grade: 'cool', result: { type: 'clear' }, note: '守りから 攻めへ すぐ 切り替えて、だれも いない 角で 受けた！' },
        { kind: 'support', to: 'h4', spot: { x: -7, y: -7 }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'そっちは 相手の うしろ。パスの 通り道に 相手が いた' },
      ],
    },
  ];
  return {
    id: 'df-react',
    title: 'とられたら すぐ！',
    theme: '攻めと 守りの 切り替え',
    tip: 'ボールを とられたら、がっかりして 足を 止めない。とられた しゅん間が、いちばん とり返しやすい。とり返したら、こんどは すぐ あいた 場所へ 動いて 攻めに 切り替えよう。',
    mission: { goal: 'すぐ とり返して、また つなげ！', key: 'とられても 足を 止めない' },
    clearHeadline: '切り替え バッチリ！',
    book: [
      { pages: '166-167', title: '「ペア式」ロンド', text: 'ボールを とられた ペアが、とった ペアと 攻めと 守りを 入れかわる。とられた あとに 足を 止めず、1つ1つの プレーに 責任を 持つ。' },
      { pages: '176-177', title: '「2ゾーン」ロンド', text: 'ボールを とったり とられたり した ときに、すばやく 切り替えて、つぎの 場所（角）へ 動く。' },
    ],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'rc-1',
    kickFrom: 'h1',
    cones: [
      { x: -11, y: -11 },
      { x: 11, y: -11 },
      { x: 11, y: 11 },
      { x: -11, y: 11 },
    ],
    beats: byId(beats),
  };
}

export const defendStages: Stage[] = [watchStage(), reactStage()];

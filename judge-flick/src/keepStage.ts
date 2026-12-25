import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

export function keepStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ke-1',
      caption: 'うばった！ でも 右は 戻る とちゅう',
      holder: 'h6',
      positions: at({ h6: [12, -6], h7: [29, 4], h4: [19, -17], a8: [15, 3], a9: [7.5, -15], a3: [24, 14] }),
      closes: at({ a8: [13.2, -3] }),
      drifts: at({ h7: [29, -4] }),
      thoughts: { h7: 'もどれ！' },
      timeLimit: 4,
      options: [
        { kind: 'dribble', dir: { x: -1, y: -0.2 }, grade: 'cool', result: { type: 'next', beat: 'ke-2' }, note: '相手から はなれる ほうへ 運んで キープした！ 右の 味方は まだ 攻める 準備が できていない' },
        { kind: 'dribble', dir: { x: 0.3, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '取り返しに 来た 相手の ほうへ 運んで とられた' },
        { kind: 'pass', to: 'h4', grade: 'good', result: { type: 'next', beat: 'ke-3b' }, note: 'うしろの 味方へ あずけた！ チームで ボールを 持っていれば、右が 準備する 時間が できる' },
        { kind: 'pass', to: 'h7', grade: 'risky', result: { type: 'lost', by: 'a3', how: 'out' }, note: '右は 守りに 戻る とちゅうで、ボールを 見ていなかった。パスは サイドラインを こえて、相手の スローインに なった' },
      ],
    },
    {
      id: 'ke-2',
      caption: '右が 気づいた。でも まだ うしろ向き',
      holder: 'h6',
      positions: at({ h6: [8, -7], h7: [29, -9], h4: [19, -17], a8: [10.8, -3.6], a9: [2.5, -9], a3: [24, 11] }),
      closes: at({ a8: [9.4, -5] }),
      drifts: at({ h7: [29, -11] }),
      thoughts: { h7: 'えっ？' },
      tracks: ['h7'],
      timeLimit: 4,
      options: [
        { kind: 'dribble', dir: { x: 0.2, y: -1 }, grade: 'cool', result: { type: 'next', beat: 'ke-3' }, note: '向きを 変えて、もう 1回 キープ！ そのあいだに、右が 前へ 出て こっちを 向いた' },
        { kind: 'dribble', dir: { x: -1, y: 0 }, grade: 'risky', result: { type: 'lost', by: 'a9' }, note: 'もう 1人の 相手が いる ほうへ 運んで とられた' },
        { kind: 'pass', to: 'h4', grade: 'good', result: { type: 'next', beat: 'ke-3b' }, note: 'うしろの 味方へ あずけた！ チームで ボールを 持っていれば、右が 準備する 時間が できる' },
        { kind: 'pass', to: 'h7', grade: 'risky', result: { type: 'lost', by: 'a3', how: 'out' }, note: '気づいても、体が まだ うしろ向きだと 止められない。パスは サイドラインを こえて、相手の スローインに なった' },
      ],
    },
    {
      id: 'ke-3',
      caption: '右が こっちを 向いた！',
      holder: 'h6',
      positions: at({ h6: [9, -12], h7: [29, -5], h4: [19, -19], a8: [9, -7.5], a9: [4.5, -12.5], a3: [25, 9] }),
      closes: at({ a8: [9, -9.6] }),
      thoughts: { h7: 'いいよ！' },
      tracks: ['h7'],
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'clear' }, note: '右の 準備が できてから パス！ 前を 向いて 受けたから、ここから 攻められる' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 'ke-3b' }, note: 'つながった。でも 右は もう 準備が できていた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a8' }, note: '右は もう 準備が できたのに、まだ 持って とられた' },
      ],
    },
    {
      id: 'ke-3b',
      caption: 'あずけた あいだに、右が こっちを 向いた！',
      holder: 'h4',
      positions: at({ h6: [10, -10], h7: [29, -5], h4: [19, -17], a8: [15, -6], a9: [9, -14], a3: [25, 9] }),
      thoughts: { h7: 'いいよ！' },
      tracks: ['h7'],
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h7', grade: 'cool', result: { type: 'clear' }, note: '右の 準備が できてから パス！ 前を 向いて 受けたから、ここから 攻められる' },
        { kind: 'pass', to: 'h6', grade: 'ok', result: { type: 'next', beat: 'ke-3' }, note: 'つながった。でも 右は もう 準備が できていた' },
      ],
    },
  ];
  return {
    id: 'keep',
    title: 'うばって キープ',
    theme: '味方の 準備を 待つ',
    tip: '中央で ボールを うばった とき、サイドの 味方は まだ 守りに 戻る とちゅう。すぐ パスを 出すと、受けられずに サイドラインを こえて、相手の スローインに なって しまう。相手の いない ほうへ 運ぶか、うしろの 味方へ あずけて、ボールを キープしよう。味方が こっちを 向いたら、準備が できた 合図。そこで パス！',
    mission: { goal: 'うばって 右の 味方へ つなげ！', key: '味方が こっちを 向くまで キープする' },
    clearHeadline: '攻撃 スタート！',
    book: [{ pages: '178-179', title: '「パウサ」を 与える', text: 'ボールを 持ったまま 少し 待つ。それだけで 味方が 上がる 時間が 生まれる。' }],
    players: roster(['h6', 'h7', 'h4'], ['a8', 'a9', 'a3']),
    start: 'ke-1',
    kickFrom: 'a8',
    press: { from: at({ h6: [16, -10], h7: [29, 17], a9: [5, -19] }), to: at({ h6: [14, -8], h7: [29, 10], a9: [7, -16] }) },
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

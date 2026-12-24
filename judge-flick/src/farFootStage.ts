import { at, roster } from './stageKit';
import type { Beat, Stage } from './types';

export function farFootStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ff-1',
      caption: '相手が 来る！ どっちの 足？',
      holder: 'h6',
      positions: at({ h4: [0, -20], h6: [0, -8], h8: [13, -4], h10: [0, 5], h9: [4, 13], a8: [-3.8, -7.4], a9: [9, -13], a6: [1.5, 0.5], a4: [6, 11] }),
      timeLimit: 4,
      options: [
        { kind: 'touch', dir: { x: 1, y: 0 }, foot: 'left', grade: 'good', result: { type: 'next', beat: 'ff-2' }, note: '相手から 遠い 足で 止めた！ 自分の 体が かべに なって、相手の 足は とどかない' },
        { kind: 'touch', dir: { x: -1, y: 0 }, foot: 'right', grade: 'risky', result: { type: 'lost', by: 'a8', how: 'pressed' }, note: '相手に 近い 足で 止めたから、相手の 足が ボールに とどいた' },
      ],
    },
    {
      id: 'ff-2',
      caption: 'ボールを 守れた！ フリーの 味方は？',
      holder: 'h6',
      positions: at({ h4: [0, -18], h6: [1.8, -6.5], h8: [13, -4], h10: [0, 5], h9: [4, 13], a8: [-1.4, -6.6], a9: [10, -11], a6: [1.5, 0.5], a4: [6, 11] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h8', grade: 'good', result: { type: 'next', beat: 'ff-3' }, note: 'あいている 右の 味方へ' },
        { kind: 'pass', to: 'h10', grade: 'risky', result: { type: 'lost', by: 'a6' }, note: 'まん中の コースには 相手が いた' },
      ],
    },
    {
      id: 'ff-3',
      caption: '今度は 下から！ 遠い 足は？',
      holder: 'h8',
      positions: at({ h4: [0, -18], h6: [1.8, -6.5], h8: [13, -4], h10: [1, 5], h9: [4, 13], a8: [-0.5, -5], a9: [15.2, -9], a6: [0.5, 2.5], a4: [5.5, 10.5] }),
      timeLimit: 4,
      options: [
        { kind: 'touch', dir: { x: -0.22, y: 1 }, foot: 'right', grade: 'good', result: { type: 'next', beat: 'ff-4' }, note: '遠い 足で 止めて、そのまま 前へ！ 相手が 来る ほうが 変われば、使う 足も 変わる' },
        { kind: 'touch', dir: { x: 0.22, y: -1 }, foot: 'left', grade: 'risky', result: { type: 'lost', by: 'a9', how: 'pressed' }, note: '相手の 来る ほうの 足で 止めて、とられた。さっきと 同じ 足が いいとは かぎらない' },
      ],
    },
    {
      id: 'ff-4',
      caption: '前を 向けた！ まん中の 味方が 下りてくる',
      holder: 'h8',
      positions: at({ h4: [0, -16], h6: [2, -7], h8: [13.5, -1.5], h10: [1, 2], h9: [4, 13], a8: [-4, -4], a9: [13.5, -5.5], a6: [-0.8, 7], a4: [5.5, 10.5] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h10', grade: 'good', result: { type: 'next', beat: 'ff-5' }, note: 'まん中へ パス。受ける 味方は、ボールが 来る 前に まわりを 見よう' },
        { kind: 'pass', to: 'h9', grade: 'risky', result: { type: 'lost', by: 'a4' }, note: '前の 味方への コースには 相手が 待っていた' },
      ],
    },
    {
      id: 'ff-5',
      caption: 'うしろから 足音…！ どっちの 足？',
      holder: 'h10',
      positions: at({ h4: [0, -16], h6: [2, -9], h8: [13.5, -1.5], h10: [1, 2], h9: [4, 13], a8: [-3, -4.5], a9: [9, -4], a6: [-0.9, 5.2], a4: [7.5, 12] }),
      hidden: { left: ['a6'] },
      timeLimit: 4,
      options: [
        { kind: 'touch', dir: { x: -0.27, y: -1 }, foot: 'right', grade: 'cool', result: { type: 'next', beat: 'ff-6' }, note: '先に 見ていたから、相手から 遠い 足で 止められた！ 出てきた 相手の うしろが あいた' },
        { kind: 'touch', dir: { x: 0.27, y: 1 }, foot: 'left', grade: 'risky', result: { type: 'lost', by: 'a6', how: 'pressed' }, note: '背中の 相手に 近い 足で 止めて、とられた。受ける 前に 左を 見よう' },
      ],
    },
    {
      id: 'ff-6',
      caption: '相手が 出てきて、前が あいた！',
      holder: 'h10',
      positions: at({ h4: [0, -14], h6: [2, -9], h8: [13, 1], h10: [1.6, -0.2], h9: [3.5, 13], a8: [1.4, -5], a9: [6.5, 0.2], a6: [-1.2, 2.6], a4: [8.5, 13] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h9', grade: 'cool', result: { type: 'clear' }, note: '遠い 足で 守ったから、よゆうを もって 前へ 出せた！' },
        { kind: 'pass', to: 'h8', grade: 'risky', result: { type: 'lost', by: 'a9' }, note: '右への コースは 相手に 切られていた。あいているのは 前' },
      ],
    },
  ];
  return {
    id: 'far-foot',
    title: '遠い 足で 受ける',
    theme: '相手から 遠い 足で 止める',
    tip: '相手に 近い 足で 止めると、足を のばされて とられる。遠い 足なら、自分の 体が かべに なるよ。相手が どっちから 来るかを、ボールが 来る 前に 見て おこう！',
    mission: { goal: 'とられずに 前へ つなげ！', key: '相手から 遠い ほうの 足で 止める' },
    clearHeadline: 'ナイス トラップ！',
    book: [
      { pages: '84-85', title: '相手から 遠い 足へ', text: 'プレスに 来る 相手から 遠い ほうの 足で パスを 出したり 受けたり すると、相手は ボールに さわりにくい。' },
      { pages: '156-157', title: 'ロンドの キーファクター', text: '体の 向きを 作って、遠い ほうの 足で 止めよう。' },
    ],
    players: roster(['h4', 'h6', 'h8', 'h10', 'h9'], ['a8', 'a9', 'a6', 'a4']),
    start: 'ff-1',
    kickFrom: 'h4',
    beats: Object.fromEntries(beats.map((b) => [b.id, b])),
  };
}

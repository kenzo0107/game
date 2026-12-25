import { at, roster } from './stageKit';
import type { Beat, Stage, Vec } from './types';

const byId = (beats: Beat[]) => Object.fromEntries(beats.map((b) => [b.id, b]));
const grid = (w: number, h: number): Vec[] => [
  { x: -w, y: -h },
  { x: w, y: -h },
  { x: w, y: h },
  { x: -w, y: h },
];
const CLEAR = 'ロンド クリア！';

function layOffStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro1-1',
      caption: '4対2 の ロンド。上へ パス',
      holder: 'h1',
      positions: at({ h1: [-10, -2], h2: [-3, 10], h3: [10, 1], h4: [1, -10], a1: [-2, 3], a2: [3, -3] }),
      tags: { h2: { name: '受け手', role: 'つぎに ボールを もらう' } },
      options: [{ kind: 'pass', to: 'h2', grade: 'good', result: { type: 'next', beat: 'ro1-2' }, note: '上の 味方へ。相手が すぐ 寄せてくる' }],
    },
    {
      id: 'ro1-2',
      caption: '前を 向けていない！ 背中に 来た',
      holder: 'h2',
      positions: at({ h1: [-10, -2], h2: [-3, 10], h3: [10, 1], h4: [1, -10], a1: [-1.5, 7.5], a2: [3, 4] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'next', beat: 'ro1-3' }, note: 'あわてず 出した 味方へ 落とした（パスリピート）！ ボールが 動く あいだに 向きを 作り直せる' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '体の 向きが できていないのに 遠くへ。とちゅうの 相手に カットされた' },
        { kind: 'dribble', dir: { x: 0.5, y: -1 }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'むりに 回って 前を 向こうと したら、背中の 相手に とられた' },
      ],
    },
    {
      id: 'ro1-3',
      caption: 'もどった。上が 立ち直した',
      holder: 'h1',
      positions: at({ h1: [-10, -2], h2: [-1, 11], h3: [10, 2], h4: [1, -10], a1: [-3, 4], a2: [3, -4] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: '体の 向きが できたから、2人の 間を 通せた！' }],
    },
  ];
  return {
    id: 'ro-layoff',
    title: '落として やり直す',
    theme: 'かかとパスより パスリピート',
    tip: '受ける 前に 体の 向きが 作れなかったら、むりに 回ったり かかとで 出したり しない。出してくれた 味方へ 落として やり直そう。ボールが 動いている あいだに、まわりの 味方は 角度を つけて 立ち直せる。',
    mission: { goal: '落として やり直してから 間を 通せ！', key: '向きが できなければ、あわてず 落とす' },
    clearHeadline: CLEAR,
    book: [{ pages: '156-157', title: 'ロンド実行時の 具体的な キーファクター例', text: 'かかとパスは なし。サポートに 角度を つけ、遠い 足で 止める。向きを 作るのが 間に合わない ときは、落として（パスリピート）ボールを 持ち続ける。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'ro1-1',
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

function dropDownStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro2-1',
      caption: '相手 2人が 間を 閉じている。どう 動く？',
      holder: 'h1',
      mover: 'h2',
      positions: at({ h1: [-11, 0], h2: [-4, 11], h3: [11, 1], a1: [-3, 1.8], a2: [-2, -1.4] }),
      tags: { h2: { name: 'サイド', role: 'ボールの 近く' }, h3: { name: '遠く', role: 'こえる サポート' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: -8, y: 6 }, grade: 'cool', result: { type: 'next', beat: 'ro2-2' }, note: '高さを 下げた！ 相手が ついてくれば、相手 2人の 間が 広がる' },
        { kind: 'support', to: 'h2', spot: { x: 8, y: 7 }, grade: 'risky', result: { type: 'lost', by: 'a1', how: 'pressed' }, note: 'ボールから はなれると、相手の うしろに かくれて パスコースが なくなった' },
      ],
    },
    {
      id: 'ro2-2',
      caption: '間が 広がった！ 遠くの 味方が 上へ',
      holder: 'h1',
      positions: at({ h1: [-11, 0], h2: [-8, 6], h3: [11, 5], a1: [-5.5, 4.5], a2: [-2, -1.4] }),
      reacts: ['h3'],
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: '広がった 間の まん中を 通して 遠くへ！ 遠くの 味方が、間が あいたのを 見て ずれて くれた' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1', how: 'pressed' }, note: '相手が ついてきた 味方へ 出すと、すぐ とられた。相手が ついてきたら、あいた 間を 使おう' },
      ],
    },
  ];
  return {
    id: 'ro-drop',
    title: '下がって 選ばせる',
    theme: '4つの サポート',
    tip: '相手 2人が 間を 閉じていたら、遠くへは 通せない。サイドの 味方が 高さを 下げると、相手は 迷う。ついてくれば 相手 2人の 間が 広がって、遠くへの 縦パスが 通る。遠くの 味方は、あいたのを 見て、間の まん中で 受けられる ところへ ずれよう。ついてこなければ、下がった 味方が ゆっくり 受けられる。',
    mission: { goal: '下がって、あいた 間から 遠くへ！', key: '相手が ついてきたら、間が あく' },
    clearHeadline: CLEAR,
    book: [{ pages: '158-159', title: 'ロンドにおいて 意識するべき 4つの サポート', text: '近くの 味方は 継続・安全・固定の サポート、遠い 味方は こえる サポート。サイドの 味方が 下がって 相手が ついてくれば 間が 広がり、ついてこなければ 自分が 受ける 時間が できる。' }],
    players: roster(['h1', 'h2', 'h3'], ['a1', 'a2']),
    start: 'ro2-1',
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

function escapeStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro3-1',
      caption: 'つめられた！ 左が 下がって くれた',
      holder: 'h1',
      positions: at({ h1: [0, -10], h2: [-8, -7], h3: [10, 2], h4: [-2, 11], a1: [0.5, -7.8], a2: [-1, 2] }),
      tags: { h2: { name: '逃げ道', role: '手前に 下がった' } },
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'ro3-2' }, note: '下がった 味方へ。相手から 遠い ほうの 足に 出した' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'つめられているのに 遠くへ。目の前の 相手に カットされた' },
      ],
    },
    {
      id: 'ro3-2',
      caption: '右から 追ってくる。どっちへ 止める？',
      holder: 'h2',
      positions: at({ h1: [0, -10], h2: [-8, -7], h3: [10, 2], h4: [-2, 11], a1: [-4.5, -6], a2: [-1, 2] }),
      timeLimit: 3,
      options: [
        { kind: 'touch', dir: { x: -0.2, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ro3-3' }, note: '相手と 反対の 前へ 止めた！ 相手の 列を こえて 前を 向けた' },
        { kind: 'touch', dir: { x: 1, y: 0 }, grade: 'risky', result: { type: 'lost', by: 'a1', how: 'pressed' }, note: '相手の いる ほうへ 止めて、とられた' },
      ],
    },
    {
      id: 'ro3-3',
      caption: '前を 向けた！ 2人の 間が 見える',
      holder: 'h2',
      positions: at({ h1: [0, -10], h2: [-8.5, -3], h3: [10, 2], h4: [-2, 11], a1: [-5, -5], a2: [-2, 3] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: '2人の 間を 通して 反対へ！ にげて、こえた' },
        { kind: 'pass', to: 'h4', grade: 'good', result: { type: 'clear' }, note: '前の 味方へ。つながった' },
      ],
    },
  ];
  return {
    id: 'ro-escape',
    title: 'にげて、こえる',
    theme: '手前で 受けて 前を 向く',
    tip: 'ボールの 味方が つめられたら、手前に 下がって 逃げ道に なろう。出す 人は 相手から 遠い ほうの 足へ。受けたら、追ってくる 相手と 反対へ 止めて、相手の 列を こえよう。',
    mission: { goal: '逃げ道で 受けて、間を 通せ！', key: '下がって 受けたら、相手と 反対へ 止める' },
    clearHeadline: CLEAR,
    book: [{ pages: '164-165', title: '「サポートの高さ調整」ロンド', text: 'ボールの 味方が つめられたら、マーカーより 手前に 下がって 逃げ道に なる。受けたら 相手の 列を こえる ように 止める。パスは 相手が 寄せてくる ほうと 逆の 足へ。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'ro3-1',
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

function waitStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro4-1',
      caption: '相手が 内側を 切って 来る。左は まだ うしろ',
      holder: 'h1',
      positions: at({ h1: [31, -10], h2: [15, -15], h4: [31, 10], a1: [23.5, -11.2], a2: [30, 1] }),
      tags: { h2: { name: '左', role: 'おくれて 上がって くる' } },
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ro4-2' }, note: 'ライン ぞいに 1タッチ 運んで ちょっと 待った！ 相手が 寄って くる あいだに、味方が 上がる 時間が できた' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '味方が まだ うしろに いる うちに 出した。内側を 切って 来た 相手に カットされた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: 'いきなり 遠くへ。まっすぐ 前は 相手が いて カットされた' },
      ],
    },
    {
      id: 'ro4-2',
      caption: '左が 相手より 奥へ 上がった！',
      holder: 'h1',
      positions: at({ h1: [31, -6], h2: [15, -1], h4: [31, 10], a1: [26.5, -7], a2: [30, 0] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'clear' }, note: '相手を こえた 高さの 味方へ！ ちょっと 待つ あいだに、味方が 上がって きた' }],
    },
  ];
  return {
    id: 'ro-wait',
    title: 'ちょっと 待つ',
    theme: '運んで 時間を あげる',
    tip: 'サイドラインの 近くで、相手が 内側を 切りながら 向かって きた。味方の 上がりが おくれて、まだ うしろに いる ときは、すぐ 出さない。ライン ぞいに 1タッチ 運んで ちょっと 待とう。味方が 相手を こえた 高さに 着いたら、そこへ パス。',
    mission: { goal: '待ってから 奥の 味方へ！', key: '前が あいたら 運んで、味方を 待つ' },
    clearHeadline: CLEAR,
    book: [{ pages: '164-165', title: '「サポートの高さ調整」ロンド', text: 'ボールを 持つ 人は、前に スペースが あれば その場で 止まるか 1タッチ 運んで、味方が いい 高さを 取る 時間を あげる。' }],
    players: roster(['h1', 'h2', 'h4'], ['a1', 'a2']),
    start: 'ro4-1',
    cones: grid(11, 13.5).map(({ x, y }) => ({ x: x + 23, y: y - 2.5 })),
    beats: byId(beats),
  };
}

function hiddenPassStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro5-1',
      caption: '間は せまい。どっちへ 止める？',
      holder: 'h1',
      positions: at({ h1: [0, -11], h2: [0, 11], h3: [11, -1], h4: [-11, 0], a1: [-2.8, -5.6], a2: [1.2, -4] }),
      tags: { h2: { name: '奥', role: '間の 向こう' }, h3: { name: '外', role: '右' } },
      timeLimit: 3.5,
      options: [
        { kind: 'touch', dir: { x: 1, y: 0.3 }, grade: 'cool', result: { type: 'next', beat: 'ro5-2' }, note: '体を 外へ 向けて 止めた！ 右の 相手は それを 見て、外への パスだと 思って つられる' },
        { kind: 'touch', dir: { x: 0, y: 1 }, grade: 'ok', result: { type: 'next', beat: 'ro5-2b' }, note: 'まっすぐ 前へ。ねらいが 相手に 読まれて、間を しめられた' },
      ],
    },
    {
      id: 'ro5-2',
      caption: '外へ 広がった！ 間が あいた',
      holder: 'h1',
      positions: at({ h1: [1, -11], h2: [0, 11], h3: [11, -1], h4: [-11, 0], a1: [-2.2, -8], a2: [5, -5.5] }),
      reacts: ['a2'],
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'clear' }, note: '外を 見せてから 間へ（かくしパス）！ 広がった すきまを 通した' }],
    },
    {
      id: 'ro5-2b',
      caption: '間を しめられた。外は あいている',
      holder: 'h1',
      positions: at({ h1: [0, -10], h2: [0, 11], h3: [11, -1], h4: [-11, 0], a1: [-1.8, -7.2], a2: [0.8, -5] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h3', grade: 'good', result: { type: 'clear' }, note: '外へ つないだ。体を 外へ 向けて かくせば、間も ねらえた' }],
    },
  ];
  return {
    id: 'ro-hide',
    title: 'かくして 通す',
    theme: 'かくしパス',
    tip: '相手 2人の 間が せまい ときは、体を 外へ 向けて 止めよう。相手が 外への パスを 読んで 広がったら、そのとき 間へ 通す。ねらいを かくすと、間が あく。',
    mission: { goal: '外を 見せて、間を 通せ！', key: '体は 外、ねらいは 間' },
    clearHeadline: CLEAR,
    book: [{ pages: '166-167', title: '「ペア式」ロンド', text: '体を 外へ 向けて 止め、相手 2人の 間が 広がった ときに 間を 通す（かくしパス）。ボールを とられたら、すぐ 取り返しに いく ことも 大事。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'ro5-1',
    kickFrom: 'h4',
    press: { from: at({ a1: [-2.5, 1], a2: [2, -1] }), to: at({ a1: [-7, 0], a2: [1, -2] }) },
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

const EDGE_MIDDLES: Vec[] = [{ x: 0, y: -11 }, { x: 11, y: 0 }, { x: 0, y: 11 }, { x: -11, y: 0 }];

function openSpotStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro6-1',
      caption: '光る 場所の どっちで 受ける？',
      holder: 'h4',
      mover: 'h6',
      positions: at({ h1: [-11, 11], h4: [11, 0], h6: [-11, -11], a1: [1, 0.3], a2: [3, -4] }),
      closes: at({ a1: [8.4, 0.2] }),
      free: { at: [{ x: 0, y: -11 }, { x: -11, y: 0 }], lit: true },
      tags: { h6: { name: '左下', role: 'あいている 場所へ 動く' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h6', spot: { x: 0, y: -11 }, grade: 'cool', result: { type: 'next', beat: 'ro6-2' }, note: 'あいている 下へ！ 相手の かげから 出て、ななめの パスの 道が できた' },
        { kind: 'support', to: 'h6', spot: { x: -11, y: 0 }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'あいて いたけど、ボールとの 間に 相手が いた。ボールから 見える ほうを えらぼう' },
      ],
    },
    {
      id: 'ro6-2',
      caption: 'ボールが 動いた！ こんどは どこで 受ける？',
      holder: 'h6',
      mover: 'h1',
      positions: at({ h1: [-11, 11], h4: [11, 0], h6: [0, -11], a1: [4, -4], a2: [-1, -6.6] }),
      closes: at({ a1: [2.6, -7], a2: [-0.7, -7.9] }),
      free: { at: [{ x: 0, y: 11 }, { x: -11, y: 0 }], lit: false },
      tags: { h1: { name: '左上', role: 'あいている 場所を 見つける' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h1', spot: { x: -11, y: 0 }, grade: 'cool', result: { type: 'clear' }, note: 'こんどは 左が 見える！ ボールが 動いたから、さっき かくれて いた 場所に パスの 道が できた' },
        { kind: 'support', to: 'h1', spot: { x: 0, y: 11 }, grade: 'risky', result: { type: 'lost', by: 'a2' }, note: 'あいて いたけど、ボールとの 間に 相手が いた。ボールから 見える ほうを えらぼう' },
      ],
    },
  ];
  return {
    id: 'ro-space',
    title: 'あいてる 場所へ',
    theme: 'スペースを 見つける',
    tip: 'あいている だけでは 受けられない。ボールとの 間に 相手が いない 場所を えらぼう。ボールが 動くと、見える 場所も かわる。さっき だめだった 場所で 受けられる ことも あるから、パスの たびに 見なおそう。',
    mission: { goal: 'あいてる 場所で 受けて 相手を こえろ！', key: 'あいていて、ボールから 見える 場所' },
    clearHeadline: CLEAR,
    book: [{ pages: '168-169', title: '「ポジション移動式」ロンド', text: '8つの マーカーに 6人。だれも いない マーカーを いつも 見つけて 動く。となりを 1人 とばした ななめの パスで、相手の 列を こえる。' }],
    players: roster(['h1', 'h4', 'h6'], ['a1', 'a2']),
    start: 'ro6-1',
    // 角にも 選手が 立ち、コーンだと 足元に 刺さって 見えるため、8つとも 平たい マーカーに する
    cones: [],
    markers: [...grid(11, 11), ...EDGE_MIDDLES],
    beats: byId(beats),
  };
}

function feintStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro7-1',
      caption: '左上は 見られている。まず 走りだそう',
      holder: 'h1',
      mover: 'h2',
      positions: at({ h1: [0, -11], h2: [-11, 0], h3: [11, 0], h4: [0, 11], a1: [-4, 2], a2: [3, -2] }),
      tags: { h2: { name: '左', role: 'うごいて 相手を さそう' } },
      timeLimit: 4.5,
      options: [{ kind: 'support', to: 'h2', spot: { x: -10, y: 5 }, grade: 'good', result: { type: 'next', beat: 'ro7-2' }, note: '左上へ 走りだした！ 見ていた 相手も いっしょに 動いた' }],
    },
    {
      id: 'ro7-2',
      caption: '相手が つられた！ つぎは どこへ？',
      holder: 'h1',
      mover: 'h2',
      positions: at({ h1: [0, -11], h2: [-10, 5], h3: [11, 0], h4: [0, 11], a1: [-7.5, 6.7], a2: [3, -2] }),
      timeLimit: 5,
      options: [
        { kind: 'support', to: 'h2', spot: { x: -11, y: 0 }, grade: 'cool', result: { type: 'next', beat: 'ro7-3' }, note: '急に もどった！ 相手は 上へ つられて、すぐには ついてこられない' },
        { kind: 'support', to: 'h2', spot: { x: -11, y: 11 }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'そのまま 左上へ 走ると、先に 動いた 相手が パスの 通り道に いた' },
      ],
    },
    {
      id: 'ro7-3',
      caption: '相手と はなれた！ 足元へ',
      holder: 'h1',
      positions: at({ h1: [0, -11], h2: [-11, 0], h3: [11, 0], h4: [0, 11], a1: [-6.5, 5.5], a2: [3, -2] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'clear' }, note: '動く ふりで 相手を 動かし、足元で 受けた！' }],
    },
  ];
  return {
    id: 'ro-feint',
    title: '動く ふり',
    theme: '相手が つられたら もどって 受ける',
    tip: 'あいた 場所へ 動くのが いつも 正解 とは かぎらない。相手が 先に 読んでいたら、まず 走りだして 相手の 動きを 見よう。相手が つられて ついてきたら、急に もとの 場所へ もどる。相手と はなれて、足元で ゆっくり 受けられる。',
    mission: { goal: '動く ふりで 足元に もらえ！', key: '走りだして、相手が つられたら もどる' },
    clearHeadline: CLEAR,
    book: [{ pages: '168-169', title: '「ポジション移動式」ロンド', text: 'つぎの マーカーへ 動く ふりを して、その場に とどまって 足元で 受ける。動かずに とどまる ことでも スペースは 見つけられる。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'ro7-1',
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

function notYetStage(): Stage {
  const square = [
    { x: -2.5, y: -2.5 },
    { x: 2.5, y: -2.5 },
    { x: 2.5, y: 2.5 },
    { x: -2.5, y: 2.5 },
  ];
  const beats: Beat[] = [
    {
      id: 'ro8-1',
      caption: '上へ 出したい！ でも 相手が 道を ふさいで 出せない。どうする？',
      holder: 'h1',
      mover: 'h4',
      positions: at({ h1: [10, -5], h2: [5, -11], h3: [-10, -5], h4: [-2, 10], h5: [8, 8], a1: [8.8, -3.1], a2: [-3, -3], a3: [-4, 4] }),
      tags: { h4: { name: '上', role: '影を ねらう' } },
      thoughts: { h1: '出せない', a1: '通さない！' },
      shut: 'h4',
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h4', spot: { x: -4, y: 10.5 }, grade: 'good', result: { type: 'next', beat: 'ro8-2' }, note: '左へ 動いて 待つと、近くの DF も 少し つられた！ 影が もっと 広く なる' },
        { kind: 'support', to: 'h4', spot: { x: 0, y: 1 }, onRun: { positions: at({ a3: [-0.7, 2.4] }) }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'DF が ついてきて、パスの 道も ふさがれていた。まだ 早い' },
      ],
    },
    {
      id: 'ro8-2',
      caption: '道が あいている 下へ',
      holder: 'h1',
      positions: at({ h1: [10, -5], h2: [5, -11], h3: [-10, -5], h4: [-4, 10.5], h5: [8, 8], a1: [9, -3.3], a2: [-3, -4], a3: [-5, 5.6] }),
      reacts: ['a3'],
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h2', grade: 'good', result: { type: 'next', beat: 'ro8-3' }, note: '影への 道が 見える 味方へ 落とした' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '寄せた 相手が、右上への パスの 道も 切っていた' },
      ],
    },
    {
      id: 'ro8-3',
      caption: '左は 切られた！ でも 影への 道が ある。どこへ？',
      holder: 'h2',
      mover: 'h4',
      positions: at({ h1: [10, -5], h2: [5, -11], h3: [-10, -5], h4: [-4, 10.5], h5: [8, 8], a1: [8.4, -4], a2: [-2, -7.6], a3: [-4.8, 4.8] }),
      thoughts: { a2: '左は 通さない！' },
      shut: 'h3',
      timeLimit: 4.5,
      closes: at({ a2: [0.6, -9.2] }),
      options: [
        { kind: 'support', to: 'h4', spot: { x: 1, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ro8-4' }, note: 'つられた DF が もどる 前に、影へ 入った！' },
        { kind: 'support', to: 'h4', spot: { x: -1, y: -5.6 }, grade: 'risky', result: { type: 'lost', by: 'a2', how: 'pressed' }, note: '影では ない 場所。相手の すぐ そばで、すぐ つめられた' },
      ],
    },
    {
      id: 'ro8-4',
      caption: '影に 入った！ DF が 追いつく 前に',
      holder: 'h2',
      positions: at({ h1: [10, -5], h2: [5, -11], h3: [-10, -5], h4: [1, 1], h5: [8, 8], a1: [7.3, -6], a2: [1.4, -9.5], a3: [-1.6, 2.2] }),
      timeLimit: 3,
      closes: at({ a2: [2.8, -10.1], a3: [-0.9, 1.9] }),
      options: [{ kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'clear' }, note: 'ついてくる DF より 先に、影で 受けた！' }],
    },
  ];
  return {
    id: 'ro-notyet',
    title: 'いまは 待って',
    theme: '影へ 入る タイミング',
    tip: '相手が プレスに 出て 影が あいても、その 相手が ボールとの 間に いたら、まだ 入らない。早く 入ると、DF が ついてきて つかまる。影への 道が 見える 味方に ボールが わたったら、そのとき 影へ。入っても 来なければ、すぐ 外へ もどろう。',
    mission: { goal: 'いい タイミングで 影で 受けろ！', key: 'パスの 道が あいた ときに 入る' },
    clearHeadline: CLEAR,
    book: [{ pages: '172-173', title: '「小グリッド設置」ロンド', text: 'プレスに 出た 相手の うしろ（影）の 小さな 四角で 受ける。ボールの 味方が 出せる 体勢で なければ 影には 入らない。入って 受けられなければ、すぐ 外へ もどる。' }],
    players: roster(['h1', 'h2', 'h3', 'h4', 'h5'], ['a1', 'a2', 'a3']),
    start: 'ro8-1',
    cones: grid(11, 11),
    markers: square,
    beats: byId(beats),
  };
}

function whichThirdStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro9-1',
      caption: 'まん中を 切りながら 来た！ どこへ？',
      holder: 'h1',
      positions: at({ h1: [-11, 0], h2: [-4, -8], h3: [0, 0], h4: [11, 0], h5: [2, 8], a1: [-7, 0], a2: [0, 5.5] }),
      tags: { h2: { name: '外', role: 'サイドで つなぐ' }, h3: { name: '中', role: 'まん中で 受ける' } },
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'ro9-2' }, note: '中を 切られたから、外の 味方へ！' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '相手が 切っている 中へ 出して、カットされた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '相手の 正面を 通そうと して、カットされた' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '上は もう 1人の 相手が 見ていて、カットされた' },
      ],
    },
    {
      id: 'ro9-2',
      caption: '外で 受けた。3人目は？',
      holder: 'h2',
      positions: at({ h1: [-11, 0], h2: [-4, -8], h3: [1, -1], h4: [11, 0], h5: [2, 8], a1: [-5.5, -4], a2: [0.8, 4.2] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'next', beat: 'ro9-3' }, note: '外 → 中 の 3人目！ 切られて いた 中へ、外を 通って とどいた' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'next', beat: 'ro9-4' }, note: '遠くへ とどいた。でも、中の 3人目が フリーだった' },
        { kind: 'pass', to: 'h1', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '寄せてきた 相手の ほうへ もどして、カットされた' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '上への 道には 相手が いて、カットされた' },
      ],
    },
    {
      id: 'ro9-3',
      caption: '前を 向けた！ 右へ つなごう',
      holder: 'h3',
      positions: at({ h1: [-10, -5.5], h2: [-4, -8], h3: [1, -1], h4: [11, 0], h5: [2, 8], a1: [-2.5, -3.5], a2: [3, 3.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h4', grade: 'good', result: { type: 'next', beat: 'ro9-4' }, note: '前を 向いた 3人目から 右へ' },
        { kind: 'pass', to: 'h1', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'うしろから 来た 相手の ほうへ 出して、カットされた' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'うしろから 来た 相手の ほうへ 出して、カットされた' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '上への 道には 相手が いて、カットされた' },
      ],
    },
    {
      id: 'ro9-4',
      caption: 'こんどは 外を 切って 来た！ どこへ？',
      holder: 'h4',
      positions: at({ h1: [-9, -5], h2: [-1, -7], h3: [2, 0.5], h4: [11, 0], h5: [2, 8], a1: [2.6, -3.6], a2: [7.6, 3] }),
      tags: { h3: { name: '中', role: 'まん中で つなぐ' }, h5: { name: '外', role: 'サイドで 受ける' } },
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'next', beat: 'ro9-5' }, note: '外を 切られたから、中の 味方へ！' },
        { kind: 'pass', to: 'h5', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '相手が 切っている 外へ 出して、カットされた' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '下の 外は もう 1人の 相手が 見ていて、カットされた' },
        { kind: 'pass', to: 'h1', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '遠くへ 通そうと して、カットされた' },
      ],
    },
    {
      id: 'ro9-5',
      caption: '中で 受けた。3人目は？',
      holder: 'h3',
      positions: at({ h1: [-9, -5], h2: [-1, -8], h3: [2, 0.5], h4: [11, 0], h5: [1, 8], a1: [-0.4, -2.4], a2: [6, 1.8] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h5', grade: 'cool', result: { type: 'clear' }, note: '中 → 外 の 3人目！ 切られて いた 外へ、中を 通って とどいた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '寄せてきた 相手の ほうへ もどして、カットされた' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '下への 道には 相手が いて、カットされた' },
        { kind: 'pass', to: 'h1', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '下から 来た 相手に カットされた' },
      ],
    },
  ];
  return {
    id: 'ro-which',
    title: 'どっちの 3人目',
    theme: '外 → 中 と、中 → 外',
    tip: '3人目へ つなぐ 道は 2つ ある。相手が 中を 切って 来たら、外の 味方に 当てて 中の 3人目へ。外を 切って 来たら、中の 味方に 当てて 外の 3人目へ。切られた ところへも、べつの 味方を 通せば とどくよ。',
    mission: { goal: '外 → 中、中 → 外 の 両方で つなげ！', key: '相手が どっちを 切って 来るかを 見る' },
    clearHeadline: CLEAR,
    book: [{ pages: '174-175', title: '「3人目の動き誘発」ロンド', text: '外 → 中 と、中 → 外 の 2つの 3人目が ある。相手が どっちを 切って プレスに 来るかを 見て、どちらで 3人目を 使うか 決める。' }],
    players: roster(['h1', 'h2', 'h3', 'h4', 'h5'], ['a1', 'a2']),
    start: 'ro9-1',
    cones: grid(12, 9),
    beats: byId(beats),
  };
}

function cancelThirdStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro10-1',
      caption: '2人が 外を 切って 来た！ どこへ？',
      holder: 'h1',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [-4.5, -8], h4: [-6.5, 8], a1: [-8.8, 3], a2: [-8.3, -3] }),
      tags: { h2: { name: '奥', role: '縦パスを 受ける' }, h3: { name: '下', role: '縦パスに あわせて 走る' }, h4: { name: '上', role: '縦パスに あわせて 走る' } },
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'ro10-2' }, note: '外を 切られたから、あいた 中へ 縦パス！' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '相手が 切っている 外へ 出して、カットされた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '相手が 切っている 外へ 出して、カットされた' },
      ],
    },
    {
      id: 'ro10-2',
      caption: '下が もうすぐ 着く。相手は まだ 遠い。どうする？',
      holder: 'h2',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [3.5, -8], h4: [-2, 8], a1: [6, 1.5], a2: [6.4, -3.3] }),
      timeLimit: 4,
      options: [
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ro10-3' }, note: '1タッチ 入れて 待った！ 下の 味方が 上がる 時間が できた' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: 'まだ 着いて いない 3人目へ 出して、カットされた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '上は もっと うしろ。とちゅうの 相手に カットされた' },
        { kind: 'pass', to: 'h1', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'まん中の 道には 相手が いて、カットされた' },
      ],
    },
    {
      id: 'ro10-3',
      caption: '下が 間に合った！',
      holder: 'h2',
      sideSteps: { x: -1, y: 0 },
      positions: at({ h1: [-11, 0], h2: [11, 0.8], h3: [8.5, -8], h4: [2, 8], a1: [7.4, 2], a2: [6.6, -3.4] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'next', beat: 'ro10-4' }, note: '中 → 外 の 3人目！ 待ったから つながった' }],
    },
    {
      id: 'ro10-4',
      caption: '3人目が 受けた！ 端へ もどして、こんどは 左へ',
      holder: 'h3',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [9, -8], h4: [4.5, 8], a1: [7.8, 1.2], a2: [5.5, -3.4] }),
      curves: { a1: { x: 7.2, y: -1.8 } },
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h2', grade: 'good', result: { type: 'next', beat: 'ro10-5' }, note: '端の 味方へ もどした' }],
    },
    {
      id: 'ro10-5',
      caption: 'こんどは 中を 切って 来た！ どこへ？',
      holder: 'h2',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [7, -8], h4: [4.5, 8], a1: [7.2, 0.3], a2: [8.6, -3.2] }),
      tags: { h1: { name: '奥', role: '3人目に なる' }, h4: { name: '上', role: '外で つなぐ' } },
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'next', beat: 'ro10-6' }, note: '中を 切られたから、外の 味方へ！' },
        { kind: 'pass', to: 'h1', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '相手が 切っている 中へ 出して、カットされた' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '下は もう 1人の 相手が 見ていて、カットされた' },
      ],
    },
    {
      id: 'ro10-6',
      caption: '外で 受けた。3人目は？',
      holder: 'h4',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [2, -8], h4: [3.5, 8], a1: [6, 3.4], a2: [3.6, -1.5] }),
      timeLimit: 3.5,
      options: [
        { kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'next', beat: 'ro10-7' }, note: '外 → 中 の 3人目！ 切られて いた 奥へ、外を 通って とどいた' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '寄せてきた 相手の ほうへ もどして、カットされた' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '下への 道には 相手が いて、カットされた' },
      ],
    },
    {
      id: 'ro10-7',
      caption: 'また 外を 切って 来た！ どこへ？',
      holder: 'h1',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [-4, -8], h4: [-4, 8], a1: [-6.5, 3.4], a2: [-6.5, -3.4] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'ro10-8' }, note: '外を 切られたから、もう一度 縦パス！' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '相手が 切っている 外へ 出して、カットされた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '相手が 切っている 外へ 出して、カットされた' },
      ],
    },
    {
      id: 'ro10-8',
      caption: '上も 下も 遠い。相手は もう 近い！ どうする？',
      holder: 'h2',
      positions: at({ h1: [-11, 0], h2: [11, 0], h3: [-1, -8], h4: [0, 8], a1: [8.2, 2.2], a2: [8.2, -2.1] }),
      timeLimit: 4,
      options: [
        { kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'clear' }, note: '3人目を やめて、あいていた まん中へ もどした！ ボールを とられずに すんだ' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: '道を 切られた 3人目へ むりに 出して、カットされた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '道を 切られた 3人目へ むりに 出して、カットされた' },
        { kind: 'dribble', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '相手が 近いのに 待って、とられた' },
      ],
    },
  ];
  return {
    id: 'ro-cancel',
    title: '3人目は まにあう？',
    theme: '道を えらぶ・待つ・やめる',
    tip: '上と 下の 細長い ところには、相手は 入れない。相手が 外を 切って 来たら 奥へ 縦パスを 入れて、外の 3人目へ。中を 切って 来たら 外に 当てて、奥の 3人目へ。縦パスの あと 3人目が まだ 着いて いなければ、相手が 遠い ときは 1タッチ 入れて 待ち、近い ときは やめて、あいている 味方へ つなごう。',
    mission: { goal: '2つの 道で 3人目を 使え！', key: '相手が どっちを 切るかと、3人目が 間に合うかを 見る' },
    clearHeadline: CLEAR,
    book: [{ pages: '174-175', title: '「3人目の動き誘発」ロンド', text: '相手が どっちを 切って プレスに 来るかを 見て、外 → 中 か 中 → 外 の 3人目を えらぶ。縦パスを 受けた 人は、味方の サポートが 間に合っていなければ 1タッチ 入れて 時間を あげるか、3人目への パスを やめる。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'ro10-1',
    cones: grid(12, 7),
    markers: [-3.5, 3.5].flatMap((y) => [-12, -6, 0, 6, 12].map((x) => ({ x, y }))),
    beats: byId(beats),
  };
}

function controlStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro11-1',
      caption: '上の 道を ふさがれた！ どっちへ？',
      holder: 'h2',
      positions: at({ h1: [-11, 6], h2: [-11, -6], h3: [-1, -6], a1: [-10.6, 0.6] }),
      closes: at({ a1: [-10.8, -2.6] }),
      timeLimit: 2.5,
      options: [
        { kind: 'touch', dir: { x: 1, y: 0 }, vTurn: true, grade: 'cool', result: { type: 'next', beat: 'ro11-2' }, note: '足の うらで 引いて、V字に 右へ ぬけた！ 上を ふさいだ 相手を 置き去りに した（動く コントロール）' },
        { kind: 'touch', dir: { x: 0, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a1', how: 'pressed' }, note: '上の 道は 相手が ふさいでいて、つかまった。引いて 右へ ぬけよう' },
        { kind: 'touch', dir: { x: 0, y: -1 }, grade: 'risky', result: { type: 'lost', by: 'a1', how: 'pressed' }, note: '下は すぐ ラインで、にげる 場所が なくて つかまった' },
      ],
    },
    {
      id: 'ro11-2',
      caption: 'こえた！ 右へ',
      holder: 'h2',
      positions: at({ h1: [-11, 6], h2: [-6, -4.6], h3: [-1, -6], a1: [-10.4, -4] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'good', result: { type: 'next', beat: 'ro11-3' }, note: '右の 味方へ' }],
    },
    {
      id: 'ro11-3',
      caption: '相手に かくれて いる。どの 角で 受ける？',
      holder: 'h3',
      mover: 'h1',
      positions: at({ h1: [-11, 6], h2: [-6, -6.5], h3: [-1, -6], a1: [-5.3, -1.9] }),
      timeLimit: 3.5,
      options: [
        { kind: 'support', to: 'h1', spot: { x: -1, y: 6 }, grade: 'cool', result: { type: 'next', beat: 'ro11-4' }, note: 'だれも いない 角へ 動いて、相手の かげから 出た' },
        { kind: 'support', to: 'h1', spot: { x: -11, y: 1 }, grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '近づいても、まだ 相手の かげに かくれて いた' },
      ],
    },
    {
      id: 'ro11-4',
      caption: '今度は 出てこない。どう 止める？',
      holder: 'h1',
      positions: at({ h1: [-1, 6], h2: [-6, -6.5], h3: [-1, -6], a1: [-2.4, 0.6] }),
      timeLimit: 3,
      options: [
        { kind: 'touch', dir: { x: 0, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ro11-5' }, note: 'ピタッと 止めて 待った（止まる コントロール）！ 相手が がまん できずに 出てきた' },
        { kind: 'touch', dir: { x: -0.1, y: -1 }, grade: 'risky', result: { type: 'lost', by: 'a1', how: 'pressed' }, note: '待っている 相手へ 自分から 近づいて、つかまった' },
      ],
    },
    {
      id: 'ro11-5',
      caption: '出てきた！ うしろが あいた',
      holder: 'h1',
      positions: at({ h1: [-1, 6.5], h2: [-6, -6.5], h3: [-1, -6], a1: [-3.2, 4.9] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h3', grade: 'good', result: { type: 'next', beat: 'ro11-6' }, note: '出てきた 相手の 横を 通した' }],
    },
    {
      id: 'ro11-6',
      caption: 'とられた！ 反対の ゾーンの、どっちの 角へ 走る？',
      holder: 'a1',
      mover: 'h3',
      stolen: {
        from: 'h3',
        caption: '相手が もどって ねらって いる…',
        note: 'とった 人は 反対の ゾーンへ 運ぶ。角は 2つ だけで、おくれた 人が 守りに なる',
        positions: at({ h1: [-1, 6.5], h2: [-6, -6.5], h3: [-1, -6], a1: [-3.4, -2] }),
      },
      positions: at({ h1: [3, 6], h2: [-6, -6.5], h3: [-1, -6], a1: [-3.5, -5.8] }),
      timeLimit: 3.5,
      options: [
        { kind: 'support', to: 'h3', spot: { x: 11, y: -6 }, grade: 'cool', result: { type: 'next', beat: 'ro11-7' }, note: 'だれも いない 角へ すぐ 走って、まに 合った！' },
        {
          kind: 'support',
          to: 'h3',
          spot: { x: 10, y: 4.4 },
          grade: 'risky',
          result: { type: 'lost', by: 'h1', how: 'late' },
          onRun: { positions: at({ h1: [11, 6], h2: [9, -5.5], a1: [1.5, 1.5] }) },
          note: 'その 角には、先に 走った 味方が いる。角に 着けなかった 人は 守りに なる',
        },
      ],
    },
    {
      id: 'ro11-7',
      caption: 'おくれた 味方が 守りに！ 右の ゾーンで さいかいだ',
      holder: 'a1',
      teams: { a1: 'home', h2: 'away' },
      positions: at({ h1: [11, 6], h2: [5, -1.2], h3: [11, -6], a1: [1.5, 1.5] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'clear' }, note: '新しい 守りの いない 角へ！ 反対の ゾーンで 3対1が つづく' }],
    },
  ];
  return {
    id: 'ro-control',
    title: '2ゾーンの 3対1',
    theme: '止め方を えらぶ・とられたら 反対の ゾーンへ',
    tip: '相手が 上の 道を ふさぎながら 出てくる ときは、ボールを 足の うらで 引いて、V字に 横へ ぬける。出てこない ときは、ピタッと 止めて 待つ。とられたら 終わりでは ない。とった 相手は 反対の ゾーンへ 運ぶので、すぐに 反対の ゾーンの 角へ 走ろう。角は 2つ だけで、おくれた 人が つぎの 守りに なる。',
    mission: { goal: 'とられたら 反対の ゾーンへ 走れ！', key: '相手に あわせて 止め、とられたら だれも いない 角へ' },
    clearHeadline: CLEAR,
    book: [{ pages: '176-177', title: '「2ゾーン」ロンド', text: '片方の ゾーンで 3対1を する。3人は ちがう 角へ 動いて パスコースを 作る。相手が 出てくる ときは 動く コントロール、出てこない ときは 止まる コントロールを 使う。守りが とったら 反対の ゾーンへ ボールを 運び、3人は 反対の ゾーンの 2つの 角へ 走る。おくれた 1人が つぎの 守りに なり、反対の ゾーンで 3対1を つづける。' }],
    players: roster(['h1', 'h2', 'h3'], ['a1']),
    start: 'ro11-1',
    kickFrom: 'h1',
    press: { from: at({ a1: [-2, 1] }), to: at({ a1: [-7.6, 3.2] }) },
    cones: grid(12, 7),
    markers: [-7, -3.5, 0, 3.5, 7].map((y) => ({ x: 0, y })),
    beats: byId(beats),
  };
}

function rhythmStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro12-1',
      caption: '左で 4本 つないだ。反対の ゾーンへ！',
      holder: 'h1',
      positions: at({ h1: [-11, 6], h2: [-11, -6], h3: [11, 6], h4: [6, -2], a1: [-6, 1], a2: [-4, -3] }),
      tags: { h3: { name: '右上', role: '反対の ゾーン' }, h4: { name: '右下', role: 'まだ 動いている' } },
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'good', result: { type: 'next', beat: 'ro12-2' }, note: '反対の ゾーンへ。相手 2人も 走ってくる' }],
    },
    {
      id: 'ro12-2',
      caption: '受けた！ でも 右下は まだ 着いていない',
      holder: 'h3',
      positions: at({ h1: [-11, 6], h2: [-11, -6], h3: [11, 6], h4: [8, -3], a1: [4, 4], a2: [7, 1] }),
      timeLimit: 3,
      options: [
        { kind: 'dribble', dir: { x: 0, y: -1 }, grade: 'cool', result: { type: 'next', beat: 'ro12-3' }, note: '1タッチ 置いて 待った（パウサ）！ 味方が 着く 時間が できた' },
        { kind: 'pass', to: 'h4', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: 'まだ 走っている 味方へ すぐ 出して、カットされた' },
      ],
    },
    {
      id: 'ro12-3',
      caption: '右下が 着いた！ すぐ 出そう',
      holder: 'h3',
      positions: at({ h1: [-11, 6], h2: [-11, -6], h3: [11, 4], h4: [11, -6], a1: [5, 4.5], a2: [7, 1.5] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'clear' }, note: '今度は 1タッチで！ ゆっくり から 速く、リズムを 変えた' }],
    },
  ];
  return {
    id: 'ro-rhythm',
    title: 'リズムを 変える',
    theme: '1タッチと 2タッチ',
    tip: 'いつも 1タッチで 速く 出すのが いい わけじゃない。味方が まだ 着いていなければ、1タッチ 置いて 待つ（パウサ）。着いたら 1タッチで 速く。ゆっくりと 速いを まぜると、相手は ついてこられない。',
    mission: { goal: 'リズムを 変えて つなげ！', key: '待つ ときは 置いて、着いたら 1タッチ' },
    clearHeadline: CLEAR,
    book: [{ pages: '178-179', title: '「2ゾーン動的」ロンド', text: 'ゾーンを 変える パスを 受けた 人は、味方が 間に合っていなければ 1タッチ 置いて 時間を あげる（パウサ）。1タッチと 2タッチを かわりばんこに 使って、プレーに リズムを つける。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2']),
    start: 'ro12-1',
    cones: grid(12, 7),
    beats: byId(beats),
  };
}

function wallPassStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro13-1',
      caption: '前を こえたい。まん中の F が 近い',
      holder: 'h1',
      positions: at({ h1: [-9, -4], h2: [1, -2], h3: [0, 11], h4: [0, -11], h5: [9, 1], a1: [-5, 0], a2: [4, 3] }),
      tags: { h2: { name: 'F', role: 'フリーマン：いつも ボールを 持つ 側' }, h3: { name: 'F', role: '向こうの フリーマン' } },
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h2', grade: 'good', result: { type: 'next', beat: 'ro13-2' }, note: 'フリーマンに 当てて、すぐ 前へ 走る' }],
    },
    {
      id: 'ro13-2',
      caption: '背中へ 走っている！ どこへ 返す？',
      holder: 'h2',
      positions: at({ h1: [-7.5, 1], h2: [1, -2], h3: [0, 11], h4: [0, -11], h5: [9, 1], a1: [-4, -0.5], a2: [1.5, 3] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h1', space: { x: -6, y: 6 }, grade: 'cool', result: { type: 'next', beat: 'ro13-3' }, note: '走る 前の スペースへ 返した（壁パス）！ 相手は ボールを 見ていて、ついていけない' },
        { kind: 'pass', to: 'h3', grade: 'risky', result: { type: 'lost', by: 'a2' }, note: 'まっすぐ 前は 相手が いて カットされた' },
      ],
    },
    {
      id: 'ro13-3',
      caption: 'こえた！ 向こうの フリーマンが 見える',
      holder: 'h1',
      positions: at({ h1: [-6, 6], h2: [1, -2], h3: [0, 11], h4: [0, -11], h5: [9, 1], a1: [-4, -0.5], a2: [1, 4] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'cool', result: { type: 'clear' }, note: '壁パスで ぬけて、向こうの フリーマンへ とどけた！' }],
    },
  ];
  return {
    id: 'ro-wall',
    title: '壁パスで ぬける',
    theme: 'まえの スペースへ 返す',
    tip: '前の 相手を こえたい ときは、近くの 味方に 当てて すぐ 走ろう。返す 人は 走る 味方の 足元では なく、前の スペースへ 出す。相手が ボールを 見ている あいだに、背中を とれる。',
    mission: { goal: '壁パスで 相手を こえろ！', key: '当てて 走る。返すのは 前の スペース' },
    clearHeadline: CLEAR,
    book: [{ pages: '184-185', title: '「3人目の動き＆デスマルケ誘発」ロンド', text: '3つの ゾーンに 分けた 5対2。裏へ ぬける だけで なく、壁パスや 3人目の 動きも 使って 相手の 列を こえる。受ける 人が 止まって 受けない ように、スペースへ 出す。' }],
    players: roster(['h1', 'h2', 'h3', 'h4', 'h5'], ['a1', 'a2']),
    start: 'ro13-1',
    cones: grid(9, 11),
    beats: byId(beats),
  };
}

function againStage(): Stage {
  const diamond = [
    { x: 0, y: -11 },
    { x: 11, y: 0 },
    { x: 0, y: 11 },
    { x: -11, y: 0 },
  ];
  const beats: Beat[] = [
    {
      id: 'ro14-1',
      caption: 'まん中の F へ 縦パス',
      holder: 'h1',
      positions: at({ h1: [2, -9], h2: [-5, -6], h3: [0, 0], h4: [-6, 5], h5: [6, 5], a1: [-2, -4], a2: [-1, 5] }),
      tags: { h3: { name: 'F', role: 'フリーマン：まん中で つなぐ' }, h2: { name: '3人目', role: '落としを もらう はず' } },
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'good', result: { type: 'next', beat: 'ro14-2' }, note: 'フリーマンへ 縦パス' }],
    },
    {
      id: 'ro14-2',
      caption: '3人目への コースを 切られた！ 背中にも 1人',
      holder: 'h3',
      positions: at({ h1: [2, -9], h2: [-5, -6], h3: [0, 0], h4: [-6, 5], h5: [6, 5], a1: [-2.5, -3], a2: [0, 2] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h1', grade: 'cool', result: { type: 'next', beat: 'ro14-3' }, note: '出した 味方に もう一度 落とした！ 3人目が 切られたら、出し手が もう一度 もらう' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: '切られている 3人目へ 出して、カットされた' },
      ],
    },
    {
      id: 'ro14-3',
      caption: 'もう一度 もらった！ 2人とも 下に いる',
      holder: 'h1',
      positions: at({ h1: [2, -9], h2: [-5, -6], h3: [0, 0], h4: [-6, 5], h5: [6, 5], a1: [-2.5, -3], a2: [0, 2] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'cool', result: { type: 'clear' }, note: '向こうの ゾーンへ！ 縦パスで 相手を 集めてから 運んだ' }],
    },
  ];
  return {
    id: 'ro-again',
    title: 'もう一度 もらう',
    theme: '3人目が 切られたら',
    tip: 'フリーマンへ 縦パスを 入れたら、3人目へ つなぐのが ねらい。でも 相手が 3人目への コースを 切ってきたら、出した 自分が もう一度 落としを もらおう。相手が 集まった ぶん、向こうの ゾーンが あく。',
    mission: { goal: '向こうの ゾーンへ 運べ！', key: '3人目が 切られたら、出し手が もう一度' },
    clearHeadline: CLEAR,
    book: [{ pages: '188-189', title: '「菱形」ロンド', text: 'フリーマンに 縦パスを 入れた とき、相手が 3人目への コースを 切ってきたら、出した 人が もう一度 落としを もらって ゾーンを 変える。フリーマンは 相手の スライドと 逆へ 動いて 準備する。' }],
    players: roster(['h1', 'h2', 'h3', 'h4', 'h5'], ['a1', 'a2']),
    start: 'ro14-1',
    cones: diamond,
    beats: byId(beats),
  };
}

function drawDropStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro15-1',
      caption: '下の MF から 上の MF へ',
      holder: 'h2',
      positions: at({ h1: [2, -11], h2: [-5, -6], h3: [-2, 3], h4: [-11, 2], h5: [11, -3], h6: [7, 11], a1: [-1, -6], a2: [-5, 7], a3: [5, 0] }),
      tags: { h3: { name: 'MF', role: '上の 中盤' }, h4: { name: 'SB', role: '左' }, h6: { name: 'FW', role: 'いちばん 遠い' } },
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h3', grade: 'good', result: { type: 'next', beat: 'ro15-2' }, note: 'ちがう 高さの MF へ' }],
    },
    {
      id: 'ro15-2',
      caption: '上の MF が 受けた。左の SB へ すぐ 落とす？',
      holder: 'h3',
      positions: at({ h1: [2, -11], h2: [-5, -6], h3: [-2, 3], h4: [-11, 2], h5: [11, -3], h6: [7, 11], a1: [-1, -6], a2: [-5, 7], a3: [5, 0] }),
      timeLimit: 3,
      options: [
        { kind: 'dribble', dir: { x: -0.6, y: 1 }, grade: 'cool', result: { type: 'next', beat: 'ro15-3' }, note: 'あえて もう 1タッチ。相手を 自分へ 引きつけた' },
        { kind: 'pass', to: 'h4', grade: 'ok', result: { type: 'clear' }, note: 'つながった。でも 相手は まだ SB の 近くに いる' },
      ],
    },
    {
      id: 'ro15-3',
      caption: '寄ってきた！ まわりを 見よう',
      holder: 'h3',
      positions: at({ h1: [2, -11], h2: [-5, -6], h3: [-3, 4.5], h4: [-11, 2], h5: [11, -3], h6: [7, 11], a1: [-1, -6], a2: [-3.5, 6.8], a3: [5, 0] }),
      timeLimit: 3,
      options: [
        { kind: 'pass', to: 'h6', grade: 'cool', result: { type: 'clear' }, note: '遠くの FW へ！ 遠くを 見れば、近くも 見える' },
        { kind: 'pass', to: 'h4', grade: 'good', result: { type: 'clear' }, note: '引きつけてから SB へ 落とした。SB は 時間が ある' },
      ],
    },
  ];
  return {
    id: 'ro-draw',
    title: '引きつけて 落とす',
    theme: '遠くを 見る',
    tip: '落とす ときは、いつも 1タッチ では ない。あえて もう 1タッチ して 相手を 引きつけてから 落とすと、受ける 味方に 時間が できる。そして まず 遠くを 見よう。遠くが 見えれば、近くも 見える。',
    mission: { goal: '引きつけて、遠くへ！', key: '1タッチ ふやして 相手を 寄せる' },
    clearHeadline: CLEAR,
    book: [{ pages: '194-195', title: '「MFサポートの調整」ロンド', text: '2人の MF は ちがう 高さで サポートする。SB に 落とす 人は、あえて タッチを ふやして 相手を 引きつけてから 落とす。遠くを 見れば 近くも 見える。' }],
    players: roster(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'], ['a1', 'a2', 'a3']),
    start: 'ro15-1',
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

function carryInsideStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro16-1',
      caption: 'まん中への コースが ふさがれている',
      holder: 'h1',
      positions: at({ h1: [-3, -11], h2: [0, 0], h3: [-11, -2], h4: [11, -2], h5: [6, 11], h6: [8, -11], a1: [-2, -4], a2: [3, -4], a3: [-3, 5] }),
      tags: { h1: { name: 'CB', role: 'うしろ' }, h2: { name: 'MF', role: 'まん中' } },
      timeLimit: 3.5,
      options: [
        { kind: 'dribble', dir: { x: 1, y: 0 }, grade: 'cool', result: { type: 'next', beat: 'ro16-2' }, note: '横へ 運んだ！ 相手 2人が 自分を 見て、その場に くぎづけ' },
        { kind: 'pass', to: 'h2', grade: 'risky', result: { type: 'lost', by: 'a1' }, note: 'ふさがれた コースへ むりに 出して、カットされた' },
      ],
    },
    {
      id: 'ro16-2',
      caption: '右が 寄ってきた！ 間が あいた',
      holder: 'h1',
      positions: at({ h1: [1, -11], h2: [0, 0], h3: [-11, -2], h4: [11, -2], h5: [6, 11], h6: [8, -11], a1: [-3, -4], a2: [5, -5.5], a3: [-3, 5] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h2', grade: 'cool', result: { type: 'next', beat: 'ro16-3' }, note: 'あいた まん中へ 縦パス！ 横に 運んで 相手を 動かしたから 通った' }],
    },
    {
      id: 'ro16-3',
      caption: '前を 向いた！',
      holder: 'h2',
      positions: at({ h1: [1, -11], h2: [0, 0], h3: [-11, -2], h4: [11, -2], h5: [6, 11], h6: [8, -11], a1: [-3, -3], a2: [4, -4], a3: [-3, 5] }),
      timeLimit: 3.5,
      options: [{ kind: 'pass', to: 'h5', grade: 'cool', result: { type: 'clear' }, note: 'まん中から FW へ！' }],
    },
  ];
  return {
    id: 'ro-carry',
    title: '横に 運んで まん中へ',
    theme: '運んで 相手を 動かす',
    tip: 'まん中への コースが ふさがれていたら、横に 運ぼう。相手は ボールを 持った 人に 寄ってきて、相手 2人の 間が あく。そこへ 縦パス。パスだけで なく、運ぶ ことでも 相手は 動かせる。',
    mission: { goal: '運んで あけて、まん中から FW へ！', key: '横に 運ぶと、間が あく' },
    clearHeadline: CLEAR,
    book: [{ pages: '196-197', title: '「六角形」ロンド', text: 'CB や MF は 横に 運ぶ ことで 相手 2人を くぎづけに して、あいた まん中へ パスを 出す。MF は まん中で 受けにくい ときは 外へ 出て、SB を 高い 位置へ 押し上げる。' }],
    players: roster(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'], ['a1', 'a2', 'a3']),
    start: 'ro16-1',
    cones: grid(11, 11),
    beats: byId(beats),
  };
}

function headUpStage(): Stage {
  const beats: Beat[] = [
    {
      id: 'ro17-1',
      caption: 'ボールの ほうは まだ 下を 見ている。どうする？',
      holder: 'h1',
      mover: 'h4',
      positions: at({ h1: [-8, -4], h2: [-11, 1], h3: [-5, -9], h4: [10, -6], a1: [-6, -0.5], a2: [-9, -6.5], a3: [6, 0] }),
      tags: { h4: { name: '右', role: 'サイドチェンジを 待つ' } },
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h4', spot: { x: 11, y: -5.5 }, grade: 'good', result: { type: 'next', beat: 'ro17-2' }, note: 'まだ 走らない！ ボールの 味方が 顔を 上げるのを 待った' },
        { kind: 'support', to: 'h4', spot: { x: 9, y: 5 }, grade: 'risky', result: { type: 'lost', by: 'a3', how: 'pressed' }, note: '早く 走りすぎて、パスが 来る 前に 相手が ついてきた' },
      ],
    },
    {
      id: 'ro17-2',
      caption: '顔が 上がった！ どうする？',
      holder: 'h1',
      mover: 'h4',
      positions: at({ h1: [-8, -4], h2: [-11, 1], h3: [-5, -9], h4: [11, -5.5], a1: [-6, -0.5], a2: [-9, -6.5], a3: [6, 0] }),
      timeLimit: 4.5,
      options: [
        { kind: 'support', to: 'h4', spot: { x: 9, y: 5 }, grade: 'cool', result: { type: 'next', beat: 'ro17-3' }, note: '顔が 上がった しゅん間に 走った！ 相手より 先に スペースに 着く' },
        { kind: 'support', to: 'h4', spot: { x: 4, y: -3 }, grade: 'risky', result: { type: 'lost', by: 'a3', how: 'pressed' }, note: 'ボールへ 寄ると、相手の 目の前。すぐ つめられた' },
      ],
    },
    {
      id: 'ro17-3',
      caption: '走りこんだ！',
      holder: 'h1',
      positions: at({ h1: [-8, -4], h2: [-11, 1], h3: [-5, -9], h4: [9, 5], a1: [-6, -0.5], a2: [-9, -6.5], a3: [6.5, 1] }),
      timeLimit: 3,
      options: [{ kind: 'pass', to: 'h4', grade: 'cool', result: { type: 'clear' }, note: 'サイドチェンジ 成功！ 顔が 上がるのを 合図に 走ったから、ぴったり 合った' }],
    },
  ];
  return {
    id: 'ro-headup',
    title: '顔が 上がったら 走る',
    theme: '走り出す 合図',
    tip: 'サイドチェンジを 待つ ときは、早く 走りすぎない。ボールの 味方が 止めて 顔を 上げた しゅん間が 走る 合図。そこから 走れば、相手より 先に スペースに 着ける。ボールを とった あとの 2対1 の カウンターでも 同じ。',
    mission: { goal: 'ぴったりの タイミングで 受けろ！', key: '顔が 上がったら 走る' },
    clearHeadline: CLEAR,
    book: [{ pages: '202-203', title: '「クロスフィニッシュ」ロンド ②', text: 'サイドで 待つ 選手は、ボールの 味方が 止めて 顔を 上げた タイミングで スペースへ 走る。エリアへ 走りこむ 選手は、相手より 先に 着く ことを 意識する。ボールを とられたら 2対1 の カウンターに なる。' }],
    players: roster(['h1', 'h2', 'h3', 'h4'], ['a1', 'a2', 'a3']),
    start: 'ro17-1',
    cones: grid(12, 10),
    beats: byId(beats),
  };
}

export const rondoStages: Stage[] = [
  layOffStage(),
  dropDownStage(),
  escapeStage(),
  waitStage(),
  hiddenPassStage(),
  openSpotStage(),
  feintStage(),
  notYetStage(),
  whichThirdStage(),
  cancelThirdStage(),
  controlStage(),
  rhythmStage(),
  wallPassStage(),
  againStage(),
  drawDropStage(),
  carryInsideStage(),
  headUpStage(),
];

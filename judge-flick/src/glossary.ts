import type { Stage } from './types';

export interface Term {
  word: string;
  hints: string[];
  text: string;
}

export const TERMS: Term[] = [
  { word: 'ロンド', hints: ['ロンド'], text: '鳥かご。まわりの 味方で パスを 回し、まん中の 相手が 取りに来る 練習' },
  { word: 'サポートの 高さ', hints: ['高さ'], text: 'ボールを 持つ 味方から 見た、受ける 位置の 近さ・遠さ。手前は 近くて 安全、奥は 相手を こえられる' },
  { word: 'ラインを 上げる', hints: ['ラインを 上げ'], text: '受ける 位置を、相手より 奥（相手を こえた 先）まで 前に 出すこと' },
  { word: 'フリーマン', hints: ['フリーマン'], text: 'どちらの チームにも 入らず、いつも ボールを 持つ 側の 味方に なる 選手' },
  { word: 'GK', hints: ['キーパー', 'GK'], text: 'ゴールキーパー。ゴールを 守り、手を 使える 選手。味方の パスも 受けられる' },
  { word: 'DF', hints: ['DF'], text: 'ディフェンダー。うしろで 守る 選手' },
  { word: 'CB', hints: ['CB', 'センターバック'], text: 'センターバック。ゴール前の まん中を 守る DF' },
  { word: 'SB', hints: ['SB', 'サイドバック'], text: 'サイドバック。サイドを 守る DF。前へ 上がって 攻めることも ある' },
  { word: 'MF', hints: ['MF'], text: 'ミッドフィルダー。まん中で 守りと 攻めを つなぐ 選手' },
  { word: 'IH', hints: ['IH'], text: 'インサイドハーフ。まん中と サイドの あいだで、攻めに 加わる MF' },
  { word: 'ボランチ', hints: ['ボランチ', 'VO'], text: 'まん中の うしろよりの MF。守りと 攻めの かじ取り役' },
  { word: 'パスリピート', hints: ['パスリピート'], text: '同じ 味方と パスを くり返して、相手を ボールに つられさせる こと' },
  { word: 'パス＆ゴー', hints: ['パス＆ゴー'], text: 'パスを 出したら、すぐ 前へ 走って 次の パスを もらう 動き' },
  { word: 'アポージョ', hints: ['アポージョ'], text: 'スペイン語で「支える」。マークから はなれて、ボールへ 寄る 動き' },
  { word: 'ルプトゥーラ', hints: ['ルプトゥーラ'], text: 'スペイン語で「破る」。相手の 背中へ ぬけ出す 動き' },
  { word: 'ロールチェンジ', hints: ['ロールチェンジ'], text: '味方どうしで 役わり（立つ 場所）を 入れかえる こと' },
  { word: 'アシストゾーン', hints: ['アシストゾーン'], text: 'ゴールラインの 近くで、ペナルティエリアの 横の 深い 場所。ここからの パスが いちばん ゴールに なりやすい' },
  { word: 'ニア', hints: ['ニア'], text: 'ボールに 近い ほうの ゴール前' },
  { word: 'FW', hints: ['FW'], text: 'フォワード。いちばん 前で 点を ねらう 選手' },
  { word: 'ウイング', hints: ['ウイング'], text: 'サイドの いちばん 前で 攻める 選手' },
  { word: 'ハーフスペース', hints: ['ハーフスペース'], text: 'サイドと まん中の あいだの、たての 通り道' },
  { word: 'スルーパス', hints: ['スルーパス'], text: '相手の うしろの スペースへ 出す パス。走りこむ 味方に 合わせる' },
  { word: 'オフサイド', hints: ['オフサイド'], text: '相手の うしろから 2人目より 前で 待っている 味方には、パスを 出せない ルール' },
  { word: 'マイナスの パス', hints: ['マイナス'], text: 'ゴールラインの 近くから、うしろへ 戻す パス。ゴールへ 戻る DF が 守りにくい' },
  { word: 'オーバーラップ', hints: ['追い越', 'オーバーラップ'], text: 'ボールを 持つ 味方の 外側を、うしろから 追い越して 走ること' },
  { word: 'サイドチェンジ', hints: ['サイドチェンジ', '反対へ', '反対の サイド'], text: '反対の サイドへ 大きく パスを 送ること' },
  { word: 'ワンツー', hints: ['ワンツー', '壁パス'], text: 'パスして すぐ 走り、もう一度 もらうこと。2人で 1人を こえられる' },
  { word: '三人目の 動き', hints: ['三人目'], text: '2人の パスに 3人目が からんで、前を 向いて 受ける 動き' },
  { word: 'パウサ', hints: ['パウサ'], text: 'スペイン語で「間（ま）」。ボールを 持って 少し 待ち、味方の 準備を 待つこと' },
  { word: '影', hints: ['影'], text: '前に 飛び出した 相手の うしろに できる、相手から 見えにくい 場所' },
  { word: 'ファーサイド', hints: ['ファーサイド', 'ファーで'], text: 'ボールから 遠い 方の ゴール前' },
  { word: 'クロス', hints: ['クロス'], text: 'サイドから ゴール前へ 送る パス' },
  { word: '最終ライン', hints: ['最終ライン'], text: '相手の いちばん うしろで 守る DF の ならび' },
  { word: 'インナーラップ', hints: ['インナーラップ', '内側から 追い越'], text: 'サイドの 味方の 内側を、うしろから 追い越して 走ること' },
  { word: 'マーク', hints: ['ついてきて', 'ついている'], text: '相手の 選手の そばに ついて、自由に させないこと' },
  { word: 'ダイレクト', hints: ['ダイレクト'], text: 'トラップせずに、来た ボールを そのまま 蹴ること' },
];

function stageText(stage: Stage): string {
  const beats = Object.values(stage.beats);
  return [stage.tip, stage.mission.goal, stage.mission.key, ...beats.map((b) => b.caption), ...beats.flatMap((b) => b.options.map((o) => o.note))].join('\n');
}

export function termsFor(stage: Stage): Term[] {
  const text = stageText(stage);
  return TERMS.filter((t) => t.hints.some((h) => text.includes(h)));
}

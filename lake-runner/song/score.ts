export const TEMPO = 172;
export const STEPS = 16;

/** E・G などは 伸ばす コード、P は その 小節の 根音の コード、m は 根音を 手で 消音した きざみ、- は 伸ばし、. は 休み */
export interface Bar { root: number; guitar: string; kick: string; snare: string; hat: string; tom: string; crash: boolean }
export type Note = [midi: number, steps: number];

export const CHORDS: Record<string, number> = { E: 40, F: 42, G: 43, A: 45, B: 47, C: 48, D: 50 };

const REST = '................';
const BEAT = { kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', tom: REST };
const BLAST = { kick: 'xxxxxxxxxxxxxxxx', snare: '....x.......x...', hat: 'x...x...x...x...', tom: REST };
const FILL = { kick: 'x...x...x...x...', snare: 'x.xxx.xx........', hat: REST, tom: '........xxxxxxxx' };
const STAB = { kick: 'x..x..x.........', snare: 'x..x..x.........', hat: REST, tom: '........x.xxx.xx' };
const ROLL = { kick: 'x...x...x.x.xxxx', snare: 'xxxxxxxxxxxxxxxx', hat: REST, tom: REST };

type Drums = typeof BEAT;
const bar = (chord: string, guitar: string, drums: Drums, crash = false): Bar => ({ root: CHORDS[chord], guitar, ...drums, crash });

const RIFF = 'E-mmG-mmA-mmG-mm';
const CLIMB = 'E-mmG-mmB-A-G-F-';
const GALLOP = 'P-mmm-mmm-mmP-mm';
const OPEN = 'P---P-P-P---P-P-';
const HIT = 'P--P--P---------';

const riff = [
    bar('E', RIFF, BEAT, true), bar('E', CLIMB, BEAT), bar('E', RIFF, BEAT), bar('E', 'C-----D-----B---', FILL),
    bar('E', RIFF, BLAST, true), bar('E', CLIMB, BLAST), bar('E', RIFF, BLAST), bar('E', 'C---D---B-B-BBBB', FILL),
];
const verse = [...'ECGDECA'].map((chord, i) => bar(chord, GALLOP, i < 4 ? BEAT : BLAST, i % 4 === 0));
verse.push(bar('B', 'P-------mmmmmmmm', FILL));
const stop = [bar('E', HIT, STAB, true), bar('G', HIT, STAB, true), bar('A', HIT, STAB, true), bar('B', 'mmmmmmmmmmmmmmmm', ROLL)];
const chorus = [...'CDEECDB'].map((chord, i) => bar(chord, OPEN, BLAST, i % 2 === 0));
chorus.push(bar('B', 'P-------P-P-PPPP', FILL));

export const BARS: Bar[] = [...riff, ...verse, ...stop, ...chorus];
export const LENGTH = (BARS.length * STEPS * 60) / TEMPO / 4;
// MP3 は 前後に 無音が 足され、その 長さが ブラウザで 違う。前後に 曲の 続きを 余分に 入れておけば、ずれても 途切れずに 繰り返せる
export const MARGIN = 0.25;

const silence = (bars: number): Note[] => [[0, bars * STEPS]];
const VERSE_LEAD: Note[] = [
    [71, 3], [74, 3], [76, 6], [79, 2], [78, 2],
    [76, 6], [74, 2], [72, 4], [76, 4],
    [74, 3], [71, 3], [67, 6], [71, 2], [74, 2],
    [78, 6], [76, 2], [74, 4], [69, 4],
    [71, 3], [74, 3], [76, 6], [79, 2], [81, 2],
    [83, 6], [81, 2], [79, 4], [76, 4],
    [81, 3], [79, 3], [76, 3], [72, 3], [76, 4],
    [75, 4], [78, 4], [83, 8],
];
const CHORUS_LEAD: Note[] = [
    [84, 8], [83, 4], [79, 4],
    [81, 8], [78, 4], [74, 4],
    [83, 12], [79, 2], [81, 2],
    [83, 4], [86, 4], [88, 8],
    [84, 6], [83, 6], [79, 4],
    [86, 6], [84, 6], [81, 4],
    [83, 8], [87, 8],
    [90, 1], [88, 1], [87, 1], [84, 1], [83, 1], [81, 1], [79, 1], [78, 1], [76, 1], [75, 1], [72, 1], [71, 1], [75, 4],
];

const SCALE = [0, 2, 3, 5, 7, 8, 10];
function thirdBelow(midi: number) {
    if (!midi) return 0;
    const pitch = midi - 40;
    const octave = Math.floor(pitch / 12);
    // 和声的短音階の D# は 音階の D と 同じ 段と みなさないと、下の 3度が 見つからない
    const degree = SCALE.indexOf(pitch % 12 === 11 ? 10 : pitch % 12);
    return 40 + (octave + (degree < 2 ? -1 : 0)) * 12 + SCALE[(degree + 5) % 7];
}

export const LEAD: Note[] = [...silence(riff.length), ...VERSE_LEAD, ...silence(stop.length), ...CHORUS_LEAD];
export const HARMONY: Note[] = [
    ...silence(riff.length + verse.length + stop.length),
    ...CHORUS_LEAD.map(([midi, steps]): Note => [thirdBelow(midi), steps]),
];

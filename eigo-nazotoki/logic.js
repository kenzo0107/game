const CONTRACTIONS = {
    "it's": 'it is',
    "i'm": 'i am',
    "what's": 'what is',
    "where's": 'where is',
    "let's": 'let us',
    "isn't": 'is not',
    "don't": 'do not',
    "can't": 'can not',
    cannot: 'can not',
};
const FILLERS = new Set(['a', 'an', 'the', 'um', 'uh', 'oh', 'well']);
const MATCH_THRESHOLD = 0.6;
const FUZZY_MIN_LENGTH = 4;

export function normalize(text) {
    return text
        .toLowerCase()
        .replace(/[’‘`]/g, "'")
        .replace(/[^a-z0-9' ]+/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .flatMap((w) => (CONTRACTIONS[w] ?? w.replace(/'/g, '')).split(' '))
        .filter((w) => !FILLERS.has(w));
}

function editDistance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let prev = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const tmp = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = tmp;
        }
    }
    return row[b.length];
}

// 子どもの発音は音声認識で1文字ずれた単語になりやすいため、長い単語だけ1文字違いを許す。短い単語まで許すと red と bed のように別の意味の答えを取り違える
const sameWord = (expected, heard) =>
    expected === heard || (expected.length >= FUZZY_MIN_LENGTH && editDistance(expected, heard) <= 1);

export function matchScore(expected, heard) {
    const want = normalize(expected);
    const got = normalize(heard);
    if (want.length === 0) return 0;
    const hit = want.filter((w) => got.some((g) => sameWord(w, g))).length;
    return hit / want.length;
}

const scoreOf = (choice, transcripts) =>
    Math.max(0, ...[choice.en, ...(choice.alts ?? [])].flatMap((phrase) => transcripts.map((t) => matchScore(phrase, t))));

export function pickChoice(choices, transcripts) {
    const scored = choices.map((choice, index) => ({ index, score: scoreOf(choice, transcripts) })).sort((a, b) => b.score - a.score);
    const [best, second] = scored;
    if (!best || best.score < MATCH_THRESHOLD) return -1;
    if (second && second.score === best.score) return -1;
    return best.index;
}

export function validateScenario(scenario) {
    const errors = [];
    const { nodes, characters, places } = scenario;
    if (!nodes[scenario.start]) errors.push(`start ${scenario.start} がない`);
    if (!nodes[scenario.start]?.place) errors.push('start に place がない');
    for (const [id, node] of Object.entries(nodes)) {
        if (!characters[node.who]) errors.push(`${id}: 話し手 ${node.who} がいない`);
        if (node.place && !places[node.place]) errors.push(`${id}: 場所 ${node.place} がない`);
        if (!node.end && !node.choices?.length) errors.push(`${id}: 選択肢も end もない`);
        for (const c of node.choices ?? []) {
            if (!nodes[c.next]) errors.push(`${id}: 行き先 ${c.next} がない`);
        }
    }
    const reached = new Set([scenario.start]);
    const queue = [scenario.start];
    while (queue.length) {
        for (const c of nodes[queue.shift()]?.choices ?? []) {
            if (!reached.has(c.next) && nodes[c.next]) {
                reached.add(c.next);
                queue.push(c.next);
            }
        }
    }
    for (const id of Object.keys(nodes)) if (!reached.has(id)) errors.push(`${id}: どこからも たどり着けない`);
    if (!Object.entries(nodes).some(([id, n]) => n.end && reached.has(id))) errors.push('クリアに たどり着けない');
    return errors;
}

// macOS は Albert や Bubbles などの効果音的な声も en-US として返し、名前順で先頭に来るため、先頭の声をそのまま使うと聞き取りにくい
const NOVELTY_VOICES = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|wobble|fred|good news|grandma|grandpa|jester|junior|kathy|organ|superstar|ralph|trinoids|whisper|zarvox|rocko)\b/i;
const CLEAR_VOICES = /^(samantha|ava|allison|susan|zoe|nicky|evan|nathan|joelle|noelle|tom|alex)\b|microsoft (aria|jenny|guy|ana)/i;
const FEMALE_VOICES = /^(samantha|ava|allison|susan|zoe|nicky|joelle|noelle|karen|moira|tessa|victoria|google us english(?! male))\b|microsoft (aria|jenny|ana)/i;
const MALE_VOICES = /^(evan|nathan|tom|alex|daniel|aaron|eddy|reed|rishi|google (us|uk) english male)\b|microsoft (guy|davis)/i;

const voiceLang = (v) => v.lang.replace('_', '-');

function voiceScore(v, gender) {
    if (!voiceLang(v).startsWith('en') || NOVELTY_VOICES.test(v.name)) return -1;
    let score = voiceLang(v) === 'en-US' ? 10 : 0;
    if (/premium/i.test(v.name)) score += 50;
    if (/enhanced|natural|neural/i.test(v.name)) score += 40;
    if (/^google (us|uk) english/i.test(v.name)) score += 45;
    if (CLEAR_VOICES.test(v.name)) score += 30;
    const [wanted, unwanted] = gender === 'male' ? [MALE_VOICES, FEMALE_VOICES] : [FEMALE_VOICES, MALE_VOICES];
    if (gender && wanted.test(v.name)) score += 100;
    if (gender && unwanted.test(v.name)) score -= 100;
    return Math.max(score, 0);
}

export function pickVoice(voices, { gender = null } = {}) {
    let best = null;
    let bestScore = -1;
    for (const v of voices) {
        const score = voiceScore(v, gender);
        if (score > bestScore) [best, bestScore] = [v, score];
    }
    return best;
}

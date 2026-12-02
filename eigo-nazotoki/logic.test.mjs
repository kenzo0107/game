import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { matchScore, normalize, pickChoice, pickVoice, validateScenario } from './logic.js';
import { SCENARIOS } from './scenarios.js';

const colors = [{ en: 'Is it red?' }, { en: 'Is it blue?' }, { en: 'Is it green?' }];

test('大文字・記号・短縮形の違いは同じ言葉とみなす', () => {
    assert.deepEqual(normalize("It's Tom!"), ['it', 'is', 'tom']);
    assert.deepEqual(normalize('it is tom'), ['it', 'is', 'tom']);
    assert.deepEqual(normalize('Let’s go to the cave!'), ['let', 'us', 'go', 'to', 'cave']);
});

test('冠詞やつなぎ言葉が抜けても満点になる', () => {
    assert.equal(matchScore('Do you want a banana?', 'do you want banana'), 1);
    assert.equal(matchScore('Open, please!', 'um open please'), 1);
});

test('長い単語の1文字違いは許すが、短い単語の言い間違いは許さない', () => {
    assert.equal(matchScore('Thank you, Momo!', 'thank you mama'), 2 / 3);
    assert.equal(matchScore('Do you want a banana?', 'do you want a bananas'), 1);
    assert.ok(matchScore('Is it red?', 'is it bed') < 1);
});

test('聞き取れた言葉に一番近い選択肢を選ぶ', () => {
    assert.equal(pickChoice(colors, ['is it blue']), 1);
    assert.equal(pickChoice(colors, ['is it read', 'is it green']), 2);
});

test('どの選択肢とも同じくらい近いときや遠いときは選ばない', () => {
    assert.equal(pickChoice(colors, ['is it']), -1);
    assert.equal(pickChoice(colors, ['is it purple']), -1);
    assert.equal(pickChoice(colors, ['good morning']), -1);
    assert.equal(pickChoice(colors, []), -1);
});

test('名前だけ言っても別名で選べる', () => {
    const suspects = [
        { en: "It's Max!", alts: ['max'] },
        { en: "It's Tom!", alts: ['tom'] },
    ];
    assert.equal(pickChoice(suspects, ['Tom']), 1);
});

for (const s of SCENARIOS) {
    test(`${s.title}: すべての会話がつながり、クリアまで たどり着ける`, () => {
        assert.deepEqual(validateScenario(s), []);
    });
}

for (const s of SCENARIOS) {
    test(`${s.title}: 小学1年生が 1語だけで こたえられる`, () => {
        const long = Object.values(s.nodes)
            .flatMap((n) => n.choices ?? [])
            .map((c) => c.en)
            .filter((en) => en.trim().split(/\s+/).length > 1);
        assert.deepEqual(long, []);
    });
}

for (const s of SCENARIOS) {
    test(`${s.title}: 登場人物と場所の絵が そろっている`, () => {
        const art = (path) => new URL(`./art/${path}`, import.meta.url);
        const missing = [
            ...Object.keys(s.characters).map((who) => `people/${who}.webp`),
            ...Object.values(s.places).map((place) => `places/${place.theme}.webp`),
        ].filter((path) => !existsSync(art(path)));
        assert.deepEqual(missing, []);
    });
}

test('行き先のない選択肢や たどり着けない会話を見つける', () => {
    const broken = {
        start: 'a',
        characters: { x: {} },
        places: { p: {} },
        nodes: {
            a: { place: 'p', who: 'x', choices: [{ next: 'nowhere' }] },
            lonely: { who: 'x', end: {} },
        },
    };
    const errors = validateScenario(broken);
    assert.ok(errors.some((e) => e.includes('nowhere')));
    assert.ok(errors.some((e) => e.includes('lonely')));
    assert.ok(errors.some((e) => e.includes('クリア')));
});

const voice = (name, lang = 'en-US') => ({ name, lang });
const macVoices = ['Albert', 'Bad News', 'Bubbles', 'Eddy (英語（アメリカ）)', 'Fred', 'Samantha', 'Zarvox'].map((n) => voice(n));

test('効果音的な声は避けて、聞き取りやすい声を選ぶ', () => {
    assert.equal(pickVoice(macVoices).name, 'Samantha');
    assert.equal(pickVoice([voice('Albert'), voice('Eddy (英語（アメリカ）)')]).name, 'Eddy (英語（アメリカ）)');
});

test('高品質な声があれば優先する', () => {
    assert.equal(pickVoice([...macVoices, voice('Google US English')]).name, 'Google US English');
    assert.equal(pickVoice([...macVoices, voice('Ava (Premium)')]).name, 'Ava (Premium)');
    assert.equal(pickVoice([voice('Daniel', 'en_GB'), voice('Albert')]).name, 'Daniel');
});

test('女の子の声を頼まれたら、男性の声より女性の声を選ぶ', () => {
    const voices = [voice('Google US English Male'), voice('Alex'), voice('Daniel', 'en_GB'), voice('Samantha')];
    assert.equal(pickVoice(voices, { gender: 'female' }).name, 'Samantha');
    assert.equal(pickVoice([voice('Alex'), voice('Ava (Premium)')], { gender: 'female' }).name, 'Ava (Premium)');
});

test('おじいさんの声を頼まれたら、女性の声より男性の声を選ぶ', () => {
    const voices = [voice('Samantha'), voice('Google US English'), voice('Daniel', 'en_GB'), voice('Alex')];
    assert.equal(pickVoice(voices, { gender: 'male' }).name, 'Alex');
    assert.equal(pickVoice([voice('Samantha'), voice('Eddy'), voice('Google UK English Male', 'en-GB')], { gender: 'male' }).name, 'Google UK English Male');
});

test('女性の声がなくても、英語の声があれば選ぶ', () => {
    assert.equal(pickVoice([voice('Alex')], { gender: 'female' }).name, 'Alex');
});

test('英語の声が使えないときは選ばない', () => {
    assert.equal(pickVoice([voice('Kyoko', 'ja-JP'), voice('Bubbles')]), null);
    assert.equal(pickVoice([]), null);
});

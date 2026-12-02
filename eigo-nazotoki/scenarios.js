const bye = (next) => ({ en: 'Bye!', ja: 'バイバイ！', next, alts: ['bye bye', 'by'] });

const treasure = {
    id: 'treasure',
    title: 'たからさがし',
    lead: 'しまの どこかに かくされた たからばこを さがそう！',
    emoji: '🏝️',
    start: 'hello',
    characters: {
        polly: { name: 'Polly', pitch: 1.35, gender: 'female' },
        momo: { name: 'Momo', pitch: 1.15 },
        sam: { name: 'Mr. Sam', pitch: 0.6, gender: 'male', pace: 0.85 },
        rose: { name: 'Granny Rose', pitch: 0.95 },
    },
    places: {
        port: { ja: 'みなと', theme: 'sea' },
        forest: { ja: 'もり', theme: 'forest' },
        beach: { ja: 'すなはま', theme: 'sand' },
        cave: { ja: 'どうくつ', theme: 'cave' },
    },
    nodes: {
        hello: {
            place: 'port',
            who: 'polly',
            en: 'Hello! I am Polly.',
            ja: 'こんにちは！ わたしは ポリーよ。',
            choices: [
                { en: 'Hello!', ja: 'こんにちは！', next: 'looking' },
                { en: 'Hi!', ja: 'やあ！', next: 'looking', alts: ['high', 'hey'] },
            ],
        },
        looking: {
            who: 'polly',
            en: 'Treasure! Do you like treasure?',
            ja: 'たからもの！ たからもの すき？',
            choices: [
                { en: 'Yes!', ja: 'うん！', next: 'tree', alts: ['yeah', 'yep'] },
                { en: 'What?', ja: 'なに？', next: 'gold', alts: ['what is it'] },
            ],
        },
        gold: {
            who: 'polly',
            en: 'Gold! It is on this island.',
            ja: 'きんかよ！ この しまに あるの。',
            clue: 'たからは この しまの どこかに ある',
            choices: [{ en: 'Wow!', ja: 'すごい！', next: 'tree' }],
        },
        tree: {
            who: 'polly',
            en: 'Go to the forest. Ask Momo.',
            ja: 'もりへ いって。 モモに きいてみて。',
            clue: 'もりの モモが なにか しっている',
            choices: [{ en: 'OK!', ja: 'わかった！', next: 'hungry', alts: ['okay'] }],
        },
        hungry: {
            place: 'forest',
            who: 'momo',
            en: 'Hi! I am Momo. I am hungry.',
            ja: 'やあ！ ぼくは モモ。 おなかが ぺこぺこ。',
            choices: [
                { en: 'Banana?', ja: 'バナナ たべる？', next: 'banana' },
                { en: 'Treasure?', ja: 'たからものは？', next: 'tooHungry' },
            ],
        },
        tooHungry: {
            who: 'momo',
            en: 'I am hungry! Food, please!',
            ja: 'おなか ぺこぺこ！ たべものを ちょうだい！',
            choices: [{ en: 'Banana?', ja: 'バナナ たべる？', next: 'banana' }],
        },
        banana: {
            who: 'momo',
            en: 'Yummy! The treasure is at the beach.',
            ja: 'おいしい！ たからは すなはまに あるよ。',
            clue: 'たからは すなはまに ある',
            choices: [
                { en: 'Thanks!', ja: 'ありがとう！', next: 'box', alts: ['thank you'] },
                { en: 'Bye!', ja: 'バイバイ！', next: 'box', alts: ['bye bye', 'by'] },
            ],
        },
        box: {
            place: 'beach',
            who: 'sam',
            en: 'Hi! I am Sam. I saw a box!',
            ja: 'やあ！ ぼくは サム。 はこを みたよ！',
            choices: [
                { en: 'Box?', ja: 'はこ？', next: 'color', alts: ['books', 'fox'] },
                { en: 'Where?', ja: 'どこ？', next: 'color', alts: ['wear', 'where is it'] },
            ],
        },
        color: {
            who: 'sam',
            en: 'What color is it? Guess!',
            ja: 'なにいろ だと おもう？ あててごらん！',
            choices: [
                { en: 'Red?', ja: 'あか？', next: 'notRed', alts: ['read'] },
                { en: 'Blue?', ja: 'あお？', next: 'blue', alts: ['blew'] },
                { en: 'Green?', ja: 'みどり？', next: 'notGreen' },
            ],
        },
        notRed: {
            who: 'sam',
            en: 'No! My shirt is red.',
            ja: 'ちがうよ！ あかいのは ぼくの シャツ。',
            choices: [
                { en: 'Blue?', ja: 'あお？', next: 'blue', alts: ['blew'] },
                { en: 'Green?', ja: 'みどり？', next: 'notGreen' },
            ],
        },
        notGreen: {
            who: 'sam',
            en: 'No! It is the color of the sea.',
            ja: 'ちがうよ！ うみと おなじ いろだよ。',
            choices: [
                { en: 'Red?', ja: 'あか？', next: 'notRed', alts: ['read'] },
                { en: 'Blue?', ja: 'あお？', next: 'blue', alts: ['blew'] },
            ],
        },
        blue: {
            who: 'sam',
            en: 'Yes! The blue box is in the cave.',
            ja: 'そのとおり！ あおい はこは どうくつの なかだよ。',
            clue: 'あおい はこは どうくつの なか',
            choices: [{ en: 'Go!', ja: 'いこう！', next: 'locked', alts: ['lets go'] }],
        },
        locked: {
            place: 'cave',
            who: 'rose',
            en: 'I am Rose. I have the key. Say the magic word!',
            ja: 'わたしは ローズ。 かぎを もっているの。 まほうの ことばを いって！',
            choices: [
                { en: 'Please!', ja: 'おねがい！', next: 'found', alts: ['police'] },
                { en: 'Open!', ja: 'あけて！', next: 'hint' },
            ],
        },
        hint: {
            who: 'rose',
            en: 'Be nice! Say "please".',
            ja: 'やさしくね！「プリーズ」って いって。',
            clue: 'まほうの ことばは please',
            choices: [{ en: 'Please!', ja: 'おねがい！', next: 'found', alts: ['police'] }],
        },
        found: {
            who: 'rose',
            en: 'Good job! Here is the treasure!',
            ja: 'よくできました！ たからものを どうぞ！',
            end: { emoji: '💰', title: 'たからものを みつけた！' },
        },
    },
};

const suspectMenu = (who) => [
    { en: 'Where?', ja: 'どこに いたの？', next: `${who}Where`, alts: ['wear'] },
    { en: 'Cake?', ja: 'ケーキ すき？', next: `${who}Cake`, alts: ['cakes'] },
    { en: 'Face?', ja: 'かおに ついているのは なに？', next: `${who}Face` },
    bye('hub'),
];
const answer = (who, en, ja, clue) => ({ who, en, ja, clue, choices: suspectMenu(who) });

const cake = {
    id: 'cake',
    title: 'ケーキを たべたのは だれ？',
    lead: 'ママの チョコレートケーキが きえた！ みんなに しつもんして はんにんを みつけよう。',
    emoji: '🍰',
    start: 'gone',
    characters: {
        mom: { name: 'Mom', pitch: 1.05 },
        max: { name: 'Max', pitch: 0.95 },
        luna: { name: 'Luna', pitch: 1.3 },
        tom: { name: 'Tom', pitch: 1.15 },
    },
    places: {
        kitchen: { ja: 'キッチン', theme: 'house' },
        living: { ja: 'リビング', theme: 'room' },
    },
    nodes: {
        gone: {
            place: 'kitchen',
            who: 'mom',
            en: 'Oh no! My chocolate cake is gone!',
            ja: 'たいへん！ わたしの チョコレートケーキが ない！',
            clue: 'きえたのは チョコレートケーキ',
            choices: [
                { en: 'What?', ja: 'えっ？', next: 'help' },
                { en: 'Cake?', ja: 'ケーキ？', next: 'help', alts: ['cakes'] },
            ],
        },
        help: {
            who: 'mom',
            en: 'Someone ate it. Help me!',
            ja: 'だれかが たべちゃったの。 てつだって！',
            choices: [
                { en: 'OK!', ja: 'いいよ！', next: 'hub', alts: ['okay'] },
                { en: 'Yes!', ja: 'うん！', next: 'hub', alts: ['yeah', 'yep'] },
            ],
        },
        hub: {
            place: 'living',
            who: 'mom',
            en: 'Who? Max? Luna? Tom?',
            ja: 'だれと はなす？ マックス？ ルナ？ トム？',
            choices: [
                { en: 'Max!', ja: 'マックス！', next: 'max' },
                { en: 'Luna!', ja: 'ルナ！', next: 'luna' },
                { en: 'Tom!', ja: 'トム！', next: 'tom' },
                { en: 'Mom!', ja: 'ママ！（はんにんが わかった）', next: 'accuse', alts: ['mum', 'mommy'] },
            ],
        },
        max: answer('max', 'Hi! I am Max.', 'やあ！ ぼくは マックス。'),
        maxWhere: answer('max', 'The garden.', 'にわに いたよ。', 'マックス: にわに いた'),
        maxCake: answer('max', 'No! I like pizza.', 'ううん！ ぼくは ピザが すき。', 'マックス: ケーキは すきじゃない'),
        maxFace: answer('max', 'Mud! I play soccer.', 'どろ！ サッカーを していたんだ。', 'マックス: かおに どろ'),
        luna: answer('luna', 'Hmm? I am Luna.', 'うん？ わたしは ルナ。'),
        lunaWhere: answer('luna', 'The sofa. I was sleeping.', 'ソファで ねていたわ。', 'ルナ: ソファで ねていた'),
        lunaCake: answer('luna', 'No. I like ice cream.', 'ううん。 わたしは アイスが すき。', 'ルナ: ケーキより アイスが すき'),
        lunaFace: answer('luna', 'Milk! Yummy.', 'ミルクよ！ おいしかった。', 'ルナ: かおに ミルク'),
        tom: answer('tom', 'Hi. I am Tom.', 'やあ。 ぼくは トム。'),
        tomWhere: answer('tom', 'My room.', 'ぼくの へやに いたよ。', 'トム: へやに いた'),
        tomCake: answer('tom', 'Yes! I love chocolate cake!', 'うん！ チョコレートケーキ だいすき！', 'トム: チョコレートケーキが だいすき'),
        tomFace: answer('tom', 'Oh! It is... chocolate.', 'あっ！ これは… チョコレート。', 'トム: かおに チョコレート！'),
        accuse: {
            who: 'mom',
            en: 'Who ate my cake?',
            ja: 'だれが ケーキを たべたの？',
            choices: [
                { en: 'Max!', ja: 'マックス！', next: 'notMax' },
                { en: 'Luna!', ja: 'ルナ！', next: 'notLuna' },
                { en: 'Tom!', ja: 'トム！', next: 'confess' },
            ],
        },
        notMax: {
            who: 'max',
            en: 'Not me! I like pizza!',
            ja: 'ぼくじゃないよ！ ピザが すきなんだ！',
            choices: [{ en: 'Sorry!', ja: 'ごめんね！', next: 'hub' }],
        },
        notLuna: {
            who: 'luna',
            en: 'Not me! I was sleeping!',
            ja: 'わたしじゃないわ！ ねていたもの！',
            choices: [{ en: 'Sorry!', ja: 'ごめんね！', next: 'hub' }],
        },
        confess: {
            who: 'tom',
            en: 'Sorry, Mom. I ate the cake.',
            ja: 'ママ、ごめんなさい。 ぼくが たべたんだ。',
            choices: [{ en: 'OK!', ja: 'いいよ！', next: 'solved', alts: ['okay'] }],
        },
        solved: {
            who: 'mom',
            en: 'Thank you, detective!',
            ja: 'ありがとう、たんていさん！',
            end: { emoji: '🕵️', title: 'じけん かいけつ！' },
        },
    },
};

export const SCENARIOS = [treasure, cake];

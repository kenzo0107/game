const thanks = (next) => ({ en: 'Thank you. Bye!', ja: 'ありがとう。バイバイ！', next });

const treasure = {
    id: 'treasure',
    title: 'たからさがし',
    lead: 'しまの どこかに かくされた たからばこを さがそう！',
    emoji: '🏝️',
    start: 'hello',
    characters: {
        polly: { name: 'Polly', pitch: 1.2 },
        momo: { name: 'Momo', pitch: 1.15 },
        sam: { name: 'Mr. Sam', pitch: 0.85 },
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
                { en: 'Hello, Polly!', ja: 'こんにちは、ポリー！', next: 'looking', alts: ['hello poly', 'hello holly', 'hello'] },
                { en: 'Nice to meet you!', ja: 'はじめまして！', next: 'looking' },
            ],
        },
        looking: {
            who: 'polly',
            en: 'Are you looking for the treasure?',
            ja: 'たからものを さがしているの？',
            choices: [
                { en: 'Yes, I am.', ja: 'うん、そうだよ。', next: 'tree' },
                { en: 'What treasure?', ja: 'たからものって なに？', next: 'gold' },
            ],
        },
        gold: {
            who: 'polly',
            en: 'Gold! It is on this island.',
            ja: 'きんかよ！ この しまに あるの。',
            clue: 'たからは この しまの どこかに ある',
            choices: [{ en: 'Wow! Where is it?', ja: 'すごい！ どこに あるの？', next: 'tree' }],
        },
        tree: {
            who: 'polly',
            en: 'I don\'t know. Go to the forest. Ask Momo.',
            ja: 'わからないわ。 もりへ いって。 モモに きいてみて。',
            clue: 'もりの モモが なにか しっている',
            choices: [{ en: 'OK. Thank you!', ja: 'わかった。 ありがとう！', next: 'hungry' }],
        },
        hungry: {
            place: 'forest',
            who: 'momo',
            en: 'Hi. I am Momo. I am hungry.',
            ja: 'やあ。 ぼくは モモ。 おなかが ぺこぺこ。',
            choices: [
                { en: 'Do you want a banana?', ja: 'バナナ ほしい？', next: 'banana' },
                { en: 'Where is the treasure?', ja: 'たからものは どこ？', next: 'tooHungry' },
            ],
        },
        tooHungry: {
            who: 'momo',
            en: 'I am too hungry. I can\'t think.',
            ja: 'おなかが すきすぎて かんがえられないよ。',
            choices: [{ en: 'Do you want a banana?', ja: 'バナナ ほしい？', next: 'banana' }],
        },
        banana: {
            who: 'momo',
            en: 'Yes, please! Yummy! The treasure is at the beach.',
            ja: 'うん、ちょうだい！ おいしい！ たからは すなはまに あるよ。',
            clue: 'たからは すなはまに ある',
            choices: [{ en: 'Thank you, Momo!', ja: 'ありがとう、モモ！', next: 'who' }],
        },
        who: {
            place: 'beach',
            who: 'sam',
            en: 'Who are you?',
            ja: 'きみは だれだい？',
            choices: [
                { en: 'I am a treasure hunter.', ja: 'ぼくは たからさがしを しているよ。', next: 'color' },
                { en: 'I am your friend.', ja: 'きみの ともだちだよ。', next: 'friend' },
            ],
        },
        friend: {
            who: 'sam',
            en: 'My friend? Nice! Are you a treasure hunter?',
            ja: 'ともだち？ いいね！ たからさがしを しているの？',
            choices: [{ en: 'Yes, I am.', ja: 'うん、そうだよ。', next: 'color' }],
        },
        color: {
            who: 'sam',
            en: 'I saw a box. What color is it? Guess!',
            ja: 'はこを みたよ。 なにいろ だと おもう？ あててごらん！',
            choices: [
                { en: 'Is it red?', ja: 'あか？', next: 'notRed' },
                { en: 'Is it blue?', ja: 'あお？', next: 'blue' },
                { en: 'Is it green?', ja: 'みどり？', next: 'notGreen' },
            ],
        },
        notRed: {
            who: 'sam',
            en: 'No, it isn\'t. My shirt is red!',
            ja: 'ちがうよ。 あかいのは ぼくの シャツだよ！',
            choices: [
                { en: 'Is it blue?', ja: 'あお？', next: 'blue' },
                { en: 'Is it green?', ja: 'みどり？', next: 'notGreen' },
            ],
        },
        notGreen: {
            who: 'sam',
            en: 'No, it isn\'t. It is the color of the sea.',
            ja: 'ちがうよ。 うみと おなじ いろだよ。',
            choices: [
                { en: 'Is it red?', ja: 'あか？', next: 'notRed' },
                { en: 'Is it blue?', ja: 'あお？', next: 'blue' },
            ],
        },
        blue: {
            who: 'sam',
            en: 'Yes, it is! The blue box is in the cave.',
            ja: 'そのとおり！ あおい はこは どうくつの なかだよ。',
            clue: 'あおい はこは どうくつの なか',
            choices: [{ en: 'Let\'s go to the cave!', ja: 'どうくつへ いこう！', next: 'locked' }],
        },
        locked: {
            place: 'cave',
            who: 'rose',
            en: 'I am Rose. I have the key. Say the magic words!',
            ja: 'わたしは ローズ。 かぎを もっているの。 まほうの ことばを いって！',
            choices: [
                { en: 'Open, please!', ja: 'あけてください！', next: 'found' },
                { en: 'Hello, Granny!', ja: 'こんにちは、おばあちゃん！', next: 'hint' },
            ],
        },
        hint: {
            who: 'rose',
            en: 'Hello! Be polite. Say "please".',
            ja: 'こんにちは！ ていねいにね。「プリーズ」を つけて。',
            clue: 'まほうの ことばには please を つける',
            choices: [{ en: 'Open, please!', ja: 'あけてください！', next: 'found' }],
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
    { en: 'Where were you?', ja: 'どこに いたの？', next: `${who}Where` },
    { en: 'Do you like cake?', ja: 'ケーキは すき？', next: `${who}Cake` },
    { en: 'What is on your face?', ja: 'かおに ついているのは なに？', next: `${who}Face` },
    thanks('hub'),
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
                { en: 'Oh no!', ja: 'たいへんだ！', next: 'help' },
                { en: 'What happened?', ja: 'なにが あったの？', next: 'help' },
            ],
        },
        help: {
            who: 'mom',
            en: 'Someone ate it. Can you help me?',
            ja: 'だれかが たべちゃったの。 てつだって くれる？',
            choices: [{ en: 'Yes, I can!', ja: 'うん、まかせて！', next: 'hub' }],
        },
        hub: {
            place: 'living',
            who: 'mom',
            en: 'Who do you want to talk to?',
            ja: 'だれと おはなし する？',
            choices: [
                { en: 'Max, please.', ja: 'マックスと はなす。', next: 'max', alts: ['max'] },
                { en: 'Luna, please.', ja: 'ルナと はなす。', next: 'luna', alts: ['luna', 'lunar please'] },
                { en: 'Tom, please.', ja: 'トムと はなす。', next: 'tom', alts: ['tom'] },
                { en: 'I know who ate it!', ja: 'はんにんが わかった！', next: 'accuse' },
            ],
        },
        max: answer('max', 'Hey! What\'s up?', 'やあ！ どうしたの？'),
        maxWhere: answer('max', 'I was in the garden.', 'ぼくは にわに いたよ。', 'マックス: にわに いた'),
        maxCake: answer('max', 'No, I don\'t. I like pizza!', 'ううん。 ぼくは ピザが すき！', 'マックス: ケーキは すきじゃない'),
        maxFace: answer('max', 'It\'s mud! I was playing soccer.', 'どろだよ！ サッカーを していたんだ。', 'マックス: かおに どろ'),
        luna: answer('luna', 'Hmm? What?', 'うん？ なあに？'),
        lunaWhere: answer('luna', 'I was on the sofa. I was sleeping.', 'ソファで ねていたわ。', 'ルナ: ソファで ねていた'),
        lunaCake: answer('luna', 'Yes, I do. But I like ice cream more.', 'すきよ。 でも アイスの ほうが すき。', 'ルナ: ケーキより アイスが すき'),
        lunaFace: answer('luna', 'It\'s milk. Yummy!', 'ミルクよ。 おいしかった！', 'ルナ: かおに ミルク'),
        tom: answer('tom', 'Hi. I am busy.', 'やあ。 いま いそがしいんだ。'),
        tomWhere: answer('tom', 'I was in my room. I was reading a book.', 'へやで ほんを よんでいたよ。', 'トム: へやに いた'),
        tomCake: answer('tom', 'Yes, I do! I love chocolate cake.', 'うん！ チョコレートケーキ だいすき。', 'トム: チョコレートケーキが だいすき'),
        tomFace: answer('tom', 'Oh! It\'s... chocolate.', 'あっ！ これは… チョコレート。', 'トム: かおに チョコレート！'),
        accuse: {
            who: 'mom',
            en: 'Who ate my cake?',
            ja: 'だれが ケーキを たべたの？',
            choices: [
                { en: 'It\'s Max!', ja: 'マックスだ！', next: 'notMax', alts: ['max'] },
                { en: 'It\'s Luna!', ja: 'ルナだ！', next: 'notLuna', alts: ['luna', 'its lunar'] },
                { en: 'It\'s Tom!', ja: 'トムだ！', next: 'confess', alts: ['tom'] },
            ],
        },
        notMax: {
            who: 'max',
            en: 'Not me! I don\'t like cake!',
            ja: 'ぼくじゃないよ！ ケーキは すきじゃないもん！',
            choices: [{ en: 'Sorry, Max.', ja: 'ごめんね、マックス。', next: 'hub' }],
        },
        notLuna: {
            who: 'luna',
            en: 'Not me! I was sleeping!',
            ja: 'わたしじゃないわ！ ねていたもの！',
            choices: [{ en: 'Sorry, Luna.', ja: 'ごめんね、ルナ。', next: 'hub' }],
        },
        confess: {
            who: 'tom',
            en: 'I\'m sorry, Mom. I ate the cake.',
            ja: 'ママ、ごめんなさい。 ぼくが ケーキを たべたんだ。',
            choices: [{ en: 'Tom, say sorry to Mom.', ja: 'トム、ママに あやまろうね。', next: 'solved' }],
        },
        solved: {
            who: 'mom',
            en: 'Thank you, detective! Let\'s make a new cake together!',
            ja: 'ありがとう、たんていさん！ みんなで あたらしい ケーキを つくろう！',
            end: { emoji: '🕵️', title: 'じけん かいけつ！' },
        },
    },
};

export const SCENARIOS = [treasure, cake];

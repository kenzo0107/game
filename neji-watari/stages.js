const block = (x, y, w) => ({ kind: 'block', x, y, w });
const move = (x, y, w, ax, ay, period, phase = 0) => ({ kind: 'move', x, y, w, ax, ay, period, phase });
const belt = (x, y, w, push) => ({ kind: 'belt', x, y, w, push });
const crumble = (x, y, w = 44) => ({ kind: 'crumble', x, y, w });
const spring = (x, y) => ({ kind: 'spring', x, y, w: 34 });
const swing = (x, y, len, period, phase = 0) => ({ kind: 'swing', x, y, len, amp: 0.85, period, phase });
const hammer = (x, y, len, period, phase = 0) => ({ kind: 'hammer', x, y, len, amp: 1.1, period, phase });
const rail = (x, y, w) => ({ kind: 'rail', x, y, w });
const key = (x, y) => ({ kind: 'key', x, y });
const flag = (x, y) => ({ kind: 'flag', x, y });
const goal = (x, y) => ({ kind: 'goal', x, y });
const bolts = (...points) => points.map(([x, y]) => ({ kind: 'bolt', x, y }));
const gear = (x, y, r, period, count = 4) => [
    { kind: 'gear', x, y, r, period },
    ...Array.from({ length: count }, (_, i) => ({ kind: 'orbit', cx: x, cy: y, r, w: 40, period, phase: i / count })),
];

export const STAGES = [
    {
        name: 'つみきの みち',
        time: 30,
        parts: [
            block(0, 220, 190), block(245, 200, 70), block(365, 180, 70), block(485, 210, 90),
            crumble(620, 210), crumble(700, 200), crumble(780, 190), block(860, 210, 120), flag(900, 210),
            move(1065, 205, 60, 45, 0, 3.2), block(1210, 200, 70), move(1330, 190, 56, 0, 32, 2.8), block(1430, 190, 190), goal(1570, 190),
            key(400, 150), ...bolts([280, 165], [642, 175], [722, 165], [802, 155], [1080, 160], [1350, 135]),
        ],
    },
    {
        name: 'はぐるま ひろば',
        time: 30,
        parts: [
            block(0, 220, 170), ...gear(275, 215, 58, 7), block(390, 210, 80), belt(520, 210, 150, -55), block(720, 200, 80), flag(745, 200),
            ...gear(905, 200, 60, -6.5), block(1020, 190, 60), belt(1125, 210, 130, 60), crumble(1310, 200), crumble(1390, 185),
            ...gear(1540, 195, 58, 6), block(1650, 200, 180), goal(1780, 200),
            key(1050, 155), ...bolts([275, 120], [560, 170], [630, 170], [905, 105], [1190, 170], [1540, 100]),
        ],
    },
    {
        name: 'ふりこ ホール',
        time: 34,
        parts: [
            block(0, 220, 180), swing(265, 40, 125, 2.6), block(350, 220, 90), spring(480, 225), block(560, 130, 80),
            swing(725, 20, 95, 2.4), block(810, 190, 90), flag(850, 190), swing(990, 40, 120, 2.6), swing(1130, 40, 120, 2.6, 0.5),
            block(1220, 215, 80), spring(1345, 225), block(1420, 125, 70), move(1550, 160, 56, 0, 35, 3), block(1640, 190, 180), goal(1770, 190),
            key(600, 95), ...bolts([265, 145], [497, 130], [725, 95], [1060, 110], [1362, 110], [1450, 90]),
        ],
    },
    {
        name: 'じしゃく レール',
        time: 32,
        parts: [
            block(0, 220, 180), rail(200, 150, 130), block(350, 220, 170), hammer(435, 70, 125, 2.8), rail(545, 150, 140), block(705, 215, 90), flag(735, 215),
            move(860, 205, 56, 25, 0, 2.8), rail(950, 145, 110), block(1080, 215, 190), hammer(1140, 65, 125, 2.6), hammer(1215, 65, 125, 2.6, 0.5),
            crumble(1320, 205), rail(1385, 145, 145), block(1550, 210, 180), goal(1680, 210),
            key(1010, 175), ...bolts([240, 185], [290, 185], [435, 150], [615, 180], [1175, 150], [1460, 175]),
        ],
    },
    {
        name: 'とけいとうの てっぺん',
        time: 46,
        parts: [
            block(0, 220, 160), crumble(205, 205), ...gear(350, 200, 58, 5.5), block(460, 200, 130), hammer(525, 55, 120, 2.4),
            swing(680, 25, 125, 2.5), block(765, 210, 80), flag(795, 210), belt(890, 210, 110, -65), rail(1020, 145, 140), block(1180, 215, 60),
            spring(1275, 225), block(1350, 130, 60), swing(1495, 15, 100, 2.3), block(1580, 180, 80), flag(1610, 180), crumble(1700, 180), crumble(1775, 170),
            ...gear(1925, 190, 58, -5.5), rail(2005, 120, 120), block(2140, 190, 200), hammer(2205, 45, 120, 2.3), goal(2295, 190),
            key(800, 165), key(1380, 95), ...bolts([350, 105], [680, 110], [945, 170], [1090, 175], [1495, 80], [1737, 140], [2060, 150]),
        ],
    },
];

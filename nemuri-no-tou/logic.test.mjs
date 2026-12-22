import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIRS, seeded } from '../shared/grid.js';
import { ITEMS, MAPS, SPELLS, TILES } from './data.js';
import { battleTurn, buy, canAct, createBattle, createState, findPath, goHome, isSolid, objectAt, openChest, rest, stats, useItem, walk } from './logic.js';
import { PALETTE } from '../shared/pixel.js';
import { SPRITES } from './sprites.js';

const find = (map, key) => {
    const y = MAPS[map].rows.findIndex((row) => row.includes(key));
    return { x: MAPS[map].rows[y].indexOf(key), y };
};

test('地図の行の長さがそろい、すべての記号に意味がある', () => {
    for (const [id, map] of Object.entries(MAPS)) {
        for (const row of map.rows) {
            assert.equal(row.length, map.rows[0].length, id);
            for (const key of row) assert.ok(TILES[key] || map.objects[key], `${id} の ${key}`);
        }
        for (const key of Object.keys(map.objects)) assert.ok(map.rows.join('').includes(key), `${id} に ${key} がない`);
    }
});

test('移動先は歩ける場所で、そこからすべての物に届く', () => {
    const everywhere = { flags: { golem: true, yumekui: true } };
    for (const from of Object.values(MAPS)) {
        for (const { type, to, x, y } of Object.values(from.objects)) {
            if (type !== 'warp') continue;
            const state = { ...everywhere, map: to, x, y };
            assert.ok(!isSolid(state, x, y) && !objectAt(state, x, y), `${to} ${x},${y}`);
            for (const [key, object] of Object.entries(MAPS[to].objects)) {
                if (object.type !== 'boss') assert.ok(findPath(state, find(to, key)).length > 0, `${to} の ${key} に届かない`);
            }
        }
    }
});

test('番人を倒すまで すずの箱へは行けず、すずがないと塔に入れない', () => {
    const state = { ...createState(), map: 'cave', x: 4, y: 11 };
    assert.equal(findPath(state, find('cave', 'k')).length, 0);
    const outside = { ...createState(), map: 'field', x: 6, y: 2 };
    assert.equal(walk(outside, 'up').type, 'locked');
    outside.flags.bell = true;
    assert.equal(walk(outside, 'up').type, 'warp');
});

test('宝箱は一度しか開かず、持ち物とお金の上限を守る', () => {
    const state = createState();
    const box = { id: 'x', gain: { item: 'herb', count: 99 } };
    assert.ok(openChest(state, box));
    assert.equal(openChest(state, box), null);
    assert.equal(state.items.herb, 9);
    state.gold = 1000;
    assert.equal(buy(state, 'herb'), 'full');
    assert.equal(buy(state, 'silver'), 'ok');
    assert.equal(buy(state, 'copper'), 'owned');
    state.gold = 0;
    assert.equal(buy(state, 'iron'), 'poor');
});

test('回復は最大値を超えず、満タンのときは使えない', () => {
    const state = createState();
    assert.equal(useItem(state, 'herb'), 0);
    state.hp = 20;
    assert.equal(useItem(state, 'herb'), 5);
    assert.equal(state.items.herb, 1);
});

function autoPlay(seed) {
    const random = seeded(seed);
    const state = createState();
    const log = { battles: 0, losses: 0, steps: 0, levels: {} };
    const fight = (id) => {
        const battle = createBattle(id);
        log.battles += 1;
        while (!battle.result) {
            const { maxHp } = stats(state);
            const options = [];
            if (battle.charged) options.push({ type: 'guard' });
            if (state.hp < maxHp * 0.45) options.push({ type: 'spell', id: 'heal' }, { type: 'item', id: 'herb' });
            if (battle.boss && state.mp < 7) options.push({ type: 'item', id: 'water' });
            if (battle.boss || battle.weak === 'fire') options.push({ type: 'spell', id: 'bolt' }, { type: 'spell', id: 'fire' });
            options.push({ type: 'attack' });
            battleTurn(state, battle, options.find((o) => canAct(state, o)), random);
            assert.ok(state.hp >= 0 && state.mp >= 0 && battle.turn < 200);
        }
        if (battle.result === 'lose') {
            log.losses += 1;
            goHome(state);
        }
        return battle.result;
    };
    const goTo = (map, key) => {
        const goal = find(map, key);
        const home = () => state.map !== map;
        for (;;) {
            const path = findPath(state, goal);
            assert.ok(path.length, `${map} の ${key} へ行けない`);
            const result = walk(state, path[0], random);
            log.steps += 1;
            assert.ok(log.steps < 50000);
            if (result.type === 'warp' || result.type === 'object') return true;
            if (result.type === 'battle' && fight(result.monster) === 'lose' && home()) return false;
            if (state.map !== map) return false;
        }
    };
    const shop = () => {
        rest(state);
        for (const id of ['copper', 'leather', 'silver', 'iron']) buy(state, id);
        while (state.items.herb < 7 && buy(state, 'herb') === 'ok');
        if (state.gold > 260) while (state.items.water < 4 && buy(state, 'water') === 'ok');
    };
    const grind = (level) => {
        while (state.lv < level) {
            const near = Object.keys(DIRS)[Math.floor(random() * 4)];
            const x = state.x + DIRS[near][0];
            const y = state.y + DIRS[near][1];
            if (isSolid(state, x, y) || (objectAt(state, x, y) && state.hp > stats(state).maxHp * 0.4)) continue;
            const result = walk(state, near, random);
            log.steps += 1;
            if (result.type === 'battle') fight(result.monster);
            if (state.map === 'field' && state.hp < stats(state).maxHp * 0.4) goTo('field', 'V');
            if (state.map === 'village') {
                shop();
                goTo('village', '>');
            }
        }
    };
    const quest = (steps) => {
        for (let tries = 0; tries < 60; tries++) {
            if (state.map === 'field') goTo('field', 'V');
            if (state.map !== 'village') continue;
            shop();
            if (steps.every((s) => s())) return;
        }
        assert.fail('先へ進めない');
    };
    goTo('village', '>');
    grind(3);
    goTo('field', 'V');
    log.levels.cave = 0;
    quest([
        () => goTo('village', '>'),
        () => goTo('field', 'C'),
        () => state.flags.golem || (goTo('cave', 'G') && fight('golem') === 'win'),
        () => goTo('cave', 'k') && Boolean(openChest(state, MAPS.cave.objects.k)),
        () => { log.levels.cave = state.lv; return goTo('cave', 'X'); },
    ]);
    quest([
        () => goTo('village', '>'),
        () => goTo('field', 'O'),
        () => goTo('tower1', 'U'),
        () => goTo('tower2', 'd') && (openChest(state, MAPS.tower2.objects.d), true),
        () => goTo('tower2', 'U'),
        () => { rest(state); log.levels.boss = state.lv; return fight('yumekui') === 'win'; },
    ]);
    return { ...log, lv: state.lv, gold: state.gold };
}

test('最初から最後までクリアでき、負けっぱなしにも一本道にもならない', () => {
    const runs = Array.from({ length: 40 }, (_, i) => autoPlay(i + 1));
    const average = (pickValue) => runs.reduce((sum, run) => sum + pickValue(run), 0) / runs.length;
    const summary = { battles: average((r) => r.battles), losses: average((r) => r.losses), steps: average((r) => r.steps), cave: average((r) => r.levels.cave), boss: average((r) => r.levels.boss), maxLosses: Math.max(...runs.map((r) => r.losses)) };
    if (process.env.SHOW) console.log(summary);
    assert.ok(summary.battles > 25 && summary.battles < 120, JSON.stringify(summary));
    assert.ok(summary.losses < 4, JSON.stringify(summary));
});

test('どの まほうも どうぐも名前と効き目を持つ', () => {
    for (const spell of Object.values(SPELLS)) assert.ok(spell.name && (spell.power || spell.heal));
    for (const item of Object.values(ITEMS)) assert.ok(item.name && (item.hp || item.mp));
});

test('ドット絵は 12×12 で、色がすべて定義されている', () => {
    for (const [name, rows] of Object.entries(SPRITES)) {
        assert.equal(rows.length, 12, name);
        for (const row of rows) {
            assert.equal(row.length, 12, `${name}: ${row}`);
            for (const key of row) assert.ok(key === '.' || PALETTE[key], `${name}: ${key}`);
        }
    }
});

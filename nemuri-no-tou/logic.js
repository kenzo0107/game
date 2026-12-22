import { DIRS, DIR_NAMES } from '../shared/grid.js';
import { ARMORS, ITEMS, MAPS, MONSTERS, SPELLS, TILES, WEAPONS, ZONES } from './data.js';

export const MAX_LEVEL = 15;
export const MAX_ITEMS = 9;
const SAFE_STEPS = 5;
const ENCOUNTER_RATE = 0.11;
const CRITICAL_RATE = 1 / 14;
const HOME = { map: 'village', x: 5, y: 8, face: 'down' };

export const createState = () => ({ ...HOME, lv: 1, exp: 0, hp: 25, mp: 0, gold: 20, weapon: 'stick', armor: 'cloth', items: { herb: 2, water: 0 }, flags: {}, calm: SAFE_STEPS });

export const stats = ({ lv, weapon, armor }) => ({
    maxHp: 18 + lv * 7,
    maxMp: lv < 2 ? 0 : lv * 3,
    atk: 6 + lv * 2 + WEAPONS[weapon].power,
    def: 3 + Math.floor(lv * 1.5) + ARMORS[armor].power,
});
export const expFor = (lv) => Math.floor(7 * (lv - 1) ** 1.9);
export const knownSpells = (state) => Object.keys(SPELLS).filter((id) => state.lv >= SPELLS[id].level);

export function objectAt(state, x, y, map = state.map) {
    const object = MAPS[map].objects[MAPS[map].rows[y]?.[x]];
    if (!object) return null;
    if (object.type === 'boss' && state.flags[object.id]) return null;
    return object;
}
export const tileAt = (map, x, y) => {
    const key = MAPS[map].rows[y]?.[x] ?? '#';
    return TILES[key] ?? TILES[MAPS[map].ground];
};
export const isSolid = (state, x, y) => {
    const object = objectAt(state, x, y);
    return object ? object.type !== 'warp' : !tileAt(state.map, x, y).walk;
};

export function findPath(state, goal) {
    const start = `${state.x},${state.y}`;
    const from = new Map([[start, null]]);
    const queue = [{ x: state.x, y: state.y }];
    for (const { x, y } of queue) {
        if (x === goal.x && y === goal.y) {
            const path = [];
            for (let key = `${x},${y}`; from.get(key); key = from.get(key).key) path.unshift(from.get(key).dir);
            return path;
        }
        if (`${x},${y}` !== start && (isSolid(state, x, y) || objectAt(state, x, y))) continue;
        for (const dir of DIR_NAMES) {
            const next = { x: x + DIRS[dir][0], y: y + DIRS[dir][1] };
            const key = `${next.x},${next.y}`;
            const isGoal = next.x === goal.x && next.y === goal.y;
            if (from.has(key) || (isSolid(state, next.x, next.y) && !(isGoal && objectAt(state, next.x, next.y)))) continue;
            from.set(key, { key: `${x},${y}`, dir });
            queue.push(next);
        }
    }
    return [];
}

export function walk(state, dir, random = Math.random) {
    state.face = dir;
    const x = state.x + DIRS[dir][0];
    const y = state.y + DIRS[dir][1];
    const object = objectAt(state, x, y);
    if (object?.type === 'warp') {
        if (object.need && !state.flags[object.need]) return { type: 'locked' };
        Object.assign(state, { map: object.to, x: object.x, y: object.y, calm: SAFE_STEPS });
        return { type: 'warp' };
    }
    if (object) return { type: 'object', object };
    if (isSolid(state, x, y)) return { type: 'blocked' };
    Object.assign(state, { x, y });
    const zone = MAPS[state.map].zone?.(y);
    if (!zone) return { type: 'moved' };
    if (state.calm > 0) state.calm -= 1;
    else if (random() < ENCOUNTER_RATE) {
        state.calm = SAFE_STEPS;
        const list = ZONES[zone];
        return { type: 'battle', monster: list[Math.floor(random() * list.length)] };
    }
    return { type: 'moved' };
}

export function rest(state) {
    const { maxHp, maxMp } = stats(state);
    Object.assign(state, { hp: maxHp, mp: maxMp });
}

export function openChest(state, { id, gain }) {
    if (state.flags[`chest-${id}`]) return null;
    state.flags[`chest-${id}`] = true;
    if (gain.gold) {
        state.gold += gain.gold;
        return `${gain.gold} ゴールド`;
    }
    if (gain.item) {
        state.items[gain.item] = Math.min(MAX_ITEMS, state.items[gain.item] + gain.count);
        return `${ITEMS[gain.item].name} ${gain.count}こ`;
    }
    if (gain.weapon) {
        state.weapon = gain.weapon;
        return WEAPONS[gain.weapon].name;
    }
    state.flags[gain.flag] = true;
    return 'めざめの すず';
}

export const goodsInfo = (id) => ({ ...(WEAPONS[id] ?? ARMORS[id] ?? ITEMS[id]), kind: WEAPONS[id] ? 'weapon' : ARMORS[id] ? 'armor' : 'item' });

export function buy(state, id) {
    const { kind, price, power } = goodsInfo(id);
    if (kind === 'item' && state.items[id] >= MAX_ITEMS) return 'full';
    if (kind === 'weapon' && WEAPONS[state.weapon].power >= power) return 'owned';
    if (kind === 'armor' && ARMORS[state.armor].power >= power) return 'owned';
    if (state.gold < price) return 'poor';
    state.gold -= price;
    if (kind === 'item') state.items[id] += 1;
    else state[kind] = id;
    return 'ok';
}

export function useItem(state, id) {
    const item = ITEMS[id];
    const { maxHp, maxMp } = stats(state);
    const [key, max] = item.hp ? ['hp', maxHp] : ['mp', maxMp];
    if (!state.items[id] || state[key] >= max) return 0;
    const gain = Math.min(item[key], max - state[key]);
    state.items[id] -= 1;
    state[key] += gain;
    return gain;
}

export function castHeal(state) {
    const { mp, heal } = SPELLS.heal;
    const gain = Math.min(heal + state.lv * 2, stats(state).maxHp - state.hp);
    if (state.lv < SPELLS.heal.level || state.mp < mp || gain <= 0) return 0;
    state.mp -= mp;
    state.hp += gain;
    return gain;
}

export const createBattle = (id) => ({ id, ...MONSTERS[id], maxHp: MONSTERS[id].hp, turn: 0, charged: false, result: null });

const damage = (atk, def, random) => Math.max(1, Math.round((atk - def / 2) * (0.85 + random() * 0.3)));

function heroAct(state, battle, action, log, random) {
    if (action.type === 'guard') return log.push({ type: 'guard' });
    if (action.type === 'run') {
        if (!battle.boss && random() < 0.7) {
            battle.result = 'run';
            return log.push({ type: 'run' });
        }
        return log.push({ type: 'runFail' });
    }
    if (action.type === 'item') return log.push({ type: 'item', id: action.id, gain: useItem(state, action.id) });
    if (action.type === 'spell' && action.id === 'heal') return log.push({ type: 'heal', gain: castHeal(state) });
    let amount;
    if (action.type === 'spell') {
        const spell = SPELLS[action.id];
        state.mp -= spell.mp;
        const weak = battle.weak === action.id;
        amount = Math.round((spell.power + state.lv * 1.5) * (0.9 + random() * 0.2) * (weak ? 1.5 : 1));
        log.push({ type: 'spell', id: action.id, amount, weak });
    } else {
        const critical = random() < CRITICAL_RATE;
        amount = damage(stats(state).atk, critical ? 0 : battle.def, random) * (critical ? 2 : 1);
        log.push({ type: 'attack', amount, critical });
    }
    battle.hp = Math.max(0, battle.hp - amount);
}

function foeAct(state, battle, guarding, log, random) {
    if (battle.charge && !battle.charged && battle.turn % battle.charge === 0) {
        battle.charged = true;
        return log.push({ type: 'charge' });
    }
    const power = battle.charged ? 2 : 1;
    const amount = Math.max(1, Math.round((damage(battle.atk, stats(state).def, random) * power) / (guarding ? 3 : 1)));
    log.push({ type: 'hurt', amount, big: battle.charged });
    battle.charged = false;
    state.hp = Math.max(0, state.hp - amount);
}

export function canAct(state, action) {
    if (action.type === 'item') {
        const { maxHp, maxMp } = stats(state);
        return state.items[action.id] > 0 && (ITEMS[action.id].hp ? state.hp < maxHp : state.mp < maxMp);
    }
    if (action.type !== 'spell') return true;
    if (state.mp < SPELLS[action.id].mp || state.lv < SPELLS[action.id].level) return false;
    return action.id !== 'heal' || state.hp < stats(state).maxHp;
}

export function battleTurn(state, battle, action, random = Math.random) {
    const log = [];
    battle.turn += 1;
    heroAct(state, battle, action, log, random);
    if (battle.result === 'run') return log;
    if (battle.hp > 0) {
        foeAct(state, battle, action.type === 'guard', log, random);
        if (state.hp <= 0) {
            battle.result = 'lose';
            log.push({ type: 'lose' });
        }
        return log;
    }
    battle.result = 'win';
    state.exp += battle.exp;
    state.gold += battle.gold;
    if (battle.boss) state.flags[battle.id] = true;
    log.push({ type: 'win', exp: battle.exp, gold: battle.gold });
    while (state.lv < MAX_LEVEL && state.exp >= expFor(state.lv + 1)) {
        const before = stats(state);
        state.lv += 1;
        const after = stats(state);
        state.hp += after.maxHp - before.maxHp;
        state.mp += after.maxMp - before.maxMp;
        log.push({ type: 'level', lv: state.lv, spell: Object.values(SPELLS).find((s) => s.level === state.lv)?.name });
    }
    return log;
}

export function goHome(state) {
    Object.assign(state, HOME, { gold: Math.floor(state.gold / 2), calm: SAFE_STEPS });
    rest(state);
}

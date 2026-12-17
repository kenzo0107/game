import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kyokuPlan, planCheck } from './game-plan.js';

const plan = (scores, round, { dealer = 1, rounds = 8 } = {}) => kyokuPlan({ scores, seat: 0, dealer, round, rounds });

test('後半にトップで2位と8000点以上離れていれば、逃げ切りの方針になる', () => {
    const p = plan([40000, 30000, 20000, 10000], 5);
    assert.equal(p.stance, 'defend');
    assert.equal(p.lead, 10000);
});

test('前半のトップはリードがあっても逃げ切りにせず、リードを広げにいく', () => {
    assert.equal(plan([40000, 30000, 20000, 10000], 1).title, 'リードを広げる');
});

test('全員同点の開始時は、席順で1位でもリードがないので先手を取る方針にする', () => {
    assert.equal(plan([25000, 25000, 25000, 25000], 0).title, '先手を取る');
});

test('後半のラスで上と8000点以上離れていれば、打点を作る方針になる', () => {
    assert.equal(plan([10000, 40000, 30000, 20000], 5).stance, 'value');
});

test('オーラスはトップなら逃げ切り、それ以外は条件を作る方針になる', () => {
    assert.equal(plan([31000, 30000, 20000, 19000], 7).stance, 'defend');
    assert.equal(plan([29000, 30000, 21000, 20000], 7).stance, 'condition');
});

test('親の局は、親の得を方針に添える', () => {
    assert.ok(plan([25000, 25000, 25000, 25000], 0, { dealer: 0 }).rules.some((r) => r.includes('親')));
    assert.ok(!plan([25000, 25000, 25000, 25000], 1).rules.some((r) => r.includes('親')));
});

test('逃げ切りの局でリードを超える放銃をしたときだけ、方針に反したと伝える', () => {
    const defend = { stance: 'defend', lead: 8000 };
    const end = { type: 'win', winner: 2, from: 0 };
    assert.match(planCheck(defend, { me: 0, end, dealIn: { points: 12000, shanten: 2, mine: false }, after: [26000, 30000, 32000, 12000] }), /トップが入れ替わり/);
    assert.match(planCheck(defend, { me: 0, end, dealIn: { points: 3900, shanten: 2, mine: false }, after: [34100, 30000, 23900, 12000] }), /守れています/);
    assert.equal(planCheck({ stance: 'speed', lead: 0 }, { me: 0, end, dealIn: { points: 12000, shanten: 2, mine: false }, after: [26000, 30000, 32000, 12000] }), null);
});

test('リードより小さい放銃でも、2位への直撃で逆転されたらトップを失ったと伝える', () => {
    const end = { type: 'win', winner: 1, from: 0 };
    assert.match(planCheck({ stance: 'defend', lead: 8000 }, { me: 0, end, dealIn: { points: 5200, shanten: 2, mine: false }, after: [28800, 31200, 20000, 20000] }), /トップが入れ替わり/);
});

test('逃げ切りの局で自分がアガれば、理想の終わらせ方としてほめる', () => {
    assert.match(planCheck({ stance: 'defend', lead: 8000 }, { me: 0, end: { type: 'win', winner: 0, from: null }, dealIn: null, after: [40000, 30000, 20000, 10000] }), /理想/);
});

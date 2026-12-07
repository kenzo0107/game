import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    ICE_TYPES,
    advance,
    buildRound,
    gaugeValue,
    hasFallen,
    judge,
    launchSpeed,
    shotScore,
    stopPosition,
} from './logic.js';

const round = { ice: ICE_TYPES[1], length: 30 };

function simulate(slide, dt, brakeAtX = Infinity) {
    let s = slide;
    while (s.v > 0) {
        if (!s.braking && s.x >= brakeAtX) s = { ...s, braking: true };
        s = advance(s, round, dt);
    }
    return s;
}

test('ゲージは 0 と 1 の間を往復する', () => {
    assert.equal(gaugeValue(0, 1), 0);
    assert.equal(gaugeValue(0.5, 1), 0.5);
    assert.equal(gaugeValue(1, 1), 1);
    assert.equal(gaugeValue(1.25, 1), 0.75);
    assert.equal(gaugeValue(2, 1), 0);
});

test('いちばん強く押してブレーキしないと、氷の端を越えて落ちる', () => {
    const end = simulate({ x: 0, v: launchSpeed(round, 1), braking: false }, 1 / 60);
    assert.ok(hasFallen(end, round));
});

test('いちばん弱く押すと、ブレーキしなくても端に届かない', () => {
    const end = simulate({ x: 0, v: launchSpeed(round, 0), braking: false }, 1 / 60);
    assert.ok(!hasFallen(end, round));
});

test('強く押しても、早めにブレーキすれば手前で止まれる', () => {
    const end = simulate({ x: 0, v: launchSpeed(round, 1), braking: false }, 1 / 60, 15);
    assert.ok(end.x < round.length);
});

function simulateBrakeAfter(slide, dt, frames) {
    let s = slide;
    for (let i = 0; i < frames; i++) s = advance(s, round, dt);
    s = { ...s, braking: true };
    while (s.v > 0) s = advance(s, round, dt);
    return s;
}

test('同じ時刻にブレーキすれば、止まる位置はフレームの細かさに左右されない', () => {
    const start = { x: 0, v: launchSpeed(round, 0.8), braking: false };
    const fine = simulateBrakeAfter(start, 1 / 240, 240);
    const coarse = simulateBrakeAfter(start, 1 / 30, 30);
    assert.ok(Math.abs(fine.x - coarse.x) < 1e-9);
});

test('止まる位置の予測は、実際に滑らせた結果と一致する', () => {
    const slide = { x: 5, v: 7, braking: true };
    const end = simulate(slide, 1 / 60);
    assert.ok(Math.abs(stopPosition(slide, round) - end.x) < 1e-9);
});

test('端に近いほど判定が良く、落ちたら 0 点', () => {
    assert.equal(judge(0.02).label, 'かみギリ！！');
    assert.equal(judge(0.2).label, 'ギリギリ！');
    assert.equal(judge(0.5).label, 'おしい！');
    assert.equal(judge(5).label, 'とおい…');
    assert.equal(shotScore(-0.01, 1), 0);
    assert.ok(judge(0.01).precision > judge(0.5).precision);
});

test('強く押したほど、同じ止まり方でも点が高い', () => {
    assert.ok(shotScore(0.1, 1) > shotScore(0.1, 0));
});

test('コースの長さは回を追うごとに伸びる傾向がある', () => {
    const fixed = () => 0.5;
    assert.ok(buildRound(4, fixed).length > buildRound(0, fixed).length);
});

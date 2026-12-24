import { expect, test } from 'vitest';
import { STAGES } from './course';
import { rankSvg } from './rank';

test.each(STAGES.map((stage) => stage.name.split(' ')[0]))('ステージの じゅんばん「%s」を ロゴ文字で 描ける', (rank) => {
    expect(rankSvg(rank).match(/<path /g)).toHaveLength(rank.length * 3);
});

test('ロゴ文字の ない 字は エラーに する', () => {
    expect(() => rankSvg('9')).toThrow('ロゴ文字が ない: 9');
});

test.each(STAGES.map((stage) => stage.name.split(' ').slice(1).join(' ')))('ステージ名「%s」は タイトル用フォントに ある かなだけで できている', (name) => {
    expect(name).toMatch(/^[ぁ-ゖァ-ー ]+$/);
});

test.each([...new Set(STAGES.flatMap((stage) => stage.sections.map((sec) => sec.name)))])('しょうがい名「%s」は タイトル用フォントに ある かなだけで できている', (name) => {
    expect(name).toMatch(/^[ぁ-ゖァ-ー ]+$/);
});

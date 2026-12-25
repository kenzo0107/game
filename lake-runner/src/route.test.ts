import { expect, test } from 'vitest';
import { STAGES } from './course';
import { practiceHash, routeOf } from './route';

test('どの しょうがいの URL からも、おなじ しょうがいの れんしゅうが ひらく', () => {
    const all = STAGES.flatMap(({ sections }, stage) => sections.map((_, index) => ({ stage, index })));
    expect(new Set(all.map(({ stage, index }) => practiceHash(stage, index))).size).toBe(all.length);
    for (const { stage, index } of all) expect(routeOf(practiceHash(stage, index))).toEqual({ to: 'practice', stage, index });
});

test('#debug では しょうがいの いちらんが ひらく', () => {
    expect(routeOf('#debug')).toEqual({ to: 'debug' });
});

test.each(['', '#', '#debug/', '#debug/0-1', '#debug/9-1', '#debug/1-99', '#debug/x', '#other'])('しょうがいを さして いない「%s」では タイトルが ひらく', (hash) => {
    expect(routeOf(hash)).toEqual({ to: 'title' });
});

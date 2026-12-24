import { onTrampoline, promptOf, sectionOf, step } from './logic';
import type { Button, Input, World } from './logic';

const DT = 1 / 60;
const REACTION_TICKS = 12;
const none: Input = { a: false, b: false, pressed: [] };

export function player() {
    const seen: (Button | null)[] = [];
    let cool = 0;
    let lastKey = '';
    return (w: World): Input => {
        const prompt = promptOf(w);
        const sec = sectionOf(w);
        cool -= 1;
        if (!prompt || !sec) return none;
        const { gauge } = prompt;
        if (prompt.button === 'AB') {
            const lean = (sec.kind === 'seesaw' ? w.reach : w.body.tilt) + w.tiltV * 0.25;
            seen.push(lean > 0.08 ? 'A' : lean < -0.08 ? 'B' : null);
            const hold = seen.at(-REACTION_TICKS) ?? null;
            return { a: hold === 'A', b: hold === 'B', pressed: [] };
        }
        if (sec.kind === 'glider' && onTrampoline(w)) return { a: false, b: !gauge || gauge.at < gauge.from + 0.05, pressed: [] };
        if (sec.kind === 'hill' && prompt.button !== 'A' && (w.phase === 'crouch' || (w.phase === 'down' && prompt.button))) return { a: false, b: !gauge || gauge.at < gauge.from + 0.05, pressed: [] };
        if (sec.kind === 'screw' && w.phase === 'hang') return { a: false, b: !gauge || gauge.at < gauge.from + 0.1, pressed: [] };
        if (sec.kind === 'screw' && prompt.mash) return cool <= 0 ? ((cool = 9), { a: false, b: false, pressed: ['A'] }) : none;
        const press = (button: Button, wait: number): Input => {
            cool = wait;
            return { a: false, b: false, pressed: [button] };
        };
        if (sec.kind === 'bones') {
            if (prompt.button !== 'A' || cool > 0) return none;
            const trial = structuredClone({ ...w, random: undefined }) as unknown as World;
            step(trial, { a: false, b: false, pressed: ['A'] }, DT);
            while (trial.phase === 'dash') step(trial, none, DT);
            return trial.phase === 'falling' ? none : press('A', 5);
        }
        if (sec.kind === 'belt') return prompt.button === 'B' ? { a: false, b: true, pressed: [] } : prompt.button && cool <= 0 ? press('A', 9) : none;
        if ((sec.kind === 'tackle' || sec.kind === 'lift') && prompt.mash) return cool <= 0 ? press('A', 9) : none;
        if (sec.kind === 'wall') {
            if (prompt.button === 'B') return cool <= 0 ? press('B', 30) : none;
            return cool <= 0 ? press('A', 8) : none;
        }
        if (sec.kind === 'steps') return w.phase === 'stand' && w.pt >= 0.05 && prompt.button && cool <= 0 ? press(prompt.button as Button, 20) : none;
        if (sec.kind === 'diamond' && prompt.mash) return cool <= 0 ? press('A', 8) : none;
        if (sec.kind === 'diamond' && w.hops && w.phase === 'stand' && gauge && prompt.button !== 'A') return { a: false, b: gauge.at < gauge.from + 0.2, pressed: [] };
        if (sec.kind === 'ladder' && w.phase === 'hang' && w.n < sec.n) return { a: false, b: !!prompt.button, pressed: gauge && gauge.at > gauge.from + 0.05 ? ['A'] : [] };
        const key = `${w.phase}${w.n}`;
        if (key !== lastKey) cool = ['climb', 'swim'].includes(sec.kind) && prompt.mash ? 9 : REACTION_TICKS;
        lastKey = key;
        if (!prompt.button || cool > 0) return none;
        return press(prompt.button as Button, sec.kind === 'swing' ? 40 : 20);
    };
}

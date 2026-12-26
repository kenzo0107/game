import { hoppable, GLIDE, SPIDER, nextHand, onTrampoline, promptOf, sectionOf } from './logic';
import type { Button, Input, World } from './logic';

const REACTION_TICKS = 12;
const none: Input = { a: false, b: false, pressed: [] };

export function player() {
    const seen: (Button | null)[] = [];
    let cool = 0;
    let lastKey = '';
    let turn: Button = 'A';
    return (w: World): Input => {
        const prompt = promptOf(w);
        const sec = sectionOf(w);
        cool -= 1;
        if (!prompt || !sec) return none;
        const { gauge } = prompt;
        if (sec.kind === 'glider' && onTrampoline(w)) return { a: false, b: !gauge || gauge.at < gauge.from + 0.05, pressed: [] };
        if (sec.kind === 'glider' && w.arc?.then === 'hang') {
            const a = w.arc.t > GLIDE.right[0] + 0.1;
            const b = w.arc.t > GLIDE.left[0] + 0.1;
            return { a, b, pressed: (a && prompt.button === 'A') || (b && prompt.button === 'B') ? [prompt.button as Button] : [] };
        }
        if (sec.kind === 'glider' && w.phase === 'hang') return { a: true, b: true, pressed: [], flicked: gauge && gauge.at > gauge.from + 0.05 ? ['A', 'B'] : [] };
        if (sec.kind === 'spider' && w.phase === 'hop') {
            const push = w.pt >= SPIDER.hop.apex;
            return { a: push, b: push, pressed: push ? ['A', 'B'] : [] };
        }
        if (sec.kind === 'spider' && prompt.flick) return { a: true, b: true, pressed: [], flicked: ['A', 'B'] };
        if (sec.kind === 'spider') {
            const lifting = w.phase === 'hang' && w.n < sec.n && (w.charge > 0 ? w.charge < SPIDER.from + 0.1 : w.pt > SPIDER.settled + 0.1);
            const next = nextHand(w);
            return { a: !lifting || next !== 'A', b: !lifting || next !== 'B', pressed: [] };
        }
        const press = (button: Button, wait: number): Input => {
            cool = wait;
            return { a: false, b: false, pressed: [button] };
        };
        if (sec.kind === 'hoist' || sec.kind === 'lift') {
            if (prompt.flick) return { a: false, b: true, pressed: [], flicked: ['B'] };
            if (!prompt.mash || cool > 0) return none;
            if (prompt.button === 'AB') turn = turn === 'A' ? 'B' : 'A';
            else turn = prompt.button as Button;
            return press(turn, w.phase === 'pass' ? 6 : 9);
        }
        if (sec.kind === 'seesaw' && prompt.flick) return { a: false, b: true, pressed: [], flicked: ['B'] };
        if (prompt.button === 'AB') {
            const lean = (sec.kind === 'seesaw' ? w.reach : w.body.tilt) + w.tiltV * 0.25;
            seen.push(lean > 0.08 ? 'A' : lean < -0.08 ? 'B' : null);
            const hold = seen.at(-REACTION_TICKS) ?? null;
            return { a: hold === 'A', b: hold === 'B', pressed: [] };
        }
        if (sec.kind === 'hill' && prompt.button !== 'A' && (w.phase === 'crouch' || (w.phase === 'down' && prompt.button))) return { a: false, b: !gauge || gauge.at < gauge.from + 0.05, pressed: [] };
        if (sec.kind === 'screw' && w.phase === 'hang') return { a: false, b: !gauge || gauge.at < gauge.from + 0.1, pressed: [] };
        if (sec.kind === 'screw' && prompt.mash) return cool <= 0 ? ((cool = 9), { a: false, b: false, pressed: [prompt.button as Button] }) : none;
        if (sec.kind === 'belt') return prompt.button === 'B' ? { a: false, b: true, pressed: [] } : prompt.button && cool <= 0 ? press('A', 9) : none;
        if (sec.kind === 'wall') {
            if (prompt.button === 'B') return cool <= 0 ? press('B', 30) : none;
            return cool <= 0 ? press('A', 8) : none;
        }
        if (sec.kind === 'steps') return w.phase === 'stand' && w.pt >= 0.05 && prompt.button && cool <= 0 ? press(prompt.button as Button, 20) : none;
        if (sec.kind === 'diamond' && w.phase === 'stand') return hoppable(w, sec) ? press('B', 8) : none;
        if (sec.kind === 'diamond' && w.phase === 'aim') return { a: false, b: !gauge || gauge.at < (gauge.from + gauge.to) / 2, pressed: [] };
        if (sec.kind === 'diamond' && w.phase !== 'over' && prompt.button === 'B' && w.n === 1) return { a: false, b: true, pressed: ['B'] };
        if (sec.kind === 'diamond' && (prompt.mash || w.phase === 'over')) return prompt.button && cool <= 0 ? press(prompt.button as Button, 8) : none;
        if (sec.kind === 'ladder' && w.phase === 'hang') {
            const down = w.n > sec.n;
            return { a: down && !!prompt.button, b: !down && !!prompt.button, pressed: gauge && gauge.at > gauge.from + 0.05 ? [down ? 'B' : 'A'] : [] };
        }
        const key = `${w.phase}${w.n}`;
        if (key !== lastKey) cool = ['climb', 'swim'].includes(sec.kind) && prompt.mash ? 9 : REACTION_TICKS;
        lastKey = key;
        if (!prompt.button || cool > 0) return none;
        return press(prompt.button as Button, sec.kind === 'swing' ? 40 : 20);
    };
}

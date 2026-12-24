export interface Touch { x: number; y: number; at: number }

/** はやく 上へ はらう うごき。ms の あいだに rise（px）上がれば フリックと みなす */
const FLICK = { rise: 30, ms: 150 };

/** 指の あとを 足して いき、上へ はらった しゅんかんに true を かえす */
export function createFlick(start: Touch) {
    let trail = [start];
    return (to: Touch) => {
        const recent = trail.filter(({ at }) => to.at - at <= FLICK.ms);
        // 止まった 指からは move が とどかない。古い 点を すてるだけだと、はらい始めの 位置まで きえる
        trail = [...(recent.length ? recent : [{ ...trail[trail.length - 1], at: to.at }]), to];
        const flicked = trail.some(({ x, y }) => y - to.y >= FLICK.rise && y - to.y > Math.abs(to.x - x));
        if (flicked) trail = [to];
        return flicked;
    };
}

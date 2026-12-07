export const SHOTS_PER_GAME = 5;
export const BRAKE_DECEL = 6;
export const OVERSHOOT_RATIO = 1.6;
export const GAUGE_PERIOD_BASE = 1.6;

export const ICE_TYPES = [
    { name: 'つるつる', friction: 0.8 },
    { name: 'ふつう', friction: 1.2 },
    { name: 'ざらざら', friction: 1.6 },
];

export function gaugeValue(elapsed, period) {
    const phase = (elapsed / period) % 2;
    return phase < 1 ? phase : 2 - phase;
}

export function gaugePeriod(shotIndex) {
    return GAUGE_PERIOD_BASE - shotIndex * 0.15;
}

export function buildRound(shotIndex, random = Math.random) {
    const ice = ICE_TYPES[Math.floor(random() * ICE_TYPES.length)];
    const length = Math.round(22 + random() * 14 + shotIndex * 2);
    return { ice, length };
}

export function maxSpeed(round) {
    return Math.sqrt(2 * round.ice.friction * round.length * OVERSHOOT_RATIO);
}

export function launchSpeed(round, power) {
    return maxSpeed(round) * (0.5 + 0.5 * power);
}

export function decel(round, braking) {
    return round.ice.friction + (braking ? BRAKE_DECEL : 0);
}

export function advance(slide, round, dt) {
    if (slide.v <= 0) return slide;
    const a = decel(round, slide.braking);
    const t = Math.min(dt, slide.v / a);
    return {
        ...slide,
        x: slide.x + slide.v * t - 0.5 * a * t * t,
        v: t < dt ? 0 : slide.v - a * t,
    };
}

export function stopPosition(slide, round) {
    return slide.x + (slide.v * slide.v) / (2 * decel(round, slide.braking));
}

export function hasFallen(slide, round) {
    return slide.x > round.length;
}

export function speedBonus(power) {
    return 1 + power;
}

export function judge(remaining) {
    if (remaining < 0) return { label: 'おちた…', precision: 0 };
    const cm = remaining * 100;
    const precision = Math.max(0, Math.round(100 - cm / 3));
    if (cm < 5) return { label: 'かみギリ！！', precision };
    if (cm < 30) return { label: 'ギリギリ！', precision };
    if (cm < 100) return { label: 'おしい！', precision };
    if (precision > 0) return { label: 'もうすこし', precision };
    return { label: 'とおい…', precision };
}

export function shotScore(remaining, power) {
    return Math.round(judge(remaining).precision * speedBonus(power));
}

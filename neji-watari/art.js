import { BODY, GRIP_MAX, VIEW_H, VIEW_W, floorAt, isFloor, tip } from './logic.js';

const TAU = Math.PI * 2;
const INK = '#2b1d3a';
const WALLS = [['#26305c', '#4a4f86'], ['#1f4a52', '#3d7774'], ['#4a2a55', '#7d4a78'], ['#223a66', '#41679a'], ['#1b1a3f', '#54407f']];
const PADS = ['#ff8fa3', '#ffd166', '#7bdff2', '#b5e48c', '#cdb4f6'];
const BLOCKS = ['#e76f51', '#e9b44c', '#4fa3a5', '#7a8fd6'];

function box(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
}

function disc(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
}

function line(ctx, points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
}

function cog(ctx, x, y, r, angle, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    for (let i = 0; i < 12; i++) {
        ctx.rotate(TAU / 12);
        ctx.fillRect(-r * 0.12, -r * 1.14, r * 0.24, r * 0.3);
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.arc(0, 0, r * 0.62, 0, TAU, true);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
        ctx.rotate(TAU / 4);
        ctx.fillRect(-r * 0.08, 0, r * 0.16, r * 0.7);
    }
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
}

export function drawRobot(ctx, x, y, { face = 1, walk = 0, hanging = false, air = false, wind = 0, dizzy = false, scale = 1 } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face * scale, scale);
    if (dizzy) ctx.rotate(-0.35);
    const stride = air || hanging ? 3 : Math.sin(walk) * 5;
    line(ctx, [[-4, -8], [-4 - stride, -1]], INK, 4);
    line(ctx, [[4, -8], [4 + stride, -1]], INK, 4);

    line(ctx, [[-9, -13], [-14, -13]], '#c9a227', 3);
    const flap = Math.abs(Math.cos(wind)) * 5 + 1;
    ctx.fillStyle = '#ffd84a';
    ctx.beginPath();
    ctx.ellipse(-15, -13 - flap, 2.6, flap, 0, 0, TAU);
    ctx.ellipse(-15, -13 + flap, 2.6, flap, 0, 0, TAU);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-7, -26);
    ctx.lineTo(7, -26);
    ctx.lineTo(10, -7);
    ctx.lineTo(-10, -7);
    ctx.closePath();
    ctx.fillStyle = '#ff9f45';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#c8552b';
    ctx.fillRect(-8.5, -12, 17, 3);
    box(ctx, -9, -29, 18, 4, 2, '#dfe6f5');
    disc(ctx, 3, -18.5, 5, '#e9fbff');
    if (dizzy) line(ctx, [[0.5, -18.5], [5.5, -18.5]], INK, 1.8);
    else {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(4.5, -18.5, 2.2, 0, TAU);
        ctx.fill();
    }
    if (hanging) {
        line(ctx, [[-8, -17], [-4, -30]], '#8fa3c7', 3);
        line(ctx, [[9, -16], [4, -30]], '#8fa3c7', 3);
    } else line(ctx, [[-4, -13], air ? [-12, -22] : [-5 - stride * 0.6, -6]], '#8fa3c7', 3);
    ctx.restore();
}

function drawBackdrop(ctx, world, cam) {
    const [wall, shelf] = WALLS[world.stage % WALLS.length];
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const far = -(cam * 0.25) % 180;
    for (let i = -1; i < 4; i++) {
        const x = far + i * 180;
        ctx.fillStyle = 'rgba(255,240,180,.13)';
        ctx.fillRect(x + 30, 26, 60, 74);
        ctx.fillStyle = wall;
        ctx.fillRect(x + 58, 26, 4, 74);
        ctx.fillRect(x + 30, 60, 60, 4);
        cog(ctx, x + 138, 74, 26, (cam * 0.004 + i) * (i % 2 ? 1 : -1), 'rgba(255,255,255,.06)');
    }
    const near = -(cam * 0.5) % 240;
    for (let i = -1; i < 3; i++) {
        const x = near + i * 240;
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = shelf;
        ctx.fillRect(x + 10, 170, 200, 8);
        ctx.fillRect(x + 30, 138, 24, 32);
        ctx.fillRect(x + 62, 150, 34, 20);
        ctx.beginPath();
        ctx.arc(x + 130, 155, 15, 0, TAU);
        ctx.fill();
        ctx.fillRect(x + 164, 130, 18, 40);
        ctx.globalAlpha = 1;
    }
}

function drawPompoms(ctx, cam, time) {
    const first = Math.floor(cam / 22) - 1;
    for (let i = first; i < first + 20; i++) {
        const color = PADS[((i * 7) % PADS.length + PADS.length) % PADS.length];
        disc(ctx, i * 22, VIEW_H - 6 + Math.sin(time * 1.5 + i) * 2 + (i % 2) * 5, 15, color);
    }
}

function drawFloor(ctx, part, index, time) {
    if (part.gone > 0) return;
    const { x, y } = floorAt(part, time);
    const { w } = part;
    if (part.kind === 'block') {
        for (let top = y, row = 0; top < VIEW_H; top += 26, row++) {
            box(ctx, x, top, w, 26, 4, BLOCKS[(index + row) % BLOCKS.length]);
            ctx.fillStyle = 'rgba(255,255,255,.25)';
            ctx.fillRect(x + 4, top + 4, w - 8, 3);
        }
    } else if (part.kind === 'belt') {
        box(ctx, x, y, w, 14, 7, '#4b4763');
        ctx.fillStyle = '#ffd84a';
        const shift = (((time * part.push) % 22) + 22) % 22;
        const tilt = Math.sign(part.push) * 5;
        for (let a = x + 6 + shift; a < x + w - 8; a += 22) {
            ctx.beginPath();
            ctx.moveTo(a, y + 3);
            ctx.lineTo(a + tilt, y + 7);
            ctx.lineTo(a, y + 11);
            ctx.lineTo(a + 3, y + 7);
            ctx.fill();
        }
    } else if (part.kind === 'crumble') {
        const jitter = part.fuse > 0 ? Math.sin(time * 70) * 1.6 : 0;
        box(ctx, x + jitter, y, w, 10, 2, '#d8a76a');
        line(ctx, [[x + w * 0.4 + jitter, y + 1], [x + w * 0.5 + jitter, y + 5], [x + w * 0.45 + jitter, y + 9]], '#7b5230', 1.5);
    } else if (part.kind === 'spring') {
        const press = time - (part.hit ?? -9) < 0.15 ? 0 : 6;
        line(ctx, Array.from({ length: 9 }, (_, i) => [x + (i % 2 ? w - 8 : 8), y + press + 5 + i * 7]), '#dfe6f5', 3);
        box(ctx, x, y + press - 6, w, 9, 4, '#ff5d8f');
    } else box(ctx, x, y, w, 11, 5, part.kind === 'orbit' ? '#ffcf5c' : '#8ecae6');
}

function drawPart(ctx, part, time) {
    if (part.kind === 'swing' || part.kind === 'hammer') {
        const at = tip(part, time);
        line(ctx, [[part.x, 0], [part.x, part.y]], INK, 5);
        line(ctx, [[part.x, part.y], [at.x, at.y]], '#e8dcc0', 3);
        disc(ctx, part.x, part.y, 6, '#c9a227');
        if (part.kind === 'swing') {
            ctx.beginPath();
            ctx.arc(at.x, at.y, 9, 0, TAU);
            ctx.lineWidth = 7;
            ctx.strokeStyle = INK;
            ctx.stroke();
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#7bdff2';
            ctx.stroke();
        } else {
            ctx.save();
            ctx.translate(at.x, at.y);
            ctx.rotate(Math.atan2(part.x - at.x, at.y - part.y));
            box(ctx, -17, -11, 34, 22, 5, '#b5533c');
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(-11, -10, 4, 20);
            ctx.fillRect(7, -10, 4, 20);
            ctx.restore();
        }
    } else if (part.kind === 'rail') {
        for (const x of [part.x, part.x + part.w]) line(ctx, [[x, 0], [x, part.y - 6]], INK, 3);
        box(ctx, part.x - 6, part.y - 10, part.w + 12, 9, 4, '#e63956');
        ctx.fillStyle = '#eef2ff';
        ctx.fillRect(part.x - 4, part.y - 9, 14, 7);
        ctx.fillRect(part.x + part.w - 10, part.y - 9, 14, 7);
    } else if (part.kind === 'bolt' && !part.taken) {
        const squash = Math.abs(Math.cos(time * 3 + part.x));
        ctx.save();
        ctx.translate(part.x, part.y);
        ctx.scale(Math.max(0.2, squash), 1);
        disc(ctx, 0, 0, 7, '#ffd84a');
        disc(ctx, 0, 0, 2.5, '#a8760c');
        ctx.restore();
    } else if (part.kind === 'key' && !part.taken) {
        const y = part.y + Math.sin(time * 4) * 3;
        disc(ctx, part.x - 6, y - 6, 6, '#ff9de2');
        disc(ctx, part.x + 6, y - 6, 6, '#ff9de2');
        box(ctx, part.x - 2.5, y - 2, 5, 14, 2, '#ff9de2');
    } else if (part.kind === 'flag') {
        line(ctx, [[part.x, part.y], [part.x, part.y - 34]], '#f4f1de', 3);
        disc(ctx, part.x, part.y - 38, 7, part.taken ? '#ffe14a' : '#6b6880');
        if (part.taken) {
            ctx.fillStyle = 'rgba(255,225,74,.25)';
            ctx.beginPath();
            ctx.arc(part.x, part.y - 38, 17 + Math.sin(time * 5) * 2, 0, TAU);
            ctx.fill();
        }
    } else if (part.kind === 'goal') {
        const sway = part.taken ? Math.sin(time * 22) * 0.4 : 0;
        line(ctx, [[part.x - 20, part.y], [part.x - 20, part.y - 62], [part.x + 20, part.y - 62], [part.x + 20, part.y]], '#f4f1de', 5);
        ctx.save();
        ctx.translate(part.x, part.y - 60);
        ctx.rotate(sway);
        disc(ctx, 0, 23, 4, '#a8760c');
        ctx.beginPath();
        ctx.moveTo(-14, 21);
        ctx.quadraticCurveTo(-9, 16, -9, 8);
        ctx.arc(0, 8, 9, Math.PI, 0);
        ctx.quadraticCurveTo(9, 16, 14, 21);
        ctx.closePath();
        ctx.fillStyle = '#ffd84a';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.restore();
    }
}

function drawGauges(ctx, world, time) {
    const left = world.time / world.timeMax;
    const hurry = world.time < 8;
    box(ctx, 8, 8, 150, 20, 10, 'rgba(20,16,44,.85)');
    if (left > 0) {
        ctx.fillStyle = hurry && Math.sin(time * 14) > 0 ? '#ffffff' : hurry ? '#ff5d5d' : '#5ee0a0';
        ctx.beginPath();
        ctx.roundRect(11, 11, Math.max(6, 144 * left), 14, 7);
        ctx.fill();
    }
    ctx.font = '900 12px system-ui';
    ctx.textAlign = 'left';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#fffdf5';
    const text = `ぜんまい ${Math.ceil(world.time)}`;
    ctx.strokeText(text, 18, 22.5);
    ctx.fillText(text, 18, 22.5);
}

export const cameraOf = (world) => {
    const end = Math.max(...world.parts.filter((p) => p.kind === 'block').map((p) => p.x + p.w));
    return Math.max(0, Math.min(end - VIEW_W, world.player.x - VIEW_W * 0.38));
};

export function draw(ctx, world, clock) {
    const cam = cameraOf(world);
    const time = world.t;
    const p = world.player;
    drawBackdrop(ctx, world, cam);
    ctx.save();
    ctx.translate(-cam, 0);
    const near = (part) => {
        const x = part.cx ?? part.x;
        return x + (part.w ?? 0) > cam - 140 && x < cam + VIEW_W + 140;
    };
    for (const part of world.parts) if (part.kind === 'gear' && near(part)) cog(ctx, part.x, part.y, part.r * 0.78, (time / part.period) * TAU, '#a77f3a');
    world.parts.forEach((part, i) => { if (isFloor(part) && near(part)) drawFloor(ctx, part, i, time); });
    for (const part of world.parts) if (!isFloor(part) && near(part)) drawPart(ctx, part, time);
    if (p.y < VIEW_H + 20) {
        drawRobot(ctx, p.x, p.y, {
            face: p.face,
            walk: Math.abs(p.vx) > 10 ? clock * 18 : 0,
            hanging: Boolean(p.hang),
            air: !p.on && !p.hang,
            wind: clock * (2 + 10 * (world.time / world.timeMax)),
            dizzy: p.stun > 0 || world.status === 'down',
        });
    }
    if (p.hang?.kind === 'rail' || p.grip < GRIP_MAX) {
        box(ctx, p.x - 18, p.y - BODY.h - 26, 36, 8, 4, 'rgba(20,16,44,.85)');
        ctx.fillStyle = p.grip < 1 ? '#ff5d5d' : '#ffd84a';
        ctx.fillRect(p.x - 16, p.y - BODY.h - 24, 32 * Math.max(0, p.grip / GRIP_MAX), 4);
    }
    drawPompoms(ctx, cam, time);
    ctx.restore();
    drawGauges(ctx, world, clock);
}

export function drawHero(ctx) {
    cog(ctx, 60, 52, 32, 0.2, '#a77f3a');
    cog(ctx, 236, 46, 26, 0.5, '#ffcf5c');
    box(ctx, 98, 82, 92, 12, 5, '#8ecae6');
    drawRobot(ctx, 146, 82, { scale: 2.3, walk: 0.9, wind: 0.4 });
}

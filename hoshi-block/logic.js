export const WIDTH = 240;
export const HEIGHT = 340;
export const COLS = 10;
export const BRICK_W = WIDTH / COLS;
export const BRICK_H = 12;
export const TOP = 36;
export const PADDLE_Y = 312;
export const BALL_R = 4;
const PADDLE_W = 46;
const WIDE_W = 74;
const KEY_SPEED = 230;
const BASE_SPEED = 165;
const MAX_SPEED = 290;
const MAX_ANGLE = Math.PI / 3;
const ITEM_RATE = 0.16;
const ITEM_SPEED = 75;
const ITEMS = ['wide', 'multi', 'slow', 'life'];
const ITEM_WEIGHTS = [0.38, 0.72, 0.96, 1];
const MAX_BALLS = 6;
const CLEAR_SEC = 1.6;
const DOWN_SEC = 1;

const SPECIAL = { H: 'hard', X: 'steel' };

export const STAGES = [
    ['1111111111', '2222222222', '3333333333', '4444444444', '5555555555'],
    ['....11....', '...1221...', '..123321..', '.12344321.', '1234HH4321', '.12344321.', '..123321..'],
    ['11......11', '1221..1221', '1233223321', '.23H44H32.', '..344443..', '...3443...', '....33....'],
    ['1.2.3.4.5.', '.1.2.3.4.5', '1.2.3.4.5.', '.1.2.3.4.5', 'HHHH..HHHH', '5.4.3.2.1.', '.5.4.3.2.1'],
    ['3333333333', '3H......H3', '3.555555.3', '3.5HHHH5.3', '3.555555.3', '3H......H3', '3333..3333'],
    ['..5....5..', '...5..5...', '..222222..', '.22H22H22.', '2222222222', '2.222222.2', '2.2....2.2', '...22.22..'],
    ['1122334455', 'X...HH...X', '5544332211', '..X....X..', '1122334455', 'H.H.HH.H.H'],
    ['HHHHHHHHHH', '4444444444', 'X.33..33.X', '2222222222', '.X.1111.X.', '1111..1111'],
];

const parse = (rows) =>
    rows.flatMap((row, r) =>
        [...row].flatMap((code, c) => {
            if (code === '.') return [];
            const kind = SPECIAL[code] ?? 'plain';
            return [{ x: c * BRICK_W, y: TOP + r * BRICK_H, kind, hp: kind === 'hard' ? 2 : 1, color: kind === 'plain' ? Number(code) : 0 }];
        }),
    );

const baseSpeed = (world) => Math.min(BASE_SPEED + world.stage * 8, 230);

function serve(world) {
    world.paddle = { x: world.paddle?.x ?? WIDTH / 2, w: PADDLE_W, wide: 0 };
    world.balls = [{ x: world.paddle.x, y: PADDLE_Y - BALL_R, vx: 0, vy: 0, stuck: true }];
    world.items = [];
    world.combo = 0;
}

export function loadStage(world, stage) {
    Object.assign(world, { stage, bricks: parse(STAGES[stage % STAGES.length]), status: 'play', timer: 0 });
    serve(world);
    return world;
}

export const createWorld = (random = Math.random) => loadStage({ score: 0, lives: 3, random }, 0);

function setSpeed(ball, speed) {
    const now = Math.hypot(ball.vx, ball.vy);
    ball.vx *= speed / now;
    ball.vy *= speed / now;
    // 真横に近い角度のままだと、壁の間を往復し続けて落ちてこなくなる
    const minVy = speed * 0.25;
    if (Math.abs(ball.vy) < minVy) {
        ball.vy = Math.sign(ball.vy || -1) * minVy;
        ball.vx = Math.sign(ball.vx) * Math.sqrt(speed ** 2 - minVy ** 2);
    }
}

function launch(world, ball) {
    const angle = (world.random() - 0.5) * 0.8;
    const speed = baseSpeed(world);
    Object.assign(ball, { stuck: false, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed });
}

function hitBrick(world, brick, events) {
    const center = { x: brick.x + BRICK_W / 2, y: brick.y + BRICK_H / 2 };
    if (brick.kind === 'steel') return events.push({ type: 'clink', ...center });
    brick.hp -= 1;
    if (brick.hp > 0) return events.push({ type: 'clink', ...center });
    world.bricks.splice(world.bricks.indexOf(brick), 1);
    world.combo += 1;
    const score = (brick.kind === 'hard' ? 30 : 10) * Math.min(1 + Math.floor(world.combo / 5), 5);
    world.score += score;
    events.push({ type: 'break', ...center, color: brick.color, score, combo: world.combo });
    if (world.random() < ITEM_RATE) {
        const roll = world.random();
        world.items.push({ ...center, kind: ITEMS[ITEM_WEIGHTS.findIndex((w) => roll < w)] });
    }
}

function collide(world, ball, axis, events) {
    const hit = world.bricks.find(
        (b) => ball.x + BALL_R > b.x && ball.x - BALL_R < b.x + BRICK_W && ball.y + BALL_R > b.y && ball.y - BALL_R < b.y + BRICK_H,
    );
    if (!hit) return;
    if (axis === 'x') {
        ball.x = ball.vx > 0 ? hit.x - BALL_R : hit.x + BRICK_W + BALL_R;
        ball.vx *= -1;
    } else {
        ball.y = ball.vy > 0 ? hit.y - BALL_R : hit.y + BRICK_H + BALL_R;
        ball.vy *= -1;
    }
    hitBrick(world, hit, events);
}

function moveBall(world, ball, dt, events) {
    // 1 回で進めると、速い球がブロックの厚みを飛び越える
    const parts = Math.ceil((Math.hypot(ball.vx, ball.vy) * dt) / (BALL_R * 0.8));
    for (let i = 0; i < parts; i++) {
        ball.x += (ball.vx * dt) / parts;
        if (ball.x < BALL_R || ball.x > WIDTH - BALL_R) {
            ball.x = Math.max(BALL_R, Math.min(WIDTH - BALL_R, ball.x));
            ball.vx *= -1;
            events.push({ type: 'wall' });
        }
        collide(world, ball, 'x', events);
        ball.y += (ball.vy * dt) / parts;
        if (ball.y < BALL_R) {
            ball.y = BALL_R;
            ball.vy = Math.abs(ball.vy);
            events.push({ type: 'wall' });
        }
        collide(world, ball, 'y', events);
        const { paddle } = world;
        if (ball.vy > 0 && ball.y + BALL_R >= PADDLE_Y && ball.y < PADDLE_Y + 8 && Math.abs(ball.x - paddle.x) < paddle.w / 2 + BALL_R) {
            const angle = Math.max(-1, Math.min(1, (ball.x - paddle.x) / (paddle.w / 2))) * MAX_ANGLE;
            const speed = Math.min(Math.hypot(ball.vx, ball.vy) * 1.02, MAX_SPEED);
            ball.y = PADDLE_Y - BALL_R;
            ball.vx = Math.sin(angle) * speed;
            ball.vy = -Math.cos(angle) * speed;
            world.combo = 0;
            events.push({ type: 'paddle' });
        }
        setSpeed(ball, Math.hypot(ball.vx, ball.vy));
    }
}

function takeItem(world, item, events) {
    const { paddle } = world;
    if (item.kind === 'wide') paddle.wide = 14;
    if (item.kind === 'life') world.lives = Math.min(world.lives + 1, 5);
    if (item.kind === 'slow') for (const ball of world.balls) if (!ball.stuck) setSpeed(ball, baseSpeed(world) * 0.8);
    if (item.kind === 'multi') {
        const flying = world.balls.filter((b) => !b.stuck);
        for (const ball of flying) {
            for (const turn of [-0.4, 0.4]) {
                if (world.balls.length >= MAX_BALLS) break;
                const twin = { ...ball, vx: ball.vx * Math.cos(turn) - ball.vy * Math.sin(turn), vy: ball.vx * Math.sin(turn) + ball.vy * Math.cos(turn) };
                world.balls.push(twin);
            }
        }
    }
    world.score += 50;
    events.push({ type: 'item', kind: item.kind, x: item.x, y: PADDLE_Y - 10 });
}

export function step(world, input, dt) {
    const events = [];
    if (world.status !== 'play') {
        world.timer -= dt;
        if (world.timer > 0) return events;
        if (world.status === 'clear') {
            loadStage(world, world.stage + 1);
            events.push({ type: 'stage' });
        } else if (world.lives <= 0) world.status = 'over';
        else {
            serve(world);
            world.status = 'play';
        }
        return events;
    }
    const { paddle } = world;
    paddle.wide = Math.max(0, paddle.wide - dt);
    paddle.w = paddle.wide > 0 ? WIDE_W : PADDLE_W;
    if (input.dir === 'left' || input.dir === 'right') paddle.x += (input.dir === 'left' ? -1 : 1) * KEY_SPEED * dt;
    else if (input.pointerX !== null && input.pointerX !== world.pointerX) paddle.x = input.pointerX;
    world.pointerX = input.pointerX;
    paddle.x = Math.max(paddle.w / 2, Math.min(WIDTH - paddle.w / 2, paddle.x));

    for (const ball of world.balls) {
        if (!ball.stuck) moveBall(world, ball, dt, events);
        else {
            ball.x = paddle.x;
            if (input.pressed) {
                launch(world, ball);
                events.push({ type: 'launch' });
            }
        }
    }
    world.balls = world.balls.filter((ball) => ball.y < HEIGHT + BALL_R);
    for (const item of world.items) {
        item.y += ITEM_SPEED * dt;
        if (Math.abs(item.y - PADDLE_Y) < 9 && Math.abs(item.x - paddle.x) < paddle.w / 2 + 7) {
            item.taken = true;
            takeItem(world, item, events);
        }
    }
    world.items = world.items.filter((item) => !item.taken && item.y < HEIGHT);

    if (!world.bricks.some((b) => b.kind !== 'steel')) {
        world.score += 500;
        world.status = 'clear';
        world.timer = CLEAR_SEC;
        events.push({ type: 'clear' });
    } else if (!world.balls.length) {
        world.lives -= 1;
        world.status = 'down';
        world.timer = DOWN_SEC;
        events.push({ type: 'die', x: paddle.x, y: PADDLE_Y });
    }
    return events;
}

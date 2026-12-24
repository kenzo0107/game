import * as THREE from 'three';
import { canvasTexture } from './scenery';

/** ストレッチ 1しゅるいの 長さ（秒） */
export const MOVE_SEC = 2.8;
export const SLAPS = [0.45, 0.85];
export const SHOUT_AT = 1.6;
export const PSYCH_SEC = 3.2;
const SCREEN = { w: 6.4, h: 3.6, bottom: 0.55, z: -2.9 };

const smooth = (k: number) => THREE.MathUtils.smoothstep(k, 0, 1);

/** はじまりと おわりは どの 重みも 0 で、ふつうの 立ち姿に もどる */
export function stretchAt(t: number) {
    const move = Math.floor(t / MOVE_SEC) % 4;
    const k = (t % MOVE_SEC) / MOVE_SEC;
    const weight = smooth(k / 0.2) * smooth((1 - k) / 0.2);
    return {
        overhead: move === 0 ? weight : 0,
        lean: move === 0 ? Math.sin(k * Math.PI * 2) * 0.42 * weight : 0,
        cross: move === 1 || move === 2 ? weight : 0,
        side: move === 1 ? 1 : -1,
        squat: move === 3 ? weight : 0,
        dip: move === 3 ? (0.2 + 0.2 * Math.sin((k * 3 - 0.25) * Math.PI * 2)) * weight : 0,
    };
}

export function psychAt(t: number) {
    const near = Math.max(...SLAPS.map((at) => 1 - Math.min(1, Math.abs(t - at) / 0.2)));
    const load = smooth((t - 1) / 0.35);
    const burst = smooth((t - SHOUT_AT + 0.08) / 0.14);
    const jump = THREE.MathUtils.clamp((t - SHOUT_AT) / 0.36, 0, 1);
    return {
        slap: smooth(t / 0.25) * (1 - load),
        apart: 0.2 * (1 - smooth(near)),
        load,
        burst,
        dip: 0.24 * load * (1 - burst) - 0.16 * Math.sin(jump * Math.PI),
    };
}

/** ストレッチを min 秒より 長く 見せ、きりの よい ところで おわる 時刻 */
export const stretchEnd = (t: number, min: number) => Math.ceil((t + min) / MOVE_SEC) * MOVE_SEC;

/** 後ろの けしきを そのまま 写すと、モニターが ガラスごしの 窓に 見える */
const backdrop = () => canvasTexture(512, (ctx, size) => {
    const glow = ctx.createRadialGradient(size * 0.64, size * 0.45, 0, size * 0.64, size * 0.45, size * 0.75);
    glow.addColorStop(0, '#ff5a2e');
    glow.addColorStop(0.45, '#b3101f');
    glow.addColorStop(1, '#2a0610');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255,201,60,.16)';
    for (let x = -size; x < size; x += 74) {
        ctx.beginPath();
        ctx.moveTo(x, size);
        ctx.lineTo(x + 26, size);
        ctx.lineTo(x + 26 + size * 0.5, 0);
        ctx.lineTo(x + size * 0.5, 0);
        ctx.fill();
    }
});

/** 選手を なまの 映像で うつす、スタート地点の 大きな モニター */
export class Monitor {
    readonly group = new THREE.Group();
    private readonly target = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 4 });
    private readonly backdrop = backdrop();
    private readonly camera = new THREE.PerspectiveCamera(30, SCREEN.w / SCREEN.h, 0.1, 900);

    constructor() {
        const frame = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.5 });
        const edge = new THREE.MeshBasicMaterial({ color: 0xd3202c, toneMapped: false });
        const middle = SCREEN.bottom + SCREEN.h / 2;
        const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(x, y, SCREEN.z + z);
            this.group.add(mesh);
        };
        put(new THREE.BoxGeometry(SCREEN.w + 0.36, SCREEN.h + 0.36, 0.3), frame, 0, middle, -0.17);
        for (const side of [-1, 1]) {
            put(new THREE.BoxGeometry(0.06, SCREEN.h + 0.36, 0.06), edge, side * (SCREEN.w / 2 + 0.18), middle, 0);
            put(new THREE.BoxGeometry(0.24, 9, 0.24), frame, side * 2.4, middle - 4.5, -0.3);
        }
        put(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: this.target.texture, fog: false }), 0, middle, 0);
        const cells = canvasTexture(32, (ctx, size) => {
            ctx.fillStyle = 'rgba(0,0,0,.32)';
            ctx.fillRect(0, 0, size, 8);
            ctx.fillRect(0, 0, 8, size);
        });
        cells.repeat.set(256, 144);
        put(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: cells, transparent: true, depthWrite: false, fog: false }), 0, middle, 0.01);
    }

    film(renderer: THREE.WebGLRenderer, scene: THREE.Scene, surroundings: THREE.Object3D[]) {
        const { x, y, z } = this.group.position;
        this.camera.position.set(x + 0.9, y + 1.3, z + 3.2);
        this.camera.lookAt(x - 0.62, y + 1.5, z);
        // 映像を はっている 画面 自体を 写すと、読みながら 書く ことに なって 描けない
        const hidden = [this.group, ...surroundings];
        for (const object of hidden) object.visible = false;
        scene.background = this.backdrop;
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(this.target);
        renderer.render(scene, this.camera);
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = true;
        scene.background = null;
        for (const object of hidden) object.visible = true;
    }
}

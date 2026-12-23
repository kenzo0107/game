import * as THREE from 'three';

export interface Mood { top: number; low: number; sun: number; sunDir: [number, number, number]; water: number; hill: number; light: number; ambient: number }

export const MOODS: Mood[] = [
    { top: 0x5fa8d8, low: 0xffe3c2, sun: 0xfff0d6, sunDir: [-0.5, 0.55, 0.65], water: 0x2b7a90, hill: 0x5d8f73, light: 2.8, ambient: 1.3 },
    { top: 0x2f86d6, low: 0xcdeeff, sun: 0xffffff, sunDir: [-0.35, 0.9, 0.5], water: 0x1583a6, hill: 0x4f9a58, light: 3.2, ambient: 1.4 },
    { top: 0x3b3f7f, low: 0xffa66b, sun: 0xffc48a, sunDir: [0.75, 0.3, 0.6], water: 0x2c4f7c, hill: 0x4b5478, light: 3, ambient: 1.2 },
];

export function canvasTexture(size: number, paint: (ctx: CanvasRenderingContext2D, size: number) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    paint(canvas.getContext('2d')!, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
}

const WATER_VERT = `varying vec3 vPos; void main(){ vec4 p = modelMatrix * vec4(position,1.); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
const WATER_FRAG = `
uniform float time; uniform vec3 deep, sky, haze, sunColor, sunDir; varying vec3 vPos;
vec2 wave(vec2 p, vec2 d, float f, float s, float a){ return d * cos(dot(p,d)*f + time*s) * a; }
void main(){
  vec2 p = vPos.xz; float far = distance(cameraPosition, vPos); float calm = 1. / (1. + far*.12);
  vec2 g = wave(p, vec2(.8,.6), 1.7, 1.3, .10) + wave(p, vec2(-.5,.86), 2.9, 1.9, .08) + wave(p, vec2(.2,-.98), 5.3, 2.6, .06) + wave(p, vec2(-.95,-.3), 9.1, 3.4, .05);
  vec3 n = normalize(vec3(-g.x*calm, 1., -g.y*calm)); vec3 v = normalize(cameraPosition - vPos);
  float fres = .06 + .94*pow(1. - max(dot(n,v),0.), 4.);
  vec3 c = mix(deep*(.75 + .5*n.x + .35*n.z), sky, clamp(fres,0.,.85));
  c += sunColor * pow(max(dot(reflect(-sunDir,n),v),0.), 220.) * 1.6;
  c = mix(c, haze, smoothstep(30., 260., far));
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SKY_FRAG = `
uniform vec3 top, low, sunColor, sunDir; varying vec3 vPos;
void main(){ vec3 d = normalize(vPos - cameraPosition); float h = max(d.y,0.);
  vec3 c = mix(low, top, pow(min(h*1.7,1.), .65)); float s = max(dot(d,sunDir),0.);
  c += sunColor*(pow(s,900.)*3. + pow(s,12.)*.22);
  gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const seeded = (seed: number) => () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
};

export function buildScenery(mood: Mood, length: number) {
    const group = new THREE.Group();
    const random = seeded(77);
    const sunDir = new THREE.Vector3(...mood.sunDir).normalize();
    const colors = { sunColor: { value: new THREE.Color(mood.sun) }, sunDir: { value: sunDir } };
    const sky = new THREE.Mesh(
        new THREE.SphereGeometry(700, 32, 16),
        new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: WATER_VERT, fragmentShader: SKY_FRAG, uniforms: { top: { value: new THREE.Color(mood.top) }, low: { value: new THREE.Color(mood.low) }, ...colors } }),
    );
    const time = { value: 0 };
    const sheen = new THREE.Color(mood.low).lerp(new THREE.Color(mood.top), 0.55);
    const haze = new THREE.Color(mood.water).lerp(sheen, 0.6);
    const water = new THREE.Mesh(
        new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2),
        new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: { time, deep: { value: new THREE.Color(mood.water) }, sky: { value: sheen }, haze: { value: haze }, ...colors } }),
    );
    water.position.x = length / 2;
    group.add(sky, water);

    for (const [far, tall, fade] of [[230, 48, 0.55], [150, 24, 0.2]]) {
        const color = new THREE.Color(mood.hill).lerp(sheen, fade);
        const hills = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshLambertMaterial({ color }), 30);
        for (let i = 0; i < 30; i++) {
            const angle = (i / 30) * Math.PI * 2;
            const wide = 30 + random() * 26;
            hills.setMatrixAt(i, new THREE.Matrix4().makeScale(wide, tall * (0.5 + random()), wide * 0.6).setPosition(length / 2 + Math.cos(angle) * (far + length / 2), -4, Math.sin(angle) * far));
        }
        group.add(hills);
    }

    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 6, 7), new THREE.MeshLambertMaterial({ color: new THREE.Color(mood.hill).multiplyScalar(0.75) }), 130);
    for (let i = 0; i < 130; i++) {
        const size = 0.8 + random() * 1.1;
        trees.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(-60 + random() * (length + 120), 3 * size, -62 - random() * 30));
    }
    const shore = new THREE.Mesh(new THREE.BoxGeometry(length + 260, 1.2, 60), new THREE.MeshLambertMaterial({ color: new THREE.Color(mood.hill).lerp(new THREE.Color(0xe9d8a6), 0.35) }));
    shore.position.set(length / 2, 0, -88);
    group.add(trees, shore, buildCrowd(length, random));
    return { group, update: (t: number) => { time.value = t; } };
}

function buildCrowd(length: number, random: () => number) {
    const group = new THREE.Group();
    const count = Math.round(length * 1.6);
    const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.24, 0.55, 3, 8), new THREE.MeshLambertMaterial(), count);
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf0c39c }), count);
    const palette = [0x2ec4b6, 0xffbf69, 0xffffff, 0xe76f51, 0x8ecae6, 0xb8d8ba].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
        const row = i % 3;
        const x = random() * length;
        const y = 1 + row * 0.55;
        const z = -14 - row * 1.1;
        bodies.setMatrixAt(i, new THREE.Matrix4().setPosition(x, y + 0.5, z));
        heads.setMatrixAt(i, new THREE.Matrix4().setPosition(x, y + 1.18, z));
        bodies.setColorAt(i, palette[Math.floor(random() * palette.length)]);
    }
    group.add(bodies, heads);
    for (let row = 0; row < 3; row++) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(length + 4, 1 + row * 0.55, 1.1), new THREE.MeshLambertMaterial({ color: row % 2 ? 0xc9d6df : 0xe8eef2 }));
        bench.position.set(length / 2, (1 + row * 0.55) / 2, -14 - row * 1.1);
        group.add(bench);
    }
    return group;
}

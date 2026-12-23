#!/usr/bin/env node
// 使い方: node tools/build-kick-clips.mjs <10_01.bvh・10_06.bvh・11_01.bvh を置いたフォルダ>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FOLLOW_THROUGH_S, KICKS, RECOVER_S } from '../src/kick.ts';

// 静的に読み込むと、build.sh がこのファイルをゲームの材料とみなし、addons の読み込みで失敗する
const THREE = await import('three');
const { BVHLoader } = await import('three/addons/loaders/BVHLoader.js');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { Quaternion, Vector3 } = THREE;

const SOURCE_FPS = 120;
const FRAME_STEP = 2;
const UP = new Vector3(0, 1, 0);
/** 右足で蹴るとき、軸足を置く位置（ボールが原点、選手の前が -z、選手の左が -x。表示倍率をかける前の寸法） */
const PLANT = { x: -0.36, z: 0.08 };
const ANKLE_HEIGHT = 0.08;

/** peak は蹴り足が最も速いフレーム、contact は足がボールに当たるとみなすフレーム */
const SOURCES = {
  short: { file: '10_01.bvh', peak: 596, contact: 597 },
  long: { file: '11_01.bvh', peak: 404, contact: 408 },
  shot: { file: '10_06.bvh', peak: 408, contact: 411 },
};

/** [ゲームの骨, 計測の骨, 向きを合わせるための先の骨] */
const BONES = [
  ['pelvis', 'Hips'],
  ['spine_01', 'LowerBack'],
  ['spine_02', 'Spine'],
  ['spine_03', 'Spine1'],
  ['neck_01', 'Neck'],
  ['Head', 'Head'],
  ...[['l', 'Left'], ['r', 'Right']].flatMap(([s, side]) => [
    [`clavicle_${s}`, `${side}Shoulder`, `upperarm_${s}`, `${side}Arm`],
    [`upperarm_${s}`, `${side}Arm`, `lowerarm_${s}`, `${side}ForeArm`],
    [`lowerarm_${s}`, `${side}ForeArm`, `hand_${s}`, `${side}Hand`],
    [`thigh_${s}`, `${side}UpLeg`, `calf_${s}`, `${side}Leg`],
    [`calf_${s}`, `${side}Leg`, `foot_${s}`, `${side}Foot`],
    [`foot_${s}`, `${side}Foot`, `ball_${s}`, `${side}ToeBase`],
  ]),
];

const worldPosition = (o) => o.getWorldPosition(new Vector3());
const worldRotation = (o) => o.getWorldQuaternion(new Quaternion());
/** 左右を入れ替えた回転。骨の名前の左右も otherSide で入れ替えて使う */
const mirrored = ({ x, y, z, w }) => new Quaternion(x, -y, -z, w);
const otherSide = (name) => name.replace(/_([lr])$/, (_, side) => (side === 'l' ? '_r' : '_l'));
const round = (n) => Math.round(n * 1e4) / 1e4;

async function loadPlayer() {
  const glb = readFileSync(new URL('../public/models/player.glb', import.meta.url));
  const gltf = await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, '');
  const idle = THREE.AnimationClip.findByName(gltf.animations, 'Idle');
  let skeleton;
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) skeleton ??= o.skeleton; });
  if (!idle || !skeleton) throw new Error('player.glb に Idle か骨格がない');
  gltf.scene.rotation.y = Math.PI;
  gltf.scene.updateWorldMatrix(true, true);
  const node = (name) => {
    const found = gltf.scene.getObjectByName(name);
    if (!found) throw new Error(`player.glb に ${name} がない`);
    return found;
  };
  const bind = Object.fromEntries(skeleton.bones.map((bone, i) => {
    const position = new Vector3();
    const rotation = new Quaternion();
    skeleton.boneInverses[i].clone().invert().decompose(position, rotation, new Vector3());
    return [bone.name, { position, rotation }];
  }));
  // 頂点が量子化されていて、休止姿勢の座標は実寸と縮尺が違う
  const unit = worldPosition(node('thigh_l')).distanceTo(worldPosition(node('calf_l'))) / bind.thigh_l.position.distanceTo(bind.calf_l.position);
  for (const { position } of Object.values(bind)) position.multiplyScalar(unit);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  mixer.clipAction(idle).play();
  mixer.setTime(0);
  gltf.scene.updateWorldMatrix(true, true);
  return { idle, node, bind };
}

function loadCapture(path) {
  const { skeleton, clip } = new BVHLoader().parse(readFileSync(path, 'utf8'));
  const root = skeleton.bones[0];
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).play();
  return {
    frames: Math.round(clip.duration * SOURCE_FPS),
    pose(frame) {
      mixer.setTime(frame / SOURCE_FPS);
      root.updateWorldMatrix(true, true);
    },
    bone(name) {
      const found = skeleton.bones.find((b) => b.name === name);
      if (!found) throw new Error(`${path} に ${name} がない`);
      return found;
    },
  };
}

const legLength = (at, names) => at(names[0]).distanceTo(at(names[1])) + at(names[1]).distanceTo(at(names[2]));

function bake(style, foot, { idle, node, bind }, capture) {
  const { peak, contact } = SOURCES[style];
  const { impact } = KICKS[style];
  const { pose, bone } = capture;
  const at = (name) => worldPosition(bone(name));

  // 計測データの先頭は T ポーズ
  pose(0);
  const rest = new Map(BONES.map(([target, source, targetEnd, sourceEnd]) => {
    const align = new Quaternion();
    if (targetEnd) {
      align.setFromUnitVectors(
        bind[targetEnd].position.clone().sub(bind[target].position).normalize(),
        at(sourceEnd).sub(at(source)).normalize(),
      );
    }
    return [target, { source, inverse: worldRotation(bone(source)).invert().multiply(align) }];
  }));
  const scale = legLength((n) => bind[n].position, ['thigh_l', 'calf_l', 'foot_l']) / legLength(at, ['LeftUpLeg', 'LeftLeg', 'LeftFoot']);

  pose(peak - 3);
  const before = at('RightToeBase');
  pose(peak + 3);
  const swing = at('RightToeBase').sub(before);
  const heading = new Quaternion().setFromAxisAngle(UP, Math.PI - Math.atan2(swing.x, swing.z));
  pose(contact);
  const plant = at('LeftFoot').applyQuaternion(heading).multiplyScalar(scale);
  const origin = new Vector3(PLANT.x - plant.x, ANKLE_HEIGHT - plant.y, PLANT.z - plant.z);
  const hipJoint = bind.thigh_l.position.clone().add(bind.thigh_r.position).multiplyScalar(0.5);
  const pelvisOffset = bind.pelvis.position.clone().sub(hipJoint).applyQuaternion(bind.pelvis.rotation.clone().invert());

  const length = impact + FOLLOW_THROUGH_S + RECOVER_S;
  const count = Math.ceil((length * SOURCE_FPS) / FRAME_STEP) + 1;
  const first = Math.round(contact - impact * SOURCE_FPS);
  if (first < 1 || first + (count - 1) * FRAME_STEP > capture.frames) throw new Error(`${style}: 計測データの範囲を外れる`);
  const times = Array.from({ length: count }, (_, i) => round((i * FRAME_STEP) / SOURCE_FPS));
  const values = new Map([['pelvis.position', []], ...BONES.map(([target]) => [`${target}.quaternion`, []])]);
  const last = new Map();
  for (let i = 0; i < count; i++) {
    pose(first + i * FRAME_STEP);
    const turned = (target) => {
      const { source, inverse } = rest.get(target);
      return heading.clone().multiply(worldRotation(bone(source))).multiply(inverse);
    };
    for (const [target] of BONES) {
      const world = (foot === 'left' ? mirrored(turned(otherSide(target))) : turned(target)).multiply(bind[target].rotation);
      const model = node(target);
      if (target === 'pelvis') {
        const hips = at('LeftUpLeg').add(at('RightUpLeg')).multiplyScalar(scale / 2).applyQuaternion(heading);
        hips.add(origin);
        if (foot === 'left') hips.x *= -1;
        hips.add(pelvisOffset.clone().applyQuaternion(world));
        model.position.copy(model.parent.worldToLocal(hips));
        values.get('pelvis.position').push(...model.position.toArray().map(round));
      }
      model.quaternion.copy(worldRotation(model.parent).invert().multiply(world)).normalize();
      if (last.has(target) && last.get(target).dot(model.quaternion) < 0) model.quaternion.set(...model.quaternion.toArray().map((v) => -v));
      last.set(target, model.quaternion.clone());
      model.updateWorldMatrix(false, true);
      values.get(`${target}.quaternion`).push(...model.quaternion.toArray().map(round));
    }
  }
  // 計測に無い骨も入れないと、切り替えの途中でその骨だけ休止姿勢へ戻る
  const tracks = idle.tracks.map((track) => {
    const type = track.name.endsWith('.position') ? 'vector' : 'quaternion';
    const moved = values.get(track.name);
    if (moved) return { name: track.name, type, times, values: moved };
    return { name: track.name, type, times: [0], values: [...track.values.slice(0, track.getValueSize())].map(round) };
  });
  const missing = [...values.keys()].filter((name) => !tracks.some((t) => t.name === name));
  if (missing.length > 0) throw new Error(`Idle に無い骨: ${missing.join(', ')}`);
  const name = `Kick-${style}-${foot}`;
  // uuid が無いと、AnimationMixer がすべてのクリップを同じものとして扱う
  return { name, uuid: name, duration: times.at(-1), blendMode: THREE.NormalAnimationBlendMode, tracks };
}

const folder = process.argv[2];
if (!folder) throw new Error('BVH を置いたフォルダを指定する');
for (const style of Object.keys(SOURCES)) {
  for (const foot of ['right', 'left']) {
    const clip = bake(style, foot, await loadPlayer(), loadCapture(join(folder, SOURCES[style].file)));
    const out = fileURLToPath(new URL(`../src/clips/kick-${style}-${foot}.json`, import.meta.url));
    writeFileSync(out, `${JSON.stringify(clip)}\n`);
    console.log(`${out}: ${clip.tracks.length} トラック、${clip.duration} 秒`);
  }
}

import * as THREE from 'three';
import { FIELD_METRICS } from '../canvas';
import { BOARD_WORLD_DEPTH, BOARD_WORLD_WIDTH, FIELD_BOTTOM_Z, FIELD_TOP_Z, WORLD_PER_LOGICAL } from './geometry';
import { createAdBoardTexture, createCrowdTexture, createNetTexture, createOuterGrassTexture } from './textures';

/** 選手を実寸より大きく見せているので、ゴールも実寸の高さでは低すぎる。Android 版に近い比率にする */
const GOAL_HEIGHT = 0.2;
const GOAL_BACK_HEIGHT = 0.13;
const GOAL_DEPTH = FIELD_METRICS.GOAL_DEPTH * WORLD_PER_LOGICAL;
const GOAL_HALF_WIDTH = (FIELD_METRICS.GOAL_WIDTH * WORLD_PER_LOGICAL) / 2;
const POST_RADIUS = 0.008;
const NET_CELL = 0.025;

const AD_BOARD_GAP = 0.18;
const AD_BOARD_HEIGHT = 0.07;
const STAND_GAP = 0.45;
const STAND_TIERS = 6;
const TIER_HEIGHT = 0.075;
const TIER_DEPTH = 0.16;

function quad(points: THREE.Vector3[], material: THREE.Material): THREE.Mesh {
  const [a, b, c, d] = points;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((p) => p.toArray()), 3));
  const width = a.distanceTo(b) / NET_CELL;
  const height = a.distanceTo(d) / NET_CELL;
  const uv = [0, 0, width, 0, width, height, 0, 0, width, height, 0, height];
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function post(from: THREE.Vector3, to: THREE.Vector3, material: THREE.Material): THREE.Mesh {
  const length = from.distanceTo(to);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(POST_RADIUS, POST_RADIUS, length, 12), material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  mesh.castShadow = true;
  return mesh;
}

function createGoal(postMaterial: THREE.Material, netMaterial: THREE.Material): THREE.Group {
  const goal = new THREE.Group();
  const w = GOAL_HALF_WIDTH;
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

  goal.add(post(v(-w, 0, 0), v(-w, GOAL_HEIGHT, 0), postMaterial));
  goal.add(post(v(w, 0, 0), v(w, GOAL_HEIGHT, 0), postMaterial));
  goal.add(post(v(-w - POST_RADIUS, GOAL_HEIGHT, 0), v(w + POST_RADIUS, GOAL_HEIGHT, 0), postMaterial));
  for (const side of [-w, w]) {
    goal.add(post(v(side, GOAL_HEIGHT, 0), v(side, GOAL_BACK_HEIGHT, GOAL_DEPTH), postMaterial));
    goal.add(post(v(side, 0, GOAL_DEPTH), v(side, GOAL_BACK_HEIGHT, GOAL_DEPTH), postMaterial));
  }
  goal.add(post(v(-w, GOAL_BACK_HEIGHT, GOAL_DEPTH), v(w, GOAL_BACK_HEIGHT, GOAL_DEPTH), postMaterial));

  goal.add(quad([v(-w, 0, GOAL_DEPTH), v(w, 0, GOAL_DEPTH), v(w, GOAL_BACK_HEIGHT, GOAL_DEPTH), v(-w, GOAL_BACK_HEIGHT, GOAL_DEPTH)], netMaterial));
  goal.add(quad([v(-w, GOAL_HEIGHT, 0), v(w, GOAL_HEIGHT, 0), v(w, GOAL_BACK_HEIGHT, GOAL_DEPTH), v(-w, GOAL_BACK_HEIGHT, GOAL_DEPTH)], netMaterial));
  for (const side of [-w, w]) {
    goal.add(quad([v(side, 0, 0), v(side, 0, GOAL_DEPTH), v(side, GOAL_BACK_HEIGHT, GOAL_DEPTH), v(side, GOAL_HEIGHT, 0)], netMaterial));
  }
  return goal;
}

function createStandSide(length: number, crowd: THREE.Texture, concrete: THREE.Material): THREE.Group {
  const side = new THREE.Group();
  for (let tier = 0; tier < STAND_TIERS; tier++) {
    const tierCrowd = crowd.clone();
    tierCrowd.repeat.set(length / 0.9, 0.5);
    tierCrowd.offset.set(Math.random(), tier / 8);
    tierCrowd.needsUpdate = true;
    const seats = new THREE.MeshStandardMaterial({ map: tierCrowd, roughness: 0.9 });
    const height = TIER_HEIGHT * (tier + 1);
    const step = new THREE.Mesh(new THREE.BoxGeometry(length, height, TIER_DEPTH), [
      concrete,
      concrete,
      seats,
      concrete,
      concrete,
      seats,
    ]);
    step.position.set(0, height / 2, tier * TIER_DEPTH);
    step.receiveShadow = true;
    side.add(step);
  }
  return side;
}

function createFloodlight(): THREE.Group {
  const light = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa5b1', metalness: 0.6, roughness: 0.4 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 1.4, 10), steel);
  pole.position.y = 0.7;
  light.add(pole);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.16, 0.03),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6d8', emissiveIntensity: 1.6 }),
  );
  panel.position.y = 1.45;
  panel.rotation.x = -0.35;
  light.add(panel);
  return light;
}

export function createStadium(maxAnisotropy: number): THREE.Group {
  const stadium = new THREE.Group();
  const halfW = BOARD_WORLD_WIDTH / 2;
  const halfD = BOARD_WORLD_DEPTH / 2;

  const outerGrass = createOuterGrassTexture(maxAnisotropy);
  outerGrass.repeat.set(40, 40);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ map: outerGrass, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.003;
  ground.receiveShadow = true;
  stadium.add(ground);

  const postMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.1 });
  // ネットは向こう側が透けて見えるよう、半透明ではなく alphaTest で網目だけ残す (深度の前後関係を崩さないため)
  const netMaterial = new THREE.MeshStandardMaterial({
    map: createNetTexture(),
    alphaTest: 0.4,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  const bottomGoal = createGoal(postMaterial, netMaterial);
  bottomGoal.position.z = FIELD_BOTTOM_Z;
  stadium.add(bottomGoal);
  const topGoal = createGoal(postMaterial, netMaterial);
  topGoal.position.z = FIELD_TOP_Z;
  topGoal.rotation.y = Math.PI;
  stadium.add(topGoal);

  const ads = createAdBoardTexture();
  const adMaterial = new THREE.MeshStandardMaterial({ map: ads, roughness: 0.5, emissive: '#ffffff', emissiveMap: ads, emissiveIntensity: 0.25 });
  const boardSides: Array<[number, number, number, number]> = [
    [0, -halfD - AD_BOARD_GAP, BOARD_WORLD_WIDTH + AD_BOARD_GAP * 2, 0],
    [0, halfD + AD_BOARD_GAP, BOARD_WORLD_WIDTH + AD_BOARD_GAP * 2, Math.PI],
    [-halfW - AD_BOARD_GAP, 0, BOARD_WORLD_DEPTH + AD_BOARD_GAP * 2, Math.PI / 2],
    [halfW + AD_BOARD_GAP, 0, BOARD_WORLD_DEPTH + AD_BOARD_GAP * 2, -Math.PI / 2],
  ];
  for (const [x, z, length, rotation] of boardSides) {
    const material = adMaterial.clone();
    const map = ads.clone();
    map.repeat.set(length / 1.2, 1);
    map.needsUpdate = true;
    material.map = map;
    material.emissiveMap = map;
    const board = new THREE.Mesh(new THREE.BoxGeometry(length, AD_BOARD_HEIGHT, 0.015), material);
    board.position.set(x, AD_BOARD_HEIGHT / 2, z);
    board.rotation.y = rotation;
    board.castShadow = true;
    stadium.add(board);
  }

  const crowd = createCrowdTexture();
  const concrete = new THREE.MeshStandardMaterial({ color: '#8a939e', roughness: 0.95 });
  const standSides: Array<[number, number, number, number]> = [
    [0, -halfD - STAND_GAP, BOARD_WORLD_WIDTH + 0.6, Math.PI],
    [0, halfD + STAND_GAP, BOARD_WORLD_WIDTH + 0.6, 0],
    [-halfW - STAND_GAP, 0, BOARD_WORLD_DEPTH + 0.2, -Math.PI / 2],
    [halfW + STAND_GAP, 0, BOARD_WORLD_DEPTH + 0.2, Math.PI / 2],
  ];
  for (const [x, z, length, rotation] of standSides) {
    const stand = createStandSide(length, crowd, concrete);
    stand.position.set(x, 0, z);
    stand.rotation.y = rotation;
    stadium.add(stand);
  }

  const corner = STAND_GAP + TIER_DEPTH * STAND_TIERS * 0.6;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const light = createFloodlight();
    light.position.set(sx * (halfW + corner), 0, sz * (halfD + corner));
    light.lookAt(0, 0, 0);
    stadium.add(light);
  }

  return stadium;
}

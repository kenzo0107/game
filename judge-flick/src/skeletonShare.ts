import * as THREE from 'three';

const skinnedMeshes = (root: THREE.Object3D): THREE.SkinnedMesh[] => {
  const found: THREE.SkinnedMesh[] = [];
  root.traverse((child) => {
    if ((child as THREE.SkinnedMesh).isSkinnedMesh) found.push(child as THREE.SkinnedMesh);
  });
  return found;
};

const TOLERANCE = 1e-4;
const near = (a: THREE.Matrix4, b: THREE.Matrix4) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < TOLERANCE);

/**
 * 同じ 骨を 使う メッシュの 初期姿勢の 差を bindMatrix へ 移し、1 つの スケルトンで 動かせるようにする。
 * 素材は 圧縮で メッシュごとに 縮尺が 変わり、初期姿勢の 行列が そろわないため、そのままでは 共有できない
 */
export function alignSkeletons(root: THREE.Object3D): void {
  const [first, ...rest] = skinnedMeshes(root);
  if (!first) return;
  const base = first.skeleton;
  for (const mesh of rest) {
    const { bones, boneInverses } = mesh.skeleton;
    if (bones.length !== base.bones.length || bones.some((bone, i) => bone !== base.bones[i])) continue;
    const offsets = boneInverses.map((inverse, i) => base.boneInverses[i].clone().invert().multiply(inverse));
    if (!offsets.every((offset) => near(offset, offsets[0]))) continue;
    mesh.bind(base, offsets[0].multiply(mesh.bindMatrix));
  }
}

/** SkeletonUtils.clone は メッシュごとに スケルトンを 複製し、骨の テクスチャを メッシュの 数だけ 毎フレーム 送ってしまうため、複製した あとで 1 つに 戻す */
export function cloneWithSharedSkeletons(source: THREE.Object3D, clone: (source: THREE.Object3D) => THREE.Object3D): THREE.Object3D {
  const model = clone(source);
  const originals = skinnedMeshes(source);
  const shared = new Map<THREE.Skeleton, THREE.Skeleton>();
  skinnedMeshes(model).forEach((mesh, i) => {
    const original = originals[i].skeleton;
    const skeleton = shared.get(original);
    if (skeleton) mesh.bind(skeleton, mesh.bindMatrix);
    else shared.set(original, mesh.skeleton);
  });
  return model;
}

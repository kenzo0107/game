import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SkeletonUtils } from './addons';
import { alignSkeletons, cloneWithSharedSkeletons } from './skeletonShare';

const VERTEX = new THREE.Vector3(0.3, 0.8, 0.1);

function model(secondOffset: (i: number) => THREE.Matrix4) {
  const hip = new THREE.Bone();
  const knee = new THREE.Bone();
  knee.position.y = 1;
  hip.add(knee);
  const root = new THREE.Group();
  root.add(hip);
  root.updateMatrixWorld(true);
  const bones = [hip, knee];
  const inverses = bones.map((bone) => bone.matrixWorld.clone().invert());
  const mesh = (offset: (i: number) => THREE.Matrix4) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(VERTEX.toArray(), 3));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 1, 0, 0], 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([0.4, 0.6, 0, 0], 4));
    const skinned = new THREE.SkinnedMesh(geometry);
    skinned.bind(new THREE.Skeleton(bones, inverses.map((inverse, i) => inverse.clone().multiply(offset(i)))), new THREE.Matrix4());
    root.add(skinned);
    return skinned;
  };
  mesh(() => new THREE.Matrix4());
  mesh(secondOffset);
  return root;
}

const meshesOf = (root: THREE.Object3D) => root.children.filter((c): c is THREE.SkinnedMesh => (c as THREE.SkinnedMesh).isSkinnedMesh);

function posedVertices(root: THREE.Object3D): number[] {
  root.position.set(3, 0, -2);
  root.children[0].rotation.z = 0.4;
  root.children[0].children[0].rotation.x = 0.9;
  root.updateMatrixWorld(true);
  return meshesOf(root).flatMap((mesh) => mesh.applyBoneTransform(0, VERTEX.clone()).toArray());
}

const scaled = () => new THREE.Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(0.1, 0.2, 0);

describe('スケルトンの 共有', () => {
  it('縮尺だけが ちがう メッシュは 1 つの スケルトンに まとまり、見た目の 位置は 変わらない', () => {
    const expected = posedVertices(SkeletonUtils.clone(model(scaled)));
    const source = model(scaled);
    alignSkeletons(source);
    const copy = cloneWithSharedSkeletons(source, SkeletonUtils.clone);
    expect(new Set(meshesOf(copy).map((m) => m.skeleton)).size).toBe(1);
    posedVertices(copy).forEach((v, i) => expect(v).toBeCloseTo(expected[i], 5));
  });

  it('骨ごとに 初期姿勢が ちがう メッシュは まとめない', () => {
    const source = model((i) => new THREE.Matrix4().makeTranslation(i, 0, 0));
    alignSkeletons(source);
    expect(new Set(meshesOf(source).map((m) => m.skeleton)).size).toBe(2);
  });

  it('複製した 選手どうしは スケルトンを 共有しない', () => {
    const source = model(scaled);
    alignSkeletons(source);
    const [a, b] = [1, 2].map(() => cloneWithSharedSkeletons(source, SkeletonUtils.clone));
    expect(meshesOf(a)[0].skeleton).not.toBe(meshesOf(b)[0].skeleton);
  });
});

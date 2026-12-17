import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, quantize } from '@gltf-transform/functions';

const [bodyPath, hairPath, animPath, outPath] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(bodyPath);
const hairDoc = await io.read(hairPath);
const animDoc = await io.read(animPath);
const root = doc.getRoot();

const CLIPS = { Idle_Loop: 'Idle', Walk_Loop: 'Walk', Jog_Fwd_Loop: 'Jog', Sprint_Loop: 'Sprint', Dance_Loop: 'Dance' };
const COLORS = {
  Shirt: [0.8, 0.1, 0.1], Shorts: [0.95, 0.95, 0.95], Socks: [0.95, 0.95, 0.95], Boots: [0.05, 0.05, 0.05],
  Skin: [0.78, 0.55, 0.4], Hair: [0.06, 0.04, 0.03], Eyes: [0.03, 0.03, 0.03],
};

const fail = (msg) => { console.error(msg); process.exit(1); };

const skin = root.listSkins()[0];
const jointNames = skin.listJoints().map((j) => j.getName());
const hairJoints = hairDoc.getRoot().listSkins()[0].listJoints().map((j) => j.getName());
if (hairJoints.join() !== jointNames.join()) fail('髪と素体のジョイント順が違う');
const nodeByName = new Map(root.listNodes().map((n) => [n.getName(), n]));

const materials = {};
for (const [name, rgb] of Object.entries(COLORS)) {
  materials[name] = doc.createMaterial(name).setBaseColorFactor([...rgb, 1]).setRoughnessFactor(0.75).setMetallicFactor(0);
}

const bodyNode = root.listNodes().find((n) => n.getName() === 'SuperHero_Male') ?? fail('素体が無い');
const bodyPrim = bodyNode.getMesh().listPrimitives()[0];
const pos = bodyPrim.getAttribute('POSITION');
const joints = bodyPrim.getAttribute('JOINTS_0');
const weights = bodyPrim.getAttribute('WEIGHTS_0');

const regionOf = (v) => {
  const p = pos.getElement(v, []);
  const j = joints.getElement(v, []);
  const w = weights.getElement(v, []);
  const name = jointNames[j[w.indexOf(Math.max(...w))]];
  const [x, y] = p;
  if (/^(foot|ball)/.test(name)) return 'Boots';
  if (/^calf/.test(name)) return y < 0.5 ? 'Socks' : 'Skin';
  if (/^thigh/.test(name)) return y > 0.72 ? 'Shorts' : 'Skin';
  if (name === 'pelvis' || name === 'root') return y > 1.02 ? 'Shirt' : 'Shorts';
  if (/^spine/.test(name)) return y > 1.02 ? 'Shirt' : 'Shorts';
  if (/^clavicle/.test(name)) return 'Shirt';
  if (/^upperarm/.test(name)) return Math.abs(x) < 0.4 ? 'Shirt' : 'Skin';
  return 'Skin';
};
const vertexRegion = Array.from({ length: pos.getCount() }, (_, v) => regionOf(v));

const index = bodyPrim.getIndices();
const buckets = {};
for (let t = 0; t < index.getCount(); t += 3) {
  const tri = [index.getScalar(t), index.getScalar(t + 1), index.getScalar(t + 2)];
  const votes = {};
  for (const v of tri) votes[vertexRegion[v]] = (votes[vertexRegion[v]] ?? 0) + 1;
  const region = Object.entries(votes).sort((a, b) => b[1] - a[1])[0][0];
  (buckets[region] ??= []).push(...tri);
}

const bodyMesh = doc.createMesh('Body');
const keep = ['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'];
for (const [region, tris] of Object.entries(buckets)) {
  const prim = doc.createPrimitive().setMaterial(materials[region])
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(tris)).setBuffer(root.listBuffers()[0]));
  for (const s of keep) prim.setAttribute(s, bodyPrim.getAttribute(s));
  bodyMesh.addPrimitive(prim);
}
bodyNode.setMesh(bodyMesh);
console.log('regions', Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.length / 3])));

const copyPrimitive = (src, material) => {
  const prim = doc.createPrimitive().setMaterial(material);
  const buffer = root.listBuffers()[0];
  const copy = (a) => doc.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setNormalized(a.getNormalized()).setBuffer(buffer);
  prim.setIndices(copy(src.getIndices()));
  for (const s of keep) prim.setAttribute(s, copy(src.getAttribute(s)));
  return prim;
};
const hairPrim = hairDoc.getRoot().listMeshes()[0].listPrimitives()[0];
const hairNode = doc.createNode('Hair').setMesh(doc.createMesh('Hair').addPrimitive(copyPrimitive(hairPrim, materials.Hair))).setSkin(skin);
bodyNode.getParentNode()?.addChild(hairNode) ?? root.listScenes()[0].addChild(hairNode);

for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh || node === bodyNode || node === hairNode) continue;
  for (const prim of mesh.listPrimitives()) {
    prim.setMaterial(node.getName() === 'Eyes' ? materials.Eyes : materials.Hair);
    for (const s of prim.listSemantics()) if (!keep.includes(s)) prim.setAttribute(s, null);
  }
}

const animPelvis = animDoc.getRoot().listNodes().find((n) => n.getName() === 'pelvis').getTranslation();
const bodyPelvis = nodeByName.get('pelvis').getTranslation();
const pelvisScale = bodyPelvis[2] / animPelvis[2];
const buffer = root.listBuffers()[0];
for (const src of animDoc.getRoot().listAnimations()) {
  const name = CLIPS[src.getName()];
  if (!name) continue;
  const anim = doc.createAnimation(name);
  for (const ch of src.listChannels()) {
    const boneName = ch.getTargetNode().getName();
    const path = ch.getTargetPath();
    if (/^(index|middle|pinky|ring|thumb)_/.test(boneName)) continue;
    if (path === 'scale') continue;
    if (path === 'translation' && boneName !== 'pelvis') continue;
    const target = nodeByName.get(boneName);
    if (!target) fail(`ボーン ${boneName} が無い`);
    const s = ch.getSampler();
    const output = s.getOutput().getArray().slice();
    if (path === 'translation') for (let i = 0; i < output.length; i++) output[i] *= pelvisScale;
    const sampler = doc.createAnimationSampler().setInterpolation(s.getInterpolation())
      .setInput(doc.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice()).setBuffer(buffer))
      .setOutput(doc.createAccessor().setType(s.getOutput().getType()).setArray(output).setBuffer(buffer));
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel().setTargetNode(target).setTargetPath(path).setSampler(sampler));
  }
}
const missing = Object.values(CLIPS).filter((n) => !root.listAnimations().some((a) => a.getName() === n));
if (missing.length) fail(`モーションが無い: ${missing}`);

for (const m of root.listMaterials()) if (!Object.values(materials).includes(m)) m.dispose();
for (const t of root.listTextures()) t.dispose();
await doc.transform(resample(), prune(), dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }), quantize({ quantizePosition: 14, quantizeNormal: 10 }));
await io.write(outPath, doc);
console.log('materials', root.listMaterials().map((m) => m.getName()).join(','));
console.log('animations', root.listAnimations().map((a) => `${a.getName()}:${a.listChannels().length}`).join(','));

import * as THREE from './three.module.js';

const materials = new Map();

function mat(color) {
  let m = materials.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02 });
    materials.set(color, m);
  }
  return m;
}

function limb(w, h, d, color, pivotY) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.geometry.translate(0, -h / 2, 0);
  mesh.position.y = pivotY;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Chunkier PS2-era body, facing local +Z. White shirt and jeans by default.
 * About 1.85 m, broad shoulders, visible walk cycle.
 */
export function createFigure(look = {}) {
  const shirt = look.shirt || '#f4f1ea';
  const pants = look.pants || '#243656';
  const skin = look.skin || '#d7a57a';
  const hair = look.hair || '#1a1410';
  const shoes = look.shoes || '#3a2418';
  const g = new THREE.Group();

  const hip = 0.98;
  const legL = limb(0.2, 0.86, 0.22, pants, hip);
  legL.position.x = -0.12;
  const legR = limb(0.2, 0.86, 0.22, pants, hip);
  legR.position.x = 0.12;
  const shoeGeo = new THREE.BoxGeometry(0.22, 0.1, 0.34);
  const shoeL = new THREE.Mesh(shoeGeo, mat(shoes));
  shoeL.position.set(0, -0.86, 0.06);
  legL.add(shoeL);
  const shoeR = shoeL.clone();
  legR.add(shoeR);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.28), mat(shirt));
  torso.position.y = 1.28;
  torso.castShadow = true;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.3), mat('#2a2118'));
  belt.position.y = 0.98;

  const armL = limb(0.14, 0.56, 0.14, shirt, 1.52);
  armL.position.x = -0.36;
  const armR = limb(0.14, 0.56, 0.14, shirt, 1.52);
  armR.position.x = 0.36;
  const handGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  const handL = new THREE.Mesh(handGeo, mat(skin));
  handL.position.y = -0.58;
  armL.add(handL);
  const handR = handL.clone();
  armR.add(handR);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 6), mat(skin));
  neck.position.y = 1.6;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 7), mat(skin));
  head.position.y = 1.78;
  head.scale.set(1, 1.05, 0.95);
  head.castShadow = true;
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.185, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), mat(hair));
  hairMesh.position.y = 1.84;

  g.add(legL, legR, torso, belt, armL, armR, neck, head, hairMesh);
  g.userData.parts = { legL, legR, armL, armR, torso };
  return g;
}

export function stepFigure(g, phase, moving, sprint = false) {
  const amp = moving ? (sprint ? 0.95 : 0.72) : 0;
  const a = Math.sin(phase) * amp;
  const p = g.userData.parts;
  p.legL.rotation.x = a;
  p.legR.rotation.x = -a;
  p.armL.rotation.x = -a * 0.75;
  p.armR.rotation.x = a * 0.75;
  p.torso.position.y = 1.28 + (moving ? Math.abs(Math.sin(phase * 2)) * 0.035 : 0);
  p.torso.rotation.y = moving ? Math.sin(phase) * 0.06 : 0;
}

export const CROWD_LOOKS = [
  { shirt: '#f4f1ea', pants: '#243656', skin: '#d7a57a', hair: '#1a1410' },
  { shirt: '#e7e2d6', pants: '#3a2a1c', skin: '#c48b62', hair: '#3a2418' },
  { shirt: '#2c4f86', pants: '#1c2a22', skin: '#e0b48a', hair: '#201814' },
  { shirt: '#f2f2f2', pants: '#5c2a38', skin: '#d7a57a', hair: '#c4a06a' },
  { shirt: '#7a2430', pants: '#243044', skin: '#e2b48f', hair: '#1a1410' },
  { shirt: '#1e4a32', pants: '#2a241c', skin: '#c48b62', hair: '#4a3428' },
  { shirt: '#d7d2c4', pants: '#1a3a6a', skin: '#efc2a0', hair: '#2a211c' },
  { shirt: '#3d6ea5', pants: '#2e3544', skin: '#d7a57a', hair: '#1a1410' },
];

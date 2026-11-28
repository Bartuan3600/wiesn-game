import * as THREE from './three.module.js';
import { clone as cloneSkeleton } from './loaders/jsm/utils/SkeletonUtils.js';
import { tents } from './layout.js';
import { isSignature, gardenTables } from './festzelt.js';
import { hackerSeats } from './hacker.js';

const MALE = ['#f7f1e8', '#e7d5c4', '#d5deef', '#e3f0d8', '#f3ddd8', '#e6e2da', '#d9d3cc', '#f0e4c4'];
const FEMALE = ['#f8e4ea', '#f3d5c8', '#e4d4ee', '#dce6f6', '#e7f0d8', '#f6ece4', '#ead8d0', '#f4e0c8'];

function hash(n) {
  let a = (n + 1) * 0x6d2b79f5;
  a = Math.imul(a ^ (a >>> 15), a | 1);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296;
}

function decimate(geo, cell) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const index = geo.index?.array;
  if (!index) return;
  const remap = new Map();
  const newPos = [];
  const newUv = [];
  const keyOf = (i) => {
    const x = Math.round(pos.getX(i) / cell);
    const y = Math.round(pos.getY(i) / cell);
    const z = Math.round(pos.getZ(i) / cell);
    return `${x},${y},${z}`;
  };
  const slot = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const key = keyOf(i);
    let id = remap.get(key);
    if (id === undefined) {
      id = newPos.length / 3;
      remap.set(key, id);
      newPos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (uv) newUv.push(uv.getX(i), uv.getY(i));
    }
    slot[i] = id;
  }
  const newIndex = [];
  for (let i = 0; i < index.length; i += 3) {
    const a = slot[index[i]];
    const b = slot[index[i + 1]];
    const c = slot[index[i + 2]];
    if (a !== b && b !== c && a !== c) newIndex.push(a, b, c);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(newPos), 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(newUv), 2));
  geo.setIndex(newIndex);
  geo.userData.verts = newPos.length / 3;
}

function bakeGeometry(mesh) {
  const src = mesh.geometry;
  const pos = src.attributes.position;
  const uv = src.attributes.uv;
  const outP = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    mesh.applyBoneTransform(i, v);
    outP[i * 3] = v.x;
    outP[i * 3 + 1] = v.y;
    outP[i * 3 + 2] = v.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(outP, 3));
  if (uv) geo.setAttribute('uv', uv.clone());
  if (src.index) geo.setIndex(src.index.clone());
  geo.applyMatrix4(mesh.matrixWorld);
  decimate(geo, 0.035);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  geo.translate(-((geo.boundingBox.min.x + geo.boundingBox.max.x) / 2), -minY, -((geo.boundingBox.min.z + geo.boundingBox.max.z) / 2));
  geo.computeBoundingBox();
  geo.userData.height = Math.max(0.2, geo.boundingBox.max.y);
  return geo;
}

function poseGeometry(root, clip, time) {
  const mixer = new THREE.AnimationMixer(root);
  if (clip) {
    const action = mixer.clipAction(clip);
    action.play();
    mixer.setTime(time);
  }
  root.updateMatrixWorld(true);
  let geo = null;
  root.traverse((node) => {
    if (node.isSkinnedMesh && node.geometry.attributes.skinIndex) geo = bakeGeometry(node);
  });
  mixer.stopAllAction();
  return geo;
}

function materialOf(root) {
  let material = null;
  root.traverse((node) => {
    if (node.isSkinnedMesh && node.material) material = node.material;
  });
  const mat = material?.clone?.() || new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 });
  mat.skinning = false;
  mat.normalMap = null;
  mat.aoMap = null;
  if (mat.color) mat.color.set('#ffffff');
  return mat;
}

function fill(mesh, spots, height, sitDrop) {
  const dummy = new THREE.Object3D();
  spots.forEach((spot, i) => {
    const s = (spot.scale || 1) * (1.72 / height);
    dummy.position.set(spot.x, spot.y + (spot.sit ? sitDrop * s : 0), spot.z);
    dummy.rotation.set(0, spot.yaw || 0, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const palette = spot.female ? FEMALE : MALE;
    mesh.setColorAt(i, new THREE.Color(palette[i % palette.length]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.count = spots.length;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
}

function interiorSpots(countCap) {
  const spots = [];
  for (const side of [-1, 1]) {
    for (const row of [10, 15]) {
      for (let i = 0; i < 8; i++) {
        const tz = -30 + i * 8;
        const tx = side * row;
        for (const bench of [-1, 1]) {
          const x = tx + bench * 1.55;
          const yaw = x < tx ? Math.PI / 2 : -Math.PI / 2;
          for (const along of [-1.8, -0.6, 0.6, 1.8]) {
            spots.push({ x, y: 0, z: tz + along, yaw, sit: true, female: spots.length % 3 === 0 });
          }
        }
      }
    }
  }
  for (let z = -34; z <= 36; z += 4.2) {
    const x = ((z + 34) / 4.2) % 2 < 1 ? -2.4 : 2.4;
    spots.push({ x, y: 0, z, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, sit: false, female: spots.length % 2 === 0 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spots.push({
      x: Math.cos(a) * 4.8,
      y: 0.72,
      z: 4 + Math.sin(a) * 3.2,
      yaw: a + Math.PI,
      sit: false,
      female: i % 2 === 0,
    });
  }
  return spots.slice(0, countCap);
}

function gardenSpots() {
  const spots = [];
  for (const tent of tents) {
    if (!isSignature(tent.id) || tent.id === 'hacker') continue;
    const tables = gardenTables(tent);
    tables.forEach((table, ti) => {
      const [e, n, rot] = table;
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      for (const lx of [-0.55, 0.55]) {
        for (const lz of [-0.62, 0.62]) {
          const wx = lx * c - lz * s;
          const wz = lx * s + lz * c;
          const face = lz > 0 ? rot : rot + Math.PI;
          spots.push({
            x: e + wx,
            y: 0,
            z: -n + wz,
            yaw: face,
            sit: true,
            female: (spots.length + ti) % 3 === 0,
          });
        }
      }
    });
    const face = tent.door === 'east' ? 1 : tent.door === 'west' ? -1 : 0;
    for (const side of [-1, 1]) {
      const e = tent.e + (face || side) * (tent.ew / 2 + 5);
      const n = tent.n + side * 3.2;
      spots.push({ x: e, y: 0, z: -n, yaw: face > 0 ? -Math.PI / 2 : Math.PI / 2, sit: false, female: side > 0 });
    }
  }
  for (const seat of hackerSeats()) spots.push(seat);
  return spots;
}

/**
 * Seated and standing guests are baked idle poses on InstancedMeshes.
 * Only the waiters inside the Hacker hall keep a live mixer.
 */
export function spawnGuests(scene, prototypes, interiorGroup, { mobile = false } = {}) {
  const api = { interior: 0, garden: 0, waiters: 0, animated: 0, update() {} };
  if (!prototypes.length) return api;
  const posed = prototypes.map((proto) => {
    const idle = proto.clips.idle || proto.clips.walk;
    const stand = poseGeometry(proto.root, idle, 0.15);
    const sit = poseGeometry(proto.root, idle, (idle?.duration || 1) * 0.45);
    return { proto, stand, sit, material: materialOf(proto.root) };
  }).filter((entry) => entry.stand && entry.sit);

  const cap = mobile ? 280 : 380;
  const inside = interiorSpots(cap);
  const outside = gardenSpots();
  const interiorRoot = new THREE.Group();
  interiorRoot.name = 'interior-guests';
  interiorGroup.add(interiorRoot);
  const gardenRoot = new THREE.Group();
  gardenRoot.name = 'garden-guests';
  scene.add(gardenRoot);

  function scatter(root, spots, key) {
    posed.forEach((entry, index) => {
      const mine = spots.filter((_, i) => i % posed.length === index);
      if (!mine.length) return;
      const geo = entry[key];
      const mesh = new THREE.InstancedMesh(geo, entry.material, mine.length);
      fill(mesh, mine, geo.userData.height, key === 'sit' ? -0.42 : 0);
      root.add(mesh);
    });
  }
  const sitSpots = inside.filter((s) => s.sit);
  const standSpots = inside.filter((s) => !s.sit);
  scatter(interiorRoot, sitSpots, 'sit');
  scatter(interiorRoot, standSpots, 'stand');
  scatter(gardenRoot, outside.filter((s) => s.sit), 'sit');
  scatter(gardenRoot, outside.filter((s) => !s.sit), 'stand');
  api.interior = inside.length;
  api.garden = outside.length;
  api.heights = posed.slice(0, 3).map((entry) => +entry.sit.userData.height.toFixed(2));
  const size = new THREE.Vector3();
  posed[0].stand.boundingBox.getSize(size);
  api.standBox = [size.x, size.y, size.z].map((n) => +n.toFixed(2));
  api.verts = posed[0].stand.userData.verts || posed[0].stand.attributes.position.count;

  const waiters = [];
  const staff = prototypes.filter((p) => /waiter|kellner|waitress|bedienung/i.test(p.file));
  const chosen = staff.length ? staff : prototypes.slice(0, 2);
  for (let i = 0; i < 6; i++) {
    const proto = chosen[i % chosen.length];
    const cloned = cloneSkeleton(proto.root);
    const scale = (proto.gender === 'f' ? 1.68 : 1.78) / proto.size.height;
    cloned.scale.setScalar(scale);
    cloned.position.y = -proto.size.minY * scale;
    cloned.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = false;
      node.frustumCulled = false;
      if (node.material?.color) {
        const tint = (proto.gender === 'f' ? FEMALE : MALE)[i % 8];
        node.material = node.material.clone();
        node.material.color = new THREE.Color(tint);
      }
    });
    const root = new THREE.Group();
    root.add(cloned);
    const mixer = new THREE.AnimationMixer(cloned);
    const clip = proto.clips.walk || proto.clips.idle;
    if (clip) {
      const action = mixer.clipAction(clip);
      action.play();
      action.time = hash(i + 3) * clip.duration;
    }
    const x = i % 2 ? -3.1 : 3.1;
    const z = -32 + (i % 3) * 18;
    root.position.set(x, 0, z);
    interiorGroup.add(root);
    waiters.push({ root, mixer, x, z, dir: i % 2 ? 1 : -1 });
  }
  api.waiters = waiters.length;
  api.animated = waiters.length;

  api.update = (dt, interiorActive) => {
    gardenRoot.visible = !interiorActive;
    if (!interiorActive) return;
    for (const waiter of waiters) {
      waiter.z += waiter.dir * dt * 1.15;
      if (waiter.z > 34 || waiter.z < -34) waiter.dir *= -1;
      waiter.root.position.set(waiter.x, 0, waiter.z);
      waiter.root.rotation.y = waiter.dir > 0 ? 0 : Math.PI;
      waiter.mixer.update(dt);
    }
  };
  return api;
}

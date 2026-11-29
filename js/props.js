import * as THREE from './three.module.js';
import { GLTFLoader } from './loaders/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './loaders/jsm/libs/meshopt_decoder.module.js';
import { signatureTableSpots } from './festzelt.js';
const TABLE_LENGTH = 2.2;
const TABLE_TOP = 0.78;
const SEAT = 0.47;
const KRUG_HEIGHT = 0.2;
const BASKET_WIDTH = 0.3;
const FAR = 60;
export const HALL_ROWS = [0, 4.6, -4.6, 10, -10, 15, -15];
const STAGE_GAP = [-3, 11];

let pending = null;
const mounts = { hall: null, garden: null };

export function whenProps(ready) {
  loadFestProps().then(ready).catch((error) => console.warn('Fest-Requisiten', error));
}

export function loadFestProps() {
  if (pending) return pending;
  pending = loadAll();
  return pending;
}

async function loadAll() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const [tableGltf, krugGltf, korbGltf] = await Promise.all([
    loader.loadAsync('models/props/biertisch.glb'),
    loader.loadAsync('models/props/masskrug.glb'),
    loader.loadAsync('models/props/brezenkorb.glb'),
  ]);
  const table = fitTable(tableGltf.scene);
  const krug = fitUpright(krugGltf.scene, { height: KRUG_HEIGHT });
  const basket = fitUpright(korbGltf.scene, { width: BASKET_WIDTH });
  const api = {
    benchOffset: table.bench,
    seat: SEAT,
    top: TABLE_TOP,
    hallTables: hallTables(),
    gardenTables: [...(mounts.gardenSpots || []), ...signatureTableSpots],
    krugTemplate: krug.object,
    addHall(group) {
      if (mounts.hall) return;
      mounts.hall = spawnSet(group, api.hallTables, table, krug, basket, new THREE.Vector3(0, 0, 3200));
    },
    addGarden(group) {
      if (mounts.garden) return;
      mounts.garden = spawnSet(group, api.gardenTables, table, krug, basket, new THREE.Vector3());
    },
    makeHandKrug(rigScale) {
      const mug = krug.object.clone(true);
      mug.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = false;
          node.frustumCulled = false;
        }
      });
      const undo = 1 / Math.max(0.05, rigScale);
      mug.scale.setScalar(undo);
      mug.position.set(0.02, 0.06, 0.04);
      mug.rotation.set(-1.15, 0.4, 0.2);
      return mug;
    },
    update(camera, interiorActive) {
      if (mounts.hall) {
        mounts.hall.group.visible = interiorActive;
        if (interiorActive && camera) cull(mounts.hall, camera);
      }
      if (mounts.garden && camera) {
        const show = !interiorActive;
        mounts.garden.group.visible = show;
        if (show) cull(mounts.garden, camera);
      }
    },
  };
  if (mounts.hallWait) api.addHall(mounts.hallWait);
  if (mounts.gardenWait) api.addGarden(mounts.gardenWait);
  return api;
}

export function requestHallProps(group) {
  mounts.hallWait = group;
  if (pending) pending.then((api) => api.addHall(group));
}

export function requestGardenProps(group, spots) {
  mounts.gardenWait = group;
  mounts.gardenSpots = spots;
  if (pending) pending.then((api) => api.addGarden(group));
}

function hallTables() {
  const tables = [];
  for (const row of HALL_ROWS) {
    for (let z = -32; z <= 30; z += 3) {
      if (Math.abs(row) < 7 && z > STAGE_GAP[0] && z < STAGE_GAP[1]) continue;
      tables.push({ x: row, y: 0, z, yaw: Math.PI / 2 });
    }
  }
  return tables;
}

export function seatsAlong(tables, benchOffset) {
  const dummy = new THREE.Object3D();
  const local = new THREE.Vector3();
  const face = new THREE.Vector3();
  const seats = [];
  tables.forEach((table) => {
    dummy.position.set(table.x, table.y, table.z);
    dummy.rotation.set(0, table.yaw || 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    for (const side of [-1, 1]) {
      for (const along of [-0.46, 0.46]) {
        local.set(along, 0, side * benchOffset);
        local.applyMatrix4(dummy.matrix);
        face.set(0, 0, -side).applyQuaternion(dummy.quaternion);
        seats.push({
          x: local.x,
          y: table.y,
          z: local.z,
          yaw: Math.atan2(face.x, face.z),
          sit: true,
          female: seats.length % 3 === 0,
        });
      }
    }
  });
  return seats;
}

function spawnSet(parent, tables, table, krug, basket, origin) {
  const group = new THREE.Group();
  parent.add(group);
  const tableMeshes = table.parts.map((part) => instanced(part.geometry, part.material, tables.length));
  const krugs = [];
  const baskets = [];
  const dummy = new THREE.Object3D();
  const top = new THREE.Vector3();
  tables.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.yaw || 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    for (const mesh of tableMeshes) mesh.setMatrixAt(i, dummy.matrix);
    top.set(0.42, TABLE_TOP, 0.08).applyMatrix4(dummy.matrix);
    krugs.push({ x: top.x, y: top.y, z: top.z, yaw: spot.yaw || 0 });
    if (i % 3 === 0) {
      top.set(-0.38, TABLE_TOP, -0.1).applyMatrix4(dummy.matrix);
      baskets.push({ x: top.x, y: top.y, z: top.z, yaw: (spot.yaw || 0) + 0.4 });
    }
  });
  const krugMesh = instanced(krug.geometry, krug.material, krugs.length);
  const basketMesh = instanced(basket.geometry, basket.material, Math.max(1, baskets.length));
  fillSimple(krugMesh, krugs);
  fillSimple(basketMesh, baskets);
  basketMesh.count = baskets.length;
  group.add(...tableMeshes, krugMesh, basketMesh);
  return {
    group,
    origin,
    parts: [
      ...tableMeshes.map((mesh) => ({ mesh, spots: tables })),
      { mesh: krugMesh, spots: krugs },
      { mesh: basketMesh, spots: baskets },
    ],
  };
}

function instanced(geometry, material, count) {
  const mat = material;
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.InstancedMesh(geometry, mat, Math.max(1, count));
  mesh.count = count;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function fillSimple(mesh, spots) {
  const dummy = new THREE.Object3D();
  spots.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.yaw || 0, spot.roll || 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
}

function cull(set, camera) {
  const dummy = new THREE.Object3D();
  for (const part of set.parts) {
    let n = 0;
    for (const spot of part.spots) {
      const wx = set.origin.x + spot.x;
      const wz = set.origin.z + spot.z;
      if (Math.hypot(wx - camera.x, wz - camera.z) > FAR) continue;
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(0, spot.yaw || 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      part.mesh.setMatrixAt(n++, dummy.matrix);
    }
    part.mesh.count = n;
    part.mesh.visible = n > 0;
    part.mesh.instanceMatrix.needsUpdate = true;
  }
}

function collectGeometry(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const positions = [];
  const uvs = [];
  const indices = [];
  let material = null;
  const v = new THREE.Vector3();
  root.traverse((node) => {
    if (!node.isMesh) return;
    material = material || (Array.isArray(node.material) ? node.material[0] : node.material);
    const pos = node.geometry.attributes.position;
    const uv = node.geometry.attributes.uv;
    const index = node.geometry.index;
    const base = positions.length / 3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      positions.push(v.x, v.y, v.z);
      if (uv) uvs.push(uv.getX(i), uv.getY(i));
    }
    if (index) {
      for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + base);
    } else {
      for (let i = 0; i < pos.count; i++) indices.push(base + i);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (uvs.length === positions.length / 3 * 2) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return { geo, material, box };
}

function readableMaterial(source) {
  const map = source?.map || null;
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map,
    color: '#ffffff',
    roughness: 0.8,
    metalness: 0,
  });
  mat.side = THREE.DoubleSide;
  return mat;
}

function plankMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f3ddb4';
  ctx.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 64; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#e7c892' : '#f7e6c4';
    ctx.fillRect(0, y, 128, 14);
    ctx.strokeStyle = 'rgba(120, 78, 36, 0.28)';
    ctx.strokeRect(0.5, y + 0.5, 127, 14);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({
    map,
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0,
  });
  mat.side = THREE.DoubleSide;
  return mat;
}

function splitPlanks(geo) {
  const pos = geo.attributes.position;
  const index = geo.index;
  const wood = [];
  const frame = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const triCount = index.count / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = index.getX(t * 3);
    const i1 = index.getX(t * 3 + 1);
    const i2 = index.getX(t * 3 + 2);
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    const ny = ab.x * ac.z - ab.z * ac.x;
    const y = (a.y + b.y + c.y) / 3;
    const horiz = Math.abs(ny) / Math.max(1e-5, ab.length() * ac.length());
    const up = horiz > 0.55 && y > 0.32;
    (up ? wood : frame).push(i0, i1, i2);
  }
  const planks = geo.clone();
  planks.setIndex(wood);
  const legs = geo.clone();
  legs.setIndex(frame);
  return { planks, legs };
}

function fitTable(root) {
  const { geo, material, box } = collectGeometry(root);
  const size = box.getSize(new THREE.Vector3());
  const sx = TABLE_LENGTH / size.x;
  const sy = TABLE_TOP / size.y;
  const sz = sx;
  geo.translate(-box.min.x, -box.min.y, -box.min.z);
  geo.scale(sx, sy, sz);
  geo.computeBoundingBox();
  const fitted = geo.boundingBox;
  geo.translate(-(fitted.min.x + fitted.max.x) / 2, 0, -(fitted.min.z + fitted.max.z) / 2);
  const bench = liftBenches(geo, SEAT);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  const split = splitPlanks(geo);
  return {
    bench,
    parts: [
      { geometry: split.planks, material: plankMaterial() },
      { geometry: split.legs, material: readableMaterial(material) },
    ],
  };
}

function liftBenches(geo, targetSeat) {
  const pos = geo.attributes.position;
  let maxZ = 0;
  for (let i = 0; i < pos.count; i++) maxZ = Math.max(maxZ, Math.abs(pos.getZ(i)));
  const cut = maxZ * 0.46;
  const ys = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (Math.abs(pos.getZ(i)) > cut && y > 0.1 && y < TABLE_TOP * 0.72) ys.push(y);
  }
  ys.sort((a, b) => a - b);
  const seat = ys.length ? ys[Math.floor(ys.length * 0.86)] : targetSeat;
  const delta = targetSeat - seat;
  const legTop = Math.max(0.08, seat - 0.04);
  const raised = targetSeat - 0.04;
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i)) < cut) continue;
    const y = pos.getY(i);
    if (y >= seat - 0.045) pos.setY(i, y + delta);
    else pos.setY(i, y * (raised / legTop));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  let sum = 0;
  let n = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = Math.abs(pos.getZ(i));
    if (z > cut && y > targetSeat - 0.05 && y < targetSeat + 0.07) {
      sum += z;
      n += 1;
    }
  }
  return n ? sum / n : cut;
}

function fitUpright(root, target) {
  const { geo, material, box } = collectGeometry(root);
  const size = box.getSize(new THREE.Vector3());
  const scale = target.height ? target.height / size.y : target.width / Math.max(size.x, size.z);
  geo.translate(-box.min.x, -box.min.y, -box.min.z);
  geo.scale(scale, scale, scale);
  geo.computeBoundingBox();
  const fitted = geo.boundingBox;
  geo.translate(-(fitted.min.x + fitted.max.x) / 2, 0, -(fitted.min.z + fitted.max.z) / 2);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const clean = readableMaterial(material);
  const object = new THREE.Group();
  object.add(new THREE.Mesh(geo, clean));
  return { geometry: geo, material: clean, object };
}

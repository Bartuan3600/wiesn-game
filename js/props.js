import * as THREE from './three.module.js';
import { GLTFLoader } from './loaders/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './loaders/jsm/libs/meshopt_decoder.module.js';
const TABLE_LENGTH = 2.2;
const TABLE_TOP = 0.78;
const SEAT = 0.47;
const KRUG_HEIGHT = 0.2;
const BASKET_WIDTH = 0.3;
const FAR = 60;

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
    gardenTables: (mounts.gardenSpots || []).map((spot) => ({ ...spot })),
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
  for (const side of [-1, 1]) {
    for (const row of [10, 15]) {
      for (let z = -32; z <= 30; z += 3) {
        tables.push({ x: side * row, y: 0, z, yaw: Math.PI / 2 });
      }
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
  const tableMesh = instanced(table.geometry, table.material, tables.length);
  const krugs = [];
  const baskets = [];
  const dummy = new THREE.Object3D();
  const top = new THREE.Vector3();
  tables.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.yaw || 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tableMesh.setMatrixAt(i, dummy.matrix);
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
  group.add(tableMesh, krugMesh, basketMesh);
  return {
    group,
    origin,
    parts: [
      { mesh: tableMesh, spots: tables },
      { mesh: krugMesh, spots: krugs },
      { mesh: basketMesh, spots: baskets },
    ],
  };
}

function instanced(geometry, material, count) {
  const mat = material.clone();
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
  const parts = [];
  let material = null;
  root.traverse((node) => {
    if (!node.isMesh) return;
    const geo = node.geometry.clone();
    geo.applyMatrix4(node.matrixWorld);
    parts.push(geo);
    material = material || node.material;
  });
  const geo = parts.length === 1 ? parts[0] : mergeGeometries(parts);
  return { geo, material: Array.isArray(material) ? material[0] : material, box };
}

function mergeGeometries(parts) {
  let count = 0;
  for (const geo of parts) count += geo.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let hasUv = true;
  const index = [];
  let base = 0;
  let offset = 0;
  for (const geo of parts) {
    const p = geo.attributes.position;
    const u = geo.attributes.uv;
    if (!u) hasUv = false;
    for (let i = 0; i < p.count; i++) {
      pos[(offset + i) * 3] = p.getX(i);
      pos[(offset + i) * 3 + 1] = p.getY(i);
      pos[(offset + i) * 3 + 2] = p.getZ(i);
      if (u) {
        uv[(offset + i) * 2] = u.getX(i);
        uv[(offset + i) * 2 + 1] = u.getY(i);
      }
    }
    if (geo.index) {
      for (let i = 0; i < geo.index.count; i++) index.push(geo.index.getX(i) + base);
    } else {
      for (let i = 0; i < p.count; i++) index.push(base + i);
    }
    base += p.count;
    offset += p.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (hasUv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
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
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return { geometry: geo, material, bench };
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
  const object = new THREE.Group();
  object.add(new THREE.Mesh(geo, material));
  return { geometry: geo, material, object };
}

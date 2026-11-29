import * as THREE from './three.module.js';
import { clone as cloneSkeleton } from './loaders/jsm/utils/SkeletonUtils.js';
import { tents } from './layout.js';
import { isSignature, gardenTables } from './festzelt.js';
import { hackerSeats, hackerTableSpots } from './hacker.js';
import { seatsAlong } from './props.js';

function hash(n) {
  let a = (n + 1) * 0x6d2b79f5;
  a = Math.imul(a ^ (a >>> 15), a | 1);
  return ((a ^ (a >>> 13)) >>> 0) / 4294967296;
}

function findBone(root, pattern) {
  let found = null;
  root.traverse((bone) => {
    if (found || !bone.isBone) return;
    if (pattern.test(bone.name)) found = bone;
  });
  return found;
}

function bendAroundWorldX(bone, angle) {
  bone.updateWorldMatrix(true, false);
  const axis = new THREE.Vector3(1, 0, 0);
  axis.transformDirection(new THREE.Matrix4().copy(bone.matrixWorld).invert());
  bone.rotateOnAxis(axis.normalize(), angle);
}

function bendLegs(root) {
  const thighs = [];
  const shins = [];
  root.traverse((bone) => {
    if (!bone.isBone) return;
    const name = bone.name.toLowerCase();
    if (name.includes('upleg') || name.includes('thigh')) thighs.push(bone);
    else if (name.includes('leg') && !name.includes('up')) shins.push(bone);
  });
  const leftThigh = thighs.find((bone) => /left/i.test(bone.name)) || thighs[0];
  const leftShin = shins.find((bone) => /left/i.test(bone.name)) || shins[0];
  root.updateMatrixWorld(true);
  const thighAngle = solveSwing(leftThigh, leftShin, -0.04, 0.2);
  for (const bone of thighs) bendAroundWorldX(bone, thighAngle);
  root.updateMatrixWorld(true);
  const leftFoot = findBone(root, /leftfoot/i);
  const shinAngle = solveSwing(leftShin, leftFoot, -0.36, -0.05);
  for (const bone of shins) bendAroundWorldX(bone, shinAngle);
  root.updateMatrixWorld(true);
}

function solveSwing(pivot, tip, targetDy, minForward) {
  if (!pivot || !tip) return 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  pivot.getWorldPosition(a);
  tip.getWorldPosition(b);
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  let best = 0;
  let bestErr = 1e9;
  for (let deg = -120; deg <= 120; deg += 2) {
    const th = deg * Math.PI / 180;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const y = dy * c - dz * s;
    const z = dy * s + dz * c;
    if (z < minForward) continue;
    const err = Math.abs(y - targetDy);
    if (err < bestErr) {
      bestErr = err;
      best = th;
    }
  }
  return best;
}

function ownMaterial(source) {
  const mat = source?.clone?.() || new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78 });
  mat.skinning = false;
  mat.normalMap = null;
  mat.aoMap = null;
  if (mat.color) mat.color.set('#ffffff');
  return mat;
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
  geo.computeVertexNormals();
  return geo;
}

function bakePose(proto, sit) {
  const rig = cloneSkeleton(proto.root);
  const target = proto.gender === 'f' ? 1.68 : 1.78;
  rig.scale.setScalar(target / Math.max(0.2, proto.size.height));
  const mixer = new THREE.AnimationMixer(rig);
  const clip = proto.clips.idle || proto.clips.walk;
  if (clip) {
    const action = mixer.clipAction(clip);
    action.play();
    mixer.setTime(0.2);
  }
  rig.updateMatrixWorld(true);
  if (sit) bendLegs(rig);
  rig.updateMatrixWorld(true);
  const anchor = new THREE.Vector3();
  const hip = findBone(rig, /hips|pelvis/i);
  if (hip) hip.getWorldPosition(anchor);
  let geo = null;
  let sourceMat = null;
  rig.traverse((node) => {
    if (!node.isSkinnedMesh || !node.geometry?.attributes?.skinIndex) return;
    geo = bakeGeometry(node);
    sourceMat = node.material;
  });
  mixer.stopAllAction();
  if (!geo) return null;
  if (sit) {
    geo.computeBoundingBox();
    const foot = geo.boundingBox.min.y;
    geo.translate(-anchor.x, -foot, -anchor.z);
    const hipY = anchor.y - foot;
    if (hipY < 0.5) geo.translate(0, 0.5 - hipY, 0);
  }
  else {
    geo.computeBoundingBox();
    const box = geo.boundingBox;
    geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  }
  geo.computeBoundingBox();
  geo.userData.height = Math.max(0.2, geo.boundingBox.max.y - geo.boundingBox.min.y);
  return { geo, material: ownMaterial(sourceMat) };
}

const swayClock = { value: Number(new URLSearchParams(location.search).get('sway')) || 0 };
export function swayNow() {
  return swayClock.value;
}
const swayCam = { value: new THREE.Vector3() };

const SWAY_HEADER = `
attribute float swayPhase;
attribute float swaySpeed;
attribute float swayAmp;
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uOrigin;
uniform float uHip;
`;

const SWAY_BODY = `
{
  vec3 worldGuest = uOrigin + instanceMatrix[3].xyz;
  float lod = 1.0 - smoothstep(28.0, 40.0, distance(worldGuest, uCam));
  float side = sin(uTime * swaySpeed + swayPhase);
  float fore = sin(uTime * swaySpeed * 0.82 + swayPhase * 1.37);
  float laugh = smoothstep(0.9, 0.99, sin(uTime * 0.33 + swayPhase * 2.1));
  float amp = swayAmp * (1.0 + laugh * 2.1) * lod;
  float h = transformed.y;
  float body = clamp((h - 0.12) / max(uHip, 0.25), 0.0, 1.0);
  float roll = side * amp * 0.11 * body;
  float pitch = fore * amp * 0.08 * body;
  vec3 p = transformed;
  float pivot = uHip * 0.92;
  p.y -= pivot;
  float cr = cos(roll);
  float sr = sin(roll);
  float x1 = p.x * cr - p.y * sr;
  float y1 = p.x * sr + p.y * cr;
  float cp = cos(pitch);
  float sp = sin(pitch);
  float y2 = y1 * cp - p.z * sp;
  float z2 = y1 * sp + p.z * cp;
  p.x = x1;
  p.y = y2;
  p.z = z2;
  float head = clamp((h - uHip - 0.28) / 0.28, 0.0, 1.0);
  float hy = side * amp * 0.3 * head;
  float ch = cos(hy);
  float sh = sin(hy);
  float hx = p.x * ch - p.z * sh;
  float hz = p.x * sh + p.z * ch;
  p.x = mix(p.x, hx, head);
  p.z = mix(p.z, hz, head);
  p.y += pivot + fore * amp * 0.012 * body;
  transformed = p;
}
`;

function swayMaterial(source, hip, origin) {
  const mat = source.clone();
  const originU = { value: origin.clone() };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = swayClock;
    shader.uniforms.uCam = swayCam;
    shader.uniforms.uOrigin = originU;
    shader.uniforms.uHip = { value: hip };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `${SWAY_HEADER}\n#include <common>`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY_BODY}`);
  };
  mat.customProgramCacheKey = () => 'wiesn-sway-1';
  return mat;
}

function swayGeometry(src, spots) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', src.attributes.position);
  if (src.attributes.normal) geo.setAttribute('normal', src.attributes.normal);
  if (src.attributes.uv) geo.setAttribute('uv', src.attributes.uv);
  if (src.index) geo.setIndex(src.index);
  geo.boundingBox = src.boundingBox;
  geo.boundingSphere = src.boundingSphere;
  const n = spots.length;
  const phase = new Float32Array(n);
  const speed = new Float32Array(n);
  const amp = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const spot = spots[i];
    const seed = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(Math.round(spot.x * 10), 0x85ebca6b);
    phase[i] = hash(seed) * Math.PI * 2;
    speed[i] = 1.5 + hash(seed + 3) * 1.1;
    amp[i] = 0.7 + hash(seed + 9) * 0.55;
  }
  geo.setAttribute('swayPhase', new THREE.InstancedBufferAttribute(phase, 1));
  geo.setAttribute('swaySpeed', new THREE.InstancedBufferAttribute(speed, 1));
  geo.setAttribute('swayAmp', new THREE.InstancedBufferAttribute(amp, 1));
  return geo;
}

function fill(mesh, spots) {
  const dummy = new THREE.Object3D();
  spots.forEach((spot, i) => {
    dummy.position.set(spot.x, spot.y, spot.z);
    dummy.rotation.set(0, spot.yaw || 0, 0);
    dummy.scale.setScalar(spot.scale || 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const wobble = 0.96 + (i % 5) * 0.01;
    mesh.setColorAt(i, new THREE.Color(wobble, wobble, wobble));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.count = spots.length;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
}

function interiorSpots(countCap, props) {
  const spots = seatsAlong(props.hallTables, props.benchOffset);
  for (let z = -32; z <= 32; z += 3.4) {
    for (const x of [-2.3, 2.3, -7.2, 7.2]) {
      if (Math.abs(x) < 4 && Math.abs(z - 4) < 7) continue;
      spots.push({ x, y: 0, z, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, sit: false, female: spots.length % 2 === 0 });
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spots.push({
      x: Math.cos(a) * 4.2,
      y: 3.62,
      z: 4 + Math.sin(a) * 2.4,
      yaw: a + Math.PI,
      sit: false,
      female: i % 2 === 0,
    });
  }
  return spots.slice(0, countCap);
}

function gardenSpots(props) {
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
  for (const seat of seatsAlong(hackerTableSpots, props.benchOffset)) spots.push(seat);
  return spots;
}

function markLive(spots, limit) {
  const live = [];
  for (let i = 0; i < spots.length && live.length < limit; i += 5) {
    if (!spots[i].sit) continue;
    spots[i].live = true;
    live.push(spots[i]);
  }
  return live;
}

function protoFor(prototypes, index) {
  return prototypes[index % prototypes.length];
}

function namedBone(root, pattern) {
  return findBone(root, pattern);
}

function makeActor(proto, spot, parent, props) {
  const rig = cloneSkeleton(proto.root);
  const target = proto.gender === 'f' ? 1.68 : 1.78;
  rig.scale.setScalar(target / Math.max(0.2, proto.size.height));
  const mixer = new THREE.AnimationMixer(rig);
  const idle = proto.clips.idle || proto.clips.walk;
  if (idle) {
    const action = mixer.clipAction(idle);
    action.play();
    mixer.setTime(0.2 + hash(spot.x * 10) * 0.4);
  }
  rig.updateMatrixWorld(true);
  const standQ = new Map();
  rig.traverse((bone) => {
    if (bone.isBone) standQ.set(bone.name, bone.quaternion.clone());
  });
  bendLegs(rig);
  rig.updateMatrixWorld(true);
  const sitQ = new Map();
  rig.traverse((bone) => {
    if (bone.isBone) sitQ.set(bone.name, bone.quaternion.clone());
  });
  rig.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = false;
    node.frustumCulled = false;
    if (node.material) {
      node.material = node.material.clone();
      if (node.material.color) node.material.color.set('#ffffff');
    }
  });
  const box = new THREE.Box3().setFromObject(rig);
  rig.position.y -= box.min.y;
  const root = new THREE.Group();
  root.add(rig);
  root.position.set(spot.x, spot.y, spot.z);
  root.rotation.y = spot.yaw || 0;
  parent.add(root);
  const pick = (re) => namedBone(rig, re);
  const gesture = Math.floor(hash(spot.z * 3 + spot.x) * 5);
  const hand = pick(/righthand|hand_r/i);
  if (props && (gesture === 0 || gesture === 1) && hand) hand.add(props.makeHandKrug(rig.scale.x));
  return {
    root,
    rig,
    mixer,
    walk: proto.clips.walk || idle,
    standQ,
    sitQ,
    arm: pick(/rightarm$/i),
    fore: pick(/rightforearm$/i),
    hand,
    head: pick(/head$/i),
    spine: pick(/spine$/i) || pick(/spine1/i),
    hips: pick(/hips|pelvis/i),
    home: { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw || 0, hall: parent !== undefined && parent.name !== 'garden-guests' },
    gesture,
    phase: hash(spot.x + spot.z * 9) * 16,
    mode: 'sit',
  };
}

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();

function poseBone(bone, base, ex, ey, ez) {
  if (!bone || !base) return;
  _euler.set(ex, ey, ez);
  _quat.setFromEuler(_euler);
  bone.quaternion.copy(base).multiply(_quat);
}

function blendPose(actor, towardStand) {
  actor.rig.traverse((bone) => {
    if (!bone.isBone) return;
    const sit = actor.sitQ.get(bone.name);
    const stand = actor.standQ.get(bone.name);
    if (!sit || !stand) return;
    bone.quaternion.copy(sit).slerp(stand, towardStand);
  });
}

function stepActor(actor, dt, now) {
  const cycle = (now + actor.phase) % 18;
  if (cycle < 11) {
    actor.mode = 'sit';
    blendPose(actor, 0);
    const g = actor.gesture;
    const w = now * 1.4 + actor.phase;
    const speed = 0.8 + (actor.phase % 1) * 0.7;
    const side = Math.sin(now * speed + actor.phase);
    const fore = Math.sin(now * speed * 0.8 + actor.phase * 1.4);
    const big = g === 0 || g === 1 || g === 3 ? 2.4 : 1;
    const a = 0.04 * big;
    if (g === 0) poseBone(actor.arm, actor.sitQ.get(actor.arm?.name), -1.5, 0, 0.2);
    else if (g === 1) {
      poseBone(actor.arm, actor.sitQ.get(actor.arm?.name), -1.15, 0.1, 0);
      poseBone(actor.fore, actor.sitQ.get(actor.fore?.name), -1.1, 0, 0);
    }
    poseBone(actor.hips, actor.sitQ.get(actor.hips?.name), fore * a * 0.55, side * a * 0.35, side * a);
    let sx = fore * a;
    if (g === 3) sx += Math.sin(w * 3) * 0.12;
    poseBone(actor.spine, actor.sitQ.get(actor.spine?.name), sx, 0, side * a * 0.85);
    let hx = fore * 0.05 * big;
    let hy = side * 0.1 * big;
    if (g === 2) hy = Math.sin(w * 2.2) * 0.45;
    else if (g === 3) { hx = -0.25; hy = Math.sin(w) * 0.2; }
    else if (g === 4) hy = Math.sin(w * 0.7) * 0.55;
    poseBone(actor.head, actor.sitQ.get(actor.head?.name), hx, hy, side * 0.03);
    actor.root.position.set(actor.home.x, actor.home.y, actor.home.z);
    actor.root.rotation.y = actor.home.yaw;
    return;
  }
  if (cycle < 12.4) {
    blendPose(actor, (cycle - 11) / 1.4);
    actor.root.position.y = actor.home.y + ((cycle - 11) / 1.4) * 0.42;
    return;
  }
  if (cycle < 15.2) {
    if (actor.mode !== 'walk') {
      actor.mode = 'walk';
      if (actor.walk) {
        actor.mixer.stopAllAction();
        const action = actor.mixer.clipAction(actor.walk);
        action.reset().play();
      }
    }
    actor.mixer.update(dt);
    const step = cycle - 12.4;
    const dir = step < 1.4 ? 1 : -1;
    const along = dir > 0 ? step : 2.8 - step;
    const yaw = actor.home.yaw;
    actor.root.position.set(
      actor.home.x + Math.sin(yaw) * along * 0.9,
      actor.home.y + 0.42,
      actor.home.z + Math.cos(yaw) * along * 0.9
    );
    actor.root.rotation.y = yaw + (dir > 0 ? 0 : Math.PI);
    return;
  }
  const k = 1 - (cycle - 15.2) / 2.8;
  blendPose(actor, Math.max(0, k));
  actor.root.position.set(actor.home.x, actor.home.y + Math.max(0, k) * 0.42, actor.home.z);
  actor.root.rotation.y = actor.home.yaw;
  actor.mode = 'sit';
}

/**
 * Seated and standing guests are baked idle poses on InstancedMeshes.
 * A few nearby seats stay live so they can toast, talk, and occasionally stand.
 * Waiters inside the Hacker hall keep their own mixers.
 */
export function spawnGuests(scene, prototypes, interiorGroup, { mobile = false, props = null } = {}) {
  const api = { interior: 0, garden: 0, waiters: 0, animated: 0, update() {} };
  if (!prototypes.length) return api;
  const posed = prototypes.map((proto) => {
    const stand = bakePose(proto, false);
    const sit = bakePose(proto, true);
    if (!stand || !sit) return null;
    return { proto, stand: stand.geo, standMat: stand.material, sit: sit.geo, sitMat: sit.material };
  }).filter(Boolean);

  const cap = mobile ? 420 : 640;
  const inside = props ? interiorSpots(cap, props) : [];
  const outside = props ? gardenSpots(props) : [];
  const interiorRoot = new THREE.Group();
  interiorRoot.name = 'interior-guests';
  interiorGroup.add(interiorRoot);
  const gardenRoot = new THREE.Group();
  gardenRoot.name = 'garden-guests';
  scene.add(gardenRoot);

  function scatter(root, spots, key) {
    posed.forEach((entry, index) => {
      const mine = spots.filter((spot, i) => !spot.live && i % posed.length === index);
      if (!mine.length) return;
      const geo = swayGeometry(entry[key], mine);
      const hip = key === 'sit' ? 0.55 : 0.95;
      const origin = root.name === 'interior-guests' ? new THREE.Vector3(0, 0, 3200) : new THREE.Vector3();
      const mat = swayMaterial(key === 'sit' ? entry.sitMat : entry.standMat, hip, origin);
      const mesh = new THREE.InstancedMesh(geo, mat, mine.length);
      fill(mesh, mine);
      root.add(mesh);
    });
  }
  const liveInside = markLive(inside, mobile ? 8 : 12);
  const liveOutside = markLive(outside, mobile ? 8 : 12);
  const sitSpots = inside.filter((s) => s.sit);
  const standSpots = inside.filter((s) => !s.sit);
  scatter(interiorRoot, sitSpots, 'sit');
  scatter(interiorRoot, standSpots, 'stand');
  scatter(gardenRoot, outside.filter((s) => s.sit), 'sit');
  scatter(gardenRoot, outside.filter((s) => !s.sit), 'stand');
  const actors = [
    ...liveInside.map((spot, i) => makeActor(protoFor(prototypes, i), spot, interiorGroup, props)),
    ...liveOutside.map((spot, i) => makeActor(protoFor(prototypes, i + 3), spot, gardenRoot, props)),
  ].filter(Boolean);
  api.actors = actors.length;
  api.interior = inside.length;
  api.garden = outside.length;
  api.heights = posed.slice(0, 3).map((entry) => +entry.sit.userData.height.toFixed(2));
  const size = new THREE.Vector3();
  posed[0].stand.boundingBox.getSize(size);
  api.standBox = [size.x, size.y, size.z].map((n) => +n.toFixed(2));
  api.verts = posed[0].stand.attributes.position.count;

  const waiters = [];
  const staff = prototypes.filter((p) => /waiter|kellner|waitress|bedienung/i.test(p.file));
  const women = prototypes.filter((p) => p.gender === 'f');
  const chosen = women.length ? women : (staff.length ? staff : prototypes.slice(0, 2));
  const lanes = [-2.3, 2.3, -7.2, 7.2];
  for (let i = 0; i < 8; i++) {
    const proto = chosen[i % chosen.length];
    const cloned = cloneSkeleton(proto.root);
    const scale = (proto.gender === 'f' ? 1.68 : 1.78) / proto.size.height;
    cloned.scale.setScalar(scale);
    cloned.position.y = -proto.size.minY * scale;
    cloned.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = false;
      node.frustumCulled = false;
      if (node.material) {
        node.material = node.material.clone();
        if (node.material.color) node.material.color.set('#ffffff');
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
    const x = lanes[i % lanes.length];
    const z = -30 + (i % 4) * 14;
    let hand = null;
    cloned.traverse((bone) => {
      if (!hand && bone.isBone && /righthand|hand_r/i.test(bone.name)) hand = bone;
    });
    if (props && hand) {
      for (let k = 0; k < 3; k++) {
        const mug = props.makeHandKrug(scale);
        mug.position.set(0.02, 0.04 + k * 0.09, 0.04);
        hand.add(mug);
      }
    }
    root.position.set(x, 0, z);
    interiorGroup.add(root);
    waiters.push({ root, mixer, x, z, dir: i % 2 ? 1 : -1 });
  }
  api.waiters = waiters.length;
  api.animated = waiters.length;

  api.update = (dt, interiorActive, camera) => {
    gardenRoot.visible = !interiorActive;
    swayClock.value += dt;
    if (camera) swayCam.value.copy(camera);
    const now = swayClock.value;
    for (const actor of actors) {
      const inHall = actor.home.hall;
      if (inHall !== interiorActive) continue;
      stepActor(actor, dt, now);
    }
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

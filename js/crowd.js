import * as THREE from './three.module.js';
import { GLTFLoader } from './loaders/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from './loaders/jsm/utils/SkeletonUtils.js';
import { groundY } from './layout.js';
import { tents } from './layout.js';
import { spawnGuests } from './guests.js';

const MALE_TINTS = ['#f7f1e8', '#e7d5c4', '#d5deef', '#e3f0d8', '#f3ddd8', '#e6e2da', '#d9d3cc', '#f0e4c4', '#e8d8d0', '#dfe8e4'];
const FEMALE_TINTS = ['#f8e4ea', '#f3d5c8', '#e4d4ee', '#dce6f6', '#e7f0d8', '#f6ece4', '#ead8d0', '#f4e0c8', '#e8dce8', '#f7eee8'];
const LANES = [
  { e: 3.6, n0: -40, n1: 360 },
  { e: 11.6, n0: -30, n1: 350 },
  { e: 168, n0: -210, n1: 290 },
  { e: 174.5, n0: -190, n1: 270 },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function measure(object) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  return { height: Math.max(0.01, box.getSize(new THREE.Vector3()).y), minY: box.min.y };
}

function doorSpot(tent, side) {
  const out = 4.4;
  let e = tent.e;
  let n = tent.n;
  let yaw = 0;
  if (tent.door === 'east') { e += tent.ew / 2 + out; n += side * 1.35; yaw = -Math.PI / 2; }
  else if (tent.door === 'west') { e -= tent.ew / 2 + out; n += side * 1.35; yaw = Math.PI / 2; }
  else if (tent.door === 'north') { n += tent.ns / 2 + out; e += side * 1.35; yaw = Math.PI; }
  else { n -= tent.ns / 2 + out; e += side * 1.35; yaw = 0; }
  return { e, n, yaw };
}

function blockedByTent(e, n) {
  return tents.some((tent) => Math.abs(e - tent.e) < tent.ew / 2 + 0.3 && Math.abs(n - tent.n) < tent.ns / 2 + 0.3);
}

/**
 * Meshy crowd. Each GLB in models/npc/manifest.json is loaded once.
 * Instances are SkeletonUtils clones with their own mixer.
 * Beyond 60 m they hide and freeze. Mid range updates the mixer less often.
 */
export function createCrowd(scene, { count = 64, interior = null, mobile = false } = {}) {
  const people = [];
  const api = {
    ready: false,
    count: 0,
    visible: 0,
    update() { return []; },
  };

  const loader = new GLTFLoader();
  fetch('models/npc/manifest.json').then((response) => response.json()).then(async (manifest) => {
    const list = Array.isArray(manifest) ? manifest : [];
    const prototypes = [];
    for (const entry of list) {
      try {
        const gltf = await loader.loadAsync(`models/npc/${entry.file}`);
        const root = gltf.scene || gltf.scenes[0];
        const size = measure(root);
        const clips = {};
        for (const clip of gltf.animations || []) {
          const name = clip.name.toLowerCase();
          if (name.includes('walk')) clips.walk = clip;
          else if (name.includes('idle') || name.includes('stand')) clips.idle = clip;
          else if (name.includes('run')) clips.run = clip;
        }
        prototypes.push({ root, size, clips, gender: entry.gender === 'f' ? 'f' : 'm', file: entry.file });
      } catch (error) {
        console.warn('NPC übersprungen', entry.file, error);
      }
    }
    if (!prototypes.length) return;
    if (interior) {
      try {
        api.guests = spawnGuests(scene, prototypes, interior, { mobile });
        api.guestStats = {
          interior: api.guests.interior,
          garden: api.guests.garden,
          waiters: api.guests.waiters,
        };
      } catch (error) {
        console.error(error);
        const node = document.getElementById('testOut');
        if (node) {
          node.hidden = false;
          node.textContent = JSON.stringify({ pass: false, error: String(error && error.stack || error) });
        }
      }
    }
    spawn(prototypes);
    api.ready = true;
    api.count = people.length;
    api.debug = people.slice(0, 6).map((person) => ({
      e: +person.e.toFixed(1),
      n: +person.n.toFixed(1),
      y: +person.root.position.y.toFixed(2),
      scale: +person.root.children[0].scale.x.toFixed(3),
      mode: person.mode,
      gender: person.gender,
    }));
  }).catch((error) => {
    console.warn('NPC-Manifest fehlt', error);
    const node = document.getElementById('toast');
    if (node) { node.hidden = false; node.textContent = 'NPC: ' + error.message; }
  });

  function spawn(prototypes) {
    const rand = mulberry32(0x51e5);
    const idleSpots = [];
    const walkSpots = [];
    const halls = tents.filter((tent) => tent.kind === 'big' || tent.kind === 'oide');
    for (const tent of halls) {
      for (const side of [-1, 1]) {
        const spot = doorSpot(tent, side);
        if (!blockedByTent(spot.e, spot.n)) idleSpots.push({ ...spot, mode: 'idle' });
      }
    }
    const standCount = Math.min(idleSpots.length, Math.max(8, Math.round(count * 0.18)));
    const walkCount = Math.max(0, count - standCount);
    for (let i = 0; i < walkCount; i++) {
      const lane = i < walkCount * 0.88 ? LANES[i % 2] : LANES[2 + (i % 2)];
      const span = lane.n1 - lane.n0;
      const n = lane.n0 + ((i * 19) % Math.max(1, Math.floor(span)));
      walkSpots.push({
        e: lane.e + ((i % 5) - 2) * 0.15,
        n,
        yaw: i % 2 ? Math.PI : 0,
        dir: i % 2 ? 1 : -1,
        min: lane.n0,
        max: lane.n1,
        lane: lane.e,
        mode: 'walk',
      });
    }
    const chosen = [...idleSpots.slice(0, standCount), ...walkSpots.slice(0, walkCount)];
    chosen.forEach((spot, index) => {
      const proto = prototypes[index % prototypes.length];
      const person = makePerson(proto, spot, index, rand);
      people.push(person);
      scene.add(person.root);
    });
    api.update = update;
  }

  function makePerson(proto, spot, index, rand) {
    const gender = proto.gender;
    const tintHex = (gender === 'f' ? FEMALE_TINTS : MALE_TINTS)[Math.floor(rand() * (gender === 'f' ? FEMALE_TINTS.length : MALE_TINTS.length))];
    const height = gender === 'f' ? 1.65 + rand() * 0.13 : 1.72 + rand() * 0.18;
    const cloned = cloneSkeleton(proto.root);
    const scale = height / proto.size.height;
    cloned.scale.setScalar(scale);
    cloned.traverse((node) => {
      if (!node.isMesh) return;
      const tint = new THREE.Color(tintHex);
      const paint = (source) => {
        const material = source?.clone ? source.clone() : source;
        if (material?.color) material.color.copy(tint);
        return material;
      };
      node.material = Array.isArray(node.material) ? node.material.map(paint) : paint(node.material);
      node.castShadow = false;
      node.receiveShadow = false;
      node.frustumCulled = false;
    });
    const root = new THREE.Group();
    cloned.position.y = -proto.size.minY * scale;
    root.add(cloned);
    const mixer = new THREE.AnimationMixer(cloned);
    const clip = proto.clips[spot.mode] || proto.clips.walk || proto.clips.idle;
    let action = null;
    if (clip) {
      action = mixer.clipAction(clip);
      action.enabled = true;
      action.play();
      action.time = rand() * clip.duration;
      action.setEffectiveTimeScale(0.92 + rand() * 0.16);
    }
    root.position.set(spot.e, groundY(spot.e), -spot.n);
    root.rotation.y = spot.yaw;
    return {
      root,
      mixer,
      action,
      e: spot.e,
      n: spot.n,
      yaw: spot.yaw,
      dir: spot.dir || 0,
      min: spot.min,
      max: spot.max,
      lane: spot.lane,
      mode: spot.mode,
      gender,
      tick: index % 3,
      debt: 0,
    };
  }

  function update(dt, camera, player, interiorActive = false) {
    const circles = [];
    let visible = 0;
    let animated = 0;
    const near = [];
    for (const person of people) {
      const px = camera ? camera.x : person.e;
      const pz = camera ? camera.z : -person.n;
      const dist = Math.hypot(person.e - px, -person.n - pz);
      const show = !interiorActive && dist < 42;
      person.root.visible = show;
      if (!show) continue;
      person._dist = dist;
      near.push(person);
    }
    near.sort((a, b) => a._dist - b._dist);
    const mixerCap = 12;
    for (let i = 0; i < near.length; i++) {
      const person = near[i];
      visible += 1;
      if (person.mode === 'walk') stepWalker(person, dt, player);
      person.root.position.set(person.e, groundY(person.e), -person.n);
      person.root.rotation.y = person.yaw;
      if (i < mixerCap) {
        person.mixer.update(dt);
        animated += 1;
      }
      if (player && Math.hypot(person.e - player.x, -person.n - player.z) < 8) {
        circles.push({ x: person.e, z: -person.n, r: 0.42 });
      }
    }
    if (api.guests) api.guests.update(dt, interiorActive);
    api.visible = visible;
    api.animated = animated + (interiorActive && api.guests ? api.guests.animated : 0);
    return circles;
  }

  function stepWalker(person, dt, player) {
    let slowed = false;
    for (const other of people) {
      if (other === person || other.mode !== 'walk' || other.dir !== person.dir) continue;
      const ahead = (other.n - person.n) * person.dir;
      if (ahead > 0 && ahead < 1.35 && Math.abs(other.e - person.e) < 0.85) {
        slowed = true;
        break;
      }
    }
    let speed = slowed ? 0.35 : 1.15;
    if (player) {
      const ahead = (-player.z - person.n) * person.dir;
      const side = person.e - player.x;
      if (ahead > 0 && ahead < 1.7 && Math.abs(side) < 0.95) {
        speed = 0.4;
        person.e += Math.sign(side || 1) * dt * 0.9;
      }
    }
    person.n += person.dir * dt * speed;
    if (person.n > person.max || person.n < person.min) {
      person.dir *= -1;
      person.n = THREE.MathUtils.clamp(person.n, person.min, person.max);
    }
    person.yaw = person.dir > 0 ? Math.PI : 0;
    if (person.lane != null) person.e += (person.lane - person.e) * Math.min(1, dt * 0.8);
  }

  return api;
}

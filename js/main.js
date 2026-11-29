import * as THREE from './three.module.js';
import { spawn, groundY, placeName, tents, rides } from './layout.js';
import { createWorld } from './world.js';
import { createCollision } from './collide.js';
import { createInput, moveVector } from './input.js';
import { createPlayerController } from './player.js';
import { createCrowd } from './crowd.js';
import { createUI } from './ui.js';
import { createInterior } from './interior.js';
import { createPost } from './post.js';

window.addEventListener('error', (event) => {
  const node = document.getElementById('toast');
  if (!node) return;
  node.hidden = false;
  node.textContent = String(event.message || event.error || 'Fehler');
});

const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';
const mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 820;
const shadows = !mobile && shot !== 'overview';

const scene = new THREE.Scene();
scene.background = new THREE.Color(shot === 'overview' ? '#d9c7a6' : '#e39a52');
if (shot !== 'overview') scene.fog = new THREE.FogExp2('#e39a52', 0.0044);

const renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = shot === 'overview' ? 1.22 : 1.12;
renderer.shadowMap.enabled = shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.querySelector('#game').appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xffe0c2, 0x7d6244, 1.45);
scene.add(hemi);
hemi.intensity = 1.75;
const sun = new THREE.DirectionalLight(0xffb060, 2.65);
sun.castShadow = shadows;
if (shadows) {
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 150;
  const span = 48;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
}
scene.add(sun, sun.target);

const world = createWorld(scene, { shadows });
const collision = createCollision(world.boxes);

const player = new THREE.Group();
scene.add(player);
const rig = createPlayerController(player);
const playerUrl = params.get('player') || 'models/player.glb';
const facing = params.has('facing') ? Number(params.get('facing')) : 0;
rig.load(playerUrl, { yaw: Number.isFinite(facing) ? facing : Math.PI }).then((info) => {
  api.playerReady = true;
  api.playerClips = info.clips;
  api.playerUrl = info.url;
}).catch((error) => {
  const node = document.getElementById('toast');
  if (!node) return;
  node.hidden = false;
  node.textContent = 'Figur konnte nicht geladen werden: ' + error.message;
});
const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.55, 14),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
scene.add(blob);

const input = createInput(renderer.domElement);
const npcQuery = Number(params.get('npcs'));
const ui = createUI();
const interior = createInterior(scene);
const crowd = createCrowd(scene, {
  count: Number.isFinite(npcQuery) && npcQuery > 0 ? Math.min(140, npcQuery) : (mobile ? 96 : 128),
  interior: interior.group,
  mobile,
});
let rich = !mobile && shot !== 'overview';
const post = rich ? createPost(renderer) : null;

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 28, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: world.sunDir.clone() }, night: { value: 0 } },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 sun;
      uniform float night;
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 col = mix(vec3(0.95, 0.58, 0.28), vec3(0.55, 0.68, 0.84), smoothstep(0.08, 0.62, h));
        col = mix(vec3(0.86, 0.4, 0.18), col, smoothstep(-0.15, 0.1, h));
        float disc = pow(max(dot(dir, normalize(sun)), 0.0), 90.0);
        float glow = pow(max(dot(dir, normalize(sun)), 0.0), 5.0);
        col += vec3(1.0, 0.82, 0.5) * disc;
        col += vec3(0.9, 0.45, 0.18) * glow * 0.28;
        col = mix(col, vec3(0.04, 0.06, 0.12), night);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
sky.frustumCulled = false;
sky.renderOrder = -1;
scene.add(sky);

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.2, 1800);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2200);

const POSES = {
  third: { e: 8, n: 100, yaw: 0, pitch: 0.34, zoom: 1 },
  walk: { e: 8, n: 160, yaw: 0, pitch: 0.32, zoom: 1.02 },
  run: { e: 8, n: 200, yaw: 0, pitch: 0.3, zoom: 1.08 },
  avenue: { e: 8, n: 70, yaw: -0.15, pitch: 0.32, zoom: 1 },
  map: { e: 8, n: 140, yaw: 0, pitch: 0.4, zoom: 1 },
  wheel: { e: 70, n: -180, yaw: -0.38, pitch: 0.32, zoom: 1.05 },
  entrance: { e: -6.2, n: 156, yaw: -Math.PI / 2, pitch: 0.32, zoom: 1 },
  hacker: { e: -2.5, n: 156, yaw: -Math.PI / 2, pitch: 0.18, zoom: 0.78 },
  hackerfront: { e: 8, n: 168, yaw: -Math.PI / 2, pitch: 0.14, zoom: 1.35 },
  hacker34: { e: 14, n: 102, yaw: -2.55, pitch: 0.18, zoom: 1.15 },
  hackergarden: { e: -32, n: 120, yaw: Math.PI / 2, pitch: 0.32, zoom: 0.9 },
  gardenside: { e: -47.2, n: 119.3, yaw: Math.PI / 2, pitch: 0.42, zoom: 0.62 },
  garden34: { e: -46.2, n: 120.6, yaw: 1.15, pitch: 0.48, zoom: 0.58 },
  hallside: { e: 8.4, n: 0, yaw: 0, pitch: 0.2, zoom: 0.55 },
  hall34: { e: 6.2, n: 0, yaw: 0.7, pitch: 0.25, zoom: 0.6 },
  hof: { e: 1, n: 252, yaw: -Math.PI / 2, pitch: 0.16, zoom: 0.72 },
  loewen: { e: 12, n: -70, yaw: Math.PI / 2, pitch: 0.16, zoom: 0.72 },
  street: { e: 8, n: 100, yaw: -Math.PI / 2, pitch: 0.28, zoom: 1.2 },
  hofclose: { e: 12, n: 252, yaw: -Math.PI / 2, pitch: 0.16, zoom: 0.82 },
  paulaner: { e: 10, n: -70, yaw: -Math.PI / 2, pitch: 0.18, zoom: 0.82 },
  loewenclose: { e: 16, n: -70, yaw: Math.PI / 2, pitch: 0.15, zoom: 0.75 },
  brauclose: { e: 14, n: 44, yaw: Math.PI / 2, pitch: 0.15, zoom: 0.75 },
  augustclose: { e: 12, n: 158, yaw: Math.PI / 2, pitch: 0.15, zoom: 0.75 },
  schotten: { e: 8, n: 50, yaw: -Math.PI / 2, pitch: 0.18, zoom: 0.82 },
};

function applyPose(pose) {
  player.position.set(pose.e, groundY(pose.e), -pose.n);
  player.rotation.y = pose.yaw;
  input.state.yaw = pose.yaw;
  input.state.pitch = pose.pitch;
  input.state.zoom = pose.zoom;
}

applyPose(POSES[shot] || { e: spawn.e, n: spawn.n, yaw: spawn.yaw, pitch: 0.34, zoom: 1 });

function chaseOffset() {
  const yaw = input.state.yaw;
  const pitch = input.state.pitch;
  const dist = 5.15 * input.state.zoom;
  const back = Math.max(2.15, dist * Math.cos(pitch));
  const lift = 1.05 + dist * Math.sin(pitch) * 0.72;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const shoulder = 0.48;
  return {
    back,
    lift,
    position: new THREE.Vector3(
      player.position.x - sin * back + cos * shoulder,
      player.position.y + lift,
      player.position.z - cos * back - sin * shoulder
    ),
  };
}
camera.position.copy(chaseOffset().position);
const lookAt = new THREE.Vector3(player.position.x, player.position.y + 1.28, player.position.z);
camera.lookAt(lookAt);

function slideInterior(dx, dz) {
  let x = player.position.x;
  let z = player.position.z;
  if (!interior.blocked(x + dx, z, radius)) x += dx;
  if (!interior.blocked(x, z + dz, radius)) z += dz;
  return { x, z };
}

function fitOrtho() {
  const aspect = innerWidth / innerHeight;
  const e0 = -320;
  const e1 = 400;
  const n0 = -610;
  const n1 = 470;
  const cx = (e0 + e1) / 2;
  const cz = -((n0 + n1) / 2);
  let halfW = (e1 - e0) / 2;
  let halfH = (n1 - n0) / 2;
  if (halfW / halfH > aspect) halfH = halfW / aspect;
  else halfW = halfH * aspect;
  ortho.left = -halfW;
  ortho.right = halfW;
  ortho.top = halfH;
  ortho.bottom = -halfH;
  ortho.up.set(0, 0, -1);
  ortho.position.set(cx, 800, cz);
  ortho.lookAt(cx, 0, cz);
  ortho.updateProjectionMatrix();
}

let started = false;
let phase = 0;
const clock = new THREE.Clock();
const radius = 0.42;

function begin() {
  started = true;
  document.body.classList.add('playing');
  renderer.domElement.focus();
}

document.getElementById('start').addEventListener('click', begin);
let night = false;
function applyDayNight() {
  hemi.color.set(night ? 0x33445c : 0xffe0c2);
  hemi.groundColor.set(night ? 0x1a120c : 0x7d6244);
  hemi.intensity = night ? 0.42 : 1.75;
  sun.color.set(night ? 0x9bb4ff : 0xffb060);
  sun.intensity = night ? 0.28 : 2.65;
  const fogCol = night ? '#141a28' : '#e39a52';
  scene.background.set(fogCol);
  if (scene.fog && !interior.active) scene.fog.color.set(fogCol);
  sky.material.uniforms.night.value = night ? 1 : 0;
  const lightBtn = document.getElementById('pauseLight');
  if (lightBtn) lightBtn.textContent = night ? 'Licht · Nacht' : 'Licht · Tag';
}
document.getElementById('pauseBtn').addEventListener('click', () => ui.setPaused(true));
document.getElementById('resumeBtn').addEventListener('click', () => ui.setPaused(false));
document.getElementById('pauseMap').addEventListener('click', () => {
  ui.setPaused(false);
  ui.setMapOpen(true);
});
document.getElementById('pauseLight').addEventListener('click', () => {
  night = !night;
  applyDayNight();
});
document.getElementById('pauseFull').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
});
document.getElementById('pauseHelp').addEventListener('click', () => {
  const box = document.getElementById('helpBox');
  box.hidden = !box.hidden;
});
if (params.has('autostart') || shot) begin();
if (shot === 'overview') document.body.classList.add('is-overview');
if (shot === 'map') ui.setMapOpen(true);
if (shot === 'interior' || shot.startsWith('hall')) {
  const pose = interior.enter({ x: player.position.x, z: player.position.z, yaw: 0 });
  player.position.set(pose.x, 0, pose.z);
  player.rotation.y = 0;
  input.state.yaw = 0;
  if (shot.startsWith('hall')) {
    const view = POSES[shot];
    player.position.set(view.e, 0, pose.z + (shot === 'hallside' ? 12 : 11));
    player.rotation.y = view.yaw;
    input.state.yaw = view.yaw;
    input.state.pitch = view.pitch;
    input.state.zoom = view.zoom;
  }
  if (scene.fog) scene.fog.density = 0.0065;
  camera.position.copy(chaseOffset().position);
  lookAt.set(player.position.x, 1.1, player.position.z + 1.1);
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyQ') {
    rich = !rich;
    if (world.dressing) world.dressing.setRich(rich);
    document.body.classList.toggle('quality-low', !rich);
  }
  if (e.code === 'KeyB' && post) post.setBlur(post.blur > 0 ? 0 : 0.45);
});

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  world.update(time, camera.position);
  const circles = crowd.update(dt, camera.position, player.position, interior.active);
  const edges = input.sample();
  if (shot === 'walk' || shot === 'run') {
    input.state.forward = 1;
    input.state.strafe = 0;
    input.state.sprint = shot === 'run';
  }

  const gait = applyLocomotion(dt, circles);
  const airborne = stepVertical(dt, edges.jump);
  rig.update(dt, gait.speed, gait.sprint, airborne);
  blob.position.set(player.position.x, player.position.y + 0.04, player.position.z);

  const e = player.position.x;
  const n = -player.position.z;
  ui.setStreet(interior.active ? 'Hackerzelt' : placeName(e, n));
  ui.setClock(time);
  let near = null;
  if (!interior.active) {
    for (const door of world.doors) {
      if (door.kind === 'stall') continue;
      if (Math.hypot(player.position.x - door.x, player.position.z - door.z) < door.reach) {
        near = door;
        break;
      }
    }
  }
  let prompt = null;
  if (interior.active) {
    if (interior.nearExit(player.position.x, player.position.z)) prompt = 'E  –  Zelt verlassen';
    else if (interior.nearTable(player.position.x, player.position.z)) prompt = 'E  –  Freien Platz am Stammtisch ergattern';
    if (edges.interact && !ui.mapOpen && !ui.paused && interior.nearExit(player.position.x, player.position.z)) {
      const back = interior.leave();
      if (back) {
        player.position.set(back.x, groundY(back.x), back.z);
        input.state.yaw = back.yaw;
        player.rotation.y = back.yaw;
      }
      if (scene.fog) scene.fog.density = 0.0044;
      camera.position.copy(chaseOffset().position);
    } else if (edges.interact && !ui.mapOpen && !ui.paused && interior.nearTable(player.position.x, player.position.z)) {
      ui.toast('Der Stammtisch ist voll.');
    }
  } else if (near) {
    prompt = 'E  –  Zelt betreten';
    if (edges.interact && !ui.mapOpen && !ui.paused) {
      if (near.id === 'hacker') {
        const pose = interior.enter({ x: player.position.x, z: player.position.z, yaw: input.state.yaw });
        player.position.set(pose.x, 0, pose.z);
        player.rotation.y = pose.yaw;
        input.state.yaw = pose.yaw;
        if (scene.fog) scene.fog.density = 0.0065;
        camera.position.copy(chaseOffset().position);
      } else ui.toast(`${near.name}: der Saal ist noch zu.`);
    }
  }
  const nearNpc = !prompt && circles.some((c) => Math.hypot(player.position.x - c.x, player.position.z - c.z) < 1.6);
  if (nearNpc) prompt = 'E  –  Hallo sagen';
  if (edges.interact && nearNpc && !ui.mapOpen && !ui.paused) ui.toast('Servus!');
  ui.setPrompt(started && prompt && !ui.mapOpen && !ui.paused ? prompt : null);
  if (edges.pauseToggle && started) {
    if (ui.mapOpen) ui.setMapOpen(false);
    else ui.setPaused(!ui.paused);
  }
  if (edges.mapToggle && started && !ui.paused) ui.setMapOpen(!ui.mapOpen);
  ui.draw(e, n, input.state.yaw);

  const px = player.position.x;
  const py = player.position.y;
  const pz = player.position.z;
  sun.target.position.set(px, 0, pz);
  const aim = world.sunDir;
  sun.position.set(px + aim.x * 80, py + aim.y * 80, pz + aim.z * 80);

  if (shot === 'overview') {
    fitOrtho();
    sky.position.copy(ortho.position);
    renderer.render(scene, ortho);
  } else {
    const yaw = input.state.yaw;
    const aimed = chaseOffset();
    const back = aimed.back;
    let span = back;
    const lift = aimed.lift;
    for (let i = 0; i < 7; i++) {
      const x = px - Math.sin(yaw) * span;
      const z = pz - Math.cos(yaw) * span;
      const y = py + lift * (span / back);
      if (y > 15 || interior.active || !collision.blocked(x, z, 0.25)) break;
      span *= 0.7;
    }
    const want = new THREE.Vector3(
      px - Math.sin(yaw) * span,
      py + lift * (span / back),
      pz - Math.cos(yaw) * span
    );
    const k = 1 - Math.exp(-4.2 * dt);
    camera.position.lerp(want, k);
    lookAt.lerp(new THREE.Vector3(px + Math.sin(yaw) * 1.1, py + 1.28, pz + Math.cos(yaw) * 1.1), k);
    camera.lookAt(lookAt);
    sky.position.copy(camera.position);
    if (post) post.render(scene, camera);
    else renderer.render(scene, camera);
  }

  api.frames++;
  if (params.get('test') === 'crowd' && !api.crowdDone) {
    const node = document.getElementById('testOut');
    node.hidden = false;
    if (!crowd.ready) {
      node.textContent = JSON.stringify({ pass: false, ready: false, frames: api.frames });
    }
  }
  if (params.get('test') === 'crowd' && crowd.ready && !api.crowdDone) {
    api.crowdSamples = api.crowdSamples || [];
    api.crowdSamples.push(dt);
    if (api.crowdSamples.length >= 30) {
      api.crowdDone = true;
      const avg = api.crowdSamples.reduce((sum, value) => sum + value, 0) / api.crowdSamples.length;
      const report = {
        pass: crowd.count > 0 && !document.getElementById('toast').textContent,
        count: crowd.count,
        visible: crowd.visible,
        debug: crowd.debug,
        fps: Math.round(1 / Math.max(avg, 0.001)),
        avgMs: Math.round(avg * 1000),
      };
      const node = document.getElementById('testOut');
      node.hidden = false;
      node.textContent = JSON.stringify(report);
      api.crowdTest = report;
    }
  }
  if (!api.ready) {
    api.ready = true;
    if (params.get('test') === '1' && !params.has('hold')) api.test = selfTest();
    if (params.get('test') === 'touch' && !api.touchStarted) {
      api.touchStarted = true;
      runTouchTest();
    }
    if (params.get('test') === 'hud' && !api.hudStarted) {
      api.hudStarted = true;
      runHudTest();
    }
  }
  if (params.get('test') === '1' && params.has('hold') && !api.test && api.frames > 40) {
    api.test = selfTest();
  }
  if (params.get('test') === 'collide' && !api.collideDone && api.frames > 8) {
    api.collideDone = true;
    const report = runCollideTest();
    const node = document.getElementById('testOut');
    node.hidden = false;
    node.textContent = JSON.stringify(report);
    api.collideTest = report;
  }
  if (params.get('test') === 'fps' && !api.fpsDone && crowd.guests && api.frames > 30) {
    api.fpsSamples = api.fpsSamples || [];
    api.fpsSamples.push(dt);
    if (api.fpsSamples.length >= 24) {
      api.fpsDone = true;
      const avg = api.fpsSamples.reduce((sum, value) => sum + value, 0) / api.fpsSamples.length;
      const report = {
        pass: crowd.guests.interior >= 200 && !document.getElementById('toast').textContent,
        fps: Math.round(1 / Math.max(avg, 0.001)),
        avgMs: Math.round(avg * 1000),
        interior: crowd.guests.interior,
        garden: crowd.guests.garden,
        waiters: crowd.guests.waiters,
        heights: crowd.guests.heights,
        standBox: crowd.guests.standBox,
        verts: crowd.guests.verts,
        streetVisible: crowd.visible,
        animated: crowd.animated,
        interiorOn: interior.active,
      };
      const node = document.getElementById('testOut');
      node.hidden = false;
      node.textContent = JSON.stringify(report);
      api.fpsTest = report;
    }
  }
}

const api = {
  ready: false,
  frames: 0,
  player,
  collision,
  input: input.state,
  collision,
  doors: world.doors,
  placeName,
  groundY,
  tents: tents.length,
  rides: rides.length,
  shot,
};
window.__WIESN__ = api;

let vy = 0;
function stepVertical(dt, jump) {
  const floor = interior.active ? 0 : groundY(player.position.x);
  const grounded = player.position.y <= floor + 0.06 && vy <= 0.02;
  if (jump && grounded && started && !ui.mapOpen && !ui.paused && shot !== 'overview') vy = 7.6;
  if (ui.paused || !started) {
    player.position.y = floor;
    vy = 0;
    return false;
  }
  vy -= 24 * dt;
  let y = player.position.y + vy * dt;
  let air = true;
  if (y <= floor) {
    y = floor;
    vy = 0;
    air = false;
  }
  player.position.y = y;
  return air;
}

function runCollideTest() {
  const ids = ['hacker', 'hofbraeu', 'loewen', 'paulaner', 'schottenhamel', 'augustiner', 'braeurosl', 'ochsen'];
  const probes = ids.map((id) => {
    const t = tents.find((tent) => tent.id === id);
    return t ? probeSolidWall(t) : { id, missing: true, blocked: false, penetrated: true };
  });
  const pose = interior.enter({ x: 0, z: 0, yaw: 0 });
  const aisle = interior.blocked(2.4, pose.z + 6, 0.42);
  const hallWall = interior.blocked(22.1, pose.z + 6, 0.42);
  interior.leave();
  const pass = probes.every((p) => p.blocked && !p.penetrated) && hallWall && !aisle;
  return { pass, hallWall, aisleFree: !aisle, probes };
}

function probeSolidWall(t) {
  const side = t.door === 'east' ? 'west' : t.door === 'west' ? 'east' : t.door === 'north' ? 'south' : 'north';
  let x = t.e;
  let z = -t.n;
  let dirX = 0;
  let dirZ = 0;
  let wallX = t.e;
  let wallZ = -t.n;
  if (side === 'west' || side === 'east') {
    wallX = t.e + (side === 'east' ? t.ew / 2 : -t.ew / 2);
    x = wallX + (side === 'east' ? 2.4 : -2.4);
    dirX = side === 'east' ? -1 : 1;
  } else {
    wallZ = -(t.n + (side === 'north' ? t.ns / 2 : -t.ns / 2));
    z = wallZ + (side === 'north' ? -2.4 : 2.4);
    dirZ = side === 'north' ? 1 : -1;
  }
  for (let i = 0; i < 28; i++) {
    const next = collision.move(x, z, dirX * 0.35, dirZ * 0.35, 0.42);
    x = next.x;
    z = next.z;
  }
  const penetrated = side === 'west' || side === 'east'
    ? (dirX > 0 ? x > wallX + 0.35 : x < wallX - 0.35)
    : (dirZ > 0 ? z > wallZ + 0.35 : z < wallZ - 0.35);
  const blocked = collision.blocked(wallX, wallZ, 0.42);
  return { id: t.id, side, blocked, penetrated };
}

function applyLocomotion(dt, circles) {
  const idle = { speed: 0, sprint: false };
  if (!started || ui.mapOpen || ui.paused || shot === 'overview') return idle;
  let f = input.state.forward;
  let s = input.state.strafe;
  const mag = Math.hypot(f, s);
  const moving = mag > 0.08;
  if (mag > 0) { f /= mag; s /= mag; }
  const run = input.state.sprint || (input.state.usingStick && mag > 0.82);
  const scale = input.state.usingStick ? Math.min(1, mag) : 1;
  const speed = moving ? (run ? 8.4 : 4.35) * scale : 0;
  const yaw = input.state.yaw;
  const step = moveVector(yaw, f, s);
  const dx = step.x * speed * dt;
  const dz = step.z * speed * dt;
  const next = interior.active
    ? slideInterior(dx, dz)
    : collision.move(player.position.x, player.position.z, dx, dz, radius, circles);
  player.position.x = next.x;
  player.position.z = next.z;
  if (moving) {
    const face = Math.atan2(dx, dz);
    let delta = face - player.rotation.y;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    player.rotation.y += delta * Math.min(1, dt * 12);
  }
  return { speed, sprint: !!(run && moving) };
}

function firePointer(el, type, x, y, id) {
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: id,
    pointerType: 'touch',
    clientX: x,
    clientY: y,
    button: 0,
    buttons: type === 'pointerup' ? 0 : 1,
    isPrimary: true,
  }));
}

async function runTouchTest() {
  document.body.classList.add('touch-ui', 'playing');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const stick = document.getElementById('stick');
  const results = {};
  async function drag(name, sx, sy) {
    input.state.yaw = 0;
    player.position.set(8, groundY(8), -180);
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const reach = rect.width / 2 - 12;
    firePointer(stick, 'pointerdown', cx, cy, 11);
    firePointer(stick, 'pointermove', cx + sx * reach, cy + sy * reach, 11);
    input.sample();
    const a = { x: player.position.x, z: player.position.z };
    results[name + 'State'] = {
      forward: +input.state.forward.toFixed(3),
      strafe: +input.state.strafe.toFixed(3),
      usingStick: !!input.state.usingStick,
      rect: Math.round(rect.width),
      reach: Math.round(reach),
    };
    for (let i = 0; i < 40; i++) applyLocomotion(1 / 60, []);
    await wait(50);
    const b = { x: player.position.x, z: player.position.z };
    firePointer(window, 'pointerup', cx, cy, 11);
    await wait(60);
    results[name] = { x: +(b.x - a.x).toFixed(3), z: +(b.z - a.z).toFixed(3) };
  }
  await wait(400);
  const frameMark = api.frames;
  await drag('up', 0, -1);
  results.framesDuringUp = api.frames - frameMark;
  results.blockedAtSpot = collision.blocked(8, -180, 0.42);
  results.started = started;
  await drag('down', 0, 1);
  await drag('right', 1, 0);
  await drag('left', -1, 0);
  const canvas = renderer.domElement;
  const yawBefore = input.state.yaw;
  const pitchBefore = input.state.pitch;
  const x = innerWidth * 0.78;
  const y = innerHeight * 0.45;
  firePointer(canvas, 'pointerdown', x, y, 21);
  firePointer(canvas, 'pointermove', x + 90, y, 21);
  const turnedRight = input.state.yaw < yawBefore;
  firePointer(canvas, 'pointermove', x + 90, y - 50, 21);
  const lookedUp = input.state.pitch < pitchBefore;
  firePointer(canvas, 'pointerup', x, y, 21);
  const pass = results.up.z > 0.15 && Math.abs(results.up.x) < Math.abs(results.up.z)
    && results.down.z < -0.15
    && results.right.x < -0.15
    && results.left.x > 0.15
    && turnedRight && lookedUp;
  const report = { pass, results, turnedRight, lookedUp };
  const node = document.getElementById('testOut');
  node.hidden = false;
  node.textContent = JSON.stringify(report);
  api.touchTest = report;
}

async function runHudTest() {
  document.body.classList.add('playing');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const touch = document.getElementById('touch');
  const gone = ['#touchMap', '#touchLights', '#touchFull', '#qualityBtn', '#lookBtn'].every((sel) => !document.querySelector(sel));
  const playLabels = touch.textContent.replace(/\s+/g, ' ');
  const noOld = !/Plan|Rennen|Licht|Vollbild/.test(playLabels);
  player.position.set(8, groundY(8), -180);
  const y0 = player.position.y;
  stepVertical(1 / 60, true);
  for (let i = 0; i < 10; i++) stepVertical(1 / 60, false);
  const peaked = player.position.y > y0 + 0.35;
  for (let i = 0; i < 90; i++) stepVertical(1 / 60, false);
  const landed = Math.abs(player.position.y - groundY(8)) < 0.08;
  document.body.classList.add('touch-ui');
  const stick = document.getElementById('stick');
  const dirs = {};
  async function drag(name, sx, sy) {
    input.state.yaw = 0;
    player.position.set(8, groundY(8), -180);
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const reach = rect.width / 2 - 12;
    firePointer(stick, 'pointerdown', cx, cy, 31);
    firePointer(stick, 'pointermove', cx + sx * reach, cy + sy * reach, 31);
    input.sample();
    const a = { x: player.position.x, z: player.position.z };
    for (let i = 0; i < 30; i++) applyLocomotion(1 / 60, []);
    const b = { x: player.position.x, z: player.position.z };
    firePointer(window, 'pointerup', cx, cy, 31);
    dirs[name] = { x: +(b.x - a.x).toFixed(3), z: +(b.z - a.z).toFixed(3) };
    await wait(20);
  }
  await drag('up', 0, -1);
  await drag('down', 0, 1);
  await drag('right', 1, 0);
  await drag('left', -1, 0);
  document.getElementById('pauseBtn').click();
  const menu = document.getElementById('pauseMenu');
  const menuText = menu.innerText;
  const menuOk = !menu.hidden && ['Fortsetzen', 'Karte', 'Licht', 'Vollbild', 'Steuerung'].every((word) => menuText.includes(word));
  document.getElementById('resumeBtn').click();
  const closed = menu.hidden;
  ui.setPrompt(null);
  const hiddenWhenFar = document.getElementById('touchUse').hidden;
  ui.setPrompt('E  –  Zelt betreten');
  const shownNear = !document.getElementById('touchUse').hidden;
  ui.setPrompt(null);
  const pass = gone && noOld && peaked && landed && menuOk && closed && hiddenWhenFar && shownNear
    && dirs.up.z > 0.1 && dirs.down.z < -0.1 && dirs.right.x < -0.1 && dirs.left.x > 0.1;
  const report = { pass, gone, noOld, peaked, landed, menuOk, closed, hiddenWhenFar, shownNear, dirs, y0 };
  const node = document.getElementById('testOut');
  node.hidden = false;
  node.textContent = JSON.stringify(report);
  api.hudTest = report;
}

function selfTest() {
  const hof = tents.find((t) => t.id === 'hofbraeu');
  const insideTent = collision.blocked(hof.e, -hof.n, radius);
  const street = !collision.blocked(8, -120, radius);
  const outside = collision.blocked(0, -800, radius);
  const wall = hof.e + hof.ew / 2 + 2;
  const pushed = collision.move(wall, -hof.n, -6, 0, radius);
  const held = Math.abs(pushed.x - wall) < 0.02;
  const names = new Set(tents.filter((t) => t.kind === 'big').map((t) => t.id));
  const big14 = ['paulaner', 'schottenhamel', 'hacker', 'hofbraeu', 'armbrust', 'marstall', 'schuetzen', 'loewen', 'braeurosl', 'augustiner', 'ochsen', 'vroni', 'kaefer', 'weinzelt']
    .every((id) => names.has(id));
  const pass = insideTent && street && outside && held && big14 && rides.length >= 10 && world.doors.length > 20;
  const report = { pass, insideTent, street, outside, held, big14, doors: world.doors.length, rides: rides.length };
  const node = document.getElementById('testOut');
  node.hidden = false;
  node.textContent = JSON.stringify(report);
  return report;
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (post) post.resize(renderer.domElement.width, renderer.domElement.height);
});

window.addEventListener('error', (event) => {
  const node = document.getElementById('toast');
  node.hidden = false;
  node.textContent = event.message || 'Fehler';
});

requestAnimationFrame(frame);

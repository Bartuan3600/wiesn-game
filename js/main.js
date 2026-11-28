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
const crowd = createCrowd(scene, {
  count: Number.isFinite(npcQuery) && npcQuery > 0 ? Math.min(120, npcQuery) : (mobile ? 44 : 68),
});
const ui = createUI();
const interior = createInterior(scene);
let rich = !mobile && shot !== 'overview';
const post = rich ? createPost(renderer) : null;

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 28, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: world.sunDir.clone() } },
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
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 col = mix(vec3(0.95, 0.58, 0.28), vec3(0.55, 0.68, 0.84), smoothstep(0.08, 0.62, h));
        col = mix(vec3(0.86, 0.4, 0.18), col, smoothstep(-0.15, 0.1, h));
        float disc = pow(max(dot(dir, normalize(sun)), 0.0), 90.0);
        float glow = pow(max(dot(dir, normalize(sun)), 0.0), 5.0);
        col += vec3(1.0, 0.82, 0.5) * disc;
        col += vec3(0.9, 0.45, 0.18) * glow * 0.28;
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
document.getElementById('lookBtn').addEventListener('click', () => {
  renderer.domElement.requestPointerLock?.();
});
if (params.has('autostart') || shot) begin();
if (shot === 'overview') document.body.classList.add('is-overview');
if (shot === 'map') ui.setMapOpen(true);
if (shot === 'interior') {
  const pose = interior.enter({ x: player.position.x, z: player.position.z, yaw: 0 });
  player.position.set(pose.x, 0, pose.z);
  player.rotation.y = 0;
  input.state.yaw = 0;
  if (scene.fog) scene.fog.density = 0.0065;
  camera.position.copy(chaseOffset().position);
  lookAt.set(pose.x, 1.28, pose.z + 1.1);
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
  world.update(time);
  const circles = crowd.update(dt, camera.position, player.position);
  const edges = input.sample();
  if (shot === 'walk' || shot === 'run') {
    input.state.forward = 1;
    input.state.strafe = 0;
    input.state.sprint = shot === 'run';
  }

  const gait = applyLocomotion(dt, circles);
  rig.update(dt, gait.speed, gait.sprint);

  player.position.y = interior.active ? 0 : groundY(player.position.x);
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
    if (edges.interact && !ui.mapOpen && interior.nearExit(player.position.x, player.position.z)) {
      const back = interior.leave();
      if (back) {
        player.position.set(back.x, groundY(back.x), back.z);
        input.state.yaw = back.yaw;
        player.rotation.y = back.yaw;
      }
      if (scene.fog) scene.fog.density = 0.0044;
      camera.position.copy(chaseOffset().position);
    } else if (edges.interact && !ui.mapOpen && interior.nearTable(player.position.x, player.position.z)) {
      ui.toast('Der Stammtisch ist voll.');
    }
  } else if (near) {
    prompt = 'E  –  Zelt betreten';
    if (edges.interact && !ui.mapOpen) {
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
  ui.setPrompt(started && prompt && !ui.mapOpen ? prompt : null);
  if (edges.mapToggle && started) ui.setMapOpen(!ui.mapOpen);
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
      if (y > 15 || !collision.blocked(x, z, 0.25)) break;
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
    if (params.get('test') === '1') api.test = selfTest();
    if (params.get('test') === 'touch' && !api.touchStarted) {
      api.touchStarted = true;
      runTouchTest();
    }
  }
}

const api = {
  ready: false,
  frames: 0,
  player,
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

function applyLocomotion(dt, circles) {
  const idle = { speed: 0, sprint: false };
  if (!started || ui.mapOpen || shot === 'overview') return idle;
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

import * as THREE from './three.module.js';
import { GLTFLoader } from './loaders/jsm/loaders/GLTFLoader.js';
import { createFigure, stepFigure } from './figures.js';

const TARGET_HEIGHT = 1.8;

/**
 * The thing main.js moves is always `root`. Drop a rigged GLB on it with
 * load(url). Clips are matched by name (Idle / Walk / Run, any case).
 * Until a file loads, a block figure stands in so the game still runs.
 */
export function createPlayerController(root) {
  const loader = new GLTFLoader();
  let mixer = null;
  let actions = {};
  let current = null;
  let fallback = null;
  let model = null;
  let phase = 0;
  let ready = false;
  let clipNames = [];

  fallback = createFigure();
  root.add(fallback);

  function pick(clips, keys) {
    return clips.find((clip) => keys.some((key) => clip.name.toLowerCase().includes(key))) || null;
  }

  function fadeTo(name) {
    const next = actions[name];
    if (!next || next === current) return;
    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.fadeIn(0.22).play();
    if (current) current.fadeOut(0.22);
    current = next;
  }

  async function load(url, { yaw = Math.PI } = {}) {
    const gltf = await loader.loadAsync(url);
    const obj = gltf.scene || gltf.scenes[0];
    obj.updateMatrixWorld(true);
    const measured = new THREE.Box3().setFromObject(obj);
    const height = Math.max(0.001, measured.getSize(new THREE.Vector3()).y);
    obj.scale.setScalar(TARGET_HEIGHT / height);
    obj.updateMatrixWorld(true);
    const grounded = new THREE.Box3().setFromObject(obj);
    obj.position.y -= grounded.min.y;
    // This game's forward is +Z. The three.js Soldier faces the other way;
    // pass yaw 0 when a file (for example a Meshy export) already faces +Z.
    obj.rotation.y = yaw;
    obj.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        node.frustumCulled = false;
      }
    });
    root.add(obj);
    if (fallback) {
      root.remove(fallback);
      fallback = null;
    }
    model = obj;
    mixer = new THREE.AnimationMixer(obj);
    const clips = gltf.animations || [];
    clipNames = clips.map((clip) => clip.name);
    const idle = pick(clips, ['idle', 'stand']);
    const walk = pick(clips, ['walk']);
    const run = pick(clips, ['run', 'sprint']) || walk;
    const bind = (clip, key) => {
      if (!clip) return;
      const action = mixer.clipAction(clip);
      action.enabled = true;
      action.clampWhenFinished = false;
      actions[key] = action;
    };
    bind(idle || clips[0], 'idle');
    bind(walk || idle || clips[0], 'walk');
    bind(run || walk || clips[0], 'run');
    fadeTo('idle');
    ready = true;
    return { clips: clipNames, height: TARGET_HEIGHT, url };
  }

  function update(dt, speed, sprint, airborne) {
    phase += dt * (sprint ? 13 : 8.5);
    if (mixer) {
      if (!airborne) {
        const name = speed < 0.2 ? 'idle' : sprint ? 'run' : 'walk';
        fadeTo(name);
      }
      mixer.update(dt);
      return;
    }
    if (fallback) stepFigure(fallback, phase, speed > 0.2 && !airborne, sprint);
  }

  return {
    load,
    update,
    get ready() { return ready; },
    get clips() { return clipNames; },
  };
}

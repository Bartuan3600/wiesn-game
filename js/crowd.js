import * as THREE from './three.module.js';
import { groundY } from './layout.js';
import { CROWD_LOOKS } from './figures.js';

/**
 * Instanced pedestrians. Each person is a handful of boxes so a few dozen
 * on the avenues stay one draw call per body part.
 */
export function createCrowd(scene, { count = 72 } = {}) {
  const people = [];
  const half = Math.ceil(count * 0.72);
  for (let i = 0; i < count; i++) {
    const onAvenue = i < half;
    const lane = onAvenue ? (i % 2 ? 3.4 : 12.2) : (166 + (i % 3) * 2.2);
    const span = onAvenue ? 420 : 280;
    const n0 = onAvenue ? -40 : -200;
    const n = n0 + ((i * 17) % span);
    people.push({
      e: lane,
      n,
      dir: i % 2 ? 1 : -1,
      phase: i * 0.7,
      min: n - 70,
      max: n + 70,
      look: i % CROWD_LOOKS.length,
    });
  }

  const torso = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.52, 0.26), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75 }), count);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.28, 0.24), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), count);
  const hair = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.12, 0.26), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), count);
  const leg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.72, 0.18), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), count * 2);
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.46, 0.12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), count * 2);
  const skinMat = new THREE.Color('#d7a57a');
  const hairCols = ['#1a1410', '#3a2418', '#c4a06a', '#4a3428'].map((c) => new THREE.Color(c));

  people.forEach((p, i) => {
    const look = CROWD_LOOKS[p.look];
    torso.setColorAt(i, new THREE.Color(look.shirt));
    head.setColorAt(i, skinMat);
    hair.setColorAt(i, hairCols[i % hairCols.length]);
    leg.setColorAt(i * 2, new THREE.Color(look.pants));
    leg.setColorAt(i * 2 + 1, new THREE.Color(look.pants));
    arm.setColorAt(i * 2, skinMat);
    arm.setColorAt(i * 2 + 1, skinMat);
  });

  scene.add(torso, head, hair, leg, arm);
  const dummy = new THREE.Object3D();

  return {
    update(dt) {
      const circles = [];
      for (let i = 0; i < people.length; i++) {
        const p = people[i];
        p.n += p.dir * dt * 1.35;
        if (p.n > p.max || p.n < p.min) p.dir *= -1;
        p.phase += dt * 8;
        const swing = Math.sin(p.phase);
        const y0 = groundY(p.e);
        const yaw = p.dir > 0 ? Math.PI : 0;
        const fx = Math.sin(yaw);
        const fz = Math.cos(yaw);
        const rx = Math.cos(yaw);
        const rz = -Math.sin(yaw);
        const bob = Math.abs(swing) * 0.04;

        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(p.e, y0 + 1.22 + bob, -p.n);
        dummy.updateMatrix();
        torso.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.e, y0 + 1.62 + bob, -p.n);
        dummy.updateMatrix();
        head.setMatrixAt(i, dummy.matrix);
        dummy.position.y = y0 + 1.78 + bob;
        dummy.updateMatrix();
        hair.setMatrixAt(i, dummy.matrix);

        for (const side of [-1, 1]) {
          const idx = i * 2 + (side < 0 ? 0 : 1);
          const kick = swing * side;
          dummy.position.set(
            p.e + rx * 0.11 * side + fx * kick * 0.26,
            y0 + 0.64,
            -p.n + rz * 0.11 * side + fz * kick * 0.26
          );
          dummy.rotation.set(kick * 0.5, yaw, 0);
          dummy.updateMatrix();
          leg.setMatrixAt(idx, dummy.matrix);
          dummy.position.set(
            p.e + rx * 0.32 * side - fx * kick * 0.18,
            y0 + 1.15,
            -p.n + rz * 0.32 * side - fz * kick * 0.18
          );
          dummy.updateMatrix();
          arm.setMatrixAt(idx, dummy.matrix);
        }
        circles.push({ x: p.e, z: -p.n, r: 0.38 });
      }
      torso.instanceMatrix.needsUpdate = true;
      head.instanceMatrix.needsUpdate = true;
      hair.instanceMatrix.needsUpdate = true;
      leg.instanceMatrix.needsUpdate = true;
      arm.instanceMatrix.needsUpdate = true;
      return circles;
    },
  };
}

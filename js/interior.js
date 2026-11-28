import * as THREE from './three.module.js';
import { signTexture, skyClothTexture, woodTexture, coronaTexture, lozengeTexture } from './textures.js';
import { createFigure } from './figures.js';

const ORIGIN_Z = 3200;

/** One festzelt you can walk into: sky-cloth ceiling, tables, stage. */
export function createInterior(scene) {
  const group = new THREE.Group();
  group.position.set(0, 0, ORIGIN_Z);
  group.visible = false;
  scene.add(group);

  const wood = woodTexture();
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, color: '#b88958', roughness: 0.78 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 48), new THREE.MeshStandardMaterial({ map: wood, color: '#8d6840', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 48), new THREE.MeshBasicMaterial({ map: skyClothTexture() }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 7.2;
  group.add(ceil);

  // Trusses and side walls.
  const beam = new THREE.MeshStandardMaterial({ color: '#5c3a24', roughness: 0.8 });
  for (let z = -20; z <= 20; z += 8) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(22, 0.28, 0.28), beam);
    truss.position.set(0, 6.6, z);
    group.add(truss);
    const king = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.4, 0.22), beam);
    king.position.set(0, 6.9, z);
    group.add(king);
  }
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(48, 5.2), new THREE.MeshStandardMaterial({ map: wood, color: '#e7d7b8', roughness: 0.85 }));
    wall.position.set(side * 11, 2.6, 0);
    wall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(wall);
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(22, 6), new THREE.MeshStandardMaterial({ color: '#d9c7a2', roughness: 0.85 }));
  back.position.set(0, 3, 24);
  group.add(back);

  const boxes = [];
  const wallPad = 0.6;
  boxes.push({ minX: -11 - wallPad, maxX: -11 + wallPad, minZ: ORIGIN_Z - 24, maxZ: ORIGIN_Z + 24 });
  boxes.push({ minX: 11 - wallPad, maxX: 11 + wallPad, minZ: ORIGIN_Z - 24, maxZ: ORIGIN_Z + 24 });
  boxes.push({ minX: -11, maxX: 11, minZ: ORIGIN_Z + 23.4, maxZ: ORIGIN_Z + 24.6 });
  boxes.push({ minX: -11, maxX: -1.6, minZ: ORIGIN_Z - 24.6, maxZ: ORIGIN_Z - 23.2 });
  boxes.push({ minX: 1.6, maxX: 11, minZ: ORIGIN_Z - 24.6, maxZ: ORIGIN_Z - 23.2 });

  // Long tables and benches down both sides. Leave the aisle and the door clear.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = -14 + i * 7;
      const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 5.4), woodMat);
      table.position.set(side * 6.2, 0.78, z);
      group.add(table);
      boxes.push({
        minX: side * 6.2 - 1.7,
        maxX: side * 6.2 + 1.7,
        minZ: ORIGIN_Z + z - 2.8,
        maxZ: ORIGIN_Z + z + 2.8,
      });
      for (const b of [-1, 1]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 5.2), woodMat);
        bench.position.set(side * 6.2 + b * 1.9, 0.28, z);
        group.add(bench);
      }
      for (let m = 0; m < 4; m++) {
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#e6b23a', roughness: 0.35 }));
        mug.position.set(side * 6.2 - 1 + m * 0.6, 0.96, z - 1.5 + (m % 2));
        group.add(mug);
      }
    }
  }

  // Stage.
  const stage = new THREE.Mesh(new THREE.BoxGeometry(10, 0.6, 5), woodMat);
  stage.position.set(0, 0.3, 20);
  group.add(stage);
  boxes.push({ minX: -5, maxX: 5, minZ: ORIGIN_Z + 17.5, maxZ: ORIGIN_Z + 22.5 });
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 1.4),
    new THREE.MeshBasicMaterial({ map: signTexture('Festzelt', '#f6ecd4', '#6b2430') })
  );
  banner.position.set(0, 4.6, 22.4);
  group.add(banner);
  for (let i = 0; i < 5; i++) {
    const mus = createFigure({ shirt: i % 2 ? '#1a1a1a' : '#f4f1ea', pants: '#2a241c' });
    mus.position.set(-3 + i * 1.5, 0.6, 20.4);
    mus.rotation.y = Math.PI;
    mus.scale.setScalar(0.92);
    group.add(mus);
  }

  // Garlands and lanterns.
  const flag = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.45, 0.32),
    new THREE.MeshStandardMaterial({ map: lozengeTexture(), side: THREE.DoubleSide }),
    40
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 40; i++) {
    dummy.position.set(-9 + (i % 20) * 0.95, 5.6, i < 20 ? -6 : 8);
    dummy.rotation.set(0.4, 0, 0);
    dummy.updateMatrix();
    flag.setMatrixAt(i, dummy.matrix);
  }
  group.add(flag);

  const glow = new THREE.SpriteMaterial({
    map: coronaTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (let z = -16; z <= 16; z += 8) {
    for (const x of [-4, 4]) {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.4, 0.28),
        new THREE.MeshStandardMaterial({ color: '#ffd7a0', emissive: '#ff9a3a', emissiveIntensity: 0.9 })
      );
      lamp.position.set(x, 5.3, z);
      group.add(lamp);
      const s = new THREE.Sprite(glow);
      s.position.set(x, 5.3, z);
      s.scale.setScalar(2.2);
      group.add(s);
    }
  }

  // A few guests so the hall isn't empty. Kept low for phones.
  const guests = [
    [-6.2, -14, 0], [6.2, -7, Math.PI], [-6.2, 0, 0], [6.2, 7, Math.PI],
    [-2, 12, 0.4], [2.5, 4, -0.6], [-3, -4, 1.2], [3.2, 16, Math.PI],
  ];
  guests.forEach(([x, z, yaw], i) => {
    const g = createFigure({
      shirt: i % 2 ? '#2c4f86' : '#f4f1ea',
      pants: i % 3 ? '#5c2a38' : '#243656',
    });
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    g.scale.setScalar(0.95);
    group.add(g);
  });

  const spawn = { x: 0, z: ORIGIN_Z - 16, yaw: 0 };
  const exit = { x: 0, z: ORIGIN_Z - 22.4 };

  function insideHall(x, z) {
    return Math.abs(x) < 10.6 && z > ORIGIN_Z - 23.6 && z < ORIGIN_Z + 23.4;
  }

  return {
    group,
    active: false,
    saved: null,
    boxes,
    spawn,
    enter(from) {
      this.saved = { x: from.x, z: from.z, yaw: from.yaw };
      this.active = true;
      group.visible = true;
      return { ...spawn };
    },
    leave() {
      this.active = false;
      group.visible = false;
      const back = this.saved;
      this.saved = null;
      return back;
    },
    bounds(x, z) {
      return insideHall(x, z);
    },
    nearExit(x, z) {
      return Math.hypot(x - exit.x, z - exit.z) < 3.2;
    },
    nearTable(x, z) {
      return Math.abs(Math.abs(x) - 6.2) < 2.2 && z > ORIGIN_Z - 18 && z < ORIGIN_Z + 16 && Math.abs(x) > 3;
    },
    blocked(x, z, radius) {
      if (!insideHall(x, z)) return true;
      return boxes.some((b) => x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius);
    },
  };
}

import * as THREE from './three.module.js';
import { skyClothTexture, woodTexture, signTexture } from './textures.js';
import { createFigure } from './figures.js';

const ORIGIN_Z = 3200;
const WIDTH = 44.5;
const LENGTH = 93;
const HALF_W = WIDTH / 2;
const HALF_L = LENGTH / 2;

/** Hacker-Festzelt, built the first time you walk in. 93 × 44.5 m. */
export function createInterior(scene) {
  const group = new THREE.Group();
  group.position.set(0, 0, ORIGIN_Z);
  group.visible = false;
  scene.add(group);

  const boxes = [];
  let built = false;
  const spawn = { x: 0, z: ORIGIN_Z - HALF_L + 16, yaw: 0 };
  const exit = { x: 0, z: ORIGIN_Z - HALF_L + 3.2 };

  function build() {
    if (built) return;
    built = true;
    const wood = woodTexture();
    const woodMat = new THREE.MeshStandardMaterial({ map: wood, color: '#b88958', roughness: 0.78 });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDTH, LENGTH),
      new THREE.MeshStandardMaterial({ map: wood, color: '#8d6840', roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    const cloth = skyClothTexture();
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    cloth.repeat.set(3, 2);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH + 6, LENGTH + 6), new THREE.MeshBasicMaterial({ map: cloth, side: THREE.DoubleSide }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = 12.4;
    group.add(ceil);

    const beamMat = new THREE.MeshStandardMaterial({ color: '#5c3a24', roughness: 0.8 });
    const rib = new THREE.InstancedMesh(new THREE.BoxGeometry(WIDTH - 2, 0.35, 0.35), beamMat, 10);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 10; i++) {
      dummy.position.set(0, 11.4, -HALF_L + 8 + i * 8.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rib.setMatrixAt(i, dummy.matrix);
    }
    group.add(rib);

    const wallMat = new THREE.MeshStandardMaterial({ map: wood, color: '#e7d7b8', roughness: 0.85 });
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, 8), wallMat);
      wall.position.set(side * HALF_W, 4, 0);
      wall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(wall);
      const gallery = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, LENGTH - 16), woodMat);
      gallery.position.set(side * (HALF_W - 2.2), 4.3, 0);
      group.add(gallery);
    }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, 8), wallMat);
    back.position.set(0, 4, HALF_L);
    group.add(back);

    boxes.push({ minX: -HALF_W - 0.6, maxX: -HALF_W + 0.5, minZ: ORIGIN_Z - HALF_L, maxZ: ORIGIN_Z + HALF_L });
    boxes.push({ minX: HALF_W - 0.5, maxX: HALF_W + 0.6, minZ: ORIGIN_Z - HALF_L, maxZ: ORIGIN_Z + HALF_L });
    boxes.push({ minX: -HALF_W, maxX: HALF_W, minZ: ORIGIN_Z + HALF_L - 0.6, maxZ: ORIGIN_Z + HALF_L + 0.6 });
    boxes.push({ minX: -HALF_W, maxX: -3.2, minZ: ORIGIN_Z - HALF_L - 0.6, maxZ: ORIGIN_Z - HALF_L + 0.5 });
    boxes.push({ minX: 3.2, maxX: HALF_W, minZ: ORIGIN_Z - HALF_L - 0.6, maxZ: ORIGIN_Z - HALF_L + 0.5 });

    const table = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 6.2), woodMat, 40);
    const bench = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 6), woodMat, 80);
    let ti = 0;
    let bi = 0;
    for (const side of [-1, 1]) {
      for (const row of [10, 15]) {
        for (let i = 0; i < 8; i++) {
          const z = -30 + i * 8;
          const x = side * row;
          dummy.position.set(x, 0.78, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          table.setMatrixAt(ti++, dummy.matrix);
          for (const b of [-1, 1]) {
            dummy.position.set(x + b * 1.55, 0.28, z);
            dummy.updateMatrix();
            bench.setMatrixAt(bi++, dummy.matrix);
          }
        }
      }
    }
    table.count = ti;
    bench.count = bi;
    group.add(table, bench);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z0 = -34 + i * 16;
        const inner = 7.5;
        const outer = 17.5;
        boxes.push({
          minX: Math.min(side * inner, side * outer),
          maxX: Math.max(side * inner, side * outer),
          minZ: ORIGIN_Z + z0,
          maxZ: ORIGIN_Z + z0 + 11,
        });
      }
    }

    const stage = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.4, 0.7, 16), woodMat);
    stage.position.set(0, 0.35, 4);
    group.add(stage);
    boxes.push({ minX: -6.4, maxX: 6.4, minZ: ORIGIN_Z - 2.4, maxZ: ORIGIN_Z + 10.4 });
    const crown = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.18, 6, 16), new THREE.MeshStandardMaterial({ color: '#e6c56a', roughness: 0.4, metalness: 0.3 }));
    crown.rotation.x = Math.PI / 2;
    crown.position.set(0, 5.2, 4);
    group.add(crown);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 1.3),
      new THREE.MeshBasicMaterial({ map: signTexture('Himmel der Bayern', '#d7ecf8', '#1d4e89') })
    );
    banner.position.set(0, 8.4, 4);
    group.add(banner);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(8, 1.1, 1.4), woodMat);
    counter.position.set(16, 0.55, -28);
    group.add(counter);
    boxes.push({ minX: 12, maxX: 20.2, minZ: ORIGIN_Z - 29.2, maxZ: ORIGIN_Z - 26.6 });
    const schenke = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.8),
      new THREE.MeshBasicMaterial({ map: signTexture('Schenke', '#6b2430', '#f6ecd4') })
    );
    schenke.position.set(16, 2.1, -28.8);
    group.add(schenke);

    const seats = [
      [-10, -26, 0.4], [15, -22, -0.6], [-15, -6, 1], [10, 2, 2.4],
      [-10, 14, 0.2], [15, 18, 3], [-15, 26, -1], [10, -14, 1.5],
    ];
    seats.forEach(([x, z, yaw], i) => {
      const guest = createFigure({
        shirt: i % 2 ? '#f4efe4' : '#2c4f86',
        pants: i % 3 ? '#5c2a38' : '#243656',
      });
      guest.position.set(x, 0, z);
      guest.rotation.y = yaw;
      group.add(guest);
    });
    for (let i = 0; i < 4; i++) {
      const mus = createFigure({ shirt: i % 2 ? '#1a1a1a' : '#f6ecd4', pants: '#2a241c' });
      mus.position.set(-2.2 + i * 1.5, 0.7, 4.2);
      mus.rotation.y = Math.PI;
      group.add(mus);
    }
    const barman = createFigure({ shirt: '#f4efe4', pants: '#2a241c' });
    barman.position.set(16, 0, -26);
    barman.rotation.y = Math.PI;
    group.add(barman);
  }

  function insideHall(x, z) {
    return Math.abs(x) < HALF_W - 0.4 && z > ORIGIN_Z - HALF_L + 0.4 && z < ORIGIN_Z + HALF_L - 0.4;
  }

  return {
    group,
    active: false,
    saved: null,
    boxes,
    spawn,
    enter(from) {
      build();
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
      return Math.hypot(x - exit.x, z - exit.z) < 4.2;
    },
    nearTable(x, z) {
      const local = z - ORIGIN_Z;
      return Math.abs(Math.abs(x) - 12) < 4 && local > -34 && local < 30 && Math.abs(x) > 6;
    },
    blocked(x, z, radius) {
      if (!insideHall(x, z)) return true;
      return boxes.some((b) => x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius);
    },
  };
}

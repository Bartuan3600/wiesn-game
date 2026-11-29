import * as THREE from './three.module.js';
import { skyClothTexture, woodTexture, signTexture, hallMuralTexture } from './textures.js';

const DECK_Y = 3.48;
const ORIGIN_Z = 3200;

function addHimmel(group, dummy, beamMat) {
  const cloth = skyClothTexture();
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  cloth.repeat.set(2, 5);
  const clothMat = new THREE.MeshBasicMaterial({ map: cloth, side: THREE.DoubleSide });
  const rise = 8.6;
  const run = HALF_W + 1.4;
  const span = Math.hypot(run, rise);
  const slope = Math.atan2(rise, run);
  const eaves = 6.6;
  const ridgeY = eaves + rise;
  for (const side of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(span, LENGTH + 8), clothMat);
    roof.rotation.x = -Math.PI / 2;
    roof.rotation.z = -side * slope;
    roof.position.set(side * (run / 2), (eaves + ridgeY) / 2, 0);
    group.add(roof);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, LENGTH + 2), beamMat);
  ridge.position.set(0, ridgeY, 0);
  group.add(ridge);
  const glass = new THREE.MeshBasicMaterial({ color: '#f4fbff' });
  const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.06, 5.2), glass, 8);
  for (let i = 0; i < 8; i++) {
    dummy.position.set(0, ridgeY - 0.22, -HALF_L + 10 + i * 10.5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lights.setMatrixAt(i, dummy.matrix);
  }
  group.add(lights);

  const rafter = new THREE.InstancedMesh(new THREE.BoxGeometry(span, 0.16, 0.28), beamMat, 22);
  let ri = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      dummy.position.set(side * (run / 2), (eaves + ridgeY) / 2 - 0.12, -HALF_L + 6 + i * 8.2);
      dummy.rotation.set(0, 0, -side * slope);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rafter.setMatrixAt(ri++, dummy.matrix);
    }
  }
  group.add(rafter);

  const starMat = new THREE.MeshBasicMaterial({ color: '#f6f3ea' });
  const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.62, 0), starMat, 18);
  const starZ = [-38, -28, -16, -6, 6, 16, 28, 38, -22, 22];
  const starX = [0, -6, 7, -4, 5, -8, 3, 0, 9, -7, 4, -3, 8, -5, 2, -9, 6, 0];
  for (let i = 0; i < 18; i++) {
    const x = starX[i];
    const ceilY = ridgeY - (Math.abs(x) / run) * rise;
    const s = 1.15 + (i % 4) * 0.45;
    dummy.position.set(x, ceilY - 1.7 - (i % 3) * 0.45, starZ[i % starZ.length]);
    dummy.rotation.set(0.4, i, 0.2);
    dummy.scale.set(s, s * 1.35, s);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
  }
  group.add(stars);

  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe1a8' });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 5, 4), bulbMat, 22);
  for (let i = 0; i < 22; i++) {
    const side = i < 11 ? -1 : 1;
    const z = -HALF_L + 8 + (i % 11) * 8.2;
    dummy.position.set(side * 8, ridgeY - 2.4, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  }
  group.add(bulbs);
}

function addWalls(group, wallMat, woodMat, dummy, beamMat) {
  const muralMap = hallMuralTexture();
  muralMap.wrapS = THREE.RepeatWrapping;
  muralMap.repeat.set(2.2, 1);
  const muralMat = new THREE.MeshBasicMaterial({ map: muralMap });
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, 8.1), wallMat);
    wall.position.set(side * HALF_W, 4.05, 0);
    wall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(wall);
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH - 6, 2.7), muralMat);
    mural.position.set(side * (HALF_W - 0.2), 5.85, 0);
    mural.rotation.y = wall.rotation.y;
    group.add(mural);
    const gallery = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, LENGTH - 16), woodMat);
    gallery.position.set(side * (HALF_W - 2.2), 4.15, 0);
    group.add(gallery);
  }

  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), beamMat, 40);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.08, 0.08), beamMat, 40);
  const flowers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.7, 0.22, 0.28),
    new THREE.MeshBasicMaterial({ color: '#c41e3a' }),
    40
  );
  let pi = 0;
  for (const side of [-1, 1]) {
    const x = side * (HALF_W - 3.95);
    for (let i = 0; i < 18; i++) {
      const z = -HALF_L + 12 + i * 4.3;
      dummy.position.set(x, 4.7, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(pi, dummy.matrix);
      dummy.position.set(x, 5.12, z + 2.15);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rails.setMatrixAt(pi, dummy.matrix);
      dummy.position.set(x, 4.4, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      flowers.setMatrixAt(pi, dummy.matrix);
      pi++;
    }
    for (let i = 0; i < 8; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 0.12), beamMat);
      box.position.set(side * (HALF_W - 2.2), 4.85, -HALF_L + 16 + i * 9);
      group.add(box);
    }
  }
  posts.count = pi;
  rails.count = pi;
  flowers.count = pi;
  group.add(posts, rails, flowers);

  const leaf = new THREE.MeshBasicMaterial({ color: '#2f6a34' });
  const white = new THREE.MeshBasicMaterial({ color: '#f4f7fb' });
  const garlandA = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 5, 4), leaf, 60);
  const garlandB = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 5, 4), white, 60);
  for (let i = 0; i < 60; i++) {
    const side = i < 30 ? -1 : 1;
    const t = (i % 30) / 29;
    const z = -HALF_L + 8 + t * (LENGTH - 16);
    const sag = Math.sin(t * Math.PI * 6) * 0.35;
    dummy.position.set(side * (HALF_W - 0.4), 7.85 - sag, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    (i % 2 === 0 ? garlandA : garlandB).setMatrixAt(i < 30 ? i : i - 30, dummy.matrix);
  }
  garlandA.count = 30;
  garlandB.count = 30;
  group.add(garlandA, garlandB);
}

function addBandstand(group, woodMat, beamMat, dummy) {
  const deck = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.26, 7.4), woodMat);
  deck.position.set(0, DECK_Y, 4);
  group.add(deck);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, DECK_Y, 0.32), beamMat, 8);
  const corners = [
    [-5.2, -3.2], [5.2, -3.2], [-5.2, 3.2], [5.2, 3.2],
    [0, -3.2], [0, 3.2], [-5.2, 0], [5.2, 0],
  ];
  corners.forEach(([x, z], i) => {
    dummy.position.set(x, DECK_Y / 2, 4 + z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  });
  group.add(posts);
  for (const z of [-3.2, 3.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.22, 0.22), beamMat);
    beam.position.set(0, 1.5, 4 + z);
    group.add(beam);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.1, 0.1), beamMat);
  rail.position.set(0, DECK_Y + 0.85, 4 - 3.7);
  group.add(rail);
  const rail2 = rail.clone();
  rail2.position.z = 4 + 3.7;
  group.add(rail2);
  for (const x of [-5.6, 5.6]) {
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 7.4), beamMat);
    end.position.set(x, DECK_Y + 0.85, 4);
    group.add(end);
  }

  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.22, 5, 16),
    new THREE.MeshBasicMaterial({ color: '#2f7a3a' })
  );
  wreath.position.set(0, DECK_Y + 2.15, 3.2);
  group.add(wreath);
  const ribbon = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.07, 4, 16),
    new THREE.MeshBasicMaterial({ color: '#f7f4ea' })
  );
  ribbon.position.copy(wreath.position);
  group.add(ribbon);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 0.95),
    new THREE.MeshBasicMaterial({ map: signTexture('Himmel der Bayern', '#f4efe4', '#1d4e89') })
  );
  banner.position.set(0, DECK_Y + 2.15, 2.6);
  banner.rotation.y = Math.PI;
  group.add(banner);
  const brew = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 0.7),
    new THREE.MeshBasicMaterial({ map: signTexture('Hacker-Pschorr', '#1d4e89', '#f4efe4') })
  );
  brew.position.set(0, DECK_Y + 1.15, 0.55);
  brew.rotation.y = Math.PI;
  group.add(brew);
}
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

    const dummy = new THREE.Object3D();
    const beamMat = new THREE.MeshStandardMaterial({ color: '#5c3a24', roughness: 0.8 });
    const wallMat = new THREE.MeshStandardMaterial({ map: wood, color: '#e7d7b8', roughness: 0.85 });
    addHimmel(group, dummy, beamMat);
    addWalls(group, wallMat, woodMat, dummy, beamMat);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH, 8.1), wallMat);
    back.position.set(0, 4.05, HALF_L);
    group.add(back);

    boxes.push({ minX: -HALF_W - 0.6, maxX: -HALF_W + 0.5, minZ: ORIGIN_Z - HALF_L, maxZ: ORIGIN_Z + HALF_L });
    boxes.push({ minX: HALF_W - 0.5, maxX: HALF_W + 0.6, minZ: ORIGIN_Z - HALF_L, maxZ: ORIGIN_Z + HALF_L });
    boxes.push({ minX: -HALF_W, maxX: HALF_W, minZ: ORIGIN_Z + HALF_L - 0.6, maxZ: ORIGIN_Z + HALF_L + 0.6 });
    boxes.push({ minX: -HALF_W, maxX: -3.2, minZ: ORIGIN_Z - HALF_L - 0.6, maxZ: ORIGIN_Z - HALF_L + 0.5 });
    boxes.push({ minX: 3.2, maxX: HALF_W, minZ: ORIGIN_Z - HALF_L - 0.6, maxZ: ORIGIN_Z - HALF_L + 0.5 });

    const table = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.12, 6.2), woodMat, 40);
    const bench = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.06, 5.6), woodMat, 80);
    const benchLeg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.44, 0.08), woodMat, 320);
    let ti = 0;
    let bi = 0;
    let li = 0;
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
            const bx = x + b * 1.7;
            dummy.position.set(bx, 0.47, z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            bench.setMatrixAt(bi++, dummy.matrix);
            for (const end of [-2.4, 2.4]) {
              dummy.position.set(bx, 0.22, z + end);
              dummy.updateMatrix();
              benchLeg.setMatrixAt(li++, dummy.matrix);
            }
          }
        }
      }
    }
    table.count = ti;
    bench.count = bi;
    benchLeg.count = li;
    group.add(table, bench, benchLeg);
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

    addBandstand(group, woodMat, beamMat, dummy);
    boxes.push({ minX: -6.2, maxX: 6.2, minZ: ORIGIN_Z - 0.2, maxZ: ORIGIN_Z + 8.2 });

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

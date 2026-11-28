import * as THREE from './three.module.js';
import { tents } from './layout.js';
import { facadeTexture, stripeTexture, coronaTexture, heartTexture, lozengeTexture, woodTexture } from './textures.js';

const stripe = stripeTexture();
const woodTex = woodTexture();

function coronaMaterial() {
  return new THREE.SpriteMaterial({
    map: coronaTexture(),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.85,
  });
}

function addCorona(scene, x, y, z, scale, list) {
  const s = new THREE.Sprite(coronaMaterial());
  s.position.set(x, y, z);
  s.scale.setScalar(scale);
  scene.add(s);
  list.push(s);
}

/**
 * Street-facing timber façades, striped canvas roofs, bunting, lanterns and props.
 * Collision boxes stay on the plain shells; this layer is visual.
 */
export function dressWorld(scene, { rich = true } = {}) {
  const coronas = [];
  const hearts = heartTexture();
  const buntingMat = new THREE.MeshStandardMaterial({ map: lozengeTexture(), roughness: 0.6, side: THREE.DoubleSide });
  const wood = woodTex;

  for (const t of tents) {
    if (t.kind === 'stall' || t.kind === 'service') continue;
    addFacade(scene, t);
    addRoof(scene, t);
    if (rich && t.kind === 'big') addLanterns(scene, t, coronas);
  }

  if (rich) {
    addStrings(scene, coronas);
    addProps(scene, wood, hearts, buntingMat);
  }

  return {
    coronas,
    setRich(on) { coronas.forEach((s) => { s.visible = on; }); },
  };
}

function addFacade(scene, t) {
  const alongStreet = t.door === 'east' || t.door === 'west';
  const width = alongStreet ? Math.min(t.ns * 0.96, 48) : Math.min(t.ew * 0.92, 36);
  const height = Math.min(t.wallH, 7.2);
  const tex = facadeTexture(t.roof);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.86 })
  );
  const out = 0.28;
  if (t.door === 'east') {
    mesh.position.set(t.e + t.ew / 2 + out, height / 2, -t.n);
    mesh.rotation.y = Math.PI / 2;
  } else if (t.door === 'west') {
    mesh.position.set(t.e - t.ew / 2 - out, height / 2, -t.n);
    mesh.rotation.y = -Math.PI / 2;
  } else if (t.door === 'north') {
    mesh.position.set(t.e, height / 2, -t.n - t.ns / 2 - out);
    mesh.rotation.y = Math.PI;
  } else {
    mesh.position.set(t.e, height / 2, -t.n + t.ns / 2 + out);
  }
  scene.add(mesh);

  // Wooden balcony just under the sign line.
  if (t.kind === 'big' && alongStreet) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(alongStreet ? 0.7 : width * 0.55, 0.16, alongStreet ? width * 0.55 : 0.7),
      new THREE.MeshStandardMaterial({ map: woodTex, color: '#c4a574', roughness: 0.8 })
    );
    const y = height * 0.62;
    if (t.door === 'east') deck.position.set(t.e + t.ew / 2 + 0.7, y, -t.n);
    else deck.position.set(t.e - t.ew / 2 - 0.7, y, -t.n);
    scene.add(deck);
  }
}

function addRoof(scene, t) {
  const rise = Math.max(0.8, t.ridge - t.wallH);
  const mat = new THREE.MeshStandardMaterial({
    map: stripe,
    color: t.roof,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  stripe.repeat.set(6, Math.max(2, t.ns / 3));
  const zLen = t.ns + 0.8;
  for (const side of [-1, 1]) {
    const geo = slopeGeo(side * (t.ew / 2), t.wallH, 0, t.ridge + 0.35, zLen);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(t.e, 0.25, -t.n);
    scene.add(mesh);
  }
  void rise;
}

function slopeGeo(x0, y0, x1, y1, zLen) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([
    x0, y0, -zLen / 2,
    x1, y1, -zLen / 2,
    x1, y1, zLen / 2,
    x0, y0, zLen / 2,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tiles = Math.max(2, zLen / 2.2);
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([
    0, 0, 5, 0, 5, tiles, 0, tiles,
  ]), 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}

function addLanterns(scene, t, coronas) {
  const y = Math.min(t.wallH, 7) * 0.55;
  const along = t.door === 'east' || t.door === 'west';
  const span = along ? Math.min(t.ns * 0.36, 10) : 4;
  for (const s of [-1, 1]) {
    let x = t.e;
    let z = -t.n;
    if (t.door === 'east') { x += t.ew / 2 + 0.55; z += s * span; }
    else if (t.door === 'west') { x -= t.ew / 2 + 0.55; z += s * span; }
    else if (t.door === 'north') { z -= t.ns / 2 + 0.55; x += s * span; }
    else { z += t.ns / 2 + 0.55; x += s * span; }
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.42, 0.28),
      new THREE.MeshStandardMaterial({ color: '#ffd7a0', emissive: '#ff9a3a', emissiveIntensity: 0.8, roughness: 0.4 })
    );
    lamp.position.set(x, y, z);
    scene.add(lamp);
    addCorona(scene, x, y, z, 2.4, coronas);
  }
}

function addStrings(scene, coronas) {
  const bulbGeo = new THREE.SphereGeometry(0.09, 6, 5);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd9a4' });
  const spots = [];
  for (let n = -40; n <= 360; n += 18) {
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const e = -6 + u * 26;
      const sag = Math.sin(u * Math.PI) * 1.15;
      spots.push(e, 6.6 - sag, -n);
    }
    addCorona(scene, 7, 5.6, -n, 3.2, coronas);
  }
  const mesh = new THREE.InstancedMesh(bulbGeo, bulbMat, spots.length / 3);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < spots.length; i += 3) {
    dummy.position.set(spots[i], spots[i + 1], spots[i + 2]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i / 3, dummy.matrix);
  }
  scene.add(mesh);

  const pennantCount = Math.floor(spots.length / 6);
  const pennant = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.7, 0.45),
    new THREE.MeshStandardMaterial({ map: lozengeTexture(), side: THREE.DoubleSide, roughness: 0.7 }),
    Math.max(1, pennantCount)
  );
  let k = 0;
  for (let i = 0; i < spots.length && k < pennantCount; i += 6) {
    dummy.position.set(spots[i], spots[i + 1] - 0.35, spots[i + 2]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pennant.setMatrixAt(k++, dummy.matrix);
  }
  scene.add(pennant);
}

function addProps(scene, wood, hearts, buntingMat) {
  const barrelSpots = [];
  const benchSpots = [];
  const boxSpots = [];
  const binSpots = [];
  for (let n = -50; n <= 360; n += 16) {
    barrelSpots.push(-7.4, n, 18.6, n + 6);
    if (n % 32 === 0) benchSpots.push(2.2, n);
    if (n % 48 === 0) binSpots.push(15.5, n + 3);
    boxSpots.push(-7.6, n + 3, 19.2, n + 9);
  }
  const barrel = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.38, 0.42, 0.7, 8),
    new THREE.MeshStandardMaterial({ map: wood, color: '#8a5a32', roughness: 0.8 }),
    barrelSpots.length / 2
  );
  const bench = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.6, 0.45, 0.5),
    new THREE.MeshStandardMaterial({ map: wood, color: '#a07848', roughness: 0.85 }),
    Math.max(1, benchSpots.length / 2)
  );
  const flower = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.1, 0.38, 0.42),
    new THREE.MeshStandardMaterial({ color: '#6b3a28', roughness: 0.85 }),
    boxSpots.length / 2
  );
  const bin = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.8, 6),
    new THREE.MeshStandardMaterial({ color: '#3a4038', roughness: 0.7 }),
    Math.max(1, binSpots.length / 2)
  );
  const dummy = new THREE.Object3D();
  const place = (mesh, pairs) => {
    for (let i = 0; i < pairs.length; i += 2) {
      dummy.position.set(pairs[i], 0.4, -pairs[i + 1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i / 2, dummy.matrix);
    }
    scene.add(mesh);
  };
  place(barrel, barrelSpots);
  for (let i = 0; i < benchSpots.length; i += 2) {
    dummy.position.set(benchSpots[i], 0.28, -benchSpots[i + 1]);
    dummy.rotation.set(0, Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bench.setMatrixAt(i / 2, dummy.matrix);
  }
  scene.add(bench);
  place(flower, boxSpots);
  for (let i = 0; i < binSpots.length; i += 2) {
    dummy.position.set(binSpots[i], 0.4, -binSpots[i + 1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bin.setMatrixAt(i / 2, dummy.matrix);
  }
  scene.add(bin);

  const heart = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.55, 0.55),
    new THREE.MeshBasicMaterial({ map: hearts, transparent: true, side: THREE.DoubleSide }),
    24
  );
  for (let i = 0; i < 24; i++) {
    const e = i % 2 ? 19.4 : -7.2;
    const n = -30 + i * 14;
    dummy.position.set(e, 2.15, -n);
    dummy.rotation.set(0, e < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    heart.setMatrixAt(i, dummy.matrix);
  }
  scene.add(heart);
  void buntingMat;
}

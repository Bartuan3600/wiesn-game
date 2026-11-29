import * as THREE from './three.module.js';
import { meadow, groundY, tents, rides, streets, places, bavaria, ruhmeshalle } from './layout.js';
import { grassTexture, signTexture, lozengeTexture, woodTexture, asphaltTexture } from './textures.js';
import { isSignature, buildSignature, buildKaefer } from './festzelt.js';
import { buildHacker } from './hacker.js';
import { dressWorld } from './dress.js';
import { boxFrom, sealFootprint } from './collide.js';

const SUN = new THREE.Vector3(-0.78, 0.46, 0.32).normalize();

export function createWorld(scene, { shadows }) {
  const boxes = [];
  const doors = [];
  const motions = [];
  const flags = [];
  const detailGroups = [];
  const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 });
  const shells = [];
  const details = [];
  const flagMat = new THREE.MeshStandardMaterial({ map: lozengeTexture(), roughness: 0.7, side: THREE.DoubleSide });

  buildGround(scene);
  buildStreets(scene);
  for (const tent of tents) buildTent(tent);
  for (const ride of rides) buildRide(ride);
  buildBavaria(scene, boxes);
  buildHall(scene, boxes);
  buildGates(scene);
  buildSubway(scene);
  buildFence(scene);
  buildTrees(scene);
  buildKiosks(scene, boxes);
  buildLamps(scene);
  const dressing = dressWorld(scene, { rich: shadows });
  finishMerge(scene, shells, painted, shadows);
  finishMerge(scene, details, painted, false);

  return {
    boxes,
    doors,
    dressing,
    sunDir: SUN,
    update(time, camera) {
      for (const fn of motions) fn(time);
      for (const flag of flags) {
        flag.rotation.y = flag.userData.base + Math.sin(time * 1.7 + flag.userData.phase) * 0.35;
      }
      if (!camera) return;
      for (const group of detailGroups) {
        const a = group.userData.anchor;
        if (!a) continue;
        const dist = Math.hypot(camera.x - a.x, camera.z - a.z);
        group.visible = dist < 130;
      }
    },
  };

  function addBox(list, w, h, d, color, matrix) {
    const geo = new THREE.BoxGeometry(w, h, d);
    paint(geo, color);
    geo.applyMatrix4(matrix);
    list.push(geo);
  }

  function paint(geo, color) {
    const c = new THREE.Color(color);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  function at(e, n, y, rotY = 0) {
    const m = new THREE.Matrix4();
    m.makeRotationY(rotY);
    m.setPosition(e, y, -n);
    return m;
  }

  function buildTent(t) {
    const y0 = groundY(t.e);
    const base = at(t.e, t.n, y0);
    doors.push(doorOf(t));
    if (t.kind === 'big') sealFootprint(boxes, t);
    else boxes.push(boxFrom(t.e, t.n, t.ew, t.ns, 0.2));
    if (t.id === 'kaefer') {
      detailGroups.push(buildKaefer(t, { scene, y0, boxes }));
      return;
    }
    if (t.id === 'hacker') {
      detailGroups.push(buildHacker(t, { scene, y0, boxes, flags }));
      return;
    }
    if (t.kind === 'stall') {
      buildStall(t, base, y0);
      return;
    }
    if (t.kind === 'service') {
      addBox(shells, t.ew, t.wallH, t.ns, t.wall, base.clone().multiply(new THREE.Matrix4().makeTranslation(0, t.wallH / 2, 0)));
      addBox(shells, t.ew + 1.2, 0.45, t.ns + 1.2, t.roof, base.clone().multiply(new THREE.Matrix4().makeTranslation(0, t.wallH + 0.2, 0)));
      addSign(t, y0 + t.wallH + 1.3);
      return;
    }
    const shape = new THREE.Shape();
    shape.moveTo(-t.ew / 2, 0);
    shape.lineTo(t.ew / 2, 0);
    shape.lineTo(t.ew / 2, t.wallH);
    shape.lineTo(0, t.ridge);
    shape.lineTo(-t.ew / 2, t.wallH);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: t.ns, bevelEnabled: false });
    geo.translate(0, 0, -t.ns / 2);
    const wall = new THREE.Color(t.wood ? '#b88955' : t.wall);
    const roof = new THREE.Color(t.roof);
    const linen = new THREE.Color('#f4efe4');
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const above = y > t.wallH - 0.05;
      const c = above ? roof.clone() : wall.clone();
      if (above && ((Math.floor((pos.getZ(i) + 800) / 1.65) % 2) === 0)) c.lerp(linen, 0.5);
      const ao = 0.46 + 0.54 * Math.min(1, y / Math.max(1.2, t.ridge));
      c.multiplyScalar(ao);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.applyMatrix4(base);
    shells.push(geo);

    const facade = t.door === 'east' || t.door === 'west' ? t.ns : t.ew;
    if (isSignature(t.id)) {
      detailGroups.push(buildSignature(t, { scene, y0, boxes, flags }));
    } else {
      addSign(t, y0 + t.wallH + 0.15, Math.min(facade * 0.78, 26));
      addDoor(t, base);
    }
    addWindows(t, base, y0);
    if (t.cupola) {
      const cup = new THREE.CylinderGeometry(1.1, 1.6, 2.4, 8);
      paint(cup, t.trim);
      cup.applyMatrix4(base.clone().multiply(new THREE.Matrix4().makeTranslation(0, t.ridge + 0.8, 0)));
      shells.push(cup);
    }
    // Corner flags on the big halls.
    if (t.kind === 'big' && !isSignature(t.id)) {
      const fx = t.ew * 0.42;
      const fz = t.ns * 0.46;
      for (const s of [-1, 1]) hangFlag(t.e + s * fx, y0 + t.ridge + 1.2, -(t.n + s * fz * 0.2));
    }
  }

  function addDoor(t, base) {
    const face = faceOffset(t, 0.22);
    const thinX = t.door === 'east' || t.door === 'west';
    const m = base.clone().multiply(new THREE.Matrix4().makeTranslation(face.x, 1.9, face.z));
    addBox(details, thinX ? 0.42 : 3.3, 3.5, thinX ? 3.3 : 0.42, '#4a3424', m);
    const step = faceOffset(t, 1.15);
    addBox(details, thinX ? 1.5 : 4.2, 0.16, thinX ? 4.2 : 1.5, '#c2b29a', base.clone().multiply(new THREE.Matrix4().makeTranslation(step.x, 0.08, step.z)));
  }

  function addWindows(t, base, y0) {
    const alongZ = t.ns > t.ew;
    const span = alongZ ? t.ns : t.ew;
    const count = Math.max(2, Math.floor(span / 6));
    for (let i = 0; i < count; i++) {
      const u = -span / 2 + ((i + 0.5) * span) / count;
      if (Math.abs(u) < 2.2) continue;
      for (const side of [-1, 1]) {
        const doorSide = (t.door === 'east' && side > 0) || (t.door === 'west' && side < 0);
        if (doorSide && Math.abs(u) < 2.4) continue;
        const x = alongZ ? side * (t.ew / 2 + 0.08) : u;
        const z = alongZ ? u : side * (t.ns / 2 + 0.08);
        const w = alongZ ? 0.12 : 1.5;
        const d = alongZ ? 1.5 : 0.12;
        addBox(details, w, 1.35, d, '#24343a', base.clone().multiply(new THREE.Matrix4().makeTranslation(x, t.wallH * 0.62, z)));
      }
    }
    void y0;
  }

  function addSign(t, y, width) {
    const face = faceOffset(t, 0.45);
    const w = width || Math.min(t.ew, t.ns) * 0.8;
    const h = t.kind === 'stall' ? 1.15 : 2.15;
    const tex = signTexture(t.kind === 'stall' ? t.short : t.name, '#f6ecd4', '#2c241c');
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    mesh.position.set(t.e + face.x, y, -(t.n) + face.z);
    mesh.rotation.y = face.rot;
    scene.add(mesh);
  }

  function faceOffset(t, out) {
    // Local offset before the tent translation: +x east, +z south (which is -north).
    if (t.door === 'east') return { x: t.ew / 2 + out, z: 0, rot: Math.PI / 2 };
    if (t.door === 'west') return { x: -t.ew / 2 - out, z: 0, rot: -Math.PI / 2 };
    if (t.door === 'north') return { x: 0, z: -t.ns / 2 - out, rot: Math.PI };
    return { x: 0, z: t.ns / 2 + out, rot: 0 };
  }

  function doorOf(t) {
    const face = faceOffset(t, t.kind === 'stall' ? 2.4 : 3.6);
    return {
      id: t.id,
      name: t.name,
      kind: t.kind,
      x: t.e + face.x,
      z: -t.n + face.z,
      reach: t.kind === 'stall' ? 3.1 : 4.4,
    };
  }

  function buildStall(t, base, y0) {
    addBox(shells, t.ew, 2.6, t.ns, '#efe6d4', base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.3, 0)));
    const stripes = 7;
    for (let i = 0; i < stripes; i++) {
      const u = -t.ew / 2 + ((i + 0.5) * t.ew) / stripes;
      const color = i % 2 ? t.roof : '#f6edd8';
      const m = new THREE.Matrix4().makeTranslation(u, 2.85, t.ns * 0.12);
      m.multiply(new THREE.Matrix4().makeRotationX(-0.35));
      addBox(shells, t.ew / stripes + 0.05, 0.12, t.ns * 0.72, color, base.clone().multiply(m));
    }
    addSign(t, y0 + 3.55, t.ew * 0.86);
  }

  function hangFlag(e, y, z) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), flagMat);
    mesh.position.set(e, y, z);
    mesh.userData.base = Math.random() * Math.PI;
    mesh.userData.phase = Math.random() * 6;
    scene.add(mesh);
    flags.push(mesh);
  }

  function buildRide(r) {
    const y0 = groundY(r.e);
    const g = new THREE.Group();
    g.position.set(r.e, y0, -r.n);
    scene.add(g);
    boxes.push(boxFrom(r.e, r.n, r.ew, r.ns));
    if (r.kind === 'wheel') buildWheel(g, r, motions);
    else if (r.kind === 'loop') buildLoop(g, r, motions);
    else if (r.kind === 'pendulum') buildPendulum(g, r, motions);
    else if (r.kind === 'disc') buildDisc(g, motions);
    else if (r.kind === 'tower') buildTower(g, r, motions);
    else if (r.kind === 'coaster') buildCoaster(g, r, motions);
    else if (r.kind === 'flume') buildFlume(g, r, motions);
    else if (r.kind === 'ghost') buildGhost(g, r);
    else buildSpinner(g, r, motions);
    const tex = signTexture(r.name, '#2a211c', '#f6ecd4');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(r.ew, 14), 1.6), new THREE.MeshBasicMaterial({ map: tex }));
    sign.position.set(0, r.kind === 'wheel' ? 6 : 4.2, r.ns / 2 + 0.4);
    g.add(sign);
  }
}

function finishMerge(scene, geos, material, shadows) {
  if (!geos.length) return;
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  for (const g of parts) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const norm = new Float32Array(count * 3);
  let o = 0;
  for (const g of parts) {
    g.computeVertexNormals();
    const p = g.attributes.position;
    const c = g.attributes.color;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos[(o + i) * 3] = p.getX(i);
      pos[(o + i) * 3 + 1] = p.getY(i);
      pos[(o + i) * 3 + 2] = p.getZ(i);
      col[(o + i) * 3] = c.getX(i);
      col[(o + i) * 3 + 1] = c.getY(i);
      col[(o + i) * 3 + 2] = c.getZ(i);
      norm[(o + i) * 3] = n.getX(i);
      norm[(o + i) * 3 + 1] = n.getY(i);
      norm[(o + i) * 3 + 2] = n.getZ(i);
    }
    o += p.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function buildGround(scene) {
  const shape = new THREE.Shape();
  meadow.forEach(([e, n], i) => (i ? shape.lineTo(e, n) : shape.moveTo(e, n)));
  const geo = new THREE.ShapeGeometry(shape);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, groundY(pos.getX(i)));
  geo.computeVertexNormals();
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) * 0.045;
    uv[i * 2 + 1] = pos.getY(i) * 0.045;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95, metalness: 0 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  scene.add(mesh);
  // A dark pad underneath, in case a triangle is ever missing.
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: '#c4a574', roughness: 1 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = -0.35;
  scene.add(pad);
}

function buildStreets(scene) {
  const map = asphaltTexture();
  for (const s of streets) {
    const geo = new THREE.PlaneGeometry(s.ew, s.ns);
    const uv = geo.attributes.uv;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.42, pos.getY(i) * 0.42);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.92, metalness: 0 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(s.e, 0.06 + groundY(s.e), -s.n);
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (s.name === 'Wirtsbudenstraße' || s.name === 'Schaustellerstraße') {
      const curb = new THREE.MeshStandardMaterial({ color: '#4e524e', roughness: 0.9 });
      const alongNorth = s.ns >= s.ew;
      for (const side of [-1, 1]) {
        const w = alongNorth ? 0.7 : s.ew;
        const d = alongNorth ? s.ns : 0.7;
        const curbMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), curb);
        curbMesh.position.set(
          s.e + (alongNorth ? side * (s.ew / 2) : 0),
          0.16 + groundY(s.e),
          -(s.n + (alongNorth ? 0 : side * (s.ns / 2)))
        );
        scene.add(curbMesh);
      }
    }
  }
  buildStringLights(scene);
}

function buildWheel(g, r, motions) {
  const radius = 22;
  g.position.y += radius + 4;
  const spin = new THREE.Group();
  g.add(spin);
  const steel = new THREE.MeshStandardMaterial({ color: '#d7c7a4', roughness: 0.45, metalness: 0.35 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.38, 8, 40), steel);
  spin.add(rim);
  const gondolas = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius, 0.18, 0.18), steel);
    spoke.position.set(Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5, 0);
    spoke.rotation.z = a;
    spin.add(spoke);
    const cab = new THREE.Group();
    cab.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.5), new THREE.MeshStandardMaterial({
      color: i % 2 ? '#e07060' : '#7ec0e8',
      emissive: i % 2 ? '#a03020' : '#2060a0',
      emissiveIntensity: 0.55,
      roughness: 0.4,
    }));
    body.position.y = -0.9;
    cab.add(body);
    spin.add(cab);
    gondolas.push(cab);
  }
  const legMat = new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.7 });
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, radius + 4, 0.7), legMat);
    leg.position.set(s * 3.2, -(radius + 4) / 2, s * 2.2);
    leg.rotation.z = s * 0.22;
    g.add(leg);
  }
  motions.push((time) => {
    spin.rotation.z = time * 0.18;
    for (const cab of gondolas) cab.rotation.z = -spin.rotation.z;
  });
}

function buildLoop(g, r, motions) {
  const pts = [];
  const R = 9;
  const loops = [-16, 16];
  pts.push(new THREE.Vector3(-r.ew / 2, 1.4, 0));
  for (const cx of loops) {
    pts.push(new THREE.Vector3(cx - R - 4, 1.4, 0));
    for (let i = 0; i <= 18; i++) {
      const a = -Math.PI / 2 + (i / 18) * Math.PI * 2;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * R, R + Math.sin(a) * R + 1.2, 0));
    }
    pts.push(new THREE.Vector3(cx + R + 4, 1.4, 0));
  }
  pts.push(new THREE.Vector3(r.ew / 2, 1.4, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.55, 7, false), new THREE.MeshStandardMaterial({ color: '#d23c32', roughness: 0.5, metalness: 0.2 }));
  g.add(tube);
  const car = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 1.6), new THREE.MeshStandardMaterial({ color: '#f2d15a' }));
  g.add(car);
  motions.push((time) => {
    car.position.copy(curve.getPointAt((time * 0.045) % 1));
  });
}

function buildPendulum(g, r, motions) {
  const mast = new THREE.Mesh(new THREE.BoxGeometry(1.2, 18, 1.2), new THREE.MeshStandardMaterial({ color: '#c4553a', roughness: 0.55 }));
  mast.position.y = 9;
  g.add(mast);
  const arm = new THREE.Group();
  arm.position.y = 17;
  g.add(arm);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(1, 14, 1), new THREE.MeshStandardMaterial({ color: '#e6d3a4' }));
  beam.position.y = -7;
  arm.add(beam);
  const boat = new THREE.Mesh(new THREE.BoxGeometry(7, 1.4, 2.2), new THREE.MeshStandardMaterial({ color: '#3d6ea8' }));
  boat.position.y = -14;
  arm.add(boat);
  const base = new THREE.Mesh(new THREE.BoxGeometry(r.ew, 1.2, r.ns), new THREE.MeshStandardMaterial({ color: '#4a4038' }));
  base.position.y = 0.6;
  g.add(base);
  motions.push((time) => {
    arm.rotation.z = Math.sin(time * 0.65) * 1.05;
    boat.rotation.z = -arm.rotation.z;
  });
}

function buildDisc(g, motions) {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.6, 24), new THREE.MeshStandardMaterial({ color: '#c4493c', roughness: 0.55 }));
  disc.position.y = 1.1;
  g.add(disc);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 2.2, 8), new THREE.MeshStandardMaterial({ color: '#d9c7a2' }));
  pole.position.y = 2.2;
  disc.add(pole);
  motions.push((time) => { disc.rotation.y = time * 0.7; });
}

function buildTower(g, r, motions) {
  const h = 34;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, h, 8), new THREE.MeshStandardMaterial({ color: '#d7d2c8', metalness: 0.3, roughness: 0.4 }));
  pole.position.y = h / 2;
  g.add(pole);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 5.5), new THREE.MeshStandardMaterial({ color: r.id === 'skyfall' ? '#49b3c7' : '#e0b03c' }));
  g.add(cab);
  motions.push((time) => {
    const u = Math.sin(time * 0.55 + (r.e % 5)) * 0.5 + 0.5;
    cab.position.y = 3 + u * (h - 8);
  });
}

function buildCoaster(g, r, motions) {
  const len = Math.max(r.ew, r.ns);
  const alongX = r.ew >= r.ns;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const u = (t - 0.5) * len;
    const y = 2 + Math.abs(Math.sin(t * Math.PI * 3)) * 7;
    pts.push(new THREE.Vector3(alongX ? u : Math.sin(t * 8) * 4, y, alongX ? Math.sin(t * 8) * 4 : u));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.4, 6, false), new THREE.MeshStandardMaterial({ color: '#ef5a2a', roughness: 0.5 })));
  const car = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 1.4), new THREE.MeshStandardMaterial({ color: '#f4f4f4' }));
  g.add(car);
  motions.push((time) => {
    const t = (time * 0.07) % 1;
    car.position.copy(curve.getPointAt(t));
  });
}

function buildFlume(g, r, motions) {
  const chute = new THREE.Mesh(new THREE.BoxGeometry(r.ew * 0.7, 0.8, r.ns), new THREE.MeshStandardMaterial({ color: '#3aa0c8', roughness: 0.35, metalness: 0.1 }));
  chute.position.y = 1.2;
  chute.rotation.x = -0.18;
  g.add(chute);
  const boat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 4), new THREE.MeshStandardMaterial({ color: '#f2efe4' }));
  g.add(boat);
  motions.push((time) => {
    const u = (Math.sin(time * 0.45) * 0.5 + 0.5);
    boat.position.set(0, 1.6 + u * 2.5, (u - 0.5) * r.ns * 0.7);
  });
}

function buildGhost(g) {
  const house = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 14), new THREE.MeshStandardMaterial({ color: '#3a3344', roughness: 0.85 }));
  house.position.y = 4;
  g.add(house);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(12, 6, 4), new THREE.MeshStandardMaterial({ color: '#6b2430' }));
  roof.position.y = 10.2;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
}

function buildSpinner(g, r, motions) {
  const top = new THREE.Mesh(new THREE.ConeGeometry(7, 3.2, 10), new THREE.MeshStandardMaterial({ color: '#d4a03a', roughness: 0.55 }));
  top.position.y = 6;
  g.add(top);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 6, 8), new THREE.MeshStandardMaterial({ color: '#efe6d2' }));
  pole.position.y = 3;
  g.add(pole);
  const seats = new THREE.Group();
  g.add(seats);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.1), new THREE.MeshStandardMaterial({ color: i % 2 ? '#c4493c' : '#3d7a9a' }));
    seat.position.set(Math.cos(a) * 5.2, 1.4, Math.sin(a) * 5.2);
    seats.add(seat);
  }
  motions.push((time) => { seats.rotation.y = time * 0.5; top.rotation.y = time * 0.5; });
  void r;
}

function buildBavaria(scene, boxes) {
  const y = groundY(bavaria.e);
  const g = new THREE.Group();
  g.position.set(bavaria.e, y, -bavaria.n);
  g.rotation.y = Math.PI / 2;
  const stone = new THREE.MeshStandardMaterial({ color: '#d9d0c2', roughness: 0.82 });
  const bronze = new THREE.MeshStandardMaterial({ color: '#8d9a86', roughness: 0.55, metalness: 0.25 });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.2, 7.2), stone);
  ped.position.y = 4.1;
  ped.castShadow = true;
  g.add(ped);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.5, 9.2, 8), bronze);
  robe.position.y = 12.6;
  robe.castShadow = true;
  g.add(robe);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.2, 1.3), bronze);
  torso.position.y = 17.2;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 8), bronze);
  head.position.y = 19.5;
  g.add(head);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 4.2, 6), bronze);
  arm.position.set(1.3, 19.4, 0.2);
  arm.rotation.z = -0.7;
  g.add(arm);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.1, 6, 12), bronze);
  wreath.position.set(2.6, 21.2, 0.2);
  g.add(wreath);
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.5, 0.16), bronze);
  sword.position.set(-1.15, 16.5, 0.5);
  g.add(sword);
  scene.add(g);
  boxes.push(boxFrom(bavaria.e, bavaria.n, 8, 8));
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.3),
    new THREE.MeshBasicMaterial({ map: signTexture('Bavaria', '#2c2924', '#f3ead8') })
  );
  plaque.position.set(bavaria.e + 4.2, y + 5.2, -bavaria.n);
  plaque.rotation.y = -Math.PI / 2;
  scene.add(plaque);
}

function buildHall(scene, boxes) {
  const y = groundY(ruhmeshalle.e + ruhmeshalle.ew / 2);
  const g = new THREE.Group();
  g.position.set(ruhmeshalle.e, y, -ruhmeshalle.n);
  const stone = new THREE.MeshStandardMaterial({ color: '#e4dccb', roughness: 0.78 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, ruhmeshalle.ns), stone);
  back.position.set(-ruhmeshalle.ew / 2, 4, 0);
  g.add(back);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(ruhmeshalle.ew, 8, 2.2), stone);
    wing.position.set(0, 4, s * ruhmeshalle.ns / 2);
    g.add(wing);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(ruhmeshalle.ew + 1, 0.8, ruhmeshalle.ns + 1), stone);
  roof.position.y = 8.3;
  g.add(roof);
  const cols = [];
  const span = ruhmeshalle.ns - 4;
  const n = 14;
  for (let i = 0; i < n; i++) {
    const z = -span / 2 + (i * span) / (n - 1);
    cols.push([ruhmeshalle.ew / 2 - 1.2, 4, z]);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) cols.push([-ruhmeshalle.ew / 2 + 2 + i * 4, 4, s * (ruhmeshalle.ns / 2 - 1.2)]);
  }
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.48, 7.2, 8), stone, cols.length);
  const dummy = new THREE.Object3D();
  cols.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  g.add(mesh);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  boxes.push(boxFrom(ruhmeshalle.e, ruhmeshalle.n, ruhmeshalle.ew, ruhmeshalle.ns));
}

function buildGates(scene) {
  for (const p of places) {
    if (p.kind !== 'gate') continue;
    const y = groundY(p.e);
    const g = new THREE.Group();
    g.position.set(p.e, y, -p.n);
    const wood = new THREE.MeshStandardMaterial({ color: '#6e4a32', roughness: 0.8 });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.4, 0.7), wood);
      post.position.set(s * 7, 3.2, 0);
      g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.1, 0.7), wood);
    beam.position.y = 6.5;
    g.add(beam);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(12.5, 1.5),
      new THREE.MeshBasicMaterial({ map: signTexture(p.name, '#3c2a22', '#f6ecd4') })
    );
    sign.position.set(0, 6.5, 0.4);
    g.add(sign);
    scene.add(g);
  }
}

function buildSubway(scene) {
  for (const p of places) {
    if (p.kind !== 'ubahn') continue;
    const y = groundY(p.e);
    const g = new THREE.Group();
    g.position.set(p.e, y, -p.n);
    const stair = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.4, 7), new THREE.MeshStandardMaterial({ color: '#b7b1a6' }));
    stair.position.set(0, -0.2, 0);
    stair.rotation.x = 0.15;
    g.add(stair);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.5),
      new THREE.MeshBasicMaterial({ map: signTexture(p.name, '#163a66', '#f4f7fb') })
    );
    sign.position.set(0, 3.2, 0);
    g.add(sign);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 6), new THREE.MeshStandardMaterial({ color: '#222' }));
    pole.position.y = 1.6;
    g.add(pole);
    scene.add(g);
  }
}

function buildFence(scene) {
  const posts = [];
  const rails = [];
  const gates = places.filter((p) => p.kind === 'gate' || p.kind === 'ubahn');
  for (let i = 0; i < meadow.length; i++) {
    const a = meadow[i];
    const b = meadow[(i + 1) % meadow.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(len / 8));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const e = a[0] + (b[0] - a[0]) * t;
      const n = a[1] + (b[1] - a[1]) * t;
      if (gates.some((g) => Math.hypot(g.e - e, g.n - n) < 18)) continue;
      // Pull 3 m inward so the fence sits on the grass.
      const inwardE = e * 0.985;
      const inwardN = n * 0.985;
      posts.push([inwardE, groundY(inwardE), -inwardN]);
      if (s < steps - 1) {
        const t2 = (s + 1) / steps;
        const e2 = a[0] + (b[0] - a[0]) * t2;
        const n2 = a[1] + (b[1] - a[1]) * t2;
        rails.push([inwardE, inwardN, e2 * 0.985, n2 * 0.985]);
      }
    }
  }
  const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.12, 1.35, 6), new THREE.MeshStandardMaterial({ color: '#6d624e', roughness: 0.9 }), posts.length);
  const dummy = new THREE.Object3D();
  posts.forEach((p, i) => {
    dummy.position.set(p[0], p[1] + 0.67, p[2]);
    dummy.updateMatrix();
    postMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(postMesh);
  if (!rails.length) return;
  const railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: '#8a7b62' }), rails.length);
  rails.forEach((r, i) => {
    const e = (r[0] + r[2]) / 2;
    const n = (r[1] + r[3]) / 2;
    const dx = r[2] - r[0];
    const dz = -(r[3] - r[1]);
    dummy.position.set(e, groundY(e) + 0.9, -n);
    dummy.scale.set(Math.hypot(dx, dz), 1, 1);
    dummy.rotation.set(0, Math.atan2(dx, dz), 0);
    dummy.updateMatrix();
    railMesh.setMatrixAt(i, dummy.matrix);
  });
  scene.add(railMesh);
}

function buildTrees(scene) {
  const spots = [];
  let seed = 42;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed & 2147483647) / 2147483647;
  };
  const blocked = (e, n) => tents.some((t) => Math.abs(e - t.e) < t.ew / 2 + 3 && Math.abs(n - t.n) < t.ns / 2 + 3)
    || rides.some((t) => Math.abs(e - t.e) < t.ew / 2 + 3 && Math.abs(n - t.n) < t.ns / 2 + 3)
    || streets.some((s) => Math.abs(e - s.e) < s.ew / 2 + 1.5 && Math.abs(n - s.n) < s.ns / 2 + 1.5);
  for (let i = 0; i < meadow.length; i += 1) {
    const [e, n] = meadow[i];
    const ie = e * 0.93;
    const inn = n * 0.93;
    if (!blocked(ie, inn)) spots.push([ie, inn, 0.85 + rnd() * 0.5, rnd()]);
  }
  for (let k = 0; k < 70; k++) {
    const e = -280 + rnd() * 140;
    const n = -200 + rnd() * 160;
    if (e > -150) continue;
    if (groundY(e) < 0.4) continue;
    if (blocked(e, n)) continue;
    spots.push([e, n, 0.7 + rnd() * 0.6, rnd()]);
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.32, 1, 6), new THREE.MeshStandardMaterial({ color: '#6b4e36', roughness: 0.9 }), spots.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, vertexColors: false }), spots.length);
  const dummy = new THREE.Object3D();
  const c1 = new THREE.Color('#5f7a3c');
  const c2 = new THREE.Color('#7d8a45');
  const c3 = new THREE.Color('#3f5c32');
  spots.forEach((s, i) => {
    const h = 3.2 + s[2] * 2.4;
    dummy.position.set(s[0], groundY(s[0]) + h / 2, -s[1]);
    dummy.scale.set(1, h, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.set(s[0], groundY(s[0]) + h + 1.5, -s[1]);
    dummy.scale.setScalar(1.7 + s[2]);
    dummy.updateMatrix();
    crown.setMatrixAt(i, dummy.matrix);
    const mix = s[3];
    crown.setColorAt(i, mix < 0.45 ? c1 : mix < 0.8 ? c2 : c3);
  });
  scene.add(trunk, crown);
}

function buildStringLights(scene) {
  const spots = [];
  for (let n = -40; n <= 380; n += 12) spots.push([7, n, 6.2]);
  const bulb = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 6, 5),
    new THREE.MeshBasicMaterial({ color: '#ffd9a0' }),
    spots.length
  );
  const dummy = new THREE.Object3D();
  spots.forEach((s, i) => {
    dummy.position.set(s[0], groundY(s[0]) + s[2], -s[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulb.setMatrixAt(i, dummy.matrix);
  });
  scene.add(bulb);
}

const BOOTH_LABELS = ['Hendl', 'Brezn', 'Herzen', 'Schießen'];

function buildKiosks(scene, boxes) {
  const spots = [];
  for (let n = -60; n <= 360; n += 36) {
    for (const e of [3, 11]) {
      const hit = tents.some((t) => Math.abs(e - t.e) < t.ew / 2 + 1.2 && Math.abs(n - t.n) < t.ns / 2 + 1.2);
      if (!hit) spots.push([e, n, spots.length % BOOTH_LABELS.length]);
    }
  }
  for (let n = -40; n <= 340; n += 72) {
    if (Math.abs(n - 120) < 10) continue;
    spots.push([4.2, n, spots.length % BOOTH_LABELS.length]);
  }
  if (!spots.length) return;
  const base = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 1.05, 1.6), new THREE.MeshStandardMaterial({ map: woodTexture(), color: '#e2c48a', roughness: 0.82, metalness: 0 }), spots.length);
  const jamb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1.7, 1.5), new THREE.MeshStandardMaterial({ map: woodTexture(), color: '#8a5a32', roughness: 0.84, metalness: 0 }), spots.length * 2);
  const cavity = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 0.85, 0.08), new THREE.MeshStandardMaterial({ color: '#241910', roughness: 1 }), spots.length);
  const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.05, 0.06), new THREE.MeshBasicMaterial({ color: '#ffd588' }), spots.length);
  const awning = new THREE.InstancedMesh(new THREE.BoxGeometry(2.9, 0.1, 1.8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65, metalness: 0 }), spots.length);
  const stripe = new THREE.InstancedMesh(new THREE.BoxGeometry(2.9, 0.07, 0.22), new THREE.MeshStandardMaterial({ color: '#f6edd8', roughness: 0.65, metalness: 0 }), spots.length);
  const colors = [new THREE.Color('#a33b34'), new THREE.Color('#2f6b4a'), new THREE.Color('#315f8a'), new THREE.Color('#e6d7b0')];
  const signs = BOOTH_LABELS.map((label) => new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.2, 0.7),
    new THREE.MeshBasicMaterial({ map: signTexture(label, '#f6ecd4', '#6b2430') }),
    spots.length
  ));
  const signCount = [0, 0, 0, 0];
  const dummy = new THREE.Object3D();
  spots.forEach((s, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(s[0], 0.55, -s[1]);
    dummy.updateMatrix();
    base.setMatrixAt(i, dummy.matrix);
    for (const side of [-1, 1]) {
      dummy.position.set(s[0] + side * 1.15, 1.15, -s[1]);
      dummy.updateMatrix();
      jamb.setMatrixAt(i * 2 + (side < 0 ? 0 : 1), dummy.matrix);
    }
    dummy.position.set(s[0], 1.45, -s[1] - 0.7);
    dummy.updateMatrix();
    cavity.setMatrixAt(i, dummy.matrix);
    dummy.position.set(s[0], 1.95, -s[1] - 0.62);
    dummy.updateMatrix();
    lamp.setMatrixAt(i, dummy.matrix);
    dummy.position.set(s[0], 2.35, -s[1] + 0.35);
    dummy.rotation.x = -0.28;
    dummy.updateMatrix();
    awning.setMatrixAt(i, dummy.matrix);
    awning.setColorAt(i, colors[s[2]]);
    dummy.position.set(s[0], 2.42, -s[1] + 0.95);
    dummy.updateMatrix();
    stripe.setMatrixAt(i, dummy.matrix);
    stripe.setColorAt(i, colors[s[2]]);
    const sign = signs[s[2]];
    const slot = signCount[s[2]]++;
    dummy.position.set(s[0], 2.85, -s[1] + 1.15);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    sign.setMatrixAt(slot, dummy.matrix);
    boxes.push(boxFrom(s[0], s[1], 2.5, 2.1));
  });
  signs.forEach((mesh, i) => { mesh.count = signCount[i]; });
  scene.add(base, jamb, cavity, lamp, awning, stripe, ...signs);
}

function buildLamps(scene) {
  const spots = [];
  const blocksDoor = (e, n) => tents.some((t) => {
    if (t.kind !== 'big') return false;
    const doorE = t.e + (t.door === 'east' ? t.ew / 2 : t.door === 'west' ? -t.ew / 2 : 0);
    const doorN = t.n + (t.door === 'north' ? t.ns / 2 : t.door === 'south' ? -t.ns / 2 : 0);
    return Math.hypot(e - doorE, n - doorN) < 16;
  });
  for (let n = -60; n <= 380; n += 24) {
    for (const e of [-5, 19]) {
      if (!blocksDoor(e, n)) spots.push([e, n]);
    }
  }
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6), new THREE.MeshStandardMaterial({ color: '#3a342e', roughness: 0.6, metalness: 0.2 }), spots.length);
  const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((s, i) => {
    dummy.position.set(s[0], groundY(s[0]) + 2.6, -s[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pole.setMatrixAt(i, dummy.matrix);
    dummy.position.set(s[0], groundY(s[0]) + 5.3, -s[1]);
    dummy.updateMatrix();
    bulb.setMatrixAt(i, dummy.matrix);
  });
  scene.add(pole, bulb);
}

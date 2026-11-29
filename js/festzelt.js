import * as THREE from './three.module.js';
import { canvasTexture, lozengeTexture, woodTexture, signTexture, cobbleTexture } from './textures.js';
import { boxFrom } from './collide.js';

const SIGNATURE = new Set([
  'hacker', 'schottenhamel', 'hofbraeu', 'augustiner', 'paulaner', 'loewen',
  'schuetzen', 'armbrust', 'ochsen', 'marstall', 'kaefer', 'braeurosl',
]);

export function isSignature(id) {
  return SIGNATURE.has(id);
}

export const signatureTableSpots = [];

const LABELS = {
  schottenhamel: ['SCHOTTENHAMEL', '#f3ebda', '#1a1410'],
  hofbraeu: ['HOFBRÄU FESTZELT', '#f4f1ea', '#1e4a8a'],
  augustiner: ['AUGUSTINER', '#f0e6d0', '#1f6b4a'],
  paulaner: ['PAULANER FESTZELT', '#f6edd8', '#1c3f73'],
  loewen: ['LÖWENBRÄU', '#f3efe6', '#1a140f'],
  schuetzen: ['SCHÜTZEN FESTZELT', '#ede4d4', '#6a4a2a'],
  armbrust: ['ARMBRUSTSCHÜTZEN', '#efe6d4', '#6e2430'],
  ochsen: ['OCHSENBRATEREI', '#e2b84a', '#2a1c10'],
  marstall: ['MARSTALL', '#f3e6c8', '#2a1c10'],
  braeurosl: ['PSCHORR BRÄUROSL', '#1e3a7a', '#f4f0e8'],
  kaefer: ['Käfer', '#c9a060', '#c01e28'],
};

function band(ctx, w, h, text, bg, fg, y = 0.62) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, h * (y - 0.08), w, h * 0.18);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = Math.floor(h * 0.11);
  ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  while (ctx.measureText(text).width > w * 0.9 && size > 18) {
    size -= 2;
    ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  }
  ctx.fillText(text, w / 2, h * y);
}

function timber(ctx, w, h) {
  ctx.strokeStyle = '#6b3d22';
  ctx.lineWidth = 8;
  for (let x = 24; x < w; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.2);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, h * 0.45);
  ctx.lineTo(w, h * 0.45);
  ctx.moveTo(0, h * 0.78);
  ctx.lineTo(w, h * 0.78);
  ctx.stroke();
}

const cache = new Map();

export function facadeTexture(id) {
  if (cache.has(id)) return cache.get(id);
  const tex = canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#f4efe4';
    ctx.fillRect(0, 0, w, h);
    if (id === 'hacker') {
      ctx.fillStyle = '#f7f1df';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2f6ea8';
      ctx.beginPath();
      ctx.arc(w * 0.2, h * 0.28, 28, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#c4493c';
      ctx.fillRect(w * 0.62, h * 0.16, 70, 46);
      ctx.fillStyle = '#e6c56a';
      ctx.fillRect(w * 0.38, h * 0.18, 50, 36);
      band(ctx, w, h, 'Hacker Festzelt', '#1d4e89', '#f6ecd4');
    } else if (id === 'schottenhamel') {
      ctx.fillStyle = '#f7f7f5';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9d1c28';
      for (let x = 0; x < w; x += 36) ctx.fillRect(x, 0, 18, 18);
      band(ctx, w, h, 'SCHOTTENHAMEL', '#9d1c28', '#fff');
    } else if (id === 'hofbraeu') {
      ctx.fillStyle = '#f4f7fb';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1d4e89';
      ctx.fillRect(w * 0.38, h * 0.08, w * 0.24, h * 0.22);
      ctx.fillStyle = '#e6c56a';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.1);
      ctx.lineTo(w * 0.56, h * 0.22);
      ctx.lineTo(w * 0.44, h * 0.22);
      ctx.fill();
      band(ctx, w, h, 'HOFBRÄU', '#1d4e89', '#f2d56a');
    } else if (id === 'augustiner') {
      ctx.fillStyle = '#f3ead4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2f6b3a';
      ctx.lineWidth = 6;
      for (let x = 16; x < w; x += 28) {
        ctx.beginPath();
        ctx.arc(x, h * 0.22, 10, 0, Math.PI, true);
        ctx.stroke();
      }
      band(ctx, w, h, 'AUGUSTINER', '#1e4d32', '#f6ecd4');
    } else if (id === 'paulaner') {
      ctx.fillStyle = '#f3e2c4';
      ctx.fillRect(0, 0, w, h);
      timber(ctx, w, h * 0.7);
      band(ctx, w, h, 'PAULANER FESTZELT', '#1c3f73', '#f6ecd4', 0.55);
    } else if (id === 'loewen') {
      ctx.fillStyle = '#f7f4ee';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#c47a2a';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.28, 36, 28, 0, 0, 7);
      ctx.fill();
      band(ctx, w, h, 'LÖWENBRÄU', '#1d4e89', '#f6ecd4');
    } else if (id === 'schuetzen') {
      ctx.fillStyle = '#e7c99a';
      ctx.fillRect(0, 0, w, h);
      timber(ctx, w, h);
      band(ctx, w, h, 'SCHÜTZEN FESTZELT', '#6b3d22', '#f6ecd4');
    } else if (id === 'armbrust') {
      ctx.fillStyle = '#f7f4ee';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d9c7a2';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      band(ctx, w, h, 'ARMBRUSTSCHÜTZEN', '#6e2430', '#f6ecd4');
    } else if (id === 'ochsen') {
      ctx.fillStyle = '#f0d78a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#6b3a22';
      ctx.beginPath();
      ctx.ellipse(w * 0.72, h * 0.28, 48, 22, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w * 0.55, h * 0.28);
      ctx.lineTo(w * 0.9, h * 0.28);
      ctx.stroke();
      band(ctx, w, h, 'SPATENBRÄU', '#7c2f24', '#f6ecd4');
    } else if (id === 'marstall') {
      ctx.fillStyle = '#f6f1e6';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#6e2430';
      ctx.lineWidth = 6;
      for (let i = 0; i < 5; i++) {
        ctx.strokeRect(40 + i * 90, h * 0.22, 60, h * 0.28);
      }
      band(ctx, w, h, 'MARSTALL', '#6e2430', '#f6ecd4');
    } else if (id === 'kaefer') {
      ctx.fillStyle = '#b88958';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#6b3d22';
      for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = '#d24b6a';
      for (let x = 20; x < w; x += 40) ctx.fillRect(x, h * 0.42, 16, 12);
      band(ctx, w, h, 'KÄFER', '#1c3a32', '#f6ecd4', 0.78);
    } else if (id === 'braeurosl') {
      ctx.fillStyle = '#f7f4ee';
      ctx.fillRect(0, 0, w, h);
      timber(ctx, w, h);
      band(ctx, w, h, 'BRÄUROSL', '#1d4e89', '#f6ecd4');
    }
    ctx.strokeStyle = '#2a2118';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
  }, 512, 256);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(id, tex);
  return tex;
}

function mat(color, rough = 0.72) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough });
}

function addTower(group, h, color, cap) {
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.4, h, 4.4), mat(color, 0.8));
  shaft.position.y = h / 2;
  group.add(shaft);
  if (cap === 'clock') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.2, 4), mat('#2a2a2a'));
    roof.position.y = h + 1.6;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.1, 12), new THREE.MeshBasicMaterial({ color: '#f4f1ea' }));
    face.position.set(0, h * 0.72, 2.26);
    group.add(face);
  } else if (cap === 'lion') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.4, 4), mat('#1d4e89'));
    roof.position.y = h + 1.2;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
    const lion = new THREE.Mesh(new THREE.SphereGeometry(1.3, 8, 6), mat('#c47a2a', 0.6));
    lion.position.y = h + 3.6;
    group.add(lion);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.55, 1.6, 8), mat('#e6c56a', 0.4));
    mug.position.set(1.6, h + 3.2, 0);
    group.add(mug);
  } else if (cap === 'mass') {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, 3.2, 10), mat('#f4f1ea', 0.45));
    mug.position.y = h + 1.8;
    group.add(mug);
    const beer = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.5, 10), mat('#e6c56a', 0.35));
    beer.position.y = h + 3.2;
    group.add(beer);
  } else {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 3.6, 4), mat('#f4f1ea'));
    roof.position.y = h + 1.4;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
  }
}

function dressFront(t, y0, group) {
  const span = t.door === 'east' || t.door === 'west' ? t.ns : t.ew;
  const facadeW = span * 0.94;
  const gableH = Math.min(t.ridge || 12, 13);
  const face = faceOf(t, 0.45);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(facadeW, gableH),
    new THREE.MeshStandardMaterial({ map: facadeTexture(t.id), roughness: 0.78, metalness: 0 })
  );
  board.position.set(t.e + face.x, y0 + gableH * 0.46, -t.n + face.z);
  board.rotation.y = face.rot;
  group.add(board);
  const label = LABELS[t.id];
  if (label) {
    const signFace = faceOf(t, 0.72);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(facadeW * 0.5, 24), 2.05),
      new THREE.MeshBasicMaterial({ map: signTexture(label[0], label[1], label[2]) })
    );
    sign.position.set(t.e + signFace.x, y0 + gableH * 0.78, -t.n + signFace.z);
    sign.rotation.y = signFace.rot;
    group.add(sign);
  }
  const along = t.door === 'north' || t.door === 'south';
  const deckFace = faceOf(t, 1.2);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(along ? facadeW * 0.78 : 1.1, 0.2, along ? 1.1 : facadeW * 0.78),
    mat('#d7b56e', 0.82)
  );
  deck.position.set(t.e + deckFace.x, y0 + gableH * 0.4, -t.n + deckFace.z);
  group.add(deck);
  const bloomFace = faceOf(t, 1.8);
  const bloom = new THREE.Mesh(
    new THREE.BoxGeometry(along ? facadeW * 0.78 : 0.32, 0.24, along ? 0.32 : facadeW * 0.78),
    mat('#c41e3a', 0.72)
  );
  bloom.position.set(t.e + bloomFace.x, y0 + gableH * 0.4 + 0.16, -t.n + bloomFace.z);
  group.add(bloom);
  emblem(t, y0, group, gableH, face);
}

function emblem(t, y0, group, gableH, face) {
  const px = t.e + face.x;
  const pz = -t.n + face.z;
  const lateral = t.door === 'east' || t.door === 'west';
  if (t.id === 'schottenhamel') {
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 15, 8), mat('#3a5fbf', 0.7));
      pole.position.set(px + (lateral ? 0 : s * t.ew * 0.28), y0 + 7.5, pz + (lateral ? s * t.ns * 0.28 : 0));
      group.add(pole);
    }
    const medal = new THREE.Mesh(new THREE.CircleGeometry(1.25, 16), mat('#2a2118'));
    medal.position.set(px, y0 + gableH * 0.92, pz);
    medal.rotation.y = face.rot;
    group.add(medal);
  } else if (t.id === 'loewen') {
    const lion = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 0.7), mat('#c9a03a', 0.55));
    lion.position.set(px, y0 + gableH * 0.52, pz);
    group.add(lion);
  } else if (t.id === 'ochsen') {
    for (const s of [-1, 1]) {
      const fig = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.1, 0.45), mat(s < 0 ? '#6a4a2a' : '#f4efe4', 0.8));
      fig.position.set(px + (lateral ? 0 : s * 5.5), y0 + 2.4, pz + (lateral ? s * 5.5 : 0));
      group.add(fig);
    }
  } else if (t.id === 'marstall') {
    const heart = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), mat('#c45a6a', 0.6));
    heart.scale.set(1, 1.2, 0.4);
    heart.position.set(px, y0 + gableH * 0.52, pz);
    group.add(heart);
  } else if (t.id === 'braeurosl') {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(lateral ? 1.1 : Math.min(spanOf(t), 34), 0.32, lateral ? Math.min(spanOf(t), 34) : 1.1),
      mat('#2e6b4a', 0.75)
    );
    awning.position.set(px, y0 + gableH * 0.46, pz);
    group.add(awning);
  } else if (t.id === 'hofbraeu') {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, 0.35), mat('#1a3f7a', 0.5));
    shield.position.set(px, y0 + gableH * 0.88, pz);
    group.add(shield);
  }
}

function spanOf(t) {
  return t.door === 'east' || t.door === 'west' ? t.ns : t.ew;
}

/**
 * Signature front, tower and beer-garden markers for one big tent.
 * Visual extras go in `group` so they can be hidden when far away.
 * Fence boxes always collide.
 */
export function buildSignature(t, { scene, y0, boxes, flags }) {
  const group = new THREE.Group();
  dressFront(t, y0, group);

  const arch = faceOf(t, 1.1);
  const wood = mat('#4a3424', 0.8);
  const along = t.door === 'north' || t.door === 'south';
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.2, 0.7), wood);
    const ox = along ? s * 2.4 : 0;
    const oz = along ? 0 : s * 2.4;
    post.position.set(t.e + arch.x + ox, y0 + 2.1, -t.n + arch.z + oz);
    group.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(along ? 6.2 : 0.7, 0.55, along ? 0.7 : 6.2), mat(t.trim || '#e6c56a'));
  lintel.position.set(t.e + arch.x, y0 + 4.3, -t.n + arch.z);
  group.add(lintel);

  placeTower(t, y0, group);
  placeCrown(t, y0, group);

  const garden = gardenRect(t);
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(garden.ew, garden.ns),
    new THREE.MeshStandardMaterial({ map: cobbleTexture(), color: '#b08958', roughness: 1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(garden.e, y0 + 0.07, -garden.n);
  group.add(pad);

  const postMat = mat('#6b4228', 0.85);
  for (const [pe, pn] of garden.posts) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.1, 0.28), postMat);
    post.position.set(pe, y0 + 1.55, -pn);
    group.add(post);
  }
  for (const beam of garden.beams) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(beam.len, 0.18, 0.18), postMat);
    bar.position.set(beam.e, y0 + 3.05, -beam.n);
    bar.rotation.y = beam.rot;
    group.add(bar);
  }

  const pennant = lozengeTexture();
  garden.flags.forEach((p, i) => {
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.7),
      new THREE.MeshStandardMaterial({ map: pennant, side: THREE.DoubleSide, roughness: 0.7 })
    );
    flag.position.set(p[0], y0 + 3.35, -p[1]);
    flag.userData.base = i;
    flag.userData.phase = i * 0.7;
    group.add(flag);
    flags.push(flag);
  });

  garden.tables.forEach((p) => {
    signatureTableSpots.push({ x: p[0], y: y0 + 0.02, z: -p[1], yaw: p[2] || 0 });
  });
  for (const [te, tn] of garden.trees) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 6), mat('#6b4a30', 0.9));
    trunk.position.set(te, y0 + 1.2, -tn);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 0), mat('#3d6a32', 0.9));
    crown.position.set(te, y0 + 3.1, -tn);
    group.add(trunk, crown);
  }

  for (const fence of garden.fences) {
    boxes.push(boxFrom(fence.e, fence.n, fence.ew, fence.ns));
    const rail = new THREE.Mesh(new THREE.BoxGeometry(fence.ew, 1.05, fence.ns), mat('#efe6d4', 0.8));
    rail.position.set(fence.e, y0 + 0.55, -fence.n);
    group.add(rail);
  }

  group.userData.anchor = new THREE.Vector3(t.e, 0, -t.n);
  scene.add(group);
  return group;
}

export function buildKaefer(t, ctx) {
  const { scene, y0 } = ctx;
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), color: '#c4a574', roughness: 0.82 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(t.ew, 6.2, t.ns), wood);
  body.position.set(t.e, y0 + 3.1, -t.n);
  group.add(body);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(t.ew + 1.4, 0.5, t.ns + 1.4), mat('#1c3a32'));
  roof.position.set(t.e, y0 + 6.5, -t.n);
  group.add(roof);
  const balcony = new THREE.Mesh(new THREE.BoxGeometry(t.ew * 0.8, 0.16, 1.4), mat('#6b4228'));
  balcony.position.set(t.e, y0 + 3.5, -t.n + t.ns / 2 + 0.4);
  group.add(balcony);
  const face = faceOf(t, 0.35);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(t.ew * 0.8, 3.2),
    new THREE.MeshStandardMaterial({ map: facadeTexture('kaefer'), roughness: 0.8 })
  );
  board.position.set(t.e + face.x, y0 + 4.2, -t.n + face.z);
  board.rotation.y = face.rot;
  group.add(board);
  const garden = gardenRect(t);
  const gravel = new THREE.Mesh(
    new THREE.PlaneGeometry(garden.ew, garden.ns),
    new THREE.MeshStandardMaterial({ map: cobbleTexture(), color: '#b08958', roughness: 1 })
  );
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(garden.e, y0 + 0.04, -garden.n);
  group.add(gravel);
  garden.tables.forEach((p) => signatureTableSpots.push({ x: p[0], y: y0 + 0.02, z: -p[1], yaw: p[2] || 0 }));
  for (const fence of garden.fences) ctx.boxes.push(boxFrom(fence.e, fence.n, fence.ew, fence.ns));
  group.userData.anchor = new THREE.Vector3(t.e, 0, -t.n);
  scene.add(group);
  return group;
}

function placeTower(t, y0, group) {
  const spec = {
    augustiner: ['clock', 30],
    loewen: ['lion', 37],
    paulaner: ['mass', 22],
    armbrust: ['white', 28],
  }[t.id];
  if (!spec) return;
  const back = t.door === 'east' ? -1 : t.door === 'west' ? 1 : 0;
  const side = t.door === 'north' || t.door === 'south' ? 1 : 0;
  const e = t.e + (back || side) * (t.ew / 2 - 3.2);
  const n = t.n + (t.door === 'north' ? -1 : 1) * (t.ns / 2 - 3.2);
  const tower = new THREE.Group();
  tower.position.set(e, y0, -n);
  const color = t.id === 'loewen' ? '#f4f1ea' : t.id === 'augustiner' ? '#d9d3c6' : '#f7f4ee';
  addTower(tower, spec[1], color, spec[0]);
  group.add(tower);
}

function placeCrown(t, y0, group) {
  if (t.id === 'hofbraeu') {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3.2, 6), mat('#e6c56a', 0.45));
    crown.position.set(t.e, y0 + t.ridge + 2.2, -t.n);
    group.add(crown);
  }
  if (t.id === 'marstall') {
    const horse = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.7), mat('#6e2430'));
    horse.position.set(t.e, y0 + t.ridge + 1.2, -t.n);
    group.add(horse);
    const rider = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.4), mat('#1a1a1a'));
    rider.position.set(t.e, y0 + t.ridge + 2.1, -t.n);
    group.add(rider);
  }
}

function faceOf(t, out) {
  if (t.door === 'east') return { x: t.ew / 2 + out, z: 0, rot: Math.PI / 2 };
  if (t.door === 'west') return { x: -t.ew / 2 - out, z: 0, rot: -Math.PI / 2 };
  if (t.door === 'north') return { x: 0, z: -t.ns / 2 - out, rot: Math.PI };
  return { x: 0, z: t.ns / 2 + out, rot: 0 };
}

export function gardenTables(t) {
  return gardenRect(t).tables;
}

function gardenRect(t) {
  const depth = 8;
  const span = Math.min(t.door === 'east' || t.door === 'west' ? t.ns : t.ew, 36);
  let e = t.e;
  let n = t.n;
  let ew = depth;
  let ns = span;
  if (t.door === 'east') e = t.e + t.ew / 2 + depth / 2;
  else if (t.door === 'west') e = t.e - t.ew / 2 - depth / 2;
  else if (t.door === 'north') { n = t.n + t.ns / 2 + depth / 2; ew = span; ns = depth; }
  else { n = t.n - t.ns / 2 - depth / 2; ew = span; ns = depth; }

  const posts = [];
  const beams = [];
  const flags = [];
  const tables = [];
  const trees = [];
  const halfE = ew / 2 - 0.6;
  const halfN = ns / 2 - 0.6;
  for (const se of [-1, 1]) {
    for (const sn of [-1, 1]) posts.push([e + se * halfE, n + sn * halfN]);
  }
  beams.push({ e, n: n - halfN, len: ew, rot: Math.PI / 2 });
  beams.push({ e, n: n + halfN, len: ew, rot: Math.PI / 2 });
  beams.push({ e: e - halfE, n, len: ns, rot: 0 });
  beams.push({ e: e + halfE, n, len: ns, rot: 0 });
  flags.push([e - halfE, n - halfN], [e + halfE, n - halfN], [e - halfE, n + halfN], [e + halfE, n + halfN]);

  const rot = ew > ns ? Math.PI / 2 : 0;
  const longE = ew >= ns;
  const cols = longE ? 3 : 2;
  const rows = longE ? 2 : 3;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const ue = -ew / 2 + 2.2 + (c * Math.max(0, ew - 4.4)) / Math.max(1, cols - 1);
      const un = -ns / 2 + 2.2 + (r * Math.max(0, ns - 4.4)) / Math.max(1, rows - 1);
      tables.push([e + (cols === 1 ? 0 : ue), n + (rows === 1 ? 0 : un), rot]);
    }
  }
  trees.push([e - halfE - 1.2, n], [e + halfE + 1.2, n + halfN * 0.4]);

  const fences = [];
  const gap = 8;
  if (ew <= ns) {
    fences.push({ e, n: n - halfN, ew, ns: 0.85 });
    fences.push({ e, n: n + halfN, ew, ns: 0.85 });
    const front = t.door === 'east' ? e + halfE : e - halfE;
    fences.push({ e: front, n: n - (span / 4 + gap / 4), ew: 0.85, ns: Math.max(1, span / 2 - gap) });
    fences.push({ e: front, n: n + (span / 4 + gap / 4), ew: 0.85, ns: Math.max(1, span / 2 - gap) });
  } else {
    fences.push({ e: e - halfE, n, ew: 0.85, ns });
    fences.push({ e: e + halfE, n, ew: 0.85, ns });
    const front = t.door === 'north' ? n + halfN : n - halfN;
    fences.push({ e: e - 6, n: front, ew: Math.max(2, span / 2 - gap), ns: 0.85 });
    fences.push({ e: e + 6, n: front, ew: Math.max(2, span / 2 - gap), ns: 0.85 });
  }
  return { e, n, ew, ns, posts, beams, flags, tables, fences, trees };
}

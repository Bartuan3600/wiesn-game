import * as THREE from './three.module.js';
import { canvasTexture, cobbleTexture } from './textures.js';
import { boxFrom } from './collide.js';
import { requestGardenProps } from './props.js';

const WOOD = '#e2c48a';
const WOOD_DARK = '#8a6230';
const OCHRE = '#e0b24a';
const PVC = '#e6e2d6';
const GERANIUM = '#c41e3a';
const FLAG = '#7ec8e3';

let facadeMap = null;
let flagMap = null;

function facadeTexture() {
  if (facadeMap) return facadeMap;
  facadeMap = canvasTexture((ctx, w, h) => {
    ctx.fillStyle = WOOD;
    ctx.fillRect(0, 0, w, h);
    // Ground floor.
    ctx.fillStyle = '#c4924e';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    ctx.fillStyle = WOOD_DARK;
    for (let x = 0; x < w; x += 28) ctx.fillRect(x, h * 0.72, 3, h * 0.28);
    // Balcony band and geraniums.
    ctx.fillStyle = '#d7b56e';
    ctx.fillRect(0, h * 0.6, w, h * 0.12);
    ctx.fillStyle = '#6b4228';
    for (let x = 8; x < w; x += 18) ctx.fillRect(x, h * 0.605, 4, h * 0.07);
    ctx.fillStyle = GERANIUM;
    for (let x = 10; x < w; x += 16) {
      ctx.beginPath();
      ctx.arc(x, h * 0.7, 6, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#1a4a28';
    for (let x = 18; x < w; x += 32) ctx.fillRect(x, h * 0.685, 8, 5);
    // Ochre frames and sky murals left and right of the window.
    const winL = w * 0.3;
    const winR = w * 0.7;
    paintMural(ctx, 0, h * 0.28, winL, h * 0.34, true);
    paintMural(ctx, winR, h * 0.28, w - winR, h * 0.34, false);
    // Big mullioned window.
    ctx.fillStyle = '#7eb4c8';
    ctx.fillRect(winL, h * 0.3, winR - winL, h * 0.3);
    ctx.strokeStyle = WOOD_DARK;
    ctx.lineWidth = 6;
    const cols = 6;
    const rows = 4;
    for (let c = 0; c <= cols; c++) {
      const x = winL + ((winR - winL) * c) / cols;
      ctx.beginPath();
      ctx.moveTo(x, h * 0.3);
      ctx.lineTo(x, h * 0.6);
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r++) {
      const y = h * 0.3 + (h * 0.3 * r) / rows;
      ctx.beginPath();
      ctx.moveTo(winL, y);
      ctx.lineTo(winR, y);
      ctx.stroke();
    }
    // Scalloped ochre bargeboard along the slopes.
    ctx.fillStyle = OCHRE;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.44);
    ctx.lineTo(w / 2, h * 0.02);
    ctx.lineTo(w, h * 0.44);
    ctx.lineTo(w, h * 0.5);
    ctx.lineTo(w / 2, h * 0.08);
    ctx.lineTo(0, h * 0.5);
    ctx.fill();
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const x = t * w;
      const y = h * (0.44 - Math.abs(t - 0.5) * 0.84);
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, 7);
      ctx.fill();
    }
    // Ribbon and crest.
    ctx.fillStyle = '#f4efe4';
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.3);
    ctx.quadraticCurveTo(w * 0.5, h * 0.22, w * 0.78, h * 0.3);
    ctx.lineTo(w * 0.76, h * 0.4);
    ctx.quadraticCurveTo(w * 0.5, h * 0.34, w * 0.24, h * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a2118';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.floor(h * 0.055)}px Georgia, "Times New Roman", serif`;
    ctx.fillText('Hacker-', w * 0.36, h * 0.325);
    ctx.fillText('Festzelt', w * 0.64, h * 0.325);
    crest(ctx, w * 0.5, h * 0.33, h * 0.07);
    // Garland under the ribbon.
    ctx.strokeStyle = '#1a4a28';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(winL + 8, h * 0.4);
    ctx.quadraticCurveTo(w * 0.5, h * 0.5, winR - 8, h * 0.4);
    ctx.stroke();
    ctx.strokeStyle = '#f4f7fb';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Doors and host sign.
    ctx.fillStyle = '#3a2414';
    ctx.fillRect(w * 0.38, h * 0.78, w * 0.1, h * 0.16);
    ctx.fillRect(w * 0.52, h * 0.78, w * 0.1, h * 0.16);
    ctx.fillStyle = '#f4efe4';
    ctx.font = `700 ${Math.floor(h * 0.028)}px Georgia, serif`;
    ctx.fillText('AUSGANG', w * 0.43, h * 0.86);
    ctx.fillText('EINGANG', w * 0.57, h * 0.86);
    ctx.fillStyle = '#f4efe4';
    ctx.fillRect(w * 0.08, h * 0.8, w * 0.22, h * 0.08);
    ctx.fillRect(w * 0.7, h * 0.8, w * 0.22, h * 0.08);
    ctx.fillStyle = '#2a2118';
    ctx.font = `700 ${Math.floor(h * 0.026)}px Georgia, serif`;
    ctx.fillText('FESTWIRT', w * 0.19, h * 0.825);
    ctx.fillText('FAMILIE ROIDERER', w * 0.19, h * 0.855);
    ctx.fillText('FESTWIRT', w * 0.81, h * 0.825);
    ctx.fillText('FAMILIE ROIDERER', w * 0.81, h * 0.855);
  }, 2048, 768);
  facadeMap.wrapS = facadeMap.wrapT = THREE.ClampToEdgeWrapping;
  return facadeMap;
}

function paintMural(ctx, x, y, bw, bh, left) {
  ctx.fillStyle = OCHRE;
  ctx.fillRect(x, y, bw, bh);
  ctx.fillStyle = '#8ec9de';
  ctx.fillRect(x + 10, y + 10, bw - 20, bh - 20);
  ctx.fillStyle = '#e7d7a8';
  const base = y + bh - 28;
  if (left) {
    ctx.fillRect(x + bw * 0.25, base - 70, 18, 70);
    ctx.fillStyle = '#2f6b3a';
    ctx.beginPath();
    ctx.arc(x + bw * 0.25 + 4, base - 78, 14, 0, 7);
    ctx.arc(x + bw * 0.25 + 16, base - 78, 14, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#d7c39a';
    ctx.fillRect(x + bw * 0.55, base - 48, 36, 48);
    ctx.fillStyle = '#8a6230';
    ctx.beginPath();
    ctx.moveTo(x + bw * 0.52, base - 48);
    ctx.lineTo(x + bw * 0.73, base - 48);
    ctx.lineTo(x + bw * 0.62, base - 70);
    ctx.fill();
  } else {
    ctx.fillStyle = '#d9c7a2';
    ctx.fillRect(x + bw * 0.35, base - 90, 28, 90);
    ctx.fillStyle = '#8a6230';
    ctx.beginPath();
    ctx.moveTo(x + bw * 0.32, base - 90);
    ctx.lineTo(x + bw * 0.66, base - 90);
    ctx.lineTo(x + bw * 0.49, base - 130);
    ctx.fill();
    ctx.fillStyle = '#c4a574';
    ctx.fillRect(x + bw * 0.62, base - 40, 40, 40);
  }
}

function crest(ctx, x, y, r) {
  ctx.fillStyle = '#e6c56a';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y, r, 0, 7);
  ctx.arc(x + r * 0.35, y, r, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#1d4e89';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y, r * 0.72, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#f4f7fb';
  ctx.fillRect(x - r * 0.7, y - r * 0.15, r * 0.7, r * 0.3);
  ctx.fillStyle = '#9d1c28';
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y, r * 0.72, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#f4efe4';
  ctx.font = `700 ${Math.floor(r * 0.45)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('1417', x - r * 0.35, y + r * 0.12);
  ctx.beginPath();
  ctx.moveTo(x + r * 0.35, y - r * 0.28);
  ctx.lineTo(x + r * 0.5, y + r * 0.15);
  ctx.lineTo(x + r * 0.2, y + r * 0.15);
  ctx.fill();
}

function flagTexture() {
  if (flagMap) return flagMap;
  flagMap = canvasTexture((ctx, w, h) => {
    ctx.fillStyle = FLAG;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(w * 0.15, 0, w * 0.12, h);
    ctx.fillStyle = '#1d4e89';
    ctx.beginPath();
    ctx.arc(w * 0.55, h * 0.32, 28, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#f7f7f7';
    ctx.font = '700 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HP', w * 0.55, h * 0.36);
    ctx.fillText('Hacker-Pschorr', w * 0.55, h * 0.62);
  }, 256, 512);
  flagMap.wrapS = flagMap.wrapT = THREE.ClampToEdgeWrapping;
  return flagMap;
}

function woodMat(color = WOOD) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82 });
}

/**
 * 2016 Hacker-Festzelt: flat gable on the street, garden on the south side.
 * Returns the detail group. Seat spots are world-space for the baked crowd.
 */
export function buildHacker(t, { scene, y0, boxes, flags }) {
  const group = new THREE.Group();
  const east = t.e + t.ew / 2;
  const south = t.n - t.ns / 2;
  const seats = [];

  const walls = new THREE.Mesh(new THREE.BoxGeometry(t.ew - 0.4, 8, t.ns), woodMat('#e7d3a8'));
  walls.position.set(t.e - 0.2, y0 + 4, -t.n);
  group.add(walls);

  const pvc = new THREE.MeshStandardMaterial({ color: PVC, roughness: 0.9 });
  const roofLen = t.ew - 8;
  const roofX = t.e - 4;
  const roofN = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.22, t.ns * 0.46), pvc);
  roofN.position.set(roofX, y0 + 10.2, -(t.n + t.ns * 0.18));
  roofN.rotation.x = 0.16;
  group.add(roofN);
  const roofS = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.22, t.ns * 0.46), pvc);
  roofS.position.set(roofX, y0 + 9.4, -(t.n - t.ns * 0.16));
  roofS.rotation.x = -0.12;
  group.add(roofS);
  const ventMat = new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: 0.7 });
  for (let i = 0; i < 14; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 0.8), ventMat);
    vent.position.set(t.e - t.ew / 2 + 6 + i * 6, y0 + 12.4, -t.n);
    group.add(vent);
  }

  const gable = gableMesh(t.ns, 8.2, 14.2);
  gable.position.set(east + 0.25, y0, -t.n);
  gable.rotation.y = Math.PI / 2;
  group.add(gable);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, t.ns * 0.96), woodMat());
  deck.position.set(east + 1.1, y0 + 4.15, -t.n);
  group.add(deck);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, t.ns * 0.94), woodMat(WOOD_DARK));
  rail.position.set(east + 1.85, y0 + 4.7, -t.n);
  group.add(rail);
  for (let i = 0; i < 22; i++) {
    const n = t.n - t.ns * 0.46 + i * (t.ns * 0.92 / 21);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 1.3), woodMat('#6b4228'));
    box.position.set(east + 1.7, y0 + 4.05, -n);
    group.add(box);
    const bloom = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 1.15), new THREE.MeshStandardMaterial({ color: GERANIUM, roughness: 0.7 }));
    bloom.position.set(east + 1.7, y0 + 4.28, -n);
    group.add(bloom);
  }

  for (const side of [-1, 1]) {
    const lion = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.45), new THREE.MeshStandardMaterial({ color: '#3d6b45', roughness: 0.8 }));
    lion.position.set(east + 0.5, y0 + 4.7, -(t.n + side * 8.2));
    group.add(lion);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 6, 10), new THREE.MeshStandardMaterial({ color: '#1a4a28' }));
    wreath.position.set(east + 0.75, y0 + 5.05, -(t.n + side * 8.2));
    wreath.rotation.y = Math.PI / 2;
    group.add(wreath);
  }

  for (const side of [-1, 1]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 18, 6), woodMat(WOOD_DARK));
    mast.position.set(east + 3.2, y0 + 9, -(t.n + side * (t.ns * 0.38)));
    group.add(mast);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 4.2),
      new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.7 })
    );
    flag.position.set(east + 4.1, y0 + 14.2, -(t.n + side * (t.ns * 0.38)));
    flag.userData.base = side;
    flag.userData.phase = side;
    group.add(flag);
    flags.push(flag);
  }

  const bulbs = [];
  for (let i = 0; i < 24; i++) {
    const n = t.n - t.ns * 0.48 + (i / 23) * t.ns * 0.96;
    bulbs.push([east + 0.8, y0 + 7.6, -n]);
  }
  addBulbs(group, bulbs);

  // Forecourt booths, clear of the centre door.
  addBooth(group, boxes, east + 7, t.n + 16, 'Feinkost', '#e07a2f');
  addBooth(group, boxes, east + 7, t.n - 16, 'Leberkäs', '#c4493c');
  addBooth(group, boxes, east + 12, t.n + 8, 'Brezn', '#c9a060');
  addBooth(group, boxes, east + 12, t.n - 8, 'Hendl', '#a33b34');
  addBooth(group, boxes, east + 12, t.n + 24, 'Maß', '#1e4a8a');
  addBooth(group, boxes, east + 12, t.n - 24, 'Obst', '#2f6b4a');

  const garden = addSouthGarden(group, t, y0, south, east, boxes, seats);
  addBulbs(group, garden.bulbs);

  group.userData.anchor = new THREE.Vector3(t.e, 0, -t.n);
  group.userData.seats = seats;
  requestGardenProps(group, hackerTableSpots);
  scene.add(group);
  return group;
}

export function hackerSeats() {
  return hackerSeatCache;
}

export const hackerTableSpots = [];
const hackerSeatCache = [];

function gableMesh(width, eave, ridge) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, eave);
  shape.lineTo(0, ridge);
  shape.lineTo(-width / 2, eave);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const pos = geo.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + width / 2) / width;
    uv[i * 2 + 1] = pos.getY(i) / ridge;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: facadeTexture(), roughness: 0.84, side: THREE.DoubleSide }));
  return mesh;
}

function addBooth(group, boxes, e, n, label, color) {
  const wood = woodMat('#c4924e');
  const back = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.35, 0.28), wood);
  back.position.set(e, 1.25, -n - 1.35);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.35, 2.7), wood);
  left.position.set(e - 2, 1.25, -n);
  const right = left.clone();
  right.position.x = e + 2;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.9, 0.7), woodMat('#8a5a32'));
  counter.position.set(e, 0.7, -n + 0.85);
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 0.12), new THREE.MeshStandardMaterial({ color: '#2a2118', roughness: 1 }));
  cavity.position.set(e, 1.55, -n - 1.15);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.06, 0.08), new THREE.MeshBasicMaterial({ color: '#ffd588' }));
  lamp.position.set(e, 2.15, -n - 1.05);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.1, 2.4), new THREE.MeshStandardMaterial({ color, roughness: 0.65 }));
  awning.position.set(e, 2.55, -n + 0.35);
  awning.rotation.x = -0.22;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.08, 0.28), new THREE.MeshStandardMaterial({ color: '#f6edd8', roughness: 0.65 }));
  stripe.position.set(e, 2.62, -n + 1.15);
  stripe.rotation.x = -0.22;
  group.add(back, left, right, counter, cavity, lamp, awning, stripe);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f6ecd4';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#2a2118';
  ctx.font = '700 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.78), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(e, 2.95, -n + 1.45);
  group.add(sign);
  boxes.push(boxFrom(e, n, 4.2, 3.2));
}

function addSouthGarden(group, t, y0, south, east, boxes, seats) {
  const bulbs = [];
  const balconyLen = 50;
  const balconyDeep = 6.5;
  const bE = east - 2 - balconyLen / 2;
  const bN = south - balconyDeep / 2 - 0.4;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(balconyLen, 0.04, balconyDeep), new THREE.MeshStandardMaterial({ color: '#6b5844', roughness: 0.92 }));
  floor.position.set(bE, y0 + 0.04, -bN);
  group.add(floor);
  const membrane = new THREE.Mesh(new THREE.BoxGeometry(balconyLen + 0.6, 0.12, balconyDeep + 0.8), new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.85 }));
  membrane.position.set(bE, y0 + 3.3, -bN);
  group.add(membrane);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(balconyLen, 0.9, 0.12), woodMat(WOOD_DARK));
  rail.position.set(bE, y0 + 0.7, -(bN - balconyDeep / 2));
  group.add(rail);
  const ply = new THREE.Mesh(new THREE.BoxGeometry(balconyLen, 2.6, 0.18), woodMat('#e7d3a8'));
  ply.position.set(bE, y0 + 1.4, -(south - 0.2));
  group.add(ply);

  let tableCount = 0;
  for (let i = 0; i < 8; i++) {
    for (const row of [-1.4, 1.4]) {
      const e = bE - balconyLen / 2 + 4 + i * 5.6;
      const n = bN + row;
      addTable(e, n, y0 + 0.06);
      tableCount += 1;
    }
  }

  const pLen = 42;
  const pDeep = 14;
  const pE = bE - 2;
  const pN = bN - balconyDeep / 2 - pDeep / 2 - 1.2;
  const gravel = new THREE.Mesh(
    new THREE.PlaneGeometry(pLen + 1.2, pDeep + 1.2),
    new THREE.MeshStandardMaterial({ map: cobbleTexture(), color: '#9a7348', roughness: 1 })
  );
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(pE, y0 + 0.02, -pN);
  gravel.receiveShadow = true;
  group.add(gravel);
  const plankMat = woodMat('#a56b3c');
  for (let band = 0; band < 3; band++) {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(pLen - 4, 0.02, 1.1), plankMat);
    patch.position.set(pE, y0 + 0.03, -(pN - pDeep / 2 + 2.2 + band * 4.2));
    group.add(patch);
  }
  const postMat = woodMat('#d7b56e');
  const posts = [];
  for (let ix = 0; ix < 7; ix++) {
    for (let iz = 0; iz < 3; iz++) {
      const e = pE - pLen / 2 + 2 + ix * (pLen - 4) / 6;
      const n = pN - pDeep / 2 + 1.5 + iz * (pDeep - 3) / 2;
      posts.push([e, n]);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.2, 0.38), postMat);
      post.position.set(e, y0 + 1.6, -n);
      group.add(post);
    }
  }
  for (let iz = 0; iz < 3; iz++) {
    const n = pN - pDeep / 2 + 1.5 + iz * (pDeep - 3) / 2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(pLen - 1, 0.28, 0.28), postMat);
    beam.position.set(pE, y0 + 3.15, -n);
    group.add(beam);
    const garland = new THREE.Mesh(new THREE.BoxGeometry(pLen - 2, 0.18, 0.18), new THREE.MeshStandardMaterial({ color: '#1a4a28' }));
    garland.position.set(pE, y0 + 2.85, -n);
    group.add(garland);
    for (let k = 0; k < 10; k++) bulbs.push([pE - pLen / 2 + 3 + k * 3.8, y0 + 2.7, -n]);
  }
  // Chest-high wooden wall, open toward the balcony.
  const panel = woodMat('#efd7a4');
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(pLen, 1.35, 0.18), panel);
  southWall.position.set(pE, y0 + 0.75, -(pN - pDeep / 2));
  group.add(southWall);
  boxes.push(boxFrom(pE, pN - pDeep / 2, pLen, 0.4));
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, pDeep), panel);
    wall.position.set(pE + side * (pLen / 2), y0 + 0.75, -pN);
    group.add(wall);
  }

  for (let ix = 0; ix < 6; ix++) {
    for (let iz = 0; iz < 3; iz++) {
      const e = pE - pLen / 2 + 4 + ix * 6.2;
      const n = pN - pDeep / 2 + 3 + iz * 4;
      addTable(e, n, y0 + 0.02);
      tableCount += 1;
    }
  }
  for (let i = 0; i < 6; i++) {
    seats.push({
      x: pE - 8 + i * 3,
      y: 0,
      z: -(pN + 2),
      yaw: i % 2 ? 0 : Math.PI,
      sit: false,
      female: i % 2 === 0,
    });
  }
  hackerSeatCache.splice(0, hackerSeatCache.length, ...seats);
  void posts;
  void tableCount;
  return { bulbs };
}

function addTable(e, n, floorY) {
  hackerTableSpots.push({ x: e, y: floorY, z: -n, yaw: 0 });
}

function addBulbs(group, spots) {
  if (!spots.length) return;
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.12, 6, 5),
    new THREE.MeshBasicMaterial({ color: '#ffd588' }),
    spots.length
  );
  const dummy = new THREE.Object3D();
  spots.forEach((s, i) => {
    dummy.position.set(s[0], s[1], s[2]);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  group.add(mesh);
}

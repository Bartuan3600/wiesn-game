import * as THREE from './three.module.js';

export function canvasTexture(draw, w = 256, h = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function noise(ctx, w, h, n, colorFn) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colorFn(i);
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
}

export function grassTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#6a8440';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const g = 70 + Math.random() * 80;
      ctx.fillStyle = `rgba(${50 + Math.random() * 40}, ${g}, ${28 + Math.random() * 24}, 0.55)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 3 + Math.random() * 4);
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(120, 90, 40, ${0.08 + Math.random() * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 20, 8, Math.random(), 0, 7);
      ctx.fill();
    }
  }, 256, 256);
}

/** Packed dirt and worn gravel, PS2-resolution. */
export function cobbleTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#8d7048';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 1800, () => {
      const v = 90 + Math.random() * 70;
      return `rgba(${v + 20}, ${v - 8}, ${v - 35}, 0.45)`;
    });
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(60, 42, 28, ${0.15 + Math.random() * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 3 + Math.random() * 5, Math.random(), 0, 7);
      ctx.fill();
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(160, 140, 100, 0.35)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 5, 2);
    }
  }, 256, 256);
}

export function woodTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#a07848';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) {
      const v = 120 + (y % 20);
      ctx.fillStyle = `rgb(${v + 30}, ${v - 10}, ${v - 50})`;
      ctx.fillRect(0, y, w, 8);
      ctx.fillStyle = 'rgba(70,40,20,0.18)';
      ctx.fillRect(0, y + 7, w, 1);
    }
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = 'rgba(60,30,10,0.25)';
      ctx.fillRect(Math.random() * w, 0, 2, h);
    }
  }, 128, 128);
}

/** White and mid-grey bars. Tinted by material.color so each roof keeps its hue. */
export function stripeTexture() {
  const tex = canvasTexture((ctx, w, h) => {
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = (x / 16) % 2 ? '#ffffff' : '#8a8a8a';
      ctx.fillRect(x, 0, 16, h);
    }
  }, 128, 32);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function facadeTexture(trim) {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#efe4cf';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 400, () => `rgba(120,90,60,${0.04 + Math.random() * 0.08})`);
    ctx.fillStyle = trim;
    ctx.fillRect(0, 0, w, 22);
    ctx.fillStyle = '#6a4128';
    ctx.fillRect(0, 22, w, 10);
    ctx.fillRect(0, h * 0.48, w, 8);
    ctx.fillRect(0, h - 16, w, 16);
    const posts = 8;
    for (let i = 0; i <= posts; i++) ctx.fillRect((i * w) / posts - 4, 22, 8, h);
    ctx.fillStyle = '#163044';
    for (let i = 0; i < posts; i++) {
      if (i === 3 || i === 4) continue;
      const x = (i + 0.28) * (w / posts);
      ctx.fillRect(x, h * 0.22, w / posts * 0.42, h * 0.2);
      ctx.strokeStyle = '#f4efe4';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, h * 0.22, w / posts * 0.42, h * 0.2);
    }
    ctx.fillStyle = '#4a2c1c';
    ctx.fillRect(w * 0.4, h * 0.48, w * 0.2, h * 0.52);
    ctx.fillStyle = '#c45a58';
    ctx.fillRect(w * 0.08, h * 0.72, w * 0.12, h * 0.06);
    ctx.fillRect(w * 0.8, h * 0.72, w * 0.12, h * 0.06);
    ctx.fillStyle = '#3d6b32';
    ctx.beginPath();
    ctx.arc(w * 0.14, h * 0.7, 8, 0, 7);
    ctx.arc(w * 0.86, h * 0.7, 8, 0, 7);
    ctx.fill();
    // Blue-white rhombus bunting along the top band.
    for (let x = 8; x < w; x += 18) {
      ctx.save();
      ctx.translate(x, 34);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = (x / 18) % 2 ? '#1d4e89' : '#f7f7f7';
      ctx.fillRect(0, 0, 8, 8);
      ctx.restore();
    }
  }, 512, 256);
}

export function asphaltTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#5e6366';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, 2200, () => {
      const v = 70 + Math.random() * 55;
      return `rgba(${v}, ${v + 1}, ${v}, 0.55)`;
    });
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = 'rgba(30,32,32,0.35)';
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 16, 3, Math.random(), 0, 7);
      ctx.fill();
    }
  }, 256, 256);
}

export function skyClothTexture() {
  return canvasTexture((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3e86c9');
    g.addColorStop(0.42, '#7eb6e4');
    g.addColorStop(1, '#d7eef8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 28; i++) {
      const x = (i * 137) % w;
      const y = 18 + ((i * 53) % (h - 36));
      ctx.beginPath();
      ctx.ellipse(x, y, 34 + (i % 5) * 12, 12 + (i % 3) * 4, 0, 0, 7);
      ctx.ellipse(x + 22, y + 2, 20, 10, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,248,220,0.85)';
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc((i * 89) % w, (i * 47) % h, 1.4, 0, 7);
      ctx.fill();
    }
  }, 512, 256);
}

/** Upper-wall Munich panorama for the Hacker hall, painted flat like a tent cloth. */
export function hallMuralTexture() {
  return canvasTexture((ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#6eaddc');
    sky.addColorStop(0.22, '#d5eaf6');
    sky.addColorStop(0.45, '#cfe3c4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(40 + i * 170, 22, 36, 10, 0, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#7d9a62';
    ctx.fillRect(0, h * 0.42, w, h * 0.58);
    const moduleW = w / 4;
    for (let m = 0; m < 4; m++) {
      const x = m * moduleW;
      ctx.fillStyle = '#f3ead8';
      ctx.fillRect(x + 12, h * 0.46, 34, h * 0.26);
      ctx.fillRect(x + 52, h * 0.4, 26, h * 0.32);
      ctx.fillStyle = '#a33b2c';
      ctx.beginPath();
      ctx.moveTo(x + 8, h * 0.48);
      ctx.lineTo(x + 29, h * 0.32);
      ctx.lineTo(x + 50, h * 0.48);
      ctx.fill();
      ctx.fillRect(x + 52, h * 0.32, 26, h * 0.1);
      ctx.fillStyle = '#3a2414';
      ctx.fillRect(x + 20, h * 0.54, 6, 9);
      ctx.fillRect(x + 32, h * 0.54, 6, 9);
      ctx.fillRect(x + 60, h * 0.5, 5, 8);
      if (m % 2 === 0) {
        ctx.fillStyle = '#e4d3a8';
        ctx.fillRect(x + 96, h * 0.22, 18, h * 0.5);
        ctx.fillStyle = '#6a2a22';
        ctx.beginPath();
        ctx.moveTo(x + 90, h * 0.26);
        ctx.lineTo(x + 105, h * 0.04);
        ctx.lineTo(x + 120, h * 0.26);
        ctx.fill();
        ctx.fillStyle = '#3a2414';
        ctx.fillRect(x + 102, h * 0.46, 6, 12);
      } else {
        ctx.fillStyle = '#d5dde3';
        ctx.fillRect(x + 108, h * 0.42, 10, h * 0.22);
        ctx.fillStyle = '#7eb4c8';
        ctx.beginPath();
        ctx.ellipse(x + 113, h * 0.66, 26, 9, 0, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#d5dde3';
        ctx.fillRect(x + 92, h * 0.62, 42, 6);
      }
      ctx.fillStyle = '#5a3a24';
      ctx.fillRect(x + 160, h * 0.5, 7, h * 0.22);
      ctx.fillStyle = '#2c6a38';
      ctx.beginPath();
      ctx.arc(x + 163, h * 0.46, 18, 0, 7);
      ctx.arc(x + 176, h * 0.5, 12, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#e7e2d4';
      for (let p = 0; p < 5; p++) {
        ctx.fillRect(x + 188, h * 0.58 + p * 3, 4, 2);
      }
    }
  }, 1024, 256);
}

export function coronaTexture() {
  const tex = canvasTexture((ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 236, 190, 1)');
    g.addColorStop(0.18, 'rgba(255, 186, 80, 0.55)');
    g.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 64, 64);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function heartTexture() {
  const tex = canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#c4493c';
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.82);
    ctx.bezierCurveTo(w * 0.05, h * 0.45, w * 0.15, h * 0.08, w / 2, h * 0.32);
    ctx.bezierCurveTo(w * 0.85, h * 0.08, w * 0.95, h * 0.45, w / 2, h * 0.82);
    ctx.fill();
    ctx.fillStyle = '#f2d2a8';
    ctx.fillRect(w * 0.46, h * 0.38, w * 0.08, h * 0.22);
  }, 64, 64);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function signTexture(text, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 1008, 176);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 92;
  ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  while (ctx.measureText(text).width > 940 && size > 36) {
    size -= 4;
    ctx.font = `700 ${size}px Georgia, "Times New Roman", serif`;
  }
  ctx.fillText(text, 512, 100);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function lozengeTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d4e89';
    const s = 16;
    for (let y = -s; y < h + s; y += s) {
      for (let x = -s; x < w + s; x += s) {
        ctx.save();
        ctx.translate(x + ((y / s) % 2) * (s / 2), y);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(0, 0, s * 0.72, s * 0.72);
        ctx.restore();
      }
    }
  }, 128, 64);
}

import { meadow, tents, rides, streets, places } from './layout.js';

const E0 = -300;
const E1 = 400;
const N0 = -600;
const N1 = 480;

export function createUI() {
  const mini = document.getElementById('minimap');
  const mctx = mini.getContext('2d');
  const full = document.getElementById('mapCanvas');
  const fctx = full.getContext('2d');
  const streetEl = document.getElementById('street');
  const promptEl = document.getElementById('prompt');
  const toastEl = document.getElementById('toast');
  const panel = document.getElementById('mapPanel');
  const mapBtn = document.getElementById('mapBtn');
  let open = false;
  let paused = false;
  let toastTimer = 0;

  mini.width = 220;
  mini.height = 220;

  function setMapOpen(value) {
    open = value;
    panel.hidden = !open;
    mapBtn.setAttribute('aria-expanded', String(open));
    if (open) requestAnimationFrame(resizeFull);
    document.body.classList.toggle('map-open', open);
  }

  mapBtn.addEventListener('click', () => setMapOpen(!open));

  function resizeFull() {
    const r = full.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    full.width = Math.max(320, Math.floor(r.width * dpr));
    full.height = Math.max(240, Math.floor(r.height * dpr));
  }
  window.addEventListener('resize', resizeFull);

  function project(e, n, w, h, pad) {
    return [
      pad + ((e - E0) / (E1 - E0)) * (w - pad * 2),
      pad + ((N1 - n) / (N1 - N0)) * (h - pad * 2),
    ];
  }

  function drawPlan(ctx, w, h, pe, pn, yaw, opts) {
    const pad = opts.pad;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = opts.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    meadow.forEach(([e, n], i) => {
      const [x, y] = project(e, n, w, h, pad);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#b7c99a';
    ctx.fill();
    ctx.strokeStyle = '#6d7d52';
    ctx.lineWidth = opts.stroke;
    ctx.stroke();

    ctx.fillStyle = '#e6d7b4';
    for (const s of streets) {
      const [x, y] = project(s.e, s.n, w, h, pad);
      const sx = (s.ew / (E1 - E0)) * (w - pad * 2);
      const sy = (s.ns / (N1 - N0)) * (h - pad * 2);
      ctx.fillRect(x - sx / 2, y - sy / 2, sx, sy);
    }

    for (const t of tents) {
      if (t.kind === 'stall') continue;
      const [x, y] = project(t.e, t.n, w, h, pad);
      const sx = (t.ew / (E1 - E0)) * (w - pad * 2);
      const sy = (t.ns / (N1 - N0)) * (h - pad * 2);
      ctx.fillStyle = t.kind === 'service' ? '#d7d3cc' : t.kind === 'oide' ? '#e2b15a' : t.roof;
      ctx.fillRect(x - sx / 2, y - sy / 2, sx, sy);
      ctx.strokeStyle = 'rgba(40,30,20,0.35)';
      ctx.strokeRect(x - sx / 2, y - sy / 2, sx, sy);
    }
    ctx.fillStyle = '#c4493c';
    for (const r of rides) {
      const [x, y] = project(r.e, r.n, w, h, pad);
      ctx.beginPath();
      ctx.arc(x, y, opts.ride, 0, Math.PI * 2);
      ctx.fill();
    }

    if (opts.labels) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3;
      ctx.font = `700 ${opts.font}px Georgia, serif`;
      for (const t of tents) {
        if (t.kind === 'stall' || t.kind === 'service') continue;
        const [x, y] = project(t.e, t.n, w, h, pad);
        ctx.strokeStyle = 'rgba(255,248,236,0.85)';
        ctx.strokeText(t.short, x, y);
        ctx.fillStyle = '#2a241c';
        ctx.fillText(t.short, x, y);
      }
      ctx.font = `italic 600 ${opts.font * 0.92}px Georgia, serif`;
      ctx.fillStyle = '#3d3428';
      for (const s of streets) {
        if (s.ns < 40 && s.ew < 40) continue;
        const [x, y] = project(s.e, s.n, w, h, pad);
        ctx.save();
        ctx.translate(x, y);
        if (s.ns > s.ew) ctx.rotate(-Math.PI / 2);
        ctx.strokeStyle = 'rgba(255,248,236,0.75)';
        ctx.strokeText(s.name, 0, 0);
        ctx.fillText(s.name, 0, 0);
        ctx.restore();
      }
      ctx.font = `700 ${opts.font * 0.85}px system-ui, sans-serif`;
      for (const p of places) {
        const [x, y] = project(p.e, p.n, w, h, pad);
        ctx.fillStyle = p.kind === 'ubahn' ? '#163a66' : '#3d3428';
        ctx.fillText(p.kind === 'ubahn' ? p.name.replace('U-Bahn ', 'U ') : p.name, x, y - opts.font);
      }
    }

    const [px, py] = project(pe, pn, w, h, pad);
    ctx.save();
    ctx.translate(px, py);
    // yaw 0 faces south, which is +canvas y.
    ctx.rotate(Math.atan2(Math.cos(yaw), Math.sin(yaw)) + Math.PI / 2);
    ctx.fillStyle = '#f4f7fb';
    ctx.strokeStyle = '#163a66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -opts.arrow);
    ctx.lineTo(opts.arrow * 0.55, opts.arrow * 0.7);
    ctx.lineTo(0, opts.arrow * 0.35);
    ctx.lineTo(-opts.arrow * 0.55, opts.arrow * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    const barM = 100;
    const barPx = (barM / (E1 - E0)) * (w - pad * 2);
    ctx.fillStyle = '#2a241c';
    ctx.fillRect(pad, h - 22, barPx, 5);
    ctx.font = `600 ${Math.max(12, opts.font * 0.7)}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('100 m', pad + barPx + 8, h - 19);
  }

  function drawMini(pe, pn, yaw) {
    const w = mini.width;
    const h = mini.height;
    const ctx = mctx;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#c5b48a';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h / 2);
    // Facing direction points up. yaw 0 (south) needs a half turn from north-up.
    ctx.rotate(yaw + Math.PI);
    const scale = (w / 2 - 14) / 95;
    const P = (e, n) => [(e - pe) * scale, -(n - pn) * scale];
    ctx.beginPath();
    meadow.forEach(([e, n], i) => {
      const [x, y] = P(e, n);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = '#9db07a';
    ctx.fill();
    ctx.fillStyle = '#e7dcc4';
    for (const s of streets) {
      const [x, y] = P(s.e, s.n);
      ctx.fillRect(x - (s.ew * scale) / 2, y - (s.ns * scale) / 2, s.ew * scale, s.ns * scale);
    }
    for (const t of tents) {
      if (t.kind === 'stall') continue;
      const [x, y] = P(t.e, t.n);
      ctx.fillStyle = t.roof || '#c4a574';
      ctx.fillRect(x - (t.ew * scale) / 2, y - (t.ns * scale) / 2, t.ew * scale, t.ns * scale);
    }
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of tents) {
      if (t.kind !== 'big' && t.kind !== 'oide') continue;
      const dist = Math.hypot(t.e - pe, t.n - pn);
      if (dist > 88 || dist < 12) continue;
      const [x, y] = P(t.e, t.n);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-(yaw + Math.PI));
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(28, 20, 14, 0.9)';
      ctx.strokeText(t.short, 0, 0);
      ctx.fillStyle = '#fffaf2';
      ctx.fillText(t.short, 0, 0);
      ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = '#f7f4ee';
    ctx.strokeStyle = '#1c1a17';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 9);
    ctx.lineTo(w / 2 + 6, h / 2 + 7);
    ctx.lineTo(w / 2, h / 2 + 3);
    ctx.lineTo(w / 2 - 6, h / 2 + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#f4efe4';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  return {
    setStreet(name) {
      if (streetEl) streetEl.textContent = name;
      const area = document.getElementById('areaName');
      if (area) area.textContent = name;
    },
    setClock(time) {
      const el = document.getElementById('clock');
      if (!el) return;
      const mins = 22 + Math.floor(time / 2);
      const h = 18 + Math.floor(mins / 60);
      const m = mins % 60;
      el.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    },
    setPrompt(text) {
      promptEl.hidden = !text;
      promptEl.textContent = text || '';
      const use = document.getElementById('touchUse');
      if (use) use.hidden = !text;
    },
    toast(text) {
      toastEl.hidden = false;
      toastEl.textContent = text;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
    },
    get mapOpen() { return open; },
    get paused() { return paused; },
    setPaused(value) {
      paused = !!value;
      document.body.classList.toggle('paused', paused);
      const menu = document.getElementById('pauseMenu');
      if (menu) menu.hidden = !paused;
    },
    setMapOpen,
    draw(pe, pn, yaw) {
      drawMini(pe, pn, yaw);
      if (!open) return;
      if (!full.width) resizeFull();
      drawPlan(fctx, full.width, full.height, pe, pn, yaw, {
        pad: 28,
        paper: '#f3ecdf',
        stroke: 2,
        font: Math.max(11, full.width / 70),
        ride: Math.max(4, full.width / 180),
        arrow: Math.max(8, full.width / 90),
        labels: true,
      });
    },
  };
}

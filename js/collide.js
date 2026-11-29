import { insideMeadow } from './layout.js';

/** Axis-aligned boxes in world X (east) and Z (south), plus the meadow ring. */
export function createCollision(boxes) {
  const list = boxes.slice();

  function hitBox(x, z, radius) {
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) return true;
    }
    return false;
  }

  function hitCircle(x, z, radius, circles) {
    if (!circles) return false;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const reach = radius + c.r;
      if (dx * dx + dz * dz < reach * reach) return true;
    }
    return false;
  }

  function blocked(x, z, radius, circles) {
    // A few samples so the body can't slip through the polygon edge.
    if (!insideMeadow(x, -z)) return true;
    if (hitBox(x, z, radius) || hitCircle(x, z, radius, circles)) return true;
    return false;
  }

  function pushOut(x, z, radius) {
    for (let pass = 0; pass < 4; pass++) {
      let hit = null;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (x > b.minX - radius && x < b.maxX + radius && z > b.minZ - radius && z < b.maxZ + radius) {
          hit = b;
          break;
        }
      }
      if (!hit) break;
      const left = x - (hit.minX - radius);
      const right = (hit.maxX + radius) - x;
      const down = z - (hit.minZ - radius);
      const up = (hit.maxZ + radius) - z;
      const min = Math.min(left, right, down, up);
      if (min === left) x = hit.minX - radius - 0.02;
      else if (min === right) x = hit.maxX + radius + 0.02;
      else if (min === down) z = hit.minZ - radius - 0.02;
      else z = hit.maxZ + radius + 0.02;
    }
    return { x, z };
  }

  function move(x, z, dx, dz, radius, circles) {
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.18));
    const sx = dx / steps;
    const sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      if (sx !== 0 && !blocked(x + sx, z, radius, circles)) x += sx;
      if (sz !== 0 && !blocked(x, z + sz, radius, circles)) z += sz;
    }
    if (blocked(x, z, radius * 0.92)) {
      const freed = pushOut(x, z, radius);
      x = freed.x;
      z = freed.z;
    }
    return { x, z };
  }

  return { list, blocked, move, add(box) { list.push(box); } };
}

/** Four overlapping walls around a footprint, with one doorway gap. */
export function sealFootprint(boxes, t, gap = 7.2, thick = 1.25) {
  const { e, n, ew, ns, door } = t;
  for (const side of ['north', 'south', 'east', 'west']) {
    const isDoor = side === door;
    if (side === 'north' || side === 'south') {
      const cn = n + (side === 'north' ? ns / 2 : -ns / 2);
      if (!isDoor) {
        boxes.push(boxFrom(e, cn, ew + thick, thick));
        continue;
      }
      const seg = Math.max(1.4, (ew - gap) / 2);
      const shift = gap / 2 + seg / 2;
      boxes.push(boxFrom(e - shift, cn, seg + 0.4, thick));
      boxes.push(boxFrom(e + shift, cn, seg + 0.4, thick));
    } else {
      const ce = e + (side === 'east' ? ew / 2 : -ew / 2);
      if (!isDoor) {
        boxes.push(boxFrom(ce, n, thick, ns + thick));
        continue;
      }
      const seg = Math.max(1.4, (ns - gap) / 2);
      const shift = gap / 2 + seg / 2;
      boxes.push(boxFrom(ce, n - shift, thick, seg + 0.4));
      boxes.push(boxFrom(ce, n + shift, thick, seg + 0.4));
    }
  }
}

export function boxFrom(e, n, ew, ns, pad = 0) {
  return {
    minX: e - ew / 2 - pad,
    maxX: e + ew / 2 + pad,
    minZ: -n - ns / 2 - pad,
    maxZ: -n + ns / 2 + pad,
  };
}

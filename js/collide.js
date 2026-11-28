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

  function move(x, z, dx, dz, radius, circles) {
    if (dx !== 0 && !blocked(x + dx, z, radius, circles)) x += dx;
    if (dz !== 0 && !blocked(x, z + dz, radius, circles)) z += dz;
    return { x, z };
  }

  return { list, blocked, move, add(box) { list.push(box); } };
}

export function boxFrom(e, n, ew, ns, pad = 0) {
  return {
    minX: e - ew / 2 - pad,
    maxX: e + ew / 2 + pad,
    minZ: -n - ns / 2 - pad,
    maxZ: -n + ns / 2 + pad,
  };
}

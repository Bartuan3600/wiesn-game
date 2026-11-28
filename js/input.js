/**
 * Keyboard, mouse and touch.
 * Stick axes are screen-space: +x right, +y down.
 * Movement is camera-relative: up on the stick is where the camera looks.
 */

export function stickToAxes(dx, dy) {
  return { forward: -dy, strafe: dx };
}

/** World XZ step for a camera yaw. +Z is south, +X is east. Screen-right is the viewer's right. */
export function moveVector(yaw, forward, strafe) {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return {
    x: s * forward - c * strafe,
    z: c * forward + s * strafe,
  };
}

export function createInput(dom) {
  const state = {
    forward: 0,
    strafe: 0,
    sprint: false,
    yaw: 0,
    pitch: 0.34,
    zoom: 1,
    interact: false,
    mapToggle: false,
    pauseToggle: false,
    jump: false,
    lookLock: false,
    stickMag: 0,
  };
  const keys = new Set();
  const stick = { active: false, dx: 0, dy: 0, id: null, cx: 0, cy: 0 };
  const camPointers = new Map();
  let pinchDist = 0;

  const stickEl = document.getElementById('stick');
  const knob = document.getElementById('knob');
  const radius = () => (stickEl ? stickEl.clientWidth / 2 : 56);

  function showTouch(on) {
    document.body.classList.toggle('touch-ui', on);
  }
  const touchMode = new URLSearchParams(location.search).get('ui');
  if (touchMode === 'pc') showTouch(false);
  else if (touchMode === 'touch' || matchMedia('(pointer: coarse)').matches || matchMedia('(hover: none)').matches) {
    showTouch(true);
  }

  function setKey(code, down) {
    if (down) keys.add(code);
    else keys.delete(code);
  }

  function keydown(e) {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      showTouch(false);
    }
    setKey(e.code, true);
    if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) state.interact = true;
    if (!e.repeat && e.code === 'KeyM') state.mapToggle = true;
    if (!e.repeat && e.code === 'Escape') state.pauseToggle = true;
    if (!e.repeat && e.code === 'Space') state.jump = true;
  }
  function keyup(e) { setKey(e.code, false); }

  function orbit(dx, dy) {
    // Drag right turns the view right. Drag up looks up (less overhead).
    state.yaw -= dx * 0.005;
    state.pitch = Math.min(1.15, Math.max(0.18, state.pitch + dy * 0.0038));
  }

  function placeKnob(dx, dy) {
    if (!knob) return;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  }

  function setStick(clientX, clientY) {
    const r = radius();
    let x = clientX - stick.cx;
    let y = clientY - stick.cy;
    const len = Math.hypot(x, y) || 1;
    const cl = Math.min(len, r);
    x = (x / len) * cl;
    y = (y / len) * cl;
    stick.dx = x / r;
    stick.dy = y / r;
    stick.active = true;
    placeKnob(x, y);
  }

  function endStick(id) {
    if (id != null && id !== stick.id) return;
    stick.active = false;
    stick.id = null;
    stick.dx = 0;
    stick.dy = 0;
    placeKnob(0, 0);
  }

  function anchorStick(clientX, clientY) {
    if (!stickEl) return;
    const size = stickEl.offsetWidth || 128;
    const left = Math.max(8, Math.min(clientX - size / 2, innerWidth * 0.46 - size));
    const top = Math.max(8, Math.min(clientY - size / 2, innerHeight - size - 8));
    stickEl.style.left = `${left}px`;
    stickEl.style.top = `${top}px`;
    stick.cx = left + size / 2;
    stick.cy = top + size / 2;
  }

  function onLeft(e) {
    return e.clientX < innerWidth * 0.46;
  }

  function blockedTarget(e) {
    return e.target.closest('button, a, #mapPanel, #touchButtons, #saHud, #pauseMenu, #minimapWrap');
  }

  function pointerDown(e) {
    if (e.button === 1 || e.button === 2) return;
    if (blockedTarget(e)) return;
    if (e.pointerType === 'touch') showTouch(true);
    if (e.pointerType === 'mouse') showTouch(false);
    if (e.pointerType === 'touch' && onLeft(e)) {
      anchorStick(e.clientX, e.clientY);
      stick.id = e.pointerId;
      setStick(e.clientX, e.clientY);
      try { stickEl?.setPointerCapture?.(e.pointerId); } catch { /* synthetic test events */ }
      return;
    }
    if (e.pointerType !== 'touch' && e.target !== dom && !dom.contains(e.target)) return;
    camPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { dom.setPointerCapture?.(e.pointerId); } catch { /* synthetic test events */ }
    pinchDist = camPointers.size === 2 ? pointerDistance() : 0;
  }

  function pointerDistance() {
    const pts = [...camPointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  function pointerMove(e) {
    if (e.pointerId === stick.id) {
      setStick(e.clientX, e.clientY);
      return;
    }
    const prev = camPointers.get(e.pointerId);
    if (!prev) return;
    if (camPointers.size >= 2) {
      prev.x = e.clientX;
      prev.y = e.clientY;
      const dist = pointerDistance();
      if (pinchDist > 0) {
        const delta = pinchDist - dist;
        state.zoom = Math.min(1.75, Math.max(0.62, state.zoom + delta * 0.008));
      }
      pinchDist = dist;
      return;
    }
    if (document.pointerLockElement) return;
    orbit(e.clientX - prev.x, e.clientY - prev.y);
    prev.x = e.clientX;
    prev.y = e.clientY;
  }

  function pointerUp(e) {
    if (e.pointerId === stick.id) endStick(e.pointerId);
    camPointers.delete(e.pointerId);
    pinchDist = camPointers.size === 2 ? pointerDistance() : 0;
  }

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', () => { keys.clear(); endStick(); });
  window.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('pointercancel', pointerUp);
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.zoom = Math.min(1.75, Math.max(0.62, state.zoom + Math.sign(e.deltaY) * 0.08));
  }, { passive: false });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === dom) orbit(e.movementX, e.movementY);
  });
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('touchmove', (e) => {
    if (document.body.classList.contains('touch-ui')) e.preventDefault();
  }, { passive: false });

  const sprintBtn = document.getElementById('sprintBtn');
  if (sprintBtn) {
    sprintBtn.addEventListener('pointerup', (e) => {
      e.preventDefault();
      e.stopPropagation();
      state.sprintHeld = !state.sprintHeld;
      sprintBtn.setAttribute('aria-pressed', String(!!state.sprintHeld));
      sprintBtn.classList.toggle('on', !!state.sprintHeld);
    });
  }
  document.getElementById('touchUse')?.addEventListener('pointerup', (e) => {
    e.preventDefault();
    e.stopPropagation();
    state.interact = true;
  });
  document.getElementById('jumpBtn')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    state.jump = true;
  });

  if (stickEl) {
    const r = stickEl.getBoundingClientRect();
    stick.cx = r.left + r.width / 2;
    stick.cy = r.top + r.height / 2;
  }

  function sample() {
    const keyF = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const keyS = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const fromStick = stick.active ? stickToAxes(stick.dx, stick.dy) : null;
    state.forward = keyF || (fromStick ? fromStick.forward : 0);
    state.strafe = keyS || (fromStick ? fromStick.strafe : 0);
    state.usingStick = !!fromStick && !keyF && !keyS;
    state.stickMag = fromStick ? Math.min(1, Math.hypot(stick.dx, stick.dy)) : 0;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || !!state.sprintHeld;
    const interact = state.interact;
    const mapToggle = state.mapToggle;
    const pauseToggle = state.pauseToggle;
    const jump = state.jump;
    state.interact = false;
    state.mapToggle = false;
    state.pauseToggle = false;
    state.jump = false;
    return { interact, mapToggle, pauseToggle, jump };
  }

  return { state, sample, showTouch };
}

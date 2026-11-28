/** Keyboard, mouse-drag orbit and a left-side virtual stick. */

export function createInput(dom) {
  const state = {
    forward: 0,
    strafe: 0,
    sprint: false,
    yaw: 0,
    pitch: 0.48,
    zoom: 1,
    interact: false,
    mapToggle: false,
    lookLock: false,
  };
  const keys = new Set();
  const stick = { active: false, dx: 0, dy: 0, id: null };
  let dragId = null;
  let lastX = 0;
  let lastY = 0;

  function setKey(code, down) {
    if (down) keys.add(code);
    else keys.delete(code);
  }

  function keydown(e) {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    setKey(e.code, true);
    if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) state.interact = true;
    if (!e.repeat && (e.code === 'KeyM' || e.code === 'Escape')) state.mapToggle = true;
  }
  function keyup(e) { setKey(e.code, false); }

  function orbit(dx, dy) {
    state.yaw -= dx * 0.0048;
    state.pitch = Math.min(1.18, Math.max(0.22, state.pitch + dy * 0.0036));
  }

  function pointerDown(e) {
    if (e.target.closest('button, a, #mapPanel, #stick, #touch')) return;
    if (e.button === 1) return;
    dragId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    dom.setPointerCapture?.(e.pointerId);
  }
  function pointerMove(e) {
    if (e.pointerId !== dragId) return;
    if (document.pointerLockElement) return;
    orbit(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  }
  function pointerUp(e) {
    if (e.pointerId === dragId) dragId = null;
  }

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', () => keys.clear());
  dom.addEventListener('pointerdown', pointerDown);
  dom.addEventListener('pointermove', pointerMove);
  dom.addEventListener('pointerup', pointerUp);
  dom.addEventListener('pointercancel', pointerUp);
  dom.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.zoom = Math.min(1.75, Math.max(0.62, state.zoom + Math.sign(e.deltaY) * 0.08));
  }, { passive: false });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === dom) orbit(e.movementX, e.movementY);
  });

  const stickEl = document.getElementById('stick');
  const knob = document.getElementById('knob');
  if (stickEl) {
    const radius = 46;
    stickEl.addEventListener('pointerdown', (e) => {
      stick.active = true;
      stick.id = e.pointerId;
      stickEl.setPointerCapture(e.pointerId);
      moveStick(e);
    });
    stickEl.addEventListener('pointermove', (e) => {
      if (e.pointerId === stick.id) moveStick(e);
    });
    const end = (e) => {
      if (e.pointerId !== stick.id) return;
      stick.active = false;
      stick.id = null;
      stick.dx = 0;
      stick.dy = 0;
      knob.style.transform = 'translate(-50%, -50%)';
    };
    stickEl.addEventListener('pointerup', end);
    stickEl.addEventListener('pointercancel', end);
    function moveStick(e) {
      const r = stickEl.getBoundingClientRect();
      let x = e.clientX - (r.left + r.width / 2);
      let y = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(x, y) || 1;
      const cl = Math.min(len, radius);
      x = (x / len) * cl;
      y = (y / len) * cl;
      stick.dx = x / radius;
      stick.dy = y / radius;
      knob.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
    }
  }

  const sprintBtn = document.getElementById('sprintBtn');
  if (sprintBtn) {
    const down = (e) => { e.stopPropagation(); state.sprintHeld = true; };
    const up = () => { state.sprintHeld = false; };
    sprintBtn.addEventListener('pointerdown', down);
    sprintBtn.addEventListener('pointerup', up);
    sprintBtn.addEventListener('pointercancel', up);
    sprintBtn.addEventListener('pointerleave', up);
  }

  function sample() {
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    // Stick up is forward. Screen +y is down, so forward = -dy.
    state.forward = f || (stick.active ? -stick.dy : 0);
    state.strafe = s || (stick.active ? stick.dx : 0);
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || !!state.sprintHeld;
    const interact = state.interact;
    const mapToggle = state.mapToggle;
    state.interact = false;
    state.mapToggle = false;
    return { interact, mapToggle };
  }

  return { state, sample };
}

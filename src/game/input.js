// Keyboard and touch input. Movement is read every frame; actions are queued
// from raw key events so a tap shorter than a frame is never lost.
const held = new Set();
const queue = [];
const ACTIONS = { KeyE: 'interact', Escape: 'pause', Space: 'attack', KeyJ: 'attack', KeyQ: 'relic', KeyF: 'spell', ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash' };

let touchVec = { x: 0, y: 0 };
let enabled = true;

export function initInput() {
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    held.add(e.code);
    if (!e.repeat && ACTIONS[e.code]) {
      queue.push(ACTIONS[e.code]);
      e.preventDefault();
    }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  initJoystick();
}

export const push = (action) => queue.push(action);
export const take = () => queue.shift();
export function setEnabled(v) {
  enabled = v;
  if (!v) held.clear();
}

// Screen-space input: x right, y up. Length ≤ 1.
export function moveVector() {
  if (!enabled) return { x: 0, y: 0, sprint: false };
  let x = 0;
  let y = 0;
  if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
  if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
  if (held.has('KeyW') || held.has('ArrowUp')) y += 1;
  if (held.has('KeyS') || held.has('ArrowDown')) y -= 1;
  const l = Math.hypot(x, y);
  if (l > 0) return { x: x / l, y: y / l, sprint: held.has('ShiftLeft') || held.has('ShiftRight') };
  const tl = Math.hypot(touchVec.x, touchVec.y);
  return { x: touchVec.x, y: touchVec.y, sprint: tl > 0.92 };
}

// A floating joystick: touch anywhere on the left half of the game to move.
function initJoystick() {
  const zone = document.getElementById('touch-zone');
  const base = document.getElementById('stick');
  const knob = base?.querySelector('i');
  if (!zone || !base || !knob) return;
  let id = null;
  let ox = 0;
  let oy = 0;
  const R = 54;
  zone.addEventListener(
    'touchstart',
    (e) => {
      if (id !== null) return;
      const t = e.changedTouches[0];
      id = t.identifier;
      ox = t.clientX;
      oy = t.clientY;
      base.style.left = `${ox}px`;
      base.style.top = `${oy}px`;
      base.classList.add('on');
      e.preventDefault();
    },
    { passive: false },
  );
  zone.addEventListener(
    'touchmove',
    (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== id) continue;
        let dx = t.clientX - ox;
        let dy = t.clientY - oy;
        const l = Math.hypot(dx, dy);
        if (l > R) {
          dx *= R / l;
          dy *= R / l;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        touchVec = { x: dx / R, y: -dy / R };
        if (Math.hypot(touchVec.x, touchVec.y) < 0.15) touchVec = { x: 0, y: 0 };
      }
      e.preventDefault();
    },
    { passive: false },
  );
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier !== id) continue;
      id = null;
      touchVec = { x: 0, y: 0 };
      knob.style.transform = '';
      base.classList.remove('on');
    }
  };
  zone.addEventListener('touchend', end);
  zone.addEventListener('touchcancel', end);
}

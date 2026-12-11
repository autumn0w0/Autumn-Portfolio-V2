// DOM interface: HUD (PRD 6.1), panels (6.4), dialogue (5.4), map, journal,
// inventory, pause menu, toasts and the Portfolio Overview.
import { showBust, hideBust } from './bust.js';
import { QUESTS, activeQuest, isDone, progress, questDone } from '../game/state.js';
import * as H from './panels.js';
import { icon } from './icons.js';

const $ = (s, el = document) => el.querySelector(s);
let actionHandler = () => {};
export const onAction = (fn) => (actionHandler = fn);

// ---------------- blocking ----------------
const stack = []; // open panels, top last
let dialogueOpen = false;
let archiveOpen = false;
let titleOpen = false;
let creditsOpen = false;
const blockFns = new Set();
export const onBlock = (fn) => blockFns.add(fn);
export const isBlocking = () => stack.length > 0 || dialogueOpen || archiveOpen || titleOpen || creditsOpen;
const notify = () => {
  document.body.classList.toggle('blocking', isBlocking());
  document.body.classList.toggle('talking', dialogueOpen);
  blockFns.forEach((f) => f(isBlocking()));
};

// ---------------- panels ----------------
export function openPanel(p) {
  // re-opening the same panel replaces it instead of stacking
  const i = stack.findIndex((s) => s.id === p.id);
  if (i >= 0) stack.splice(i, 1);
  stack.push(p);
  renderPanels();
  notify();
}

export function closeTop() {
  if (dialogueOpen) return closeDialogue();
  if (archiveOpen) return closeArchive();
  const p = stack.pop();
  if (p) p.onClose?.();
  renderPanels();
  notify();
  return !!p;
}

export function closeAll() {
  while (stack.length) stack.pop().onClose?.();
  renderPanels();
  notify();
}

export const topPanel = () => stack.at(-1);

function renderPanels() {
  const layer = $('#panels');
  const p = stack.at(-1);
  if (!p) {
    layer.classList.remove('open');
    layer.innerHTML = '';
    return;
  }
  const html = typeof p.html === 'function' ? p.html() : p.html;
  layer.innerHTML = `
    <div class="panel ${p.cls || ''}" role="dialog" aria-modal="true" aria-label="${p.title}">
      <div class="panel-frame">
        <header class="panel-head">
          ${p.kicker ? `<span class="kicker">${p.kicker}</span>` : ''}
          <h2>${p.title}</h2>
          <button class="x" data-act="close" aria-label="Close">Close <kbd>Esc</kbd></button>
        </header>
        <div class="panel-body">${html}</div>
      </div>
    </div>`;
  layer.classList.add('open');
  p.onRender?.($('.panel', layer));
}

export const refreshPanel = () => stack.length && renderPanels();

// ---------------- dialogue ----------------
let dlg = null;
let speaker = null; // the model of whoever was just spoken to (set by main.js on interact)
export const setSpeaker = (s) => (speaker = s || null);
// lines: strings, or { text, html } where html is shown under the text once it has typed out
// farewell: false drops the automatic Farewell button; onClose runs however the dialogue ends
export function openDialogue({ name, title = '', lines, options = [], bust, farewell = true, onClose }) {
  if (dlg) clearInterval(dlg.timer);
  dlg = { name, title, lines, options, farewell, onClose, i: 0, shown: 0, typing: true };
  showBust(bust === undefined ? speaker : bust);
  speaker = null;
  dialogueOpen = true;
  const el = $('#dialogue');
  el.hidden = false;
  $('.dlg-name', el).textContent = name;
  $('.dlg-title', el).textContent = title;
  renderLine();
  notify();
}

function renderLine() {
  const el = $('#dialogue');
  const line = lineText(dlg.lines[dlg.i]);
  dlg.shown = 0;
  dlg.typing = true;
  $('.dlg-text', el).textContent = '';
  $('.dlg-extra', el).innerHTML = '';
  $('.dlg-opts', el).innerHTML = '';
  clearInterval(dlg.timer);
  const start = performance.now();
  dlg.timer = setInterval(() => {
    dlg.shown = Math.floor((performance.now() - start) / 14);
    $('.dlg-text', el).textContent = line.slice(0, dlg.shown);
    if (dlg.shown >= line.length) finishLine();
  }, 16);
}

const lineText = (l) => (typeof l === 'string' ? l : l.text);

function finishLine() {
  const el = $('#dialogue');
  clearInterval(dlg.timer);
  dlg.typing = false;
  const line = dlg.lines[dlg.i];
  $('.dlg-text', el).textContent = lineText(line);
  $('.dlg-extra', el).innerHTML = line.html || '';
  $('.dlg-extra [autofocus]', el)?.focus();
  const last = dlg.i === dlg.lines.length - 1;
  const opts = last
    ? [...dlg.options, ...(dlg.farewell ? [{ label: 'Farewell', act: 'dlg-close' }] : [])]
    : [{ label: 'Continue', act: 'dlg-next', hint: 'E' }];
  $('.dlg-opts', el).classList.toggle('choices', last && opts.some((o) => o.choice));
  $('.dlg-opts', el).innerHTML = opts
    .map((o, k) => `<button data-act="${o.act}" class="${k === 0 ? 'first' : ''}${o.choice ? ' choice' : ''}">${o.label}${o.hint ? ` <kbd>${o.hint}</kbd>` : k === 0 && !o.choice ? ' <kbd>E</kbd>' : ''}</button>`)
    .join('');
}

export function advanceDialogue() {
  if (!dlg) return;
  if (dlg.typing) return finishLine();
  if (dlg.i < dlg.lines.length - 1) {
    dlg.i++;
    renderLine();
  } else {
    // E on the last line picks the first option
    const first = $('#dialogue .dlg-opts button');
    first?.click();
  }
}

export function closeDialogue() {
  if (!dlg) return;
  clearInterval(dlg.timer);
  const done = dlg.onClose;
  dlg = null;
  dialogueOpen = false;
  $('#dialogue').hidden = true;
  hideBust();
  notify();
  done?.();
}
export const dialogueActive = () => dialogueOpen;

// ---------------- archive (Portfolio Overview) ----------------
export function openArchive(anchor) {
  const el = $('#archive');
  el.innerHTML = H.archiveHTML();
  el.hidden = false;
  archiveOpen = true;
  requestAnimationFrame(() => {
    el.classList.add('open');
    if (anchor) $(`#arc-${anchor}`, el)?.scrollIntoView({ block: 'start' });
    else el.scrollTop = 0;
  });
  if (location.hash !== '#overview') history.replaceState(null, '', '#overview');
  notify();
}
export function closeArchive() {
  const el = $('#archive');
  el.classList.remove('open');
  archiveOpen = false;
  setTimeout(() => {
    if (!archiveOpen) el.hidden = true;
  }, 250);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  notify();
}

// ---------------- title ----------------
export function showTitle(onBegin, onRead) {
  titleOpen = true;
  const el = $('#title');
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('open'));
  const begin = () => {
    if (!titleOpen) return;
    titleOpen = false;
    el.classList.remove('open');
    el.classList.add('leaving');
    setTimeout(() => (el.hidden = true), 900);
    window.removeEventListener('keydown', key);
    notify();
    onBegin();
  };
  const key = (e) => {
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') begin();
  };
  window.addEventListener('keydown', key);
  $('[data-title="begin"]', el).onclick = begin;
  $('[data-title="read"]', el).onclick = () => {
    begin();
    onRead();
  };
  notify();
}

// ---------------- HUD ----------------
export function setLocation(name) {
  $('#loc-name').textContent = name;
}

// Compact quest tracker: the current quest, its next step, and one diamond per quest.
export function updateHUD() {
  const pct = Math.round(progress() * 100);
  $('#status').textContent = `${pct}% of the kingdom discovered`;
  const q = activeQuest();
  const pips = QUESTS.map((qq) => `<i class="${questDone(qq) ? 'ok' : qq === q ? 'now' : ''}" title="${qq.title}"></i>`).join('');
  const el = $('#quest');
  if (!q) {
    el.innerHTML = `<span class="kicker">All quests complete</span><div class="pips">${pips}</div>`;
    return;
  }
  const next = q.objectives.find((o) => !isDone(o.id));
  el.innerHTML = `<span class="kicker">${q.title}</span><p class="next">${next.text}</p><div class="pips" aria-label="Quest progress">${pips}</div>`;
}

let promptKey = '';
export function setPrompt(text) {
  const el = $('#prompt');
  if (!text) {
    if (promptKey) el.classList.remove('on');
    promptKey = '';
    return;
  }
  if (text === promptKey) return;
  promptKey = text;
  el.innerHTML = `<kbd>E</kbd><span>${text}</span>`;
  el.classList.add('on');
}

// ---------------- notices ----------------
export function toast(text, ms = 3200) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => {
    el.classList.remove('on');
    setTimeout(() => el.remove(), 400);
  }, ms);
}

export function achievementToast(a) {
  const el = document.createElement('div');
  el.className = 'toast ach';
  el.innerHTML = `<span class="ico">${icon('medal')}</span><div><span class="kicker">Achievement unlocked</span><b>${a.title}</b></div>`;
  $('#toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => {
    el.classList.remove('on');
    setTimeout(() => el.remove(), 400);
  }, 4200);
}

let bannerTimer;
export function banner(text, sub = '', kind = '') {
  const el = $('#banner');
  el.className = kind;
  el.innerHTML = `<span class="line"></span><h1>${text}</h1>${sub ? `<p>${sub}</p>` : ''}<span class="line"></span>`;
  // long names (a project title, say) shrink to fit on one line instead of wrapping across the screen
  const h = $('h1', el);
  const room = Math.min(innerWidth * 0.84, 1100);
  if (h.scrollWidth > room) {
    h.style.letterSpacing = '0.08em';
    if (h.scrollWidth > room) h.style.fontSize = `${Math.max(13, (parseFloat(getComputedStyle(h).fontSize) * room) / h.scrollWidth)}px`;
  }
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('on'), 3600);
}

// Hearts for the road trials; null hides them.
export function setHearts(hp, max) {
  const el = $('#hearts');
  const touchBtns = $('#touch-actions');
  if (hp === null || hp === undefined) {
    el.hidden = true;
    touchBtns.hidden = true;
    return;
  }
  el.hidden = false;
  touchBtns.hidden = false;
  let h = '';
  for (let i = 0; i < Math.ceil(max); i++) {
    const fill = Math.max(0, Math.min(1, hp - i));
    h += `<i class="${fill >= 1 ? 'full' : fill > 0 ? 'half' : ''}"></i>`;
  }
  el.innerHTML = h;
}

// The relic (Q) and spell (F) slots and their cooldowns; null hides a slot.
const slotKeys = {};
export const setRelic = (r) => setSlot('relic', 'Q', r);
export const setSpell = (r) => setSlot('spell', 'F', r);
function setSlot(id, keyName, r) {
  const el = $(`#${id}`);
  if (!el) return;
  if (!r) {
    if (!el.hidden) el.hidden = true;
    slotKeys[id] = '';
    return;
  }
  el.hidden = false;
  if (r.key !== slotKeys[id]) {
    slotKeys[id] = r.key;
    el.innerHTML = `<span class="ico">${icon(r.icon)}</span><i class="cd"></i><kbd>${keyName}</kbd>`;
    el.title = `${r.name}: ${r.effect}`;
    el.style.setProperty('--c', `#${r.color.toString(16).padStart(6, '0')}`);
  }
  const k = r.left > 0 ? r.left / r.cd : 0;
  el.querySelector('.cd').style.transform = `scaleY(${k})`;
  el.classList.toggle('ready', k === 0);
}

// The boss's health bar across the top of the screen; null hides it.
export function setBoss(b) {
  const el = $('#boss');
  if (!el) return;
  if (!b) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  if (el.dataset.name !== b.name) {
    el.dataset.name = b.name;
    el.innerHTML = `<p class="bn">${b.name}</p><div class="bar"><i class="lag"></i><i class="hp"></i></div><p class="bs"></p>`;
  }
  const k = Math.max(0, b.hp / b.max);
  el.querySelector('.hp').style.transform = `scaleX(${k})`;
  el.querySelector('.lag').style.transform = `scaleX(${k})`;
  el.querySelector('.bs').textContent = b.sub || '';
  el.classList.toggle('enraged', !!b.enraged);
}

// Countdown for survival trials; null hides it.
export function setTimer(left, of) {
  if (left === null || left === undefined) return setProgress(null);
  setProgress({ label: 'The bell tolls in', text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, frac: of ? left / of : 0, low: left <= 10 });
}
// A trial's progress line under the hearts (the bell's countdown, the rune count); null hides it.
export function setProgress(p) {
  const el = $('#trial-timer');
  if (!el) return;
  if (!p) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.classList.toggle('low', !!p.low);
  el.innerHTML = `<span>${p.label}</span><b>${p.text}</b><i style="transform:scaleX(${p.frac || 0})"></i>`;
}

// ---------------- init ----------------
export function initUI() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) {
      // click on the dim backdrop closes the panel
      if (e.target.id === 'panels') closeTop();
      return;
    }
    const act = b.dataset.act;
    if (act === 'close') return closeTop();
    if (act === 'dlg-next') return advanceDialogue();
    if (act === 'dlg-close') return closeDialogue();
    if (act === 'close-archive') return closeArchive();
    actionHandler(act, b);
  });
  $('#prompt').addEventListener('click', () => actionHandler('interact'));
  document.querySelectorAll('[data-touch]').forEach((b) =>
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      actionHandler(`touch-${b.dataset.touch}`);
    }),
  );
}

// ---------------- end credits ----------------
// Rolls up the screen over a dark veil. Click, Esc, Enter or Space skips (after a moment).
export function rollCredits(onDone) {
  if (creditsOpen) return;
  creditsOpen = true;
  notify();
  const el = document.createElement('div');
  el.id = 'credits';
  el.innerHTML = `<div class="credits-roll">${H.creditsHTML()}</div><p class="credits-skip">Click or press Esc to skip</p>`;
  document.body.appendChild(el);
  const roll = $('.credits-roll', el);
  requestAnimationFrame(() => {
    el.classList.add('open');
    // about 38 px a second, whatever the screen size
    const dist = roll.offsetHeight + innerHeight;
    const secs = Math.max(30, dist / 38);
    roll.style.setProperty('--roll-from', `${innerHeight}px`);
    roll.style.setProperty('--roll-to', `${-roll.offsetHeight}px`);
    roll.style.animation = `credits-roll ${secs}s linear forwards`;
    roll.addEventListener('animationend', finish, { once: true });
  });
  let canSkip = false;
  setTimeout(() => (canSkip = true), 1200);
  const key = (e) => {
    if (['Escape', 'Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      if (canSkip) finish();
    }
  };
  const click = () => canSkip && finish();
  addEventListener('keydown', key, true);
  el.addEventListener('click', click);
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    removeEventListener('keydown', key, true);
    el.classList.remove('open');
    setTimeout(() => {
      el.remove();
      creditsOpen = false;
      notify();
      onDone?.();
    }, 900);
  }
}

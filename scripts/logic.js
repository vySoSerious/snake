import { Game, directions, speeds, items, area } from './game.js';
import { skins, themes, setColors, draw, fillIcon, preview } from './draw.js';

const $ = (id) => document.getElementById(id);
const board = $('board');
const ctx = board.getContext('2d');
const status = $('status');
const prefs = $('preferences');
const guide = $('guide');
const panel = $('panel');
const seek = $('seek');
const touch = matchMedia('(pointer: coarse)').matches;
const session = new Map();
const get = (key) => {
  if (session.has(key)) return session.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
function save(key, value) {
  session.set(key, String(value));
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Storage is optional. */
  }
}
const settings = {
  mode: 'Arcade',
  speed: 'Easy',
  skin: 'Mint',
  theme: 'Dusk',
  stripes: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  pad: touch,
  sound: true,
};
for (const picker of prefs.querySelectorAll('input[type=color]')) {
  const value = get('snake.' + picker.id);
  if (value) picker.value = value;
}
function customColors() {
  setColors($('snakeColor').value, $('boardColor').value);
}
customColors();
const modes = [...$('mode').options].map((option) => option.value);
const choices = {
  mode: modes,
  speed: Object.keys(speeds),
  skin: Object.keys(skins),
  theme: Object.keys(themes),
};
for (const key of Object.keys(settings)) {
  const value = get('snake.' + key);
  if (choices[key]?.includes(value)) settings[key] = value;
  if (typeof settings[key] === 'boolean' && value !== null) settings[key] = value === 'true';
}
const recordKey = () => 'snake.best.' + settings.mode + '.' + settings.speed;
const number = (n) => String(n).padStart(3, '0');

const glyphs = {
  sound: 'M2 8H6L12 3V21L6 16H2ZM15 8Q19 12 15 16M18 4Q26 12 18 20',
  mute: 'M2 8H6L12 3V21L6 16H2ZM16 9L22 15M22 9L16 15',
  pause: 'M8 5V19M16 5V19',
  settings: 'M3 7H8M12 7H21M3 17H13M17 17H21M8 4H12V10H8ZM13 14H17V20H13Z',
  home: 'M2 11L12 3L22 11M5 9V21H10V15H14V21H19V9',
  review: 'M3 12L12 5V19L3 12ZM12 12L21 5V19L12 12Z',
  up: 'M4 12L12 4L20 12M12 4V21',
};
function icon(button, name, angle = 0) {
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name === 'pause' ? 4 : 2.4}" stroke-linejoin="round" aria-hidden="true"><path transform="rotate(${angle} 12 12)" d="${glyphs[name]}"/></svg>`;
}
for (const id of ['pause', 'settings', 'home', 'review']) icon($(id), id);
$('review').append('Rewind');
for (const [kind, item] of Object.entries(items)) {
  const row = document.createElement('div');
  row.innerHTML = `<canvas data-item="${kind}" aria-hidden="true"></canvas><span><b>${item.name}</b> — ${item.detail}</span>`;
  $('legend').append(row);
}
document.querySelectorAll('[data-item]').forEach(fillIcon);

let audio;
function unlockSound() {
  if (!settings.sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    audio = null;
  }
}
function tone(...notes) {
  if (!audio || !settings.sound) return;
  notes.forEach((hz, i) => {
    const osc = audio.createOscillator(),
      vol = audio.createGain();
    const t = audio.currentTime + i * 0.065;
    osc.type = 'triangle';
    osc.frequency.value = hz;
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(0.12, t + 0.009);
    vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(vol).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

let game, best, initialBest, bite;
let rehearsing = false;
let phase = 'title';
let lastTime, elapsed, movedAt, frame;
const practice = () => !speeds[game.speed];
const won = () => game.body.length === area;
function paint(now = performance.now()) {
  const reviewing = phase === 'review';
  const current = reviewing ? (game.history[seek.value] ?? game) : game;
  const duration = game.interval * 0.65;
  const moving = phase === 'playing' && !settings.reduced && now - movedAt < duration;
  draw(ctx, current, settings, {
    bite: phase === 'playing' && !practice() ? bite : null,
    title: phase === 'title',
    time: phase === 'playing' && !practice() ? now : 0,
    previous: moving ? game.history.at(-1)?.body : null,
    progress: moving ? (now - movedAt) / duration : 1,
    crash: current === game && game.end && !won(),
  });
}

function hud() {
  const score = number(game.score);
  const high = rehearsing ? '—' : number(best);
  if ($('score').textContent !== score) $('score').textContent = score;
  if ($('best').textContent !== high) $('best').textContent = high;
  const info = $('instructions');
  if (phase === 'title') {
    info.innerHTML = touch
      ? 'Swipe to turn'
      : '<kbd>← ↑ ↓ →</kbd> Turn <span class="pause-key"><kbd>Space</kbd> Pause</span>';
  } else if (game.effect) {
    const { kind, left } = game.effect;
    info.textContent =
      items[kind].name + ' ' + items[kind].hint + '  ' + (Math.ceil(left / 100) / 10).toFixed(1) + 's';
  } else if (game.bonus) {
    const item = items[game.bonus.kind];
    info.textContent = item.name + ' ' + item.hint + '  ' + Math.ceil(game.bonus.left / 1000) + 's';
  } else {
    info.textContent = rehearsing
      ? 'Unranked practice'
      : practice()
        ? 'One move per input'
        : touch
          ? 'Swipe to turn'
          : 'Space to pause';
  }
}

function show(next) {
  cancelAnimationFrame(frame);
  phase = next;
  $('modeName').textContent = game.mode;
  $('speedName').textContent = game.speed;
  const title = next === 'title',
    paused = next === 'paused',
    over = next === 'over';
  $('play').hidden = !title;
  $('settings').hidden = !title;
  $('pause').hidden = next !== 'playing';
  document.querySelector('nav').inert = paused || over || next === 'review';
  $('options').disabled = !title;
  $('options').hidden = next === 'review';
  $('instructions').hidden = next === 'review' || over || paused;
  $('timeline').hidden = next !== 'review';
  $('review').hidden = !over;
  panel.hidden = !(over || paused);
  if (!panel.hidden) {
    panel.classList.toggle('low', game.body[0] < area / 2);
    $('result').textContent = paused ? 'Paused' : game.end;
    const record = !rehearsing && game.peak > initialBest ? 'New best ' + game.peak : 'Peak ' + game.peak;
    $('summary').textContent = 'Score ' + game.score + ' / ' + record;
    $('again').textContent = paused ? 'Resume' : rehearsing ? 'New run' : 'Play again';

    $('again').focus({ preventScroll: true });
    status.textContent = $('result').textContent + '. ' + $('summary').textContent;
  }
  hud();
  paint();
  if (next === 'playing' && !practice()) frame = requestAnimationFrame(tick);
}

function reset() {
  rehearsing = false;
  bite = null;
  game = new Game(settings.mode, settings.speed);
  initialBest = best = Number(get(recordKey())) || 0;
  movedAt = -Infinity;
  elapsed = 0;
}

function start(dir) {
  unlockSound();
  const resuming = phase === 'paused';
  if (phase === 'over') reset();
  lastTime = performance.now();
  show('playing');
  // Starting with a direction skips the brief orientation delay.
  if (dir) turn(dir);
  else if (!practice()) elapsed = -350;
  else if (!resuming) move(lastTime);
}

function pause() {
  if (phase !== 'playing') return;
  game.turns.length = 0;
  bite = null;
  movedAt = -Infinity;
  show('paused');
}

function move(now) {
  const before = game.score;
  const oldPeak = game.peak;
  const hadBonus = game.bonus || game.effect;
  const food = game.step();
  movedAt = now;
  if (!rehearsing && game.score > best) {
    best = game.score;
    save(recordKey(), best);
  }
  if (game.end) {
    show('over');
    if (won()) tone(392, 523, 659, 784, 1046);
    else tone(262, 196, 131, 98);
    return;
  }
  if (food) {
    const change = game.score - before;
    bite = { cell: game.body[0], time: now, loss: change < 0 };
    status.textContent = items[food].name + '. Score ' + game.score;
    if (!rehearsing && initialBest > 0 && oldPeak <= initialBest && game.peak > initialBest)
      tone(523, 659, 784, 988, 1046);
    else if (change < 0) tone(660, 440, 330);
    else if (change > 1) tone(523, 659, 784, 1046);
    else if (change === 1) tone(587, 880);
    else if (food === 'boost') tone(440, 660, 880);
    else tone(660, 523, 392);
  }
  if (food || hadBonus || game.bonus) hud();
  if (practice()) {
    movedAt = -Infinity;
    paint();
  }
}

function tick(now) {
  const delta = Math.max(0, now - lastTime);
  lastTime = now;
  // Never spend several turns catching up after a stalled or suspended tab.
  if (delta > Math.max(100, game.interval * 1.5)) return pause();
  elapsed += delta;
  if (elapsed >= game.interval) {
    elapsed = Math.min(elapsed - game.interval, game.interval * 0.5);
    move(now);
    if (game.end) return;
  }
  paint(now);
  frame = requestAnimationFrame(tick);
}

function turn(dir) {
  if (phase === 'title') {
    if (dir !== -game.heading) start(dir);
    return;
  }
  if (phase !== 'playing') return;
  if (practice() && dir === -game.heading) return;
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  game.steer(dir);
  elapsed = Math.max(0, elapsed);
  if (practice()) move(performance.now());
}

$('play').onclick = $('again').onclick = () => start();
$('pause').onclick = pause;
$('home').onclick = () => {
  reset();
  show('title');
};
$('review').onclick = () => {
  seek.max = game.history.length;
  seek.value = Number(seek.max) - 1;
  show('review');
  updateReview();
  seek.focus();
};
function updateReview() {
  const back = game.history.length - Number(seek.value);
  $('steps').textContent = back ? back + (back === 1 ? ' move back' : ' moves back') : 'Final move';
  $('try').disabled = !back;
  $('score').textContent = number(game.history[seek.value]?.score ?? game.score);
  paint();
}
seek.oninput = updateReview;
$('try').onclick = () => {
  game = game.practiceFrom(Number(seek.value));
  rehearsing = true;
  movedAt = -Infinity;
  show('playing');
  status.textContent = 'Unranked practice. One move per input.';
};
$('done').onclick = () => show('over');
$('help').onclick = () => {
  pause();
  guide.showModal();
};
$('options').onclick = $('settings').onclick = () => prefs.showModal();

function applySettings() {
  preview($('sample'), settings);
  document.querySelector('main').classList.toggle('pad', settings.pad);
  $('modeHint').textContent = settings.mode === 'Arcade' ? 'Apples and timed pickups' : 'Apples only';
  $('speedHint').textContent = speeds[settings.speed]
    ? speeds[settings.speed] + ' cells per second'
    : 'One move per key press or swipe';
  $('sound').setAttribute('aria-pressed', settings.sound);
  icon($('sound'), settings.sound ? 'sound' : 'mute');
}
$('sound').onclick = () => {
  settings.sound = !settings.sound;
  save('snake.sound', settings.sound);
  applySettings();
  unlockSound();
  tone(523, 784);
};
for (const key of ['speed', 'skin', 'theme']) {
  for (const option of choices[key]) $(key).add(new Option(option));
}
for (const [id, key] of [
  ['snakeColor', 'skin'],
  ['boardColor', 'theme'],
]) {
  $(id).oninput = () => {
    customColors();
    $(key).value = 'Custom';
    $(key).onchange();
  };
  $(id).onchange = () => save('snake.' + id, $(id).value);
}
for (const control of prefs.querySelectorAll('select,input[type=checkbox]')) {
  const key = control.id;
  const prop = control.type === 'checkbox' ? 'checked' : 'value';
  control[prop] = settings[key];
  control.onchange = () => {
    settings[key] = control[prop];
    save('snake.' + key, settings[key]);
    applySettings();
    reset();
    show('title');
  };
}
if (Number(get('highScore')) > 0)
  $('legacy').textContent = 'Previous version best ' + Number(get('highScore'));

const keys = {
  arrowup: 'up',
  w: 'up',
  arrowdown: 'down',
  s: 'down',
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
};
window.addEventListener('keydown', (e) => {
  if (prefs.open || guide.open || e.altKey || e.ctrlKey || e.metaKey) return;
  const key = e.key.toLowerCase();
  if (phase === 'review') {
    if (key === 'escape') show('over');
    return;
  }
  if (e.repeat && ['enter', ' '].includes(key)) {
    e.preventDefault();
    return;
  }
  if (
    e.target instanceof HTMLButtonElement &&
    ['enter', ' '].includes(key) &&
    e.target.matches(':focus-visible')
  )
    return;
  if (!(Object.hasOwn(keys, key) || ['enter', ' ', 'escape', 'p', 'm'].includes(key))) return;
  e.preventDefault();
  if (e.repeat) return;
  if (key === 'm') return $('sound').click();
  if (Object.hasOwn(keys, key)) return turn(directions[keys[key]]);
  if (phase === 'playing' && key !== 'enter') pause();
  else if (phase === 'paused' || (phase !== 'playing' && ['enter', ' '].includes(key))) start();
  else if (key === 'escape' && phase === 'over') $('home').click();
});

for (const button of document.querySelectorAll('[data-dir]')) {
  const dir = button.dataset.dir;
  icon(button, 'up', { up: 0, right: 90, down: 180, left: 270 }[dir]);
  button.onpointerdown = (e) => {
    if (e.isPrimary && e.button === 0) {
      e.preventDefault();
      turn(directions[dir]);
    }
  };
  button.onclick = (e) => {
    if (!e.detail) turn(directions[dir]);
  };
}

let anchor, lastSwipe;
board.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  board.setPointerCapture(e.pointerId);
  lastSwipe = null;
  anchor = e;
};
board.onpointermove = (e) => {
  if (!anchor || anchor.pointerId !== e.pointerId) return;
  const dx = e.clientX - anchor.clientX,
    dy = e.clientY - anchor.clientY;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * directions.down;
  if (dir !== lastSwipe) turn(dir);
  lastSwipe = dir;
  anchor = e;
};
board.onlostpointercapture = (e) => {
  if (anchor?.pointerId === e.pointerId) anchor = null;
};
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
applySettings();
reset();
show('title');

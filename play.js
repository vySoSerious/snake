import { Run } from './engine.js';
import { controls } from './controls.js';
import { draw, fit, palette, palettes } from './paint.js';

const $ = (selector) => document.querySelector(selector);
const dialog = $('dialog'),
  form = $('form'),
  field = $('#space');
const speeds = { Calm: 5, Normal: 8, Fast: 12, Rush: 16 };
const rules = {
  Classic: 'Each apple is worth one point. Avoid the walls and your tail.',
  Arcade: 'Every fourth apple adds gold if none is in play. Grab it for +3 before its ring runs out.',
};
const storeKey = 'snake.fluid';
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(storeKey + key));
  } catch {
    return null;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(storeKey + key, JSON.stringify(value));
  } catch {
    /* storage is optional */
  }
}

const prefs = read('') || {};
let sound = prefs.sound !== false;
let reduced = prefs.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
let buttons = !!prefs.buttons;
const mode = Object.hasOwn(rules, prefs.mode) ? prefs.mode : 'Classic';
const speed = Object.hasOwn(speeds, prefs.speed) ? prefs.speed : 'Normal';
const color = Object.hasOwn(palettes, prefs.color) ? prefs.color : 'Lime';
let options = { mode, speed, color };

function persist() {
  save('', { ...options, sound, buttons, reduced });
}

let audio;
function unlock() {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {
    /* Play silently if the browser blocks audio. */
  }
}
function note(from, to, duration) {
  if (!sound || !audio) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.105, t + 0.007);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(t + duration);
}
function mute() {
  sound = !sound;
  $('#sound').setAttribute('aria-pressed', sound);
  persist();
  unlock();
  note(480, 760, 0.12);
}

let run, state, best, bestKey, previousBest;
let last = 0,
  ended = 0,
  time = 0,
  pulse = -1,
  frame;
function paint() {
  draw(run, reduced ? 0 : time, reduced ? -1 : pulse);
}
function scores() {
  $('#points').textContent = run.score;
  $('#best').textContent = best;
}

function setup(direction = 0) {
  const box = field.getBoundingClientRect();
  const pitch = Math.max(1, Math.min(box.width, box.height) / 17);
  const count = (pixels) => Math.max(17, 2 * Math.round((pixels / pitch - 1) / 2) + 1);
  run = new Run(count(box.width), count(box.height), options.mode === 'Arcade', direction);
  fit(run, box);
  bestKey = '.' + options.mode + '.' + options.speed;
  best = previousBest = Number(read(bestKey)) || 0;
  scores();
  pulse = -1;
  time = 0;
}

function display(next) {
  state = next;
  $('#arena').dataset.state = state;
  $('#begin').hidden = state !== 'ready';
  $('#pause').disabled = state !== 'playing';
  $('#card').hidden = state === 'playing' || state === 'ready';
  if (!$('#card').hidden) {
    const paused = state === 'paused';
    $('#heading').textContent = paused
      ? 'Paused'
      : state === 'won'
        ? 'Board cleared!'
        : run.score > previousBest
          ? 'New best!'
          : 'Game over';
    const reason = paused
      ? options.mode + ' · ' + options.speed
      : run.finished === 'Wall'
        ? 'Hit the wall'
        : run.finished === 'Body'
          ? 'Hit your body'
          : 'Perfect run';
    $('#reason').textContent = reason + ' · ' + run.score + ' point' + (run.score === 1 ? '' : 's');
    $('#card').classList.toggle('high', !paused && run.path[0].y >= run.height / 2);
    $('#card').classList.toggle('low', !paused && run.path[0].y < run.height / 2);
    $('#again').textContent = paused ? 'Resume' : 'Play again';
    $('#change').textContent = paused ? 'Restart' : 'Settings';
    $('output').textContent = $('#heading').textContent + '. ' + $('#reason').textContent;
  }
  last = performance.now();
  cancelAnimationFrame(frame);
  paint();
  if (state === 'playing' || (state === 'ready' && !reduced)) frame = requestAnimationFrame(tick);
}

function tick(now) {
  const dt = Math.max(0, (now - last) / 1000);
  last = now;
  time += dt;
  if (state === 'playing') {
    if (dt > 0.2) return pause();
    const score = run.score;
    run.advance(dt, speeds[options.speed]);
    if (pulse >= 0) pulse += dt * 18;
    if (run.score !== score) {
      pulse = 0;
      note(440, run.score - score === 3 ? 1760 : 880, 0.16);
      if (run.score > best) {
        best = run.score;
        save(bestKey, best);
      }
      scores();
    }
    if (run.finished) {
      ended = now;
      const won = run.finished === 'Clear';
      if (won) note(600, 2000, 0.5);
      else note(155, 44, 0.32);
      display(won ? 'won' : 'lost');
      return;
    }
  }
  paint();
  frame = requestAnimationFrame(tick);
}

function start(direction = 0) {
  unlock();
  setup(direction);
  display('playing');
}
function pause() {
  if (state === 'playing') display('paused');
}
function toggle() {
  if (state === 'playing') pause();
  else if (state === 'paused') {
    unlock();
    display('playing');
  } else start();
}
function turn(direction) {
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  if (state === 'ready') start(direction);
  else if (state === 'playing') run.steer(direction);
  else if (state === 'paused') {
    run.steer(direction);
    toggle();
  } else if (performance.now() - ended > 250) start(direction);
}

function choices(group, name, values) {
  for (const value of Object.keys(values)) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = name;
    radio.value = value;
    label.append(radio);
    if (name === 'color') {
      label.title = value;
      radio.setAttribute('aria-label', value);
      label.style.setProperty('--base', values[value].field);
      label.style.setProperty('--color', values[value].accent);
    } else label.append(value);
    $(group).append(label);
  }
}
choices('#modes', 'mode', rules);
choices('#speeds', 'speed', speeds);
choices('#colors', 'color', palettes);

const inputs = form.elements;
function changesRun() {
  return inputs.mode.value !== options.mode || inputs.speed.value !== options.speed;
}
function preview() {
  palette(inputs.color.value);
  paint();
  $('#rules').textContent = rules[inputs.mode.value];
  const restart = changesRun() && state === 'paused';
  $('#notice').textContent = restart ? 'Changing speed or game ends this run.' : '';
  $('#apply').textContent = restart ? 'New game' : 'Done';
}
function settings() {
  pause();
  for (const [name, value] of Object.entries(options)) inputs[name].value = value;
  inputs.buttons.checked = buttons;
  inputs.reduced.checked = reduced;
  preview();
  dialog.showModal();
}
form.onchange = preview;
$('#cancel').onclick = () => dialog.close();
dialog.onclose = () => {
  palette(options.color);
  paint();
};
form.onsubmit = () => {
  const reset = changesRun() || state === 'ready';
  options = { mode: inputs.mode.value, speed: inputs.speed.value, color: inputs.color.value };
  buttons = inputs.buttons.checked;
  reduced = inputs.reduced.checked;
  $('#pad').hidden = !buttons;
  persist();
  if (reset) setup();
  display(reset ? 'ready' : state);
};

$('#settings').onclick = settings;
$('#sound').onclick = mute;
$('#pause').onclick = pause;
$('#again').onclick = toggle;
$('#change').onclick = () => (state === 'paused' ? start() : settings());
$('#begin').onclick = (event) => start(Number(event.target.dataset.dir || 0));
for (const button of document.querySelectorAll('[data-turn]')) {
  button.onpointerdown = (e) => {
    if (e.button === 0) turn(Number(button.dataset.turn));
  };
  button.onclick = (e) => {
    if (!e.detail) turn(Number(button.dataset.turn));
  };
}
// A touch swipe can begin before the browser permits audio playback.
document.addEventListener('pointerup', unlock);
controls($('canvas'), turn, toggle, pause, mute, () => {
  if (state === 'ready') start();
});
if (matchMedia('(pointer: coarse)').matches) $('#hint').textContent = 'Swipe or tap to start';
$('#sound').setAttribute('aria-pressed', sound);
$('#pad').hidden = !buttons;
palette(color);
setup();
display('ready');
new ResizeObserver(() => {
  if (state === 'ready') {
    setup();
    paint();
  } else {
    const box = field.getBoundingClientRect();
    if ((box.width - box.height) * (run.width - run.height) < 0) {
      pause();
      run.rotate();
    }
    fit(run, box);
    paint();
  }
}).observe(field);
window.addEventListener('orientationchange', pause);

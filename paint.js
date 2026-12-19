export const palettes = {
  Lime: {
    field: '#191c1b',
    page: '#101212',
    line: '#303532',
    dot: '#373d39',
    accent: '#bcf783',
    tail: '#68d495',
    fruit: '#ff6056',
  },
  Sky: {
    field: '#112133',
    page: '#091421',
    line: '#243953',
    dot: '#2d4357',
    accent: '#79e6ff',
    tail: '#6599ff',
    fruit: '#ff837d',
  },
  Mango: {
    field: '#281b29',
    page: '#19111d',
    line: '#453249',
    dot: '#493448',
    accent: '#ffcd62',
    tail: '#fe9365',
    fruit: '#f877c6',
  },
  Paper: {
    field: '#f9f8ef',
    page: '#edece2',
    line: '#d6d5c5',
    dot: '#dbdbc9',
    accent: '#207460',
    tail: '#47a87a',
    fruit: '#e53c32',
  },
};

const tau = Math.PI * 2;
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const arena = document.querySelector('#arena');
let colors;

export function palette(name) {
  colors = palettes[name];
  const root = document.documentElement;
  for (const [key, value] of Object.entries(colors)) root.style.setProperty('--' + key, value);
  const light = name === 'Paper';
  root.style.colorScheme = light ? 'light' : 'dark';
  root.style.setProperty('--text', light ? '#182f24' : '#f6f7f4');
  root.style.setProperty('--quiet', light ? '#52645b' : '#acb0af');
  root.style.setProperty('--ink', light ? '#fff' : '#101112');
  document.querySelector('meta[name="theme-color"]').content = colors.page;
}

export function fit(run, box) {
  const pitch = Math.min(box.width / run.width, box.height / run.height);
  const w = run.width * pitch,
    h = run.height * pitch;
  arena.style.width = w + 'px';
  arena.style.height = h + 'px';
  arena.style.setProperty('--pitch', pitch + 'px');
  arena.style.setProperty('--radius', Math.min(1.5, pitch * 0.033) + 'px');
  const scale = Math.min(devicePixelRatio, 3);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const x = canvas.width / run.width,
    y = canvas.height / run.height;
  ctx.setTransform(x, 0, 0, y, x / 2, y / 2);
}

function circle(x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = fill;
  ctx.fill();
}

function halo(x, y, r, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color.slice(0, 7) + '00');
  circle(x, y, r, glow);
}

function fruit(pos, fraction, time) {
  const gold = fraction != null;
  const color = gold ? '#ffda4f' : colors.fruit;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  halo(0, 0, 1.3, color + '45');
  if (gold) {
    ctx.beginPath();
    ctx.arc(0, 0, 0.47, -tau / 4, tau * (fraction - 0.25));
    ctx.strokeStyle = colors === palettes.Paper ? '#945600' : color;
    ctx.lineWidth = 0.06;
    ctx.stroke();
  }
  const scale = (gold ? 0.85 : 1) + Math.sin(time * 4) * 0.03;
  ctx.scale(scale, scale);
  ctx.rotate(-0.1);
  const skin = ctx.createRadialGradient(-0.12, -0.12, 0, 0, 0.08, 0.39);
  skin.addColorStop(0, '#ffffff70');
  skin.addColorStop(0.55, '#ffffff00');
  skin.addColorStop(1, '#58052240');
  for (const fill of [color, skin]) {
    ctx.beginPath();
    ctx.moveTo(0, -0.25);
    ctx.bezierCurveTo(-0.41, -0.43, -0.51, 0.16, -0.19, 0.37);
    ctx.bezierCurveTo(-0.1, 0.43, -0.05, 0.37, 0, 0.37);
    ctx.bezierCurveTo(0.05, 0.37, 0.1, 0.43, 0.19, 0.37);
    ctx.bezierCurveTo(0.51, 0.16, 0.41, -0.43, 0, -0.25);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  circle(-0.17, -0.11, 0.056, '#fffc');
  ctx.beginPath();
  ctx.ellipse(0.14, -0.39, 0.16, 0.075, -0.55, 0, tau);
  ctx.fillStyle = colors.tail;
  ctx.fill();
  ctx.restore();
}

// Distance along the spine is in cells, including the partial step at either end.
function spine(path, distance) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const length = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (distance <= length && length > 0) {
      const t = distance / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    distance -= length;
  }
  return path.at(-1);
}

function snake(run, time, pulse) {
  const path = run.trail;
  const head = path[0],
    tail = path.at(-1);
  const body = new Path2D();
  body.moveTo(tail.x, tail.y);
  for (let i = path.length - 2; i > 0; i--) {
    const p = path[i],
      q = path[i - 1];
    body.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
  }
  body.lineTo(head.x, head.y);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(0, 0.065);
  ctx.strokeStyle = '#0003';
  ctx.lineWidth = 0.8;
  ctx.stroke(body);
  ctx.restore();

  const paint = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
  paint.addColorStop(0, colors.tail);
  paint.addColorStop(1, colors.accent);
  ctx.strokeStyle = paint;
  ctx.lineWidth = 0.78;
  ctx.stroke(body);
  // Follow the head with a short row of markings, even through tight turns.
  for (let i = 0; i < 4; i++) {
    const p = spine(path, 0.8 + i * 0.59);
    circle(p.x, p.y, 0.135 - 0.019 * i, '#15322130');
  }
  if (pulse >= 0 && pulse < run.path.length - 1) {
    const p = spine(path, pulse);
    circle(p.x, p.y, 0.44, paint);
    circle(p.x, p.y, 0.41, '#fff5');
  }
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate((run.heading * tau) / 4);
  if (!run.finished && !run.blocked && time % 3 < 0.52) {
    const length = 0.45 + 0.32 * Math.abs(Math.cos((time % 3) * 9));
    ctx.strokeStyle = colors.fruit;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(0.3, 0);
    ctx.lineTo(length, 0);
    ctx.lineTo(length + 0.09, -0.08);
    ctx.moveTo(length, 0);
    ctx.lineTo(length + 0.09, 0.08);
    ctx.stroke();
  }
  circle(0, 0, 0.441, colors.accent);
  const blink = time % 4 > 3.88;
  for (const side of [-1, 1]) {
    ctx.fillStyle = colors === palettes.Paper ? 'white' : '#14201c';
    ctx.beginPath();
    ctx.ellipse(0.135, 0.185 * side, blink ? 0.018 : 0.086, 0.09, 0, 0, tau);
    ctx.fill();
    if (!blink) circle(0.16, 0.185 * side - 0.027, 0.027, colors === palettes.Paper ? '#14201c' : '#fffd');
  }
  ctx.restore();
}

export function draw(run, time, pulse = -1) {
  ctx.clearRect(-0.5, -0.5, run.width, run.height);
  if (run.food) fruit(run.food, null, time);
  if (run.bonus) fruit(run.bonus, run.bonus.remaining / (run.width + run.height), time);
  snake(run, time, pulse);
  if (run.blocked) {
    const { x, y } = run.path[0];
    halo(x, y, 1.45, colors.fruit + 'a0');
  }
}

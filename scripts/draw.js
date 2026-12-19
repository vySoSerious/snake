import { cols, rows } from './game.js';
import { sunset } from './art.js';

export const skins = {
  Mint: ['#a9ffad', '#56df8f', '#25956e'],
  Ice: ['#d5ffff', '#6bdfff', '#3784cd'],
  Peach: ['#fff3c1', '#ffb477', '#d55e59'],
  Lilac: ['#ffd9ff', '#d99aff', '#9956d7'],
  Snow: ['#ffffff', '#f4edff', '#ac9fcf'],
};

export const themes = {
  Dusk: ['#241d3b', '#2b2245'],
  Forest: ['#102e31', '#153b38'],
  Ocean: ['#12273d', '#183453'],
  Contrast: ['#030307', '#191923'],
};

function dark(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}

function tint(hex, target, amount) {
  const channels = hex
    .slice(1)
    .match(/../g)
    .map((c) => Math.round(parseInt(c, 16) * (1 - amount) + target * amount));
  return 'rgb(' + channels.join(',') + ')';
}

export function setColors(snake, board) {
  skins.Custom = [tint(snake, 255, 0.65), snake, tint(snake, 0, 0.3)];
  themes.Custom = [board, tint(board, dark(board) ? 255 : 0, 0.07)];
}

const sprites = {
  apple: [
    '      kk gg  ',
    '      kkgGg  ',
    '       kgg   ',
    '   rrr krrr  ',
    '  rRrrrrrrRr ',
    ' rRwwrrrrrrrr',
    ' rRwrrrrrrrrr',
    ' rRrrrrrrrrrd',
    ' rrrrrrrrrrrd',
    '  rrrrrrrrrd ',
    '  drrrrrrrdd ',
    '   ddd dd d  ',
  ],
  crown: [
    '      y      ',
    '     ywy     ',
    ' y   ywy   y ',
    'ywy yyyyy ywy',
    ' yyyyyyyyyyy ',
    ' yyyoyyyoyyy ',
    ' oyyyyyyyyyo ',
    ' oyyyyyyyyyo ',
    '  ooooooooo  ',
    '  yyyyyyyyy  ',
    '  ooooooooo  ',
  ],
  grow: [
    '     www     ',
    '     www     ',
    '  wwwwwwwww  ',
    '  wwwwwwwww  ',
    '     www     ',
    '     www     ',
    '             ',
    ' yyy yyy yyy ',
    ' yyy yyy yyy ',
    ' ooo ooo ooo ',
  ],
  trim: [
    ' ww       ww ',
    '  ww     ww  ',
    '   ww   ww   ',
    '    ww ww    ',
    '     www     ',
    '     www     ',
    '    ww ww    ',
    ' pppp   pppp ',
    'pp  pp pp  pp',
    'pp  pp pp  pp',
    ' pppp   pppp ',
  ],
  boost: [
    '      yyyyy  ',
    '     yyyyy   ',
    '    yyyyy    ',
    '   yyyyy     ',
    '  yyyywwwww  ',
    '  wwwwwyyy   ',
    '     yyyy    ',
    '    yyyy     ',
    '   yyy       ',
    '  yy         ',
    ' y           ',
  ],
  slow: [
    '      w      ',
    '  b b w b b  ',
    '   b bbb b   ',
    '    b w b    ',
    ' b   bbb   b ',
    'wwwwwbwbwwwww',
    ' b   bbb   b ',
    '    b w b    ',
    '   b bbb b   ',
    '  b b w b b  ',
    '      w      ',
  ],
};
const colors = {
  k: '#bb7351',
  g: '#59da71',
  G: '#c0fc80',
  w: '#fffbea',
  r: '#ff4059',
  R: '#ff9782',
  d: '#bb2648',
  y: '#ffda47',
  o: '#f28a2a',
  p: '#ff8ad5',
  b: '#73dbff',
};

const icons = {};
for (const [kind, pixels] of Object.entries(sprites)) {
  const icon = document.createElement('canvas');
  icon.width = icon.height = 16;
  const ctx = icon.getContext('2d');
  for (const outline of [true, false]) {
    pixels.forEach((row, y) =>
      [...row].forEach((code, x) => {
        if (code === ' ') return;
        ctx.fillStyle = outline ? '#160d27' : colors[code];
        const size = outline ? 3 : 1;
        ctx.fillRect(x + (outline ? 0 : 1), y + (outline ? 1 : 2), size, size);
      }),
    );
  }
  icons[kind] = icon;
}

export function fillIcon(canvas) {
  canvas.width = canvas.height = 16;
  canvas.getContext('2d').drawImage(icons[canvas.dataset.item], 0, 0);
}

const scene = sunset();
const x = (cell) => ((cell % cols) + 0.5) * 20;
const y = (cell) => (Math.floor(cell / cols) + 0.5) * 20;
const ink = '#130e28';

function snake(ctx, state, previous, progress, settings, time) {
  const [light, base, shade] = skins[settings.skin];
  const outline = dark(base) && dark(themes[settings.theme][0]) ? '#fffde1' : ink;
  const points = state.body.map((cell, i) => {
    const from = previous?.[i] ?? cell;
    return [
      Math.round(x(from) + (x(cell) - x(from)) * progress),
      Math.round(y(from) + (y(cell) - y(from)) * progress),
    ];
  });
  function block(px, py, r, color) {
    ctx.fillStyle = color;
    ctx.fillRect(px - r + 2, py - r, r * 2 - 4, r * 2);
    ctx.fillRect(px - r, py - r + 2, r * 2, r * 2 - 4);
  }
  function link(ax, ay, bx, by, r, color) {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.min(ax, bx) - r,
      Math.min(ay, by) - r,
      Math.abs(ax - bx) + 2 * r,
      Math.abs(ay - by) + 2 * r,
    );
  }
  // Join moving segments through the bend rather than cutting across a diagonal.
  for (const [radius, color] of [
    [7, outline],
    [5, shade],
  ]) {
    for (let i = 1; i < points.length; i++) {
      const cell = state.body[i];
      link(...points[i], x(cell), y(cell), radius, color);
      link(...points[i - 1], x(cell), y(cell), radius, color);
    }
  }
  for (let i = points.length - 1; i >= 0; i--) {
    const [px, py] = points[i];
    const radius = i === 0 ? 10 : i === points.length - 1 ? 6 : 8;
    block(px, py, radius + 1, outline);
    block(px, py, radius, shade);
    block(px, py - 1, radius - 1, base);
    ctx.fillStyle = light;
    ctx.fillRect(px - radius + 3, py - radius + 1, radius * 2 - 6, 2);
    if (state.growth && i === points.length - 1) {
      ctx.fillStyle = '#ffda47';
      ctx.fillRect(px - 5, py - 2, 10, 4);
    } else if (settings.stripes && i) {
      ctx.fillStyle = shade;
      const horizontal = points[i - 1][1] === py;
      ctx.fillRect(
        px - (horizontal ? 2 : radius - 2),
        py - (horizontal ? radius - 2 : 2),
        horizontal ? 4 : 2 * radius - 4,
        horizontal ? 2 * radius - 4 : 4,
      );
    }
  }
  ctx.save();
  ctx.translate(...points[0]);
  ctx.rotate(
    state.heading === 1 ? 0 : state.heading === -1 ? Math.PI : (Math.sign(state.heading) * Math.PI) / 2,
  );
  for (const top of [-8, 1]) {
    ctx.fillStyle = '#fffde1';
    ctx.fillRect(-2, top, 8, 7);
    ctx.fillStyle = ink;
    ctx.fillRect(1, top + 1, 4, 5);
    ctx.fillStyle = '#fff';
    ctx.fillRect(2, top + 1, 1, 1);
  }
  if (!settings.reduced && time > 0 && time % 2300 < 480) {
    ctx.fillStyle = '#ff6282';
    ctx.fillRect(9, -1, 6, 2);
    ctx.fillRect(14, -2, 2, 1);
    ctx.fillRect(14, 1, 2, 1);
  }
  ctx.restore();
}

export function draw(ctx, state, settings, { title, previous, progress = 1, time = 0, crash, bite }) {
  ctx.setTransform(3, 0, 0, 3, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (title) ctx.drawImage(scene, 0, 0);
  else {
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        ctx.fillStyle = themes[settings.theme][(i + j) % 2];
        ctx.fillRect(i * 20, j * 20, 20, 20);
      }
    }
  }
  if (state.apple !== null) {
    const scale = title ? 24 : 20;
    ctx.drawImage(icons.apple, x(state.apple) - scale / 2, y(state.apple) - scale / 2, scale, scale);
  }
  if (state.bonus) {
    const { cell, kind, left, duration } = state.bonus;
    ctx.drawImage(icons[kind], x(cell) - 9, y(cell) - 9, 18, 18);
    ctx.strokeStyle = left < 2000 ? '#ff936a' : '#fff8d3';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x(cell), y(cell), 9, -Math.PI / 2, (Math.PI * 2 * left) / duration - Math.PI / 2);
    ctx.stroke();
  }
  snake(ctx, state, previous, progress, settings, time);
  if (bite && !settings.reduced) {
    const t = (time - bite.time) / 300;
    if (t >= 0 && t < 1) {
      ctx.fillStyle = bite.loss ? '#ff7cb7' : '#ffe894';
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const size = Math.ceil((1 - t) * 3);
        ctx.fillRect(
          Math.round(x(bite.cell) + (11 + t * 11) * Math.cos(angle)),
          Math.round(y(bite.cell) + (11 + t * 11) * Math.sin(angle)),
          size,
          size,
        );
      }
    }
  }
  if (crash) {
    const head = state.body[0];
    const px = x(head) + (Math.abs(state.heading) === 1 ? 8 * state.heading : 0);
    const py = y(head) + (Math.abs(state.heading) === cols ? 8 * Math.sign(state.heading) : 0);
    for (let i = -4; i <= 4; i++) {
      ctx.fillStyle = '#ff355b';
      ctx.fillRect(px + i - 2, py + i - 2, 5, 5);
      ctx.fillRect(px + i - 2, py - i - 2, 5, 5);
    }
  }
}

export function preview(canvas, settings) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(3, 0, 0, 3, 0, 0);
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = themes[settings.theme][i % 2];
    ctx.fillRect(20 * i, 0, 20, 20);
  }
  snake(ctx, { body: [2, 1, 0], heading: 1 }, null, 1, settings, 0);
  ctx.drawImage(icons.apple, 80, 0, 20, 20);
}

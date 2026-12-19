// The title illustration is drawn once on a 320 × 240 pixel grid.
export function sunset() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
  }
  function gradient(y, height, ...colors) {
    const fill = ctx.createLinearGradient(0, y, 0, y + height);
    colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
    return fill;
  }
  // Keep the scenery stable across redraws and independent of the game RNG.
  let seed = 12;
  const rand = (n) => {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed / 2147483647) * n);
  };
  rect(gradient(0, 130, '#23194e', '#533181', '#b55496', '#ff8a79', '#ffd27a'), 0, 0, 320, 130);
  for (let i = 0; i < 150; i++) {
    const x = rand(320),
      y = rand(82);
    rect('#fff0cea1', x, y, 1, 1);
    if (i % 12 === 0) {
      rect('#ffdfb899', x - 2, y, 5, 1);
      rect('#fff4da', x, y - 2, 1, 5);
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = rand(350) - 20,
      y = 69 + rand(46);
    rect('#ffafa455', x, y, 12 + rand(36), 2);
    rect('#ffb78366', x - 5, y + 3, 12 + rand(26), 1);
    rect('#ffb78355', x + 5, y - 2, 4 + rand(14), 2);
  }
  const sun = gradient(81, 47, '#fffbbb', '#ffd861', '#ff9062');
  for (let y = -26; y < 20; y++) {
    const w = Math.round(Math.sqrt(26 ** 2 - y ** 2));
    if (y < 0 || y % 5 > 0) rect(sun, 205 - w, 107 + y, 2 * w, 1);
  }
  function ridge(points, color) {
    let noise = 0;
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1],
        [x1, y1] = points[i];
      for (let x = x0; x < x1; x++) {
        noise = noise * 0.85 + rand(3) - 1;
        const y = Math.floor(y0 + ((x - x0) * (y1 - y0)) / (x1 - x0) + noise);
        rect(color, x, y, 1, 144 - y);
      }
    }
  }
  ridge(
    [
      [0, 92],
      [42, 110],
      [72, 90],
      [110, 117],
      [140, 99],
      [191, 125],
      [224, 116],
      [255, 91],
      [287, 109],
      [320, 80],
    ],
    '#a05292',
  );
  ridge(
    [
      [0, 100],
      [30, 86],
      [98, 127],
      [122, 116],
      [175, 129],
      [218, 125],
      [269, 102],
      [320, 113],
    ],
    '#643d84',
  );
  rect(gradient(128, 80, '#de7295', '#743f86', '#311f54', '#18132f'), 0, 128, 320, 112);
  for (let i = 0; i < 300; i++) {
    const y = rand(62),
      x = rand(320);
    rect('#251d5238', x, y + 128, rand(28), 1);
    if (i % 3 === 0) rect('#ffd28677', 181 + rand(36), 128 + rand(30), rand(16), 1);
  }
  function pine(x, y, h, color) {
    rect(color, x - 1, y - h, 2, h);
    for (let i = 3; i < h * 0.91; i++) {
      const w = Math.floor(i * 0.25 * (0.6 + ((i % Math.ceil(h / 6)) * 3) / h));
      rect(color, x - w, y - h + i, 2 * w + 1, 1);
    }
  }
  for (const side of [0, 319]) {
    for (const [base, color] of [
      [126, '#412766'],
      [143, '#291b4b'],
      [170, '#18132f'],
    ]) {
      for (let x = 0; x < 161; x++) {
        const y = base + Math.floor(x * 0.22 + 3 * Math.sin(x / 14)) + Math.max(0, x - 124);
        const pos = Math.abs(side - x);
        if (x % 4 === 0) pine(pos, y + 4, Math.floor(((161 - x) * (rand(20) + 6)) / 55), color);
        rect(color, pos, y, 1, 240 - y);
      }
    }
    for (const [x, h] of [
      [6, 107],
      [22, 79],
      [39, 55],
      [51, 38],
      [64, 32],
    ]) {
      pine(Math.abs(side - x), 186, h + rand(14), '#18132f');
    }
  }
  rect('#18132f', 0, 199, 320, 41);
  for (let i = 0; i < 85; i++) {
    const x = rand(320),
      y = 165 + rand(72);
    if (Math.abs(x - 160) > 60) rect(i % 4 ? '#70437b' : '#fab56c', x, y, 1, 1);
  }
  drawTitle(rect, gradient);
  return canvas;
}

function drawTitle(rect, gradient) {
  const letters = [
    ['0111111', '1100000', '1100000', '1111110', '0111111', '0000011', '0000011', '1111110'],
    ['1100011', '1110011', '1111011', '1111111', '1101111', '1100111', '1100011', '1100011'],
    ['0111110', '1100011', '1100011', '1111111', '1111111', '1100011', '1100011', '1100011'],
    ['1100011', '1100111', '1101110', '1111100', '1111100', '1101110', '1100111', '1100011'],
    ['1111111', '1100000', '1100000', '1111110', '1111110', '1100000', '1100000', '1111111'],
  ];
  const face = gradient(27, 48, '#ffffcf', '#fff6a0', '#ffd35e', '#ffac37');
  const blocks = [];
  letters.forEach((letter, i) =>
    letter.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '1') blocks.push([43 + i * 48 + x * 6, 27 + y * 6, letter[y - 1]?.[x] !== '1']);
      }
    }),
  );
  for (const [x, y] of blocks) rect('#211134', x - 3, y - 3, 12, 19);
  for (const [x, y] of blocks) rect('#ac324f', x, y + 6, 6, 6);
  for (const [x, y] of blocks) rect('#f26438', x, y + 3, 6, 6);
  for (const [x, y, edge] of blocks) {
    rect(face, x, y, 6, 6);
    if (edge) rect('#fffeda', x, y, 6, 2);
  }
  for (const [x, y] of [
    [34, 37],
    [287, 63],
    [215, 21],
    [20, 59],
    [300, 30],
  ]) {
    rect('#fffcd6', x - 4, y, 9, 1);
    rect('#fffcd6', x, y - 5, 1, 11);
    rect('#fffcd6', x - 1, y - 1, 3, 3);
  }
}

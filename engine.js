const steps = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const same = (a, b) => b && a.x === b.x && a.y === b.y;

function next(cell, heading) {
  const [dx, dy] = steps[heading];
  return { x: cell.x + dx, y: cell.y + dy };
}

export class Run {
  heading = 0;
  queue = [];
  fraction = 0;
  score = 0;
  finished = '';
  blocked = '';
  grace = 0;
  bonus = null;
  bites = 0;

  constructor(width, height, arcade, direction = 0) {
    this.width = width;
    this.height = height;
    this.arcade = arcade;
    this.heading = direction;
    const sign = direction === 2 ? -1 : 1;
    const x = Math.floor(width / 2) - 1,
      y = Math.floor(height / 2);
    this.path = Array.from({ length: 5 }, (_, i) => ({ x: x - i * sign, y }));
    this.food = { x: x + 5, y };
  }

  rotate() {
    const clockwise = this.height > this.width;
    const turn = (dir) => (dir + (clockwise ? 1 : 3)) % 4;
    for (const point of [...this.path, this.food, this.bonus]) {
      if (!point) continue;
      const { x, y } = point;
      point.x = clockwise ? this.height - 1 - y : y;
      point.y = clockwise ? x : this.width - 1 - x;
    }
    this.heading = turn(this.heading);
    this.queue = this.queue.map(turn);
    [this.width, this.height] = [this.height, this.width];
  }

  steer(dir) {
    // At contact the last cell is still open for a legal escape.
    if (this.blocked) {
      if (!this.obstacle(dir)) {
        this.heading = dir;
        this.blocked = '';
        this.queue = [];
      }
      return;
    }
    const prior = this.queue.at(-1) ?? this.heading;
    if (this.queue.length === 2 || prior % 2 === dir % 2) return;
    this.queue.push(dir);
  }

  get trail() {
    const [head, ...body] = this.path;
    if (!this.fraction) return this.path;
    const target = next(head, this.heading);
    const interpolate = (a, b) => ({
      x: a.x + (b.x - a.x) * this.fraction,
      y: a.y + (b.y - a.y) * this.fraction,
    });
    if (!same(target, this.food) && !same(target, this.bonus)) {
      body[body.length - 1] = interpolate(body.at(-1), body.at(-2));
    }
    return [interpolate(head, target), head, ...body];
  }

  // Decisions happen at cell centres. Travel between them never stops.
  advance(seconds, speed) {
    if (this.blocked) {
      this.grace -= seconds;
      if (this.grace <= 0) this.finished = this.blocked;
      return;
    }
    this.fraction += seconds * speed;
    while (this.fraction >= 1) {
      this.fraction -= 1;
      const cell = next(this.path[0], this.heading);
      this.path.unshift(cell);
      if (same(cell, this.food)) {
        this.score++;
        this.bites++;
        this.food = this.emptyCell(this.bonus);
        if (this.arcade && !this.bonus && this.bites % 4 === 0) {
          const pos = this.emptyCell(this.food);
          if (pos) this.bonus = { ...pos, remaining: this.width + this.height };
        }
      } else if (same(cell, this.bonus)) {
        this.score += 3;
        this.bonus = null;
      } else this.path.pop();

      // Expire on whole steps so the tail never jumps mid-stride.
      if (this.bonus && (--this.bonus.remaining <= 0 || !this.food)) {
        if (!this.food) this.food = this.bonus;
        this.bonus = null;
      }
      this.heading = this.queue.shift() ?? this.heading;
      if (!this.food) this.finished = 'Clear';
      else this.blocked = this.obstacle(this.heading);
      if (this.finished || this.blocked) {
        this.grace = 0.075;
        this.fraction = 0;
        break;
      }
    }
  }

  obstacle(heading) {
    const cell = next(this.path[0], heading);
    if (cell.x < 0 || cell.x >= this.width || cell.y < 0 || cell.y >= this.height) return 'Wall';
    // Food never occupies the tail, so entering it always releases that cell.
    if (this.path.some((part, i) => i < this.path.length - 1 && same(part, cell))) return 'Body';
    return '';
  }

  emptyCell(exclude) {
    const occupied = new Set(this.path.map((p) => p.y * this.width + p.x));
    if (exclude) occupied.add(exclude.y * this.width + exclude.x);
    const cells = this.width * this.height;
    let skip = Math.floor(Math.random() * (cells - occupied.size));
    for (let i = 0; i < cells; i++) {
      if (occupied.has(i) || skip-- > 0) continue;
      return { x: i % this.width, y: Math.floor(i / this.width) };
    }
    return null;
  }
}

export const cols = 16,
  rows = 12,
  area = cols * rows;
export const speeds = { Practice: 0, Easy: 4, Medium: 6, Hard: 8, Expert: 11, Insane: 15, Impossible: 20 };
export const directions = { up: -cols, down: cols, left: -1, right: 1 };
export const items = {
  apple: { name: 'Apple', detail: 'Grow one segment and score a point.' },
  grow: { name: 'Feast', hint: '+3', detail: 'Gain three points. Your tail holds for three moves.' },
  trim: { name: 'Scissors', hint: '−3', detail: 'Trade three points for space. You keep your best.' },
  boost: { name: 'Rush', hint: '×2', detail: '35% faster for 5 seconds. Apples count double.' },
  slow: { name: 'Frost', hint: '−35%', detail: '35% slower for 5 seconds.' },
};

const cell = (col, row) => row * cols + col;
const opening = [
  cell(7, 6),
  cell(6, 6),
  cell(5, 6),
  cell(5, 5),
  cell(4, 5),
  cell(3, 5),
  cell(3, 6),
  cell(2, 6),
];
const bonusLife = 10000;
export const distance = (a, b) =>
  Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols));

export class Game {
  body = opening.slice();
  heading = directions.right;
  turns = [];
  apple = cell(11, 6);
  bonus = null;
  nextBonus = 8000;
  effect = null;
  growth = 0;
  peak = 0;
  end = '';
  history = [];

  constructor(mode, speed, seed = Math.floor(Math.random() * 2 ** 32)) {
    this.mode = mode;
    this.speed = speed;
    this.seed = seed;
    this.rate = speeds[speed] || speeds.Easy;
  }

  // Save Mulberry32's state with each move so a retry sees the same food rolls.
  random() {
    this.seed = (this.seed + 0x6d2b79f5) >>> 0;
    let z = this.seed;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 2 ** 32;
  }

  get score() {
    return this.body.length + this.growth - opening.length;
  }

  get interval() {
    const factor = this.effect?.kind === 'boost' ? 1.35 : this.effect?.kind === 'slow' ? 0.65 : 1;
    return 1000 / (this.rate * factor);
  }

  steer(dir) {
    const last = this.turns.at(-1) ?? this.heading;
    if (this.turns.length < 2 && Math.abs(dir) !== Math.abs(last)) this.turns.push(dir);
  }

  // Sample the remaining cells directly. Even the final apple has a bounded cost.
  freeCell(minDistance = 0) {
    const taken = new Set([...this.body, this.apple, this.bonus?.cell]);
    const free = [];
    for (let i = 0; i < area; i++) {
      if (!taken.has(i) && distance(i, this.body[0]) >= minDistance) free.push(i);
    }
    return free[Math.floor(this.random() * free.length)];
  }

  updateBonus(ms, collected) {
    if (this.mode !== 'Arcade') return;
    if (this.effect) {
      this.effect.left -= ms;
      if (this.effect.left <= 0) this.effect = null;
    }
    if (collected && collected !== 'apple') {
      this.bonus = null;
      this.nextBonus = 8000;
      return;
    }
    if (this.bonus) {
      this.bonus.left -= ms;
      if (this.bonus.left <= 0) this.bonus = null;
    }
    this.nextBonus -= ms;
    if (this.bonus || this.effect || this.nextBonus > 0) return;

    const cell = this.freeCell(4);
    this.nextBonus = 8000;
    if (cell === undefined) return;
    const options = ['grow', 'boost', 'slow'];
    if (this.score >= 3) options.push('trim');
    const kind = options[Math.floor(this.random() * options.length)];
    this.bonus = { kind, cell, left: bonusLife, duration: bonusLife };
  }

  eat(kind, double) {
    if (kind === 'apple') {
      this.growth += double ? 2 : 1;
    } else {
      if (kind === 'grow') this.growth += 3;
      if (kind === 'trim') {
        this.body = this.body.slice(0, this.body.length + this.growth - 3);
        this.growth = 0;
      }
      if (kind === 'slow' || kind === 'boost') this.effect = { kind, left: 5000 };
    }
    this.growth = Math.min(this.growth, area - this.body.length);
  }

  snapshot() {
    return {
      seed: this.seed,
      score: this.score,
      body: this.body,
      heading: this.heading,
      apple: this.apple,
      growth: this.growth,
      nextBonus: this.nextBonus,
      bonus: this.bonus && { ...this.bonus },
      effect: this.effect && { ...this.effect },
    };
  }

  practiceFrom(index) {
    const { score, ...state } = this.history[index];
    const game = new Game(this.mode, 'Practice', state.seed);
    game.rate = this.rate;
    Object.assign(game, structuredClone(state));
    game.peak = score;
    return game;
  }

  step() {
    if (this.end) return;
    this.history.push(this.snapshot());
    if (this.history.length > 32) this.history.shift();
    const ms = this.interval;
    this.heading = this.turns.shift() ?? this.heading;
    const head = this.body[0],
      next = head + this.heading;
    if (next < 0 || next >= area || distance(head, next) !== 1) {
      this.end = 'Wall hit';
      return;
    }
    // The tail vacates its cell unless a previous bite is still growing.
    const hit = this.body.indexOf(next);
    if (hit >= 0 && (hit !== this.body.length - 1 || this.growth)) {
      this.end = 'Body hit';
      return;
    }

    const kind = next === this.apple ? 'apple' : next === this.bonus?.cell ? this.bonus.kind : null;
    // A visible bonus still counts on its last tick.
    const double = this.effect?.kind === 'boost';
    this.updateBonus(ms, kind);
    if (kind) this.eat(kind, double);
    this.body = [next, ...this.body];
    if (this.growth) this.growth--;
    else this.body.pop();
    this.peak = Math.max(this.peak, this.score);
    if (this.body.length === area) {
      this.end = 'Board cleared';
      this.apple = null;
      this.bonus = null;
    } else if (kind === 'apple') {
      this.apple = this.freeCell();
      if (this.apple === undefined) {
        this.apple = this.bonus.cell;
        this.bonus = null;
      }
    }
    return kind;
  }
}

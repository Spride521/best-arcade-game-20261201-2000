// NOVA BREAKER — entities: the paddle, the spark (ball), bricks, falling
// power-up capsules and particles. Each one only knows its own shape and motion;
// the Game class owns the rules that connect them.

import { BRICK_HITS, GAME, PALETTE, POWER_UPS } from './config.js';

export class Paddle {
  constructor(x, y, width) {
    this.x = x;
    this.y = y;
    this.baseWidth = width;
    this.width = width;
    this.height = 14;
    this.wideUntil = 0;
    this.laserUntil = 0;
    this.magnetUntil = 0;
    this.laserCooldown = 0;
  }

  get left() { return this.x - this.width / 2; }
  get right() { return this.x + this.width / 2; }
  get top() { return this.y - this.height / 2; }

  moveTo(x, minX, maxX) {
    this.x = Math.max(minX + this.width / 2, Math.min(maxX - this.width / 2, x));
  }

  moveBy(dx, minX, maxX) {
    this.moveTo(this.x + dx, minX, maxX);
  }

  hasWide(now) { return now < this.wideUntil; }
  hasLaser(now) { return now < this.laserUntil; }
  hasMagnet(now) { return now < this.magnetUntil; }

  refresh(now) {
    this.width = this.hasWide(now) ? this.baseWidth * 1.5 : this.baseWidth;
  }

  canFire(now) {
    return this.hasLaser(now) && now >= this.laserCooldown;
  }

  fire(now) {
    this.laserCooldown = now + 260;
  }
}

export class Ball {
  constructor(x, y, speed, angle) {
    this.x = x;
    this.y = y;
    this.r = 7;
    this.speed = speed;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.stuck = true; // rides the paddle until launch
    this.trail = [];
    this.slowUntil = 0;
  }

  get slow() { return performance.now() < this.slowUntil; }

  effectiveSpeed() {
    return this.slow ? this.speed * 0.6 : this.speed;
  }

  launch(angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5) {
    this.stuck = false;
    const s = this.effectiveSpeed();
    this.vx = Math.cos(angle) * s;
    this.vy = Math.sin(angle) * s;
  }

  setSpeed(speed) {
    this.speed = speed;
    const len = Math.hypot(this.vx, this.vy) || 1;
    this.vx = (this.vx / len) * this.effectiveSpeed();
    this.vy = (this.vy / len) * this.effectiveSpeed();
  }

  /** After slow time ends the ball keeps its reduced speed until something
   *  re-scales it; pull it back to full speed as soon as slow has expired. */
  refreshSpeed() {
    if (!this.slow && Math.hypot(this.vx, this.vy) < this.speed * 0.999) {
      this.setSpeed(this.speed);
    }
  }

  step(dt) {
    if (this.stuck) return;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  bounceX() { this.vx = -this.vx; }
  bounceY() { this.vy = -this.vy; }

  /** Bounce off the paddle: the hit point steers the rebound angle. */
  bouncePaddle(paddle) {
    const offset = Math.max(-1, Math.min(1, (this.x - paddle.x) / (paddle.width / 2)));
    const angle = -Math.PI / 2 + offset * 1.05;
    const s = this.effectiveSpeed();
    this.vx = Math.cos(angle) * s;
    this.vy = Math.sin(angle) * s;
    this.y = paddle.top - this.r - 0.5;
  }
}

export class Brick {
  constructor(col, row, x, y, w, h, type, rowColor) {
    this.col = col;
    this.row = row;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.type = type;
    this.color = rowColor;
    this.hitsLeft = BRICK_HITS[type];
    this.maxHits = BRICK_HITS[type];
    this.baseX = x;
    this.phase = Math.random() * Math.PI * 2;
    this.flash = 0;
  }

  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get alive() { return this.hitsLeft > 0; }
  get breakable() { return this.type !== 'core'; }

  /** Phantom bricks drift sideways; called every frame with the playfield bounds. */
  drift(time, minX, maxX) {
    if (this.type !== 'phantom') return;
    const range = 26;
    this.x = Math.max(minX, Math.min(maxX - this.w, this.baseX + Math.sin(time * 0.0011 + this.phase) * range));
  }

  damage() {
    if (!this.breakable) return false;
    this.hitsLeft -= 1;
    this.flash = 1;
    return this.hitsLeft <= 0;
  }
}

export class PowerUp {
  constructor(x, y, kind) {
    this.x = x;
    this.y = y;
    this.kind = kind;
    this.w = 34;
    this.h = 18;
    this.vy = GAME.powerUpFallSpeed;
    this.spin = Math.random() * Math.PI * 2;
  }

  get label() { return POWER_UPS[this.kind].label; }
  get color() { return POWER_UPS[this.kind].color; }

  step(dt) {
    this.y += this.vy * dt;
    this.spin += dt * 3;
  }
}

export class Particle {
  constructor(x, y, vx, vy, color, life, size) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += 320 * dt;
    this.life -= dt;
  }

  get alive() { return this.life > 0; }
  get alpha() { return Math.max(0, this.life / this.maxLife); }
}

export function burst(particles, x, y, color, count = 18, power = 260) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.7) * power;
    particles.push(new Particle(x, y, Math.cos(a) * s, Math.sin(a) * s, color, 0.45 + Math.random() * 0.45, 2 + Math.random() * 3));
  }
}

export { PALETTE };

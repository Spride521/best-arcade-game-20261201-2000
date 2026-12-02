// NOVA BREAKER — Game: the state machine and the rules. States: title, playing,
// paused, over, win. Scoring pays for risk: every brick broken inside the combo
// window raises the multiplier up to x8, and volatile chains pay for the whole
// blast. Losing the spark resets the combo; losing the last life ends the run.

import { BRICK_POINTS, GAME, PALETTE, POWER_UPS, WAVES } from './config.js';
import { Ball, Brick, PowerUp, Paddle, burst } from './entities.js';
import { ballHitsPaddleTop, circleRectSide, pointInRect } from './physics.js';
import { SoundEngine } from './audio.js';

const BEST_KEY = 'nova-breaker-best';

export class Game {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.input = input;
    this.sound = new SoundEngine();
    this.state = 'title';
    this.score = 0;
    this.best = this._loadBest();
    this.lives = GAME.livesStart;
    this.livesMax = GAME.livesStart;
    this.wave = 1;
    this.wavesTotal = GAME.wavesTotal;
    this.combo = 0;
    this.comboUntil = 0;
    this.bricksBroken = 0;
    this.bricks = [];
    this.balls = [];
    this.powerUps = [];
    this.particles = [];
    this.lasers = [];
    this.floaters = [];
    this.banner = null;
    this.field = { left: 24, right: 24, top: 84, width: 0 };
    this.waveName = WAVES[0].name;
    this.paddle = null;
    this._resize();
    this._resetRun();
    this._wireInput();
  }

  _loadBest() {
    try {
      return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  }

  _saveBest() {
    try {
      window.localStorage.setItem(BEST_KEY, String(this.best));
    } catch {
      // Hosted pages may block storage; the best score is a nicety, not a rule.
    }
  }

  _resize() {
    const w = this.canvas.width;
    this.field.width = w - this.field.left - this.field.right;
  }

  resize(w, h) {
    this._resize();
    if (!this.paddle) return;
    this.paddle.y = h - 46;
    this.paddle.moveTo(this.paddle.x, this.field.left, w - this.field.right);
    for (const b of this.balls) {
      if (b.stuck) {
        b.x = this.paddle.x;
        b.y = this.paddle.top - b.r - 0.5;
      }
    }
  }

  _resetRun() {
    this.score = 0;
    this.lives = GAME.livesStart;
    this.wave = 1;
    this.combo = 0;
    this.bricksBroken = 0;
    this.powerUps = [];
    this.particles = [];
    this.lasers = [];
    this.floaters = [];
    this._buildWave(1);
    this._resetPaddleAndBall();
    this.banner = null;
  }

  _resetPaddleAndBall() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.paddle = new Paddle(w / 2, h - 46, GAME.paddleBaseWidth);
    const ball = new Ball(w / 2, h - 46 - 22, this._ballSpeed(), -Math.PI / 2);
    ball.stuck = true;
    this.balls = [ball];
  }

  _ballSpeed() {
    const wave = WAVES[this.wave - 1];
    return Math.min(GAME.ballMaxSpeed, GAME.ballBaseSpeed * wave.speed + this.bricksBroken * GAME.ballSpeedPerBrick);
  }

  _buildWave(n) {
    const wave = WAVES[n - 1];
    this.waveName = wave.name;
    const cols = 12;
    const gap = 5;
    const brickW = (this.field.width - gap * (cols - 1)) / cols;
    const brickH = 22;
    const rows = wave.rows;
    this.bricks = [];
    rows.forEach((line, r) => {
      for (let c = 0; c < cols; c++) {
        const ch = line[c] || '.';
        if (ch === '.') continue;
        const type = ch === '1' ? 'normal' : ch === '2' ? 'alloy' : ch === '3' ? 'crystal' : ch === 'V' ? 'volatile' : ch === 'P' ? 'phantom' : 'core';
        const color = PALETTE.rowColors[r % PALETTE.rowColors.length];
        const x = this.field.left + c * (brickW + gap);
        const y = this.field.top + 26 + r * (brickH + gap);
        this.bricks.push(new Brick(c, r, x, y, brickW, brickH, type, color));
      }
    });
  }

  _wireInput() {
    this.input.onPress = (code) => {
      this.sound.unlock();
      if (code === 'Space') this._primaryAction();
      else if (code === 'KeyP') this._togglePause();
      else if (code === 'KeyR') this._restartIfEnded();
      else if (code === 'KeyM') this.sound.toggleMute();
    };
    this.input.onClick = () => {
      this.sound.unlock();
      this._primaryAction();
    };
  }

  _primaryAction() {
    if (this.state === 'title') this.startRun();
    else if (this.state === 'over' || this.state === 'win') this._resetRunAndPlay();
    else if (this.state === 'paused') this.state = 'playing';
    else if (this.state === 'playing') {
      const stuck = this.balls.find((b) => b.stuck);
      if (stuck) {
        stuck.launch();
        this.sound.launch();
      } else if (this.paddle.canFire(performance.now())) {
        this._fireLasers();
      }
    }
  }

  _restartIfEnded() {
    if (this.state === 'over' || this.state === 'win') this._resetRunAndPlay();
  }

  _togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.sound.stopMusic();
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.sound.startMusic();
    }
  }

  startRun() {
    this._resetRun();
    this.state = 'playing';
    this.banner = { text: `WAVE 1 — ${WAVES[0].name}`, sub: 'Clear every breakable brick', life: 1800 };
    this.sound.startMusic();
  }

  _resetRunAndPlay() {
    this._resetRun();
    this.state = 'playing';
    this.banner = { text: `WAVE 1 — ${WAVES[0].name}`, sub: 'Clear every breakable brick', life: 1800 };
    this.sound.startMusic();
  }

  update(dt, time) {
    if (this.state !== 'playing') {
      this._updateAmbient(dt, time);
      return;
    }
    const now = performance.now();
    this._updatePaddle(dt, now);
    this._updateBalls(dt, now);
    this._updateLasers(dt);
    this._updatePowerUps(dt, now);
    this._updateParticles(dt);
    this._updateFloaters(dt);
    if (this.banner) {
      this.banner.life -= dt * 1000;
      if (this.banner.life <= 0) this.banner = null;
    }
    if (now > this.comboUntil && this.combo > 0) this.combo = 0;
    for (const b of this.bricks) b.drift(time, this.field.left, this.canvas.width - this.field.right);
    for (const b of this.bricks) if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 4);
    this._checkWaveClear(now);
  }

  _updateAmbient(dt, time) {
    this._updateParticles(dt);
    this._updateFloaters(dt);
    for (const b of this.bricks) b.drift(time, this.field.left, this.canvas.width - this.field.right);
  }

  _updatePaddle(dt, now) {
    const p = this.paddle;
    p.refresh(now);
    if (this.input.mouseActive && this.input.mouseX !== null) {
      p.moveTo(this.input.mouseX, this.field.left, this.canvas.width - this.field.right);
    }
    const steer = this.input.steer();
    if (steer !== 0) {
      p.moveBy(steer * GAME.paddleSpeed * dt, this.field.left, this.canvas.width - this.field.right);
    }
    for (const b of this.balls) {
      if (b.stuck) {
        b.x = p.x;
        b.y = p.top - b.r - 0.5;
      }
    }
  }

  _updateBalls(dt, now) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const right = w - this.field.right;
    for (const ball of [...this.balls]) {
      if (ball.stuck) continue;
      ball.step(dt);
      // Walls: left, right, top. The floor is a death, not a wall.
      if (ball.x - ball.r < this.field.left) {
        ball.x = this.field.left + ball.r;
        ball.bounceX();
        this.sound.wall();
      } else if (ball.x + ball.r > right) {
        ball.x = right - ball.r;
        ball.bounceX();
        this.sound.wall();
      }
      if (ball.y - ball.r < this.field.top) {
        ball.y = this.field.top + ball.r;
        ball.bounceY();
        this.sound.wall();
      }
      // Paddle.
      if (ballHitsPaddleTop(ball, this.paddle)) {
        if (this.paddle.hasMagnet(now)) {
          ball.stuck = true;
          ball.trail = [];
        } else {
          ball.bouncePaddle(this.paddle);
        }
        this.sound.paddle(this.combo);
        burst(this.particles, ball.x, this.paddle.top, PALETTE.cyan, 6, 120);
      }
      // Bricks: one hit per ball per frame, the first brick found.
      for (const brick of this.bricks) {
        if (!brick.alive) continue;
        const side = circleRectSide(ball, brick);
        if (!side) continue;
        if (side === 'x') ball.bounceX();
        else ball.bounceY();
        this._hitBrick(brick, ball, now);
        break;
      }
      // Lost below the floor.
      if (ball.y - ball.r > h + 20) {
        this.balls.splice(this.balls.indexOf(ball), 1);
      }
    }
    if (this.balls.length === 0) this._loseLife(now);
  }

  _hitBrick(brick, ball, now) {
    if (!brick.breakable) {
      brick.flash = 1;
      this.sound.wall();
      burst(this.particles, ball.x, ball.y, '#8b5cff', 5, 100);
      return;
    }
    const destroyed = brick.damage();
    this.sound.brick(this.combo + 1);
    burst(this.particles, brick.cx, brick.cy, brick.color, destroyed ? 20 : 8, destroyed ? 300 : 160);
    if (!destroyed) return;
    this.bricksBroken += 1;
    this.combo += 1;
    this.comboUntil = now + GAME.comboWindowMs;
    const gained = BRICK_POINTS[brick.type] * Math.min(this.combo, GAME.comboMax);
    this.score += gained;
    this.floaters.push({ x: brick.cx, y: brick.cy, text: `+${gained}`, color: PALETTE.amber, size: 14, life: 0.9, maxLife: 0.9 });
    if (brick.type === 'volatile') this._detonate(brick, now);
    this._maybeDropPowerUp(brick);
    ball.setSpeed(this._ballSpeed());
  }

  /** A volatile brick damages every breakable neighbour; chains pay the combo too. */
  _detonate(brick, now) {
    this.sound.explode();
    burst(this.particles, brick.cx, brick.cy, '#ff7a1a', 30, 380);
    const neighbours = this.bricks.filter(
      (b) => b.alive && b.breakable && b !== brick && Math.abs(b.col - brick.col) <= 1 && Math.abs(b.row - brick.row) <= 1,
    );
    for (const nb of neighbours) {
      nb.hitsLeft = 0;
      nb.flash = 1;
      this.bricksBroken += 1;
      this.combo += 1;
      this.comboUntil = now + GAME.comboWindowMs;
      const gained = BRICK_POINTS[nb.type] * Math.min(this.combo, GAME.comboMax);
      this.score += gained;
      this.floaters.push({ x: nb.cx, y: nb.cy, text: `+${gained}`, color: '#ff7a1a', size: 13, life: 0.9, maxLife: 0.9 });
      burst(this.particles, nb.cx, nb.cy, nb.color, 14, 260);
      if (nb.type === 'volatile') this._detonate(nb, now);
    }
  }

  _maybeDropPowerUp(brick) {
    const roll = Math.random();
    if (roll < GAME.extraLifeDropChance) {
      this.powerUps.push(new PowerUp(brick.cx, brick.cy, 'E'));
      return;
    }
    if (roll < GAME.extraLifeDropChance + GAME.powerUpDropChance) {
      const kinds = ['W', 'M', 'L', 'S', 'G'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.powerUps.push(new PowerUp(brick.cx, brick.cy, kind));
    }
  }

  _fireLasers() {
    const now = performance.now();
    this.paddle.fire(now);
    this.lasers.push({ x: this.paddle.left + 8, y: this.paddle.top - 6, vy: -720 });
    this.lasers.push({ x: this.paddle.right - 8, y: this.paddle.top - 6, vy: -720 });
    this.sound.laser();
  }

  _updateLasers(dt) {
    const now = performance.now();
    for (const l of [...this.lasers]) {
      l.y += l.vy * dt;
      if (l.y < this.field.top) {
        this.lasers.splice(this.lasers.indexOf(l), 1);
        continue;
      }
      for (const brick of this.bricks) {
        if (!brick.alive || !brick.breakable) continue;
        if (pointInRect(l.x, l.y, brick)) {
          this.lasers.splice(this.lasers.indexOf(l), 1);
          const destroyed = brick.damage();
          burst(this.particles, l.x, l.y, PALETTE.amber, destroyed ? 16 : 6, 220);
          if (destroyed) {
            this.bricksBroken += 1;
            this.combo += 1;
            this.comboUntil = now + GAME.comboWindowMs;
            const gained = BRICK_POINTS[brick.type] * Math.min(this.combo, GAME.comboMax);
            this.score += gained;
            this.floaters.push({ x: brick.cx, y: brick.cy, text: `+${gained}`, color: PALETTE.amber, size: 13, life: 0.9, maxLife: 0.9 });
            if (brick.type === 'volatile') this._detonate(brick, now);
            this._maybeDropPowerUp(brick);
          }
          this.sound.brick(this.combo + 1);
          break;
        }
      }
    }
  }

  _updatePowerUps(dt, now) {
    const p = this.paddle;
    const h = this.canvas.height;
    for (const pu of [...this.powerUps]) {
      pu.step(dt);
      if (pu.y > h + 20) {
        this.powerUps.splice(this.powerUps.indexOf(pu), 1);
        continue;
      }
      const caught = pu.y + pu.h / 2 >= p.top && pu.y - pu.h / 2 <= p.top + p.height && pu.x >= p.left && pu.x <= p.right;
      if (caught) {
        this.powerUps.splice(this.powerUps.indexOf(pu), 1);
        this._applyPowerUp(pu.kind, now);
      }
    }
  }

  _applyPowerUp(kind, now) {
    this.sound.powerUp();
    const p = this.paddle;
    if (kind === 'W') {
      p.wideUntil = now + GAME.wideDurationMs;
      this.floaters.push({ x: p.x, y: p.top - 24, text: 'WIDE PADDLE!', color: PALETTE.cyan, size: 14, life: 1.1, maxLife: 1.1 });
    } else if (kind === 'M') {
      const extras = [];
      for (const b of this.balls) {
        if (b.stuck) continue;
        for (const a of [-0.5, 0.5]) {
          const nb = new Ball(b.x, b.y, b.speed, Math.atan2(b.vy, b.vx) + a);
          nb.stuck = false;
          nb.trail = [];
          extras.push(nb);
        }
      }
      this.balls.push(...extras);
      this.floaters.push({ x: p.x, y: p.top - 24, text: 'MULTI-SPARK!', color: PALETTE.magenta, size: 14, life: 1.1, maxLife: 1.1 });
    } else if (kind === 'L') {
      p.laserUntil = now + GAME.laserDurationMs;
      this.floaters.push({ x: p.x, y: p.top - 24, text: 'LASER READY — SPACE TO FIRE', color: PALETTE.amber, size: 13, life: 1.1, maxLife: 1.1 });
    } else if (kind === 'S') {
      for (const b of this.balls) b.slowUntil = now + GAME.slowDurationMs;
      this.floaters.push({ x: p.x, y: p.top - 24, text: 'SLOW TIME', color: PALETTE.lime, size: 14, life: 1.1, maxLife: 1.1 });
    } else if (kind === 'G') {
      p.magnetUntil = now + GAME.magnetDurationMs;
      this.floaters.push({ x: p.x, y: p.top - 24, text: 'MAGNET!', color: PALETTE.violet, size: 14, life: 1.1, maxLife: 1.1 });
    } else if (kind === 'E') {
      this.lives = Math.min(this.livesMax + 2, this.lives + 1);
      this.floaters.push({ x: p.x, y: p.top - 24, text: '+1 LIFE!', color: '#ffffff', size: 15, life: 1.2, maxLife: 1.2 });
    }
  }

  _updateParticles(dt) {
    for (const pt of [...this.particles]) {
      pt.step(dt);
      if (!pt.alive) this.particles.splice(this.particles.indexOf(pt), 1);
    }
  }

  _updateFloaters(dt) {
    for (const f of [...this.floaters]) {
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floaters.splice(this.floaters.indexOf(f), 1);
    }
  }

  _loseLife(now) {
    this.combo = 0;
    this.lives -= 1;
    this.sound.loseLife();
    this.floaters.push({ x: this.canvas.width / 2, y: this.canvas.height * 0.5, text: 'SPARK LOST', color: PALETTE.danger, size: 20, life: 1.2, maxLife: 1.2 });
    if (this.lives <= 0) {
      this._endRun(false);
      return;
    }
    this.powerUps = [];
    this.lasers = [];
    this._resetPaddleAndBall();
  }

  _checkWaveClear(now) {
    if (this.state !== 'playing') return;
    const left = this.bricks.some((b) => b.alive && b.breakable);
    if (left) return;
    const bonus = 500 * this.wave;
    this.score += bonus;
    this.sound.waveClear();
    if (this.wave >= this.wavesTotal) {
      this._endRun(true);
      return;
    }
    this.wave += 1;
    this.powerUps = [];
    this.lasers = [];
    this._buildWave(this.wave);
    this._resetPaddleAndBall();
    this.banner = { text: `WAVE ${this.wave} — ${this.waveName}`, sub: `Wave bonus +${bonus}`, life: 2000 };
  }

  _endRun(won) {
    this.state = won ? 'win' : 'over';
    if (this.score > this.best) {
      this.best = this.score;
      this._saveBest();
    }
    if (won) this.sound.victory();
    else this.sound.gameOver();
    this.sound.stopMusic();
  }
}

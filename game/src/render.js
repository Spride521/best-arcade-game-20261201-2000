// NOVA BREAKER — render: every pixel the player sees. Canvas 2D, glow via
// shadowBlur kept small for a steady 60 fps. The HUD is drawn, not DOM, so the
// screenshots show the whole game in one frame.

import { PALETTE, POWER_UPS } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.viewW = 0;
    this.viewH = 0;
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.6, tw: Math.random() * Math.PI * 2 });
    }
    this.shake = 0;
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  resize(w, h) {
    // Backing store at the device pixel ratio so the game stays crisp on
    // high-density screens; all drawing still uses logical (CSS) pixels.
    this.dpr = window.devicePixelRatio || 1;
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  draw(game, time) {
    const { ctx } = this;
    const w = this.viewW || this.canvas.width;
    const h = this.viewH || this.canvas.height;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    this._drawBackground(w, h, time);
    this._drawWalls(game, w, h);
    this._drawBricks(game);
    this._drawPowerUps(game);
    this._drawPaddle(game);
    this._drawBalls(game);
    this._drawParticles(game);
    this._drawLasers(game);
    this._drawFloaters(game);
    ctx.restore();
    this._drawHud(game, w);
    this._drawOverlay(game, w, h, time);
  }

  _drawBackground(w, h, time) {
    const { ctx } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0d24');
    grad.addColorStop(0.55, '#05060f');
    grad.addColorStop(1, '#12081f');
    ctx.fillStyle = grad;
    ctx.fillRect(-20, -20, w + 40, h + 40);
    for (const s of this.stars) {
      const a = 0.25 + 0.55 * Math.abs(Math.sin(time * 0.001 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfe8ff';
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawWalls(game, w, h) {
    const { ctx } = this;
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = 3;
    ctx.strokeRect(game.field.left, game.field.top, game.field.width, h - game.field.top - 4);
  }

  _glow(color, blur) {
    this.ctx.shadowColor = color;
    this.ctx.shadowBlur = blur;
  }

  _drawBricks(game) {
    const { ctx } = this;
    for (const b of game.bricks) {
      if (!b.alive) continue;
      // Core bricks are unbreakable with infinite hits; dividing Infinity by
      // Infinity is NaN, so they skip the crack calculation entirely.
      const crack = b.breakable && b.maxHits > 1 ? 1 - b.hitsLeft / b.maxHits : 0;
      ctx.save();
      ctx.globalAlpha = b.type === 'core' ? 0.95 : 1;
      this._glow(b.color, b.flash > 0 ? 18 : 8);
      ctx.fillStyle = b.type === 'core' ? '#2a2f45' : b.color;
      ctx.globalAlpha = b.type === 'core' ? 0.95 : 0.92 - crack * 0.25;
      roundRect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      // Type marks: alloy gets a ring, crystal a diamond, volatile a pulsing core,
      // phantom chevrons, core a steel cross.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      const cx = b.cx;
      const cy = b.cy;
      if (b.type === 'alloy' || b.type === 'crystal') {
        ctx.beginPath();
        if (b.type === 'alloy') ctx.arc(cx, cy, 5, 0, Math.PI * 2);
        else {
          ctx.moveTo(cx, cy - 6);
          ctx.lineTo(cx + 6, cy);
          ctx.lineTo(cx, cy + 6);
          ctx.lineTo(cx - 6, cy);
          ctx.closePath();
        }
        ctx.stroke();
      } else if (b.type === 'volatile') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 3 + Math.sin(performance.now() * 0.012 + b.phase) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === 'phantom') {
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 4);
        ctx.lineTo(cx - 1, cy);
        ctx.lineTo(cx - 7, cy + 4);
        ctx.moveTo(cx + 1, cy - 4);
        ctx.lineTo(cx + 7, cy);
        ctx.lineTo(cx + 1, cy + 4);
        ctx.stroke();
      } else if (b.type === 'core') {
        ctx.strokeStyle = '#8b5cff';
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy);
        ctx.lineTo(cx + 7, cy);
        ctx.moveTo(cx, cy - 7);
        ctx.lineTo(cx, cy + 7);
        ctx.stroke();
      }
      if (b.flash > 0) {
        ctx.globalAlpha = b.flash * 0.7;
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
  }

  _drawPowerUps(game) {
    const { ctx } = this;
    for (const p of game.powerUps) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.sin(p.spin) * 0.12);
      this._glow(p.color, 10);
      ctx.fillStyle = 'rgba(5,8,20,0.9)';
      roundRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 9);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      roundRect(ctx, -p.w / 2, -p.h / 2, p.w, p.h, 9);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = p.color;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.label, 0, 0.5);
      ctx.restore();
    }
  }

  _drawPaddle(game) {
    const { ctx } = this;
    const p = game.paddle;
    const now = performance.now();
    ctx.save();
    this._glow(PALETTE.cyan, 14);
    const grad = ctx.createLinearGradient(p.left, 0, p.right, 0);
    grad.addColorStop(0, '#22e6ff');
    grad.addColorStop(0.5, '#eafcff');
    grad.addColorStop(1, '#22e6ff');
    ctx.fillStyle = grad;
    roundRect(ctx, p.left, p.top, p.width, p.height, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (p.hasLaser(now)) {
      ctx.fillStyle = PALETTE.amber;
      ctx.fillRect(p.left + 6, p.top - 6, 5, 6);
      ctx.fillRect(p.right - 11, p.top - 6, 5, 6);
    }
    if (p.hasMagnet(now)) {
      ctx.fillStyle = PALETTE.violet;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MAGNET', p.x, p.top - 8);
    }
    ctx.restore();
  }

  _drawBalls(game) {
    const { ctx } = this;
    for (const b of game.balls) {
      ctx.save();
      for (let i = 0; i < b.trail.length; i++) {
        const t = b.trail[i];
        ctx.globalAlpha = (i / b.trail.length) * 0.35;
        ctx.fillStyle = '#ff9d5c';
        ctx.beginPath();
        ctx.arc(t.x, t.y, b.r * (0.4 + 0.6 * (i / b.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      this._glow('#ff9d5c', 16);
      const grad = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, b.r + 2);
      grad.addColorStop(0, '#fff7e0');
      grad.addColorStop(0.5, '#ffb020');
      grad.addColorStop(1, '#ff2e88');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawParticles(game) {
    const { ctx } = this;
    for (const p of game.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  _drawLasers(game) {
    const { ctx } = this;
    for (const l of game.lasers) {
      ctx.save();
      this._glow(PALETTE.amber, 10);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillRect(l.x - 2, l.y - 14, 4, 14);
      ctx.restore();
    }
  }

  _drawFloaters(game) {
    const { ctx } = this;
    ctx.textAlign = 'center';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `bold ${f.size}px monospace`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawHud(game, w) {
    const { ctx } = this;
    const top = 34;
    ctx.save();
    ctx.textBaseline = 'middle';
    // Lives, top-left, as hearts.
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('LIVES', 16, top - 14);
    // Extra lives can push lives above livesMax; draw every life the player has.
    const hearts = Math.max(game.livesMax, game.lives);
    for (let i = 0; i < hearts; i++) {
      const x = 24 + i * 24;
      ctx.fillStyle = i < game.lives ? PALETTE.danger : 'rgba(255,77,94,0.18)';
      drawHeart(ctx, x, top + 6, 8);
    }
    // Score, top-centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('SCORE', w / 2, top - 16);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(game.score).padStart(6, '0'), w / 2, top + 8);
    if (game.combo > 1) {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = 'bold 14px monospace';
      ctx.fillText(`COMBO x${game.combo}`, w / 2, top + 32);
    }
    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('WAVE', w - 16, top - 16);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`${game.wave} / ${game.wavesTotal}`, w - 16, top + 6);
    ctx.fillStyle = PALETTE.violet;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(game.waveName, w - 16, top + 28);
    // Best score, small, under the lives.
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '11px monospace';
    ctx.fillText(`BEST ${String(game.best).padStart(6, '0')}`, 16, top + 34);
    ctx.restore();
  }

  _drawOverlay(game, w, h, time) {
    const { ctx } = this;
    if (game.state === 'title') this._drawTitle(game, w, h, time);
    else if (game.state === 'paused') this._drawCenter(w, h, 'PAUSED', 'Press P or click to resume', PALETTE.cyan);
    else if (game.state === 'over') this._drawGameOver(game, w, h);
    else if (game.state === 'win') this._drawVictory(game, w, h);
    else if (game.banner) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, game.banner.life / 400));
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = 'bold 34px monospace';
      ctx.fillText(game.banner.text, w / 2, h * 0.42);
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = 'bold 15px monospace';
      ctx.fillText(game.banner.sub, w / 2, h * 0.42 + 34);
      ctx.restore();
    }
  }

  _drawTitle(game, w, h, time) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(3,4,12,0.72)';
    ctx.fillRect(0, 0, w, h);
    const pulse = 1 + Math.sin(time * 0.003) * 0.02;
    ctx.translate(w / 2, h * 0.3);
    ctx.scale(pulse, pulse);
    ctx.textAlign = 'center';
    ctx.shadowColor = PALETTE.magenta;
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#ff5ce1';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('NOVA', 0, 0);
    ctx.fillStyle = '#22e6ff';
    ctx.shadowColor = PALETTE.cyan;
    ctx.fillText('BREAKER', 0, 66);
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px monospace';
    ctx.fillText('Bounce the spark. Smash every brick. Clear all 8 waves.', w / 2, h * 0.3 + 118);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '15px monospace';
    ctx.fillText('MOUSE or ← → to move  ·  SPACE / CLICK to launch', w / 2, h * 0.3 + 152);
    ctx.fillText('Catch falling power-ups  ·  Chain bricks for COMBO x8  ·  P pause  ·  M mute', w / 2, h * 0.3 + 178);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 16px monospace';
    const blink = Math.sin(time * 0.006) > -0.7;
    if (blink) ctx.fillText('— CLICK OR PRESS SPACE TO PLAY —', w / 2, h * 0.3 + 226);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px monospace';
    ctx.fillText('Volatile bricks explode their neighbours. Phantom bricks slide. The Nova Core cannot break.', w / 2, h * 0.3 + 262);
    ctx.fillText(`BEST ${String(game.best).padStart(6, '0')}`, w / 2, h * 0.3 + 288);
    ctx.restore();
  }

  _drawCenter(w, h, title, sub, color) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(3,4,12,0.66)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold 44px monospace';
    ctx.fillText(title, w / 2, h * 0.42);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '16px monospace';
    ctx.fillText(sub, w / 2, h * 0.42 + 40);
    ctx.restore();
  }

  _drawGameOver(game, w, h) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(8,3,10,0.78)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.shadowColor = PALETTE.danger;
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ff4d5e';
    ctx.font = 'bold 52px monospace';
    ctx.fillText('GAME OVER', w / 2, h * 0.34);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 13px monospace';
    ctx.fillText('FINAL SCORE', w / 2, h * 0.34 + 52);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 44px monospace';
    ctx.fillText(String(game.score).padStart(6, '0'), w / 2, h * 0.34 + 96);
    ctx.fillStyle = game.score >= game.best && game.score > 0 ? PALETTE.amber : PALETTE.hudDim;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(game.score >= game.best && game.score > 0 ? '★ NEW BEST ★' : `BEST ${String(game.best).padStart(6, '0')}`, w / 2, h * 0.34 + 134);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '15px monospace';
    ctx.fillText(`You reached wave ${game.wave} of ${game.wavesTotal} — ${game.bricksBroken} bricks smashed`, w / 2, h * 0.34 + 168);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = 'bold 17px monospace';
    ctx.fillText('Press R or CLICK to play again', w / 2, h * 0.34 + 210);
    ctx.restore();
  }

  _drawVictory(game, w, h) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(3,10,8,0.78)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.shadowColor = PALETTE.lime;
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#a6ff3f';
    ctx.font = 'bold 52px monospace';
    ctx.fillText('NOVA CLEARED!', w / 2, h * 0.34);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 13px monospace';
    ctx.fillText('FINAL SCORE', w / 2, h * 0.34 + 52);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 44px monospace';
    ctx.fillText(String(game.score).padStart(6, '0'), w / 2, h * 0.34 + 96);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`All ${game.wavesTotal} waves cleared — ${game.bricksBroken} bricks smashed`, w / 2, h * 0.34 + 134);
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = 'bold 17px monospace';
    ctx.fillText('Press R or CLICK to play again', w / 2, h * 0.34 + 176);
    ctx.restore();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawHeart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.6, y - s, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.6, y - s, x + s * 1.3, y, x, y + s * 0.9);
  ctx.closePath();
  ctx.fill();
}

// NOVA BREAKER — main: boot the canvas, run the frame loop, and expose a small
// debug handle (window.__nova) that play-tests use to stage states and read the
// score. `?scene=title|play|over|win` opens the game already in that scene, so
// screenshots are real renders of the game's own code, not mock-ups.

import { Game } from './game.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { PowerUp } from './entities.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const input = new Input(canvas);
const renderer = new Renderer(canvas);
// Size the canvas before the game is built, so the first wave is laid out
// at the real viewport size instead of the canvas default 300x150.
renderer.resize(window.innerWidth, window.innerHeight);
const game = new Game(canvas, input);

function fitCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.resize(w, h);
  game.resize(w, h);
}
window.addEventListener('resize', fitCanvas);

let last = performance.now();
let announced = '';

function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt, now);
  renderer.draw(game, now);
  const line = `Score ${game.score}, lives ${game.lives}, wave ${game.wave} of ${game.wavesTotal}, ${game.state}`;
  if (line !== announced) {
    announced = line;
    status.textContent = line;
  }
  requestAnimationFrame(frame);
}

// Staging for screenshots and play-tests: every scene is the real game, entered
// through its own public transitions, with a staged score where one is shown.
function stageScene(scene) {
  if (scene === 'play') {
    game.startRun();
    const stuck = game.balls.find((b) => b.stuck);
    if (stuck) stuck.launch();
  } else if (scene === 'over') {
    game.score = 1250;
    game.wave = 3;
    game.bricksBroken = 47;
    game.stageEnd(false);
  } else if (scene === 'win') {
    game.score = 8450;
    game.bricksBroken = 312;
    game.stageEnd(true);
  }
}

const params = new URLSearchParams(window.location.search);
stageScene(params.get('scene') || 'title');

window.__nova = {
  game,
  state() {
    return {
      state: game.state,
      score: game.score,
      lives: game.lives,
      wave: game.wave,
      bricksLeft: game.bricks.filter((b) => b.alive && b.breakable).length,
      bricksTotal: game.bricks.filter((b) => b.breakable).length,
      balls: game.balls.length,
      combo: game.combo,
    };
  },
  start() {
    game.startRun();
    const stuck = game.balls.find((b) => b.stuck);
    if (stuck) stuck.launch();
  },
  launch() {
    const stuck = game.balls.find((b) => b.stuck);
    if (stuck) stuck.launch();
  },
  movePaddle(x) {
    game.paddle.moveTo(x, game.field.left, game.viewW - game.field.right);
  },
  setLives(n) {
    game.lives = n;
  },
  breakBricks(n) {
    let done = 0;
    for (const b of game.bricks) {
      if (done >= n) break;
      if (b.alive && b.breakable) {
        b.hitsLeft = 0;
        done += 1;
      }
    }
    game.bricksBroken += done;
    game.score += done * 50;
  },
  dropPowerUp(kind) {
    game.powerUps.push(new PowerUp(game.viewW / 2, 200, kind));
  },
};

requestAnimationFrame(frame);

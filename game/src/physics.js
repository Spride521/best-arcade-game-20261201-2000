// NOVA BREAKER — physics: circle-vs-rectangle collision and the side of impact.
// The ball is a circle; bricks and the paddle are rectangles. The impact side is
// decided by the smallest penetration axis, so corner hits bounce believably.

/** Circle (ball) against an axis-aligned rectangle. Returns 'x' | 'y' | null. */
export function circleRectSide(ball, rect) {
  const cx = Math.max(rect.x, Math.min(ball.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(ball.y, rect.y + rect.h));
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const distSq = dx * dx + dy * dy;
  if (distSq > ball.r * ball.r) return null;
  if (distSq === 0) return 'y';
  const overlapX = ball.r - Math.abs(dx);
  const overlapY = ball.r - Math.abs(dy);
  return overlapX < overlapY ? 'x' : 'y';
}

/** Point inside a rectangle (used for lasers and power-up catches). */
export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** Circle against the paddle's top edge only (a ball below the paddle never bounces). */
export function ballHitsPaddleTop(ball, paddle) {
  if (ball.vy <= 0) return false;
  const bottom = ball.y + ball.r;
  if (bottom < paddle.top || ball.y - ball.r > paddle.top + paddle.height) return false;
  return ball.x >= paddle.left - ball.r && ball.x <= paddle.right + ball.r;
}

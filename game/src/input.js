// NOVA BREAKER — Input: keyboard (arrows / A D, Space, P, R, M), mouse and touch.
// The paddle answers in the same frame: mouse X maps straight to the paddle,
// arrow keys give a fixed fast speed, and every press is also an audio unlock.
// Keyboard and pointer steering are independent: holding a key wins over the
// mouse, and releasing one key never cancels the other direction.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set(); // e.code values of held movement keys
    this.mouseX = null;
    this.mouseActive = false;
    this.pressed = new Set();
    this.onPress = null; // (code) => void, set by the game
    this.onClick = null; // (x, y) => void, set by the game
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'KeyA', 'ArrowRight', 'KeyD'].includes(e.code)) this.keys.add(e.code);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (this.onPress) this.onPress(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      // Each physical key is tracked on its own: releasing KeyA never cancels
      // an ArrowLeft that is still held, and vice versa.
      this.keys.delete(e.code);
      this.pressed.delete(e.code);
    });
    // Pointer events cover mouse and touch with one path; a pointer down also
    // aims the paddle, so a click without prior movement steers from the click.
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseActive = true;
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseActive = true;
      if (this.onClick) this.onClick(e.clientX - rect.left, e.clientY - rect.top);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pressed.clear();
    });
  }

  get left() { return this.keys.has('ArrowLeft') || this.keys.has('KeyA'); }
  get right() { return this.keys.has('ArrowRight') || this.keys.has('KeyD'); }

  /** -1, 0 or +1 from the arrow keys. Mouse steering is handled separately. */
  steer() {
    return (this.right ? 1 : 0) - (this.left ? 1 : 0);
  }

  consume(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }
}

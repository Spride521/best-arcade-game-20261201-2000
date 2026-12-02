// NOVA BREAKER — Input: keyboard (arrows / A D, Space, P, R, M) and mouse.
// The paddle answers in the same frame: mouse X maps straight to the paddle,
// arrow keys give a fixed fast speed, and every press is also an audio unlock.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.left = false;
    this.right = false;
    this.mouseX = null;
    this.mouseActive = false;
    this.pressed = new Set();
    this.onPress = null; // (code) => void, set by the game
    this.onClick = null; // (x, y) => void, set by the game
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.right = true;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.pressed.add(e.code);
        if (this.onPress) this.onPress(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.right = false;
      this.pressed.delete(e.code);
    });
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = e.clientX - rect.left;
      this.mouseActive = true;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (this.onClick) this.onClick(e.clientX - rect.left, e.clientY - rect.top);
    });
    window.addEventListener('blur', () => {
      this.left = false;
      this.right = false;
      this.pressed.clear();
    });
  }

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

/**
 * InputManager — tracks held keys and "just pressed" events.
 * Call flush() at the end of each game frame to clear justPressed state.
 */
export class InputManager {
  constructor() {
    this._held        = new Set(); // keys currently held
    this._justPressed = new Set(); // keys pressed this frame (cleared by flush)
    this._justReleased = new Set(); // keys released this frame

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp   = this._onKeyUp.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup',   this._onKeyUp);
  }

  _onKeyDown(e) {
    // Only prevent browser scroll/navigation defaults; do NOT preventDefault on letter
    // keys when the focus is inside an input element (would block typing the player name).
    const inInput = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (!inInput && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    // Prevent Enter from submitting forms (but keep it trackable)
    if (e.code === 'Enter' && inInput) {
      e.preventDefault(); // stop form submit; we handle it via justPressed
    }
    if (!this._held.has(e.code)) {
      this._justPressed.add(e.code);
    }
    this._held.add(e.code);
  }

  _onKeyUp(e) {
    this._held.delete(e.code);
    this._justPressed.delete(e.code);
    this._justReleased.add(e.code);
  }

  /** Is this key currently held down? */
  isHeld(code) {
    return this._held.has(code);
  }

  /** Was this key pressed for the first time this frame? */
  justPressed(code) {
    return this._justPressed.has(code);
  }

  /** Was this key released this frame? */
  justReleased(code) {
    return this._justReleased.has(code);
  }

  /** Call at end of each game frame to reset per-frame state. */
  flush() {
    this._justPressed.clear();
    this._justReleased.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup',   this._onKeyUp);
  }
}

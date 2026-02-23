/**
 * SpriteLoader — preloads SVG images and provides named sprite lookup.
 *
 * Sprites are loaded as <img> elements from SVG files, which can then be
 * drawn on canvas via ctx.drawImage().
 */
export class SpriteLoader {
  constructor() {
    /** @type {Map<string, HTMLImageElement>} */
    this.sprites = new Map();
    this._loaded = false;
  }

  /**
   * Load all game sprites. Returns a promise that resolves when all are ready.
   */
  async loadAll() {
    const manifest = [
      // Player run cycle (4 frames)
      { name: 'player-run1',  src: 'assets/player-run1.svg' },
      { name: 'player-run2',  src: 'assets/player-run2.svg' },
      { name: 'player-run3',  src: 'assets/player-run3.svg' },
      { name: 'player-run4',  src: 'assets/player-run4.svg' },
      // Player special poses
      { name: 'player-jump',  src: 'assets/player-jump.svg' },
      { name: 'player-fall',  src: 'assets/player-fall.svg' },
      { name: 'player-slide', src: 'assets/player-slide.svg' },
      // Guard run cycle (4 frames)
      { name: 'guard-run1',   src: 'assets/guard-run1.svg' },
      { name: 'guard-run2',   src: 'assets/guard-run2.svg' },
      { name: 'guard-run3',   src: 'assets/guard-run3.svg' },
      { name: 'guard-run4',   src: 'assets/guard-run4.svg' },
    ];

    const promises = manifest.map(({ name, src }) => this._loadImage(name, src));
    await Promise.all(promises);
    this._loaded = true;
  }

  /**
   * Get a sprite by name, or null if not found.
   * @param {string} name
   * @returns {HTMLImageElement|null}
   */
  get(name) {
    return this.sprites.get(name) || null;
  }

  /**
   * Get a player run frame (1-indexed, wraps).
   * @param {number} frame  0-based animation frame
   */
  getPlayerRun(frame) {
    return this.get(`player-run${(frame % 4) + 1}`);
  }

  /**
   * Get a guard run frame (1-indexed, wraps).
   * @param {number} frame  0-based animation frame
   */
  getGuardRun(frame) {
    return this.get(`guard-run${(frame % 4) + 1}`);
  }

  get isLoaded() {
    return this._loaded;
  }

  /** Load a single image and store it. */
  _loadImage(name, src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.sprites.set(name, img);
        resolve();
      };
      img.onerror = () => {
        console.warn(`SpriteLoader: failed to load "${src}", falling back`);
        // Still resolve — the game can fall back to procedural rendering
        resolve();
      };
      img.src = src;
    });
  }
}

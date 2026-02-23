import { World }        from './World.js';
import { Player }       from './Player.js';
import { Guard }        from './Guard.js';
import { Physics }      from './Physics.js';
import { SpeedManager } from './SpeedManager.js';
import { Camera }       from './Camera.js';
import { Renderer }     from './Renderer.js';
import { ScoreManager } from './ScoreManager.js';
import { SpriteLoader } from './SpriteLoader.js';

/**
 * Game states:
 *   START_SCREEN → PLAYING → GAME_OVER → START_SCREEN
 */
export class Game {
  constructor(canvas, input, ui) {
    this.canvas = canvas;
    this.input  = input;
    this.ui     = ui; // { nameInput, startOverlay, gameoverOverlay, gameoverReason, gameoverScore, lastScore }

    this.spriteLoader = new SpriteLoader();
    this.renderer     = new Renderer(canvas, this.spriteLoader);
    this.world        = new World();
    this.player       = new Player();
    this.guard        = new Guard();
    this.physics      = new Physics();
    this.speedManager = new SpeedManager();
    this.camera       = new Camera();
    this.scoreManager = new ScoreManager();

    this.state      = 'START_SCREEN';
    this.playerName = 'Runner';
    this.lastScore  = 0;
    this.gameOverReason = '';

    this._rafId    = null;
    this._lastTime = null;

    this._loop = this._loop.bind(this);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  async start() {
    // Load SVG sprites (non-blocking — game falls back to procedural if they fail)
    await this.spriteLoader.loadAll();
    this._showStartScreen();
    this._rafId = requestAnimationFrame(this._loop);
  }

  destroy() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._rafId = null;
  }

  // ── Game loop ──────────────────────────────────────────────────────────────

  _loop(timestamp) {
    this._rafId = requestAnimationFrame(this._loop);

    if (this._lastTime === null) {
      this._lastTime = timestamp;
      return;
    }

    const dt = Math.min((timestamp - this._lastTime) / 1000, 0.05); // cap at 50ms
    this._lastTime = timestamp;

    switch (this.state) {
      case 'START_SCREEN': this._updateStartScreen(); break;
      case 'PLAYING':      this._updatePlaying(dt);   break;
      case 'GAME_OVER':    this._updateGameOver();     break;
    }

    this.input.flush();
  }

  // ── START_SCREEN ───────────────────────────────────────────────────────────

  _updateStartScreen() {
    // Just wait for Enter key
    if (this.input.justPressed('Enter')) {
      this.playerName = (this.ui.nameInput.value.trim() || 'Runner').substring(0, 16);
      this._startGame();
    }
  }

  _showStartScreen() {
    this.state = 'START_SCREEN';
    this.ui.startOverlay.style.display  = 'flex';
    this.ui.gameoverOverlay.style.display = 'none';
    this.ui.nameInput.focus();

    if (this.lastScore > 0) {
      this.ui.lastScore.style.display = 'block';
      this.ui.lastScore.textContent   = `Last score: ${this.lastScore} pts`;
    }

    // Draw idle background
    this._drawIdleBackground();
  }

  _drawIdleBackground() {
    // Draw a static starting frame so the canvas isn't blank behind the overlay
    const ctx = this.renderer.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0,   '#0a0a2a');
    grad.addColorStop(1,   '#1a1020');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);
  }

  // ── PLAYING ────────────────────────────────────────────────────────────────

  _startGame() {
    this.world.reset();
    this.player.reset();
    this.guard.reset();
    this.speedManager.reset();
    this.camera.follow(this.player.worldX);
    this.scoreManager.reset();

    this.state = 'PLAYING';
    this.ui.startOverlay.style.display    = 'none';
    this.ui.gameoverOverlay.style.display = 'none';
    this._lastTime = null; // reset timer to avoid huge first dt
  }

  _updatePlaying(dt) {
    const input = this.input;
    const player = this.player;
    const speed  = this.speedManager;

    // ── Input → SpeedManager ────────────────────────────────────────────────
    speed.update(dt, {
      sprintHeld:       input.isHeld('KeyD'),
      speedwalkHeld:    input.isHeld('KeyA'),
      sprintJustPressed: input.justPressed('KeyD'),
    });

    // ── Player input (jump / slide) ──────────────────────────────────────────
    player.handleInput(input, speed);

    // ── Horizontal movement ──────────────────────────────────────────────────
    player.worldX += speed.getPlayerSpeed() * dt;

    // ── Physics (gravity, collision) ─────────────────────────────────────────
    const { playerFell, hitObstacle } = this.physics.update(player, this.world, dt);

    // ── World generation ──────────────────────────────────────────────────────
    this.world.update(player.worldX);

    // ── Camera ───────────────────────────────────────────────────────────────
    this.camera.follow(player.worldX);

    // ── Guard ─────────────────────────────────────────────────────────────────
    this.guard.update(dt, speed);

    // ── Score ─────────────────────────────────────────────────────────────────
    this.scoreManager.update(dt);

    // ── Animation ─────────────────────────────────────────────────────────────
    player.updateAnimation(dt, speed.getPlayerSpeed());

    // ── Game over checks ──────────────────────────────────────────────────────
    if (playerFell) {
      this._triggerGameOver('Fell into the void!');
      return;
    }
    if (hitObstacle) {
      this._triggerGameOver('Hit an obstacle!');
      return;
    }
    if (this.guard.caughtPlayer) {
      this._triggerGameOver('Caught by the guard!');
      return;
    }

    // ── Render ────────────────────────────────────────────────────────────────
    this.renderer.drawGame(
      this.world, player, this.guard, this.camera,
      speed, this.scoreManager, this.playerName
    );
  }

  // ── GAME_OVER ──────────────────────────────────────────────────────────────

  _triggerGameOver(reason) {
    this.state = 'GAME_OVER';
    this.lastScore = this.scoreManager.getScore();
    this.gameOverReason = reason;

    this.renderer.drawGameOver(reason, this.lastScore);

    this.ui.gameoverOverlay.style.display = 'flex';
    this.ui.gameoverReason.textContent    = reason;
    this.ui.gameoverScore.textContent     = `Score: ${this.lastScore} pts`;
  }

  _updateGameOver() {
    if (this.input.justPressed('Enter')) {
      this._showStartScreen();
    }
  }
}

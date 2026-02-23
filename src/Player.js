import {
  JUMP_VELOCITY, PLAYER_HEIGHT, PLAYER_SLIDE_HEIGHT, PLAYER_WIDTH,
  PLAYER_FALL_DEATH_Y, RUN_FRAME_BASE_TIME, BASE_SPEED,
} from './constants.js';

/**
 * Player states:
 *   RUNNING   — on ground, moving forward
 *   JUMPING   — ascending after W press
 *   FALLING   — descending (auto-transition at apex)
 *   SLIDING   — low crouch (S held)
 *   FELL      — fell into a gap (terminal)
 */
export class Player {
  constructor() {
    this.reset();
  }

  reset() {
    this.worldX  = 2.0;   // start 2m into first building
    this.worldY  = 0.0;   // on ground
    this.velY    = 0.0;
    this.state   = 'RUNNING';

    // Animation
    this._animTimer  = 0;
    this.animFrame   = 0;
  }

  get height() {
    return this.state === 'SLIDING' ? PLAYER_SLIDE_HEIGHT : PLAYER_HEIGHT;
  }

  get width() {
    return PLAYER_WIDTH;
  }

  /** AABB in world coordinates. Y is bottom of player (feet). */
  get aabb() {
    return {
      left:   this.worldX,
      right:  this.worldX + PLAYER_WIDTH,
      bottom: this.worldY,
      top:    this.worldY + this.height,
    };
  }

  isOnGround() {
    return this.state === 'RUNNING' || this.state === 'SLIDING';
  }

  /**
   * Process input and update player state (not physics — see Physics.js).
   * Physics integration happens separately; this just handles state transitions.
   */
  handleInput(input, speedManager) {
    const onGround = this.isOnGround();

    // Jump — W key, only from ground, not while sprinting
    if (input.justPressed('KeyW') && onGround && !speedManager.sprintActive) {
      this.velY  = JUMP_VELOCITY;
      this.worldY = 0.001; // lift off ground slightly to avoid re-landing logic
      this.state = 'JUMPING';
      return;
    }

    // Slide — S held, only from ground, not while sprinting, not while jumping
    if (onGround) {
      if (input.isHeld('KeyS') && !speedManager.sprintActive) {
        this.state = 'SLIDING';
      } else if (this.state === 'SLIDING') {
        // S released
        this.state = 'RUNNING';
      }
    }
  }

  /** Advance run animation. Called each frame. */
  updateAnimation(dt, playerSpeed) {
    if (this.state !== 'RUNNING') return;
    const frameTime = RUN_FRAME_BASE_TIME / (playerSpeed / BASE_SPEED);
    this._animTimer += dt;
    if (this._animTimer >= frameTime) {
      this._animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 4;
    }
  }

  /** Called by Physics when player lands. */
  land() {
    this.worldY = 0;
    this.velY   = 0;
    this.state  = 'RUNNING';
  }

  /** Called by Physics when player is in mid-air (not JUMPING). */
  setFalling() {
    if (this.state === 'JUMPING' && this.velY < 0) {
      this.state = 'FALLING';
    }
  }

  fell() {
    this.state = 'FELL';
  }
}

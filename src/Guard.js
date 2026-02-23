import {
  GUARD_DEFAULT_DISTANCE, GUARD_CATCH_DISTANCE,
  GUARD_SPEEDWALK_CLOSE_RATE, GUARD_SPRINT_CLOSE_RATE,
  GUARD_MAX_DISTANCE, SPEEDWALK_RECOVERY_TIME,
} from './constants.js';

/**
 * Guard — AI entity that chases the player.
 * Tracks `distanceBehind` in world-meters.
 * Guard worldX = player.worldX - distanceBehind
 */
export class Guard {
  constructor() {
    this.reset();
  }

  reset() {
    this.distanceBehind = GUARD_DEFAULT_DISTANCE;
    this.caughtPlayer   = false;

    // Animation
    this.animFrame  = 0;
    this._animTimer = 0;
  }

  get worldX() {
    // Computed in context of player — caller must supply player.worldX
    return null; // use getWorldX(playerWorldX)
  }

  getWorldX(playerWorldX) {
    return playerWorldX - this.distanceBehind;
  }

  /**
   * Update guard distance based on speed delta and modifiers.
   * @param {number} dt
   * @param {SpeedManager} speed
   */
  update(dt, speed) {
    // closingRate = how fast the guard gains on the player (positive = getting closer)
    let closingRate = speed.getGuardSpeed() - speed.getPlayerSpeed();

    // Speedwalk: guard gains extra speed while player slows
    if (speed.speedwalkActive) {
      closingRate += GUARD_SPEEDWALK_CLOSE_RATE;
    }

    // Speedwalk recovery: guard still closing for a bit after A released
    if (speed.speedwalkReleased && speed.speedwalkRecoveryTimer > 0) {
      const f = speed.speedwalkRecoveryTimer / SPEEDWALK_RECOVERY_TIME; // 1→0
      closingRate += GUARD_SPEEDWALK_CLOSE_RATE * f;
    }

    // Sprint trip: guard closes in hard
    if (speed.sprintTripped && speed.sprintTripTimer > 0) {
      closingRate += GUARD_SPRINT_CLOSE_RATE;
    }

    this.distanceBehind -= closingRate * dt;

    // Rubber-band cap — guard can't fall too far behind
    if (this.distanceBehind > GUARD_MAX_DISTANCE) {
      this.distanceBehind = GUARD_MAX_DISTANCE;
    }

    // Catch detection
    this.caughtPlayer = this.distanceBehind <= GUARD_CATCH_DISTANCE;

    // Animate guard run
    this._animTimer += dt;
    const frameTime = 0.12 / Math.max(0.5, speed.getGuardSpeed() / 5);
    if (this._animTimer >= frameTime) {
      this._animTimer = 0;
      this.animFrame = (this.animFrame + 1) % 4;
    }
  }

  /** 0=far, 1=caught */
  get threatFraction() {
    return Math.min(1, Math.max(0, 1 - (this.distanceBehind - GUARD_CATCH_DISTANCE) / (GUARD_MAX_DISTANCE - GUARD_CATCH_DISTANCE)));
  }
}

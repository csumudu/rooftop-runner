import {
  BASE_SPEED, SPEED_SCALE_RATE,
  SPRINT_MULTIPLIER, SPRINT_MAX_DURATION, SPRINT_COOLDOWN, SPRINT_TRIP_PROBABILITY, SPRINT_TRIP_DURATION,
  SPEEDWALK_MULTIPLIER, SPEEDWALK_RECOVERY_TIME,
} from './constants.js';

/**
 * SpeedManager — handles base speed exponential scaling, sprint, and speedwalk.
 */
export class SpeedManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.baseSpeed = BASE_SPEED;

    // Sprint state
    this.sprintActive   = false;
    this.sprintTimer    = 0;   // seconds remaining in sprint
    this.sprintCooldown = 0;   // seconds remaining in cooldown
    this.sprintTripped  = false;
    this.sprintTripTimer = 0;

    // Speedwalk state
    this.speedwalkActive  = false;
    this.speedwalkReleased = false;
    this.speedwalkRecoveryTimer = 0;
  }

  /** Called each frame. input = { sprintHeld, speedwalkHeld, sprintJustPressed } */
  update(dt, input) {
    // ── Exponential base speed growth ────────────────────────────────────────
    this.baseSpeed *= Math.pow(1 + SPEED_SCALE_RATE, dt);

    // ── Sprint ────────────────────────────────────────────────────────────────
    if (this.sprintCooldown > 0) {
      this.sprintCooldown -= dt;
      if (this.sprintCooldown < 0) this.sprintCooldown = 0;
    }

    if (this.sprintActive) {
      this.sprintTimer -= dt;
      if (this.sprintTimer <= 0) {
        this.sprintTimer = 0;
        this.sprintActive = false;
        this.sprintCooldown = SPRINT_COOLDOWN;
        this.sprintTripped = false;
      }
    }

    // Activate sprint on D press (not while speedwalking, not while on cooldown)
    if (input.sprintJustPressed && !this.sprintActive && this.sprintCooldown <= 0 && !this.speedwalkActive) {
      this.sprintActive = true;
      this.sprintTimer  = SPRINT_MAX_DURATION;
      this.sprintTripped = Math.random() < SPRINT_TRIP_PROBABILITY;
      this.sprintTripTimer = this.sprintTripped ? SPRINT_TRIP_DURATION : 0;
    }

    // If player releases D, end sprint early
    if (!input.sprintHeld && this.sprintActive) {
      this.sprintActive = false;
      this.sprintCooldown = SPRINT_COOLDOWN;
      // Keep trip timer if it was active
      if (!this.sprintTripped || this.sprintTripTimer <= 0) {
        this.sprintTripped = false;
      }
    }

    // Trip timer counts down independently
    if (this.sprintTripped && this.sprintTripTimer > 0) {
      this.sprintTripTimer -= dt;
      if (this.sprintTripTimer <= 0) {
        this.sprintTripTimer = 0;
        this.sprintTripped = false;
      }
    }

    // ── Speedwalk ─────────────────────────────────────────────────────────────
    // Speedwalk is mutually exclusive with sprint
    if (input.speedwalkHeld && !this.sprintActive) {
      this.speedwalkActive   = true;
      this.speedwalkReleased = false;
      this.speedwalkRecoveryTimer = 0;
    } else if (!input.speedwalkHeld && this.speedwalkActive) {
      // Just released
      this.speedwalkActive   = false;
      this.speedwalkReleased = true;
      this.speedwalkRecoveryTimer = SPEEDWALK_RECOVERY_TIME;
    }

    if (this.speedwalkReleased && this.speedwalkRecoveryTimer > 0) {
      this.speedwalkRecoveryTimer -= dt;
      if (this.speedwalkRecoveryTimer <= 0) {
        this.speedwalkRecoveryTimer = 0;
        this.speedwalkReleased = false;
      }
    }
  }

  getPlayerSpeed() {
    if (this.sprintActive)    return this.baseSpeed * SPRINT_MULTIPLIER;
    if (this.speedwalkActive) return this.baseSpeed * SPEEDWALK_MULTIPLIER;
    return this.baseSpeed;
  }

  getGuardSpeed() {
    return this.baseSpeed;
  }

  /** 0–1 fraction of sprint bar remaining */
  sprintBarFraction() {
    if (this.sprintActive)   return this.sprintTimer / SPRINT_MAX_DURATION;
    if (this.sprintCooldown > 0) return 0;
    return 1; // ready
  }

  sprintCooldownFraction() {
    return this.sprintCooldown > 0 ? this.sprintCooldown / SPRINT_COOLDOWN : 0;
  }
}

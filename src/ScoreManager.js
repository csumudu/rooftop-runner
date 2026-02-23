/**
 * ScoreManager — time-based score (1 point per second of survival).
 */
export class ScoreManager {
  constructor() {
    this.score = 0;
    this._elapsed = 0;
  }

  reset() {
    this.score = 0;
    this._elapsed = 0;
  }

  update(dt) {
    this._elapsed += dt;
    this.score = Math.floor(this._elapsed);
  }

  getScore() {
    return this.score;
  }
}

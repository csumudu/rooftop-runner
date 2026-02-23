import { PIXELS_PER_METER, CAMERA_PLAYER_SCREEN_X, GROUND_SCREEN_Y } from './constants.js';

/**
 * Camera — tracks the world-X position the camera is centered on,
 * and provides world→screen coordinate helpers.
 *
 * The player is always drawn at CAMERA_PLAYER_SCREEN_X.
 * worldX=0 at game start is the left edge of the first building.
 */
export class Camera {
  constructor() {
    this.worldX = 0; // world-X at the player's fixed screen position
  }

  /** Follow the player: camera.worldX = player.worldX */
  follow(playerWorldX) {
    this.worldX = playerWorldX;
  }

  /**
   * Convert a world-X coordinate (meters) to screen-X (pixels).
   * screenX = (worldX - camera.worldX) * PPM + CAMERA_PLAYER_SCREEN_X
   */
  worldToScreenX(worldX) {
    return (worldX - this.worldX) * PIXELS_PER_METER + CAMERA_PLAYER_SCREEN_X;
  }

  /**
   * Convert a world-Y coordinate (meters, Y-up) to screen-Y (pixels, Y-down).
   * worldY=0 is the rooftop surface; worldY>0 is above it.
   * screenY = GROUND_SCREEN_Y - worldY * PPM
   */
  worldToScreenY(worldY) {
    return GROUND_SCREEN_Y - worldY * PIXELS_PER_METER;
  }

  /**
   * World-X of the left edge of the visible screen.
   */
  get leftEdgeWorldX() {
    return this.worldX - CAMERA_PLAYER_SCREEN_X / PIXELS_PER_METER;
  }

  /**
   * World-X of the right edge of the visible screen.
   */
  get rightEdgeWorldX() {
    return this.leftEdgeWorldX + 1280 / PIXELS_PER_METER;
  }
}

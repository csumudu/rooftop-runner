import { GRAVITY, PLAYER_FALL_DEATH_Y, SLIDE_CLEARANCE_HEIGHT, PLAYER_WIDTH } from './constants.js';

/**
 * Physics — integrates player vertical position, applies gravity,
 * handles ground collision, gap fall-through, and obstacle AABB collision.
 *
 * Returns an object: { playerFell, hitObstacle }
 */
export class Physics {
  constructor() {}

  /**
   * @param {Player} player
   * @param {World}  world
   * @param {number} dt
   * @returns {{ playerFell: boolean, hitObstacle: boolean }}
   */
  update(player, world, dt) {
    let playerFell    = false;
    let hitObstacle   = false;

    // Advance horizontal position (world scrolls, but player.worldX advances at player speed)
    // Note: horizontal movement is applied by Game.js using SpeedManager, not here.

    // ── Vertical physics ─────────────────────────────────────────────────────
    if (player.state === 'JUMPING' || player.state === 'FALLING') {
      // Integrate velocity
      player.velY  -= GRAVITY * dt;
      player.worldY += player.velY * dt;

      // Transition jumping → falling at apex
      player.setFalling();

      // Check if we've fallen too far
      if (player.worldY < PLAYER_FALL_DEATH_Y) {
        player.fell();
        playerFell = true;
        return { playerFell, hitObstacle };
      }
    }

    // ── Ground / gap collision ───────────────────────────────────────────────
    // Check what's under the player's feet (center bottom of AABB)
    const footX   = player.worldX + PLAYER_WIDTH / 2;
    const segment = world.getSegmentAt(footX);

    if (player.state === 'JUMPING' || player.state === 'FALLING') {
      if (player.worldY <= 0) {
        if (!segment || segment.type === 'GAP') {
          // Fell into gap
          player.fell();
          playerFell = true;
          return { playerFell, hitObstacle };
        } else {
          // Landed on building
          player.land();
        }
      }
    } else {
      // Player is on ground — check if they ran off the edge into a gap
      if (!segment || segment.type === 'GAP') {
        // Start falling
        player.state = 'FALLING';
        player.velY  = 0;
      }
    }

    // ── Obstacle AABB collision ──────────────────────────────────────────────
    if (player.state !== 'FELL') {
      const obstacles = world.getObstaclesNear(player.worldX + PLAYER_WIDTH / 2, 2.0);
      for (const obs of obstacles) {
        // Player AABB
        const pLeft   = player.worldX;
        const pRight  = player.worldX + PLAYER_WIDTH;
        const pBottom = player.worldY;
        const pTop    = player.worldY + player.height;

        // Obstacle AABB (worldY=0 base)
        const oLeft   = obs.worldX;
        const oRight  = obs.worldX + obs.width;
        const oBottom = 0;
        const oTop    = obs.height;

        const overlapX = pRight > oLeft && pLeft < oRight;
        const overlapY = pTop > oBottom && pBottom < oTop;

        if (overlapX && overlapY) {
          // Check if slide clears it
          if (player.state === 'SLIDING' && obs.height <= SLIDE_CLEARANCE_HEIGHT) {
            continue; // slid under, no collision
          }
          hitObstacle = true;
          break;
        }
      }
    }

    return { playerFell, hitObstacle };
  }
}

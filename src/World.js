import {
  BUILDING_MIN_WIDTH, BUILDING_MAX_WIDTH,
  GAP_NORMAL_WIDTH, GAP_WIDE_MULTIPLIER, GAP_WIDE_PROBABILITY,
  VISIBLE_WORLD_AHEAD, SEGMENT_GC_BEHIND,
  OBSTACLE_TYPES, OBSTACLE_EDGE_MARGIN,
} from './constants.js';

/**
 * World — procedural segment generator.
 *
 * Segment shape:
 *   { type: 'BUILDING'|'GAP', startX, width, endX, obstacles: [...] }
 *
 * Obstacle shape:
 *   { type: 'box'|'pipe'|'table', worldX, width, height }
 *
 * Gap shape also has:
 *   { ..., requiresSprint: boolean }
 */
export class World {
  constructor() {
    this.segments = [];
    this._lastGeneratedX = 0;
    this._rng = Math.random; // can override for determinism in tests
  }

  reset() {
    this.segments = [];
    this._lastGeneratedX = 0;
    // Always start with a guaranteed safe building so player spawns on solid ground
    this._generateBuilding(15.0, true); // wide starting building, no obstacles
  }

  // ── Generation ─────────────────────────────────────────────────────────────

  /** Ensure world is generated ahead of playerWorldX. */
  update(playerWorldX) {
    while (this._lastGeneratedX < playerWorldX + VISIBLE_WORLD_AHEAD) {
      this._generateNextSegmentPair();
    }
    this._garbageCollect(playerWorldX);
  }

  _generateNextSegmentPair() {
    const buildingWidth = BUILDING_MIN_WIDTH + this._rng() * (BUILDING_MAX_WIDTH - BUILDING_MIN_WIDTH);
    this._generateBuilding(buildingWidth);

    // Gap after building
    const isWide = this._rng() < GAP_WIDE_PROBABILITY;
    const gapWidth = isWide
      ? GAP_NORMAL_WIDTH * GAP_WIDE_MULTIPLIER
      : GAP_NORMAL_WIDTH;
    this._generateGap(gapWidth, isWide);
  }

  _generateBuilding(width, skipObstacles = false) {
    const startX = this._lastGeneratedX;
    const endX   = startX + width;

    const obstacles = [];
    if (!skipObstacles && width > OBSTACLE_EDGE_MARGIN * 2 + 2) {
      // Place 0–2 obstacles
      const count = Math.floor(this._rng() * 3); // 0, 1, or 2
      const used = []; // track obstacle X ranges to avoid overlap

      for (let i = 0; i < count; i++) {
        const typeDef = OBSTACLE_TYPES[Math.floor(this._rng() * OBSTACLE_TYPES.length)];
        const minOX = startX + OBSTACLE_EDGE_MARGIN;
        const maxOX = endX - OBSTACLE_EDGE_MARGIN - typeDef.width;

        if (maxOX < minOX) continue;

        // Try a few positions
        let placed = false;
        for (let attempt = 0; attempt < 10; attempt++) {
          const ox = minOX + this._rng() * (maxOX - minOX);
          // Check separation from existing obstacles (min 2m gap)
          const overlap = used.some(u =>
            ox < u.endX + 2.0 && ox + typeDef.width > u.startX - 2.0
          );
          if (!overlap) {
            obstacles.push({ type: typeDef.id, worldX: ox, width: typeDef.width, height: typeDef.height });
            used.push({ startX: ox, endX: ox + typeDef.width });
            placed = true;
            break;
          }
        }
      }
    }

    const seg = { type: 'BUILDING', startX, width, endX, obstacles };
    this.segments.push(seg);
    this._lastGeneratedX = endX;
    return seg;
  }

  _generateGap(width, requiresSprint = false) {
    const startX = this._lastGeneratedX;
    const endX   = startX + width;
    const seg = { type: 'GAP', startX, width, endX, obstacles: [], requiresSprint };
    this.segments.push(seg);
    this._lastGeneratedX = endX;
    return seg;
  }

  // ── Garbage collection ──────────────────────────────────────────────────────

  _garbageCollect(playerWorldX) {
    const cutoff = playerWorldX - SEGMENT_GC_BEHIND - 5; // camera left edge - 5m buffer
    this.segments = this.segments.filter(s => s.endX > cutoff);
  }

  // ── Queries ─────────────────────────────────────────────────────────────────

  /** Return the segment containing worldX, or null if between segments. */
  getSegmentAt(worldX) {
    for (const seg of this.segments) {
      if (worldX >= seg.startX && worldX < seg.endX) return seg;
    }
    return null;
  }

  /**
   * Return all obstacles within ±radius meters of worldX.
   * Searches across all building segments in range.
   */
  getObstaclesNear(worldX, radius) {
    const obstacles = [];
    for (const seg of this.segments) {
      if (seg.type !== 'BUILDING') continue;
      if (seg.endX < worldX - radius || seg.startX > worldX + radius) continue;
      for (const obs of seg.obstacles) {
        if (obs.worldX + obs.width >= worldX - radius && obs.worldX <= worldX + radius) {
          obstacles.push(obs);
        }
      }
    }
    return obstacles;
  }

  /**
   * Find the next gap that is ahead of worldX and has requiresSprint = true.
   * Returns the gap segment or null.
   */
  getNextSprintGap(worldX) {
    for (const seg of this.segments) {
      if (seg.type === 'GAP' && seg.requiresSprint && seg.startX > worldX) return seg;
    }
    return null;
  }
}

// ── Canvas ──────────────────────────────────────────────────────────────────
export const CANVAS_WIDTH  = 1280;
export const CANVAS_HEIGHT = 720;

// ── Coordinate system ────────────────────────────────────────────────────────
export const PIXELS_PER_METER      = 80;          // px per world-meter
export const GROUND_SCREEN_Y       = 540;         // rooftop surface in screen-Y
export const CAMERA_PLAYER_SCREEN_X = 320;        // player fixed screen-X

// ── Physics ──────────────────────────────────────────────────────────────────
export const GRAVITY             = 28.0;          // m/s²
export const JUMP_VELOCITY       = 10.5;          // m/s upward
export const PLAYER_WIDTH        = 0.5;           // m
export const PLAYER_HEIGHT       = 1.8;           // m standing
export const PLAYER_SLIDE_HEIGHT = 0.9;           // m sliding
export const PLAYER_FALL_DEATH_Y = -2.0;          // worldY below this → GAME_OVER

// ── Speed ────────────────────────────────────────────────────────────────────
export const BASE_SPEED          = 5.0;           // m/s at t=0
export const SPEED_SCALE_RATE    = 0.02;          // 2% per second exponential

// ── Sprint ───────────────────────────────────────────────────────────────────
export const SPRINT_MULTIPLIER        = 1.6;
export const SPRINT_MAX_DURATION      = 5.0;      // seconds
export const SPRINT_COOLDOWN          = 3.0;      // seconds
export const SPRINT_TRIP_PROBABILITY  = 0.20;
export const SPRINT_TRIP_DURATION     = 1.5;      // seconds trip lasts

// ── Speedwalk ─────────────────────────────────────────────────────────────────
export const SPEEDWALK_MULTIPLIER      = 0.5;
export const SPEEDWALK_RECOVERY_TIME   = 2.0;     // seconds guard keeps closing after release

// ── Guard ────────────────────────────────────────────────────────────────────
export const GUARD_DEFAULT_DISTANCE    = 5.0;     // meters behind player
export const GUARD_CATCH_DISTANCE      = 0.5;     // game over threshold (meters)
export const GUARD_SPEEDWALK_CLOSE_RATE = 1.5;    // extra m/s guard gains during speedwalk
export const GUARD_SPRINT_CLOSE_RATE   = 2.0;     // extra m/s guard gains during trip
export const GUARD_MAX_DISTANCE        = 20.0;    // rubber-band cap (meters)

// ── World generation ─────────────────────────────────────────────────────────
export const BUILDING_MIN_WIDTH      = 8.0;       // meters
export const BUILDING_MAX_WIDTH      = 20.0;
export const GAP_NORMAL_WIDTH        = 2.5;       // meters
export const GAP_WIDE_MULTIPLIER     = 1.5;
export const GAP_WIDE_PROBABILITY    = 0.20;
export const VISIBLE_WORLD_AHEAD     = 20.0;      // meters to generate ahead of player
export const SEGMENT_GC_BEHIND      = 5.0;        // meters behind camera to garbage collect

// ── Obstacles ────────────────────────────────────────────────────────────────
export const OBSTACLE_EDGE_MARGIN    = 3.0;       // min distance from building edge
export const OBSTACLE_TYPES = [
  { id: 'box',   width: 1.0, height: 1.2 },
  { id: 'pipe',  width: 0.8, height: 0.9 },
  { id: 'table', width: 1.5, height: 0.95 },
];
export const SLIDE_CLEARANCE_HEIGHT  = 1.2;       // obstacles at or below this are slideable

// ── Sprint warning ────────────────────────────────────────────────────────────
export const SPRINT_WARN_DISTANCE    = 5.0;       // meters before wide gap to show warning

// ── Animation ────────────────────────────────────────────────────────────────
export const RUN_FRAME_BASE_TIME     = 0.1;       // seconds per frame at BASE_SPEED
export const RUN_FRAMES = 4;

// ── Rooftop geometry ─────────────────────────────────────────────────────────
export const ROOFTOP_THICKNESS       = 0.25;      // meters (visual ledge)
export const BUILDING_VISUAL_DEPTH   = 200;       // px below rooftop, facade depth on screen

import {
  CANVAS_WIDTH, CANVAS_HEIGHT,
  PIXELS_PER_METER, GROUND_SCREEN_Y,
  PLAYER_HEIGHT, PLAYER_WIDTH,
  SPRINT_WARN_DISTANCE, BASE_SPEED,
} from './constants.js';

/**
 * Run animation: [frontLegAngle°, backLegAngle°] from vertical
 * Positive = leg forward, negative = leg back
 */
const RUN_LEG_FRAMES = [
  [30, -20],
  [10,  0],
  [-20, 30],
  [0,  10],
];

export class Renderer {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./SpriteLoader.js').SpriteLoader} spriteLoader
   */
  constructor(canvas, spriteLoader) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.sprites = spriteLoader;

    // Dust particle pool for running effects
    this._dustParticles = [];
    this._dustTimer = 0;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Main draw
  // ═══════════════════════════════════════════════════════════════════════════

  drawGame(world, player, guard, camera, speedManager, scoreManager, playerName) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    this._drawSky(ctx);
    this._drawCityBackground(ctx, camera);
    this._drawSegments(ctx, world, camera);
    this._drawObstacles(ctx, world, camera);
    this._drawGuard(ctx, guard, player, camera);
    this._drawPlayer(ctx, player, camera, speedManager);
    this._updateDustParticles(ctx, player, camera, speedManager);
    this._drawHUD(ctx, player, guard, speedManager, scoreManager, playerName, world);
  }

  drawGameOver() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Sky + Background
  // ═══════════════════════════════════════════════════════════════════════════

  _drawSky(ctx) {
    // Sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_SCREEN_Y);
    grad.addColorStop(0,   '#060618');
    grad.addColorStop(0.6, '#0e0e28');
    grad.addColorStop(1,   '#1a1030');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_SCREEN_Y);

    // Stars (deterministic pattern)
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 137.508) % 1280);
      const sy = ((i * 83.12)   % (GROUND_SCREEN_Y * 0.85));
      const r  = (i % 4 === 0) ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground void below rooftop
    ctx.fillStyle = '#03030a';
    ctx.fillRect(0, GROUND_SCREEN_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_SCREEN_Y);
  }

  _drawCityBackground(ctx, camera) {
    // Slow parallax: background moves at 25% of camera speed
    const parallax = 0.25;
    const shift    = (camera.worldX * PIXELS_PER_METER * parallax) % CANVAS_WIDTH;

    const bldgs = [
      { rx: 0,    w: 110, h: 210 },
      { rx: 120,  w:  85, h: 270 },
      { rx: 215,  w: 150, h: 185 },
      { rx: 375,  w: 100, h: 310 },
      { rx: 485,  w: 135, h: 230 },
      { rx: 630,  w:  90, h: 285 },
      { rx: 730,  w: 170, h: 165 },
      { rx: 910,  w: 105, h: 250 },
      { rx: 1025, w: 125, h: 205 },
      { rx: 1160, w:  95, h: 275 },
      { rx: 1265, w: 120, h: 195 },
    ];

    ctx.fillStyle = '#0c0c1c';
    for (const b of bldgs) {
      // Tile the silhouette seamlessly
      const x = ((b.rx - shift % CANVAS_WIDTH) + CANVAS_WIDTH * 2) % (CANVAS_WIDTH + 200) - 100;
      const y = GROUND_SCREEN_Y - b.h;
      ctx.fillRect(x, y, b.w, b.h);
      // Dim window dots
      ctx.fillStyle = '#182218';
      this._drawWindowGrid(ctx, x + 6, y + 14, b.w - 12, b.h - 18, 12, 16);
      ctx.fillStyle = '#0c0c1c'; // reset for next building
    }
  }

  _drawWindowGrid(ctx, x, y, w, h, ww, wh) {
    const cols = Math.max(1, Math.floor(w / (ww + 5)));
    const rows = Math.max(1, Math.floor(h / (wh + 5)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r * 7 + c * 13) % 5 !== 0) {
          ctx.fillRect(x + c * (ww + 5), y + r * (wh + 5), ww, wh);
        }
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // World segments
  // ═══════════════════════════════════════════════════════════════════════════

  _drawSegments(ctx, world, camera) {
    for (const seg of world.segments) {
      if (seg.endX   < camera.leftEdgeWorldX  - 1) continue;
      if (seg.startX > camera.rightEdgeWorldX + 1) continue;

      const sx = Math.floor(camera.worldToScreenX(seg.startX));
      const ex = Math.floor(camera.worldToScreenX(seg.endX));
      const sw = ex - sx;

      if (seg.type === 'BUILDING') this._drawBuilding(ctx, sx, sw);
      else                         this._drawGap(ctx, sx, sw, seg.requiresSprint);
    }
  }

  _drawBuilding(ctx, sx, w) {
    const top    = GROUND_SCREEN_Y;
    const ledgeH = 11;

    // Facade
    ctx.fillStyle = '#18182c';
    ctx.fillRect(sx, top, w, CANVAS_HEIGHT - top);

    // Vertical panel detail
    ctx.fillStyle = '#131322';
    const pW = 22;
    for (let px = sx + 8; px < sx + w - 8; px += pW + 7) {
      ctx.fillRect(px, top + ledgeH, pW, 70);
    }

    // Facade windows
    ctx.fillStyle = '#1e321e';
    this._drawWindowGrid(ctx, sx + 6, top + ledgeH + 8, w - 12, 55, 11, 14);

    // Rooftop ledge
    ctx.fillStyle = '#38384e';
    ctx.fillRect(sx, top - ledgeH, w, ledgeH);

    // Ledge highlight (bright top line)
    ctx.fillStyle = '#5c5c78';
    ctx.fillRect(sx, top - ledgeH, w, 2);

    // Edge shadows (visual depth)
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx,         top - ledgeH, 3, ledgeH + 36);
    ctx.fillRect(sx + w - 3, top - ledgeH, 3, ledgeH + 36);
  }

  _drawGap(ctx, sx, w, requiresSprint) {
    ctx.fillStyle = '#020208';
    ctx.fillRect(sx, GROUND_SCREEN_Y, w, CANVAS_HEIGHT - GROUND_SCREEN_Y);

    // Glow at gap edge
    const gg = ctx.createLinearGradient(0, GROUND_SCREEN_Y, 0, GROUND_SCREEN_Y + 55);
    const col = requiresSprint ? 'rgba(220,90,10,0.18)' : 'rgba(20,20,70,0.28)';
    gg.addColorStop(0, col);
    gg.addColorStop(1, 'transparent');
    ctx.fillStyle = gg;
    ctx.fillRect(sx, GROUND_SCREEN_Y, w, 55);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Obstacles
  // ═══════════════════════════════════════════════════════════════════════════

  _drawObstacles(ctx, world, camera) {
    for (const seg of world.segments) {
      if (seg.type !== 'BUILDING') continue;
      if (seg.endX < camera.leftEdgeWorldX - 1 || seg.startX > camera.rightEdgeWorldX + 1) continue;

      for (const obs of seg.obstacles) {
        const sx = camera.worldToScreenX(obs.worldX);
        const sw = obs.width  * PIXELS_PER_METER;
        const sh = obs.height * PIXELS_PER_METER;
        const sy = GROUND_SCREEN_Y - sh; // top of obstacle

        switch (obs.type) {
          case 'box':   this._drawBox(ctx, sx, sy, sw, sh);   break;
          case 'pipe':  this._drawPipe(ctx, sx, sy, sw, sh);  break;
          case 'table': this._drawTable(ctx, sx, sy, sw, sh); break;
        }
      }
    }
  }

  _drawBox(ctx, x, y, w, h) {
    ctx.fillStyle = '#6b4c2a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#8a6040';
    ctx.fillRect(x, y, w, 7); // top face
    ctx.strokeStyle = '#4a3018';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
  }

  _drawPipe(ctx, x, y, w, h) {
    const rx = w / 2;
    const ry = rx * 0.35;
    // Cylinder body
    ctx.fillStyle = '#7a7a7a';
    ctx.fillRect(x, y + ry, w, h - ry);
    // Top ellipse
    ctx.fillStyle = '#aaaaaa';
    ctx.beginPath();
    ctx.ellipse(x + rx, y + ry, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cccccc';
    ctx.beginPath();
    ctx.ellipse(x + rx, y + ry, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    // Side seams
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x,     y + ry); ctx.lineTo(x,     y + h);
    ctx.moveTo(x + w, y + ry); ctx.lineTo(x + w, y + h);
    ctx.stroke();
  }

  _drawTable(ctx, x, y, w, h) {
    const legW = Math.max(3, w * 0.08);
    const topH = Math.max(6, h * 0.15);
    // Legs
    ctx.fillStyle = '#5a3e18';
    ctx.fillRect(x + legW,         y + topH, legW, h - topH);
    ctx.fillRect(x + w - legW * 2, y + topH, legW, h - topH);
    // Tabletop
    ctx.fillStyle = '#7c5a2a';
    ctx.fillRect(x, y, w, topH);
    ctx.fillStyle = '#9a7848';
    ctx.fillRect(x, y, w, 3);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Guard
  // ═══════════════════════════════════════════════════════════════════════════

  _drawGuard(ctx, guard, player, camera) {
    const guardWorldX = guard.getWorldX(player.worldX);
    const sx = camera.worldToScreenX(guardWorldX + 0.25);
    if (sx < -120 || sx > CANVAS_WIDTH + 120) return;

    const sprite = this.sprites.getGuardRun(guard.animFrame);
    if (sprite) {
      this._drawSpriteAtGround(ctx, sprite, sx, GROUND_SCREEN_Y, 60, 144);
    } else {
      // Fallback to procedural
      ctx.save();
      ctx.translate(sx, GROUND_SCREEN_Y);
      this._drawCharacter(ctx, guard.animFrame, {
        jacket: '#b82020', jacketDark: '#8a1515', jacketLight: '#d43030',
        pants: '#1a1a2e', pantsDark: '#101020', shoes: '#111118', shoeSole: '#333',
        skin: '#d4a07a', skinDark: '#b58860', hair: '#1a1a1a',
        hat: '#1e1e38', hatBadge: '#dda020', isGuard: true,
      });
      ctx.restore();
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Player
  // ═══════════════════════════════════════════════════════════════════════════

  _drawPlayer(ctx, player, camera, speedManager) {
    const sx = camera.worldToScreenX(player.worldX + PLAYER_WIDTH / 2);
    const airY = -player.worldY * PIXELS_PER_METER;
    const groundY = GROUND_SCREEN_Y + airY;

    // Choose sprite based on player state
    let sprite = null;
    let spriteW = 60, spriteH = 144;

    if (player.state === 'SLIDING') {
      sprite = this.sprites.get('player-slide');
      spriteW = 80; spriteH = 72;
    } else if (player.state === 'JUMPING') {
      sprite = this.sprites.get('player-jump');
    } else if (player.state === 'FALLING') {
      sprite = this.sprites.get('player-fall');
    } else {
      sprite = this.sprites.getPlayerRun(player.animFrame);
    }

    if (sprite) {
      // Sprint afterimage trail (using the sprite as a tinted silhouette)
      if (speedManager.sprintActive) {
        for (let i = 3; i >= 1; i--) {
          ctx.save();
          ctx.globalAlpha = 0.12 * (4 - i);
          this._drawSpriteAtGround(ctx, sprite, sx - i * 16, groundY, spriteW, spriteH);
          ctx.restore();
        }
      }

      // Speedwalk glow
      if (speedManager.speedwalkActive) {
        ctx.save();
        ctx.shadowColor = '#4488ff';
        ctx.shadowBlur  = 22;
        ctx.globalAlpha = Math.sin(Date.now() / 250) * 0.15 + 0.25;
        this._drawSpriteAtGround(ctx, sprite, sx, groundY, spriteW * 1.05, spriteH * 1.05);
        ctx.restore();
      }

      // Sprint glow on the main sprite
      ctx.save();
      if (speedManager.sprintActive) {
        ctx.shadowColor = '#ff8822';
        ctx.shadowBlur  = 20;
      }
      this._drawSpriteAtGround(ctx, sprite, sx, groundY, spriteW, spriteH);
      ctx.restore();

      // Sprint wind lines
      if (speedManager.sprintActive) {
        ctx.strokeStyle = 'rgba(255,200,100,0.45)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const ly = groundY - 30 - i * 22 + Math.sin(Date.now() / 80 + i) * 6;
          const lx = sx - 35 - Math.random() * 15;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx - 20 - Math.random() * 14, ly);
          ctx.stroke();
        }
      }
    } else {
      // Fallback to procedural rendering
      ctx.save();
      ctx.translate(sx, GROUND_SCREEN_Y);

      if (speedManager.sprintActive) {
        for (let i = 3; i >= 1; i--) {
          ctx.save();
          ctx.globalAlpha = 0.08 * (4 - i);
          ctx.translate(-i * 14, airY);
          this._drawCharacterSilhouette(ctx, (player.animFrame + 4 - i) % 4, '#ff8822');
          ctx.restore();
        }
      }
      if (speedManager.speedwalkActive) {
        ctx.save();
        ctx.translate(0, airY);
        ctx.shadowColor = '#4488ff';
        ctx.shadowBlur  = 25;
        ctx.globalAlpha = Math.sin(Date.now() / 250) * 0.12 + 0.18;
        this._drawCharacterSilhouette(ctx, player.animFrame, '#4488ff');
        ctx.restore();
      }

      this._drawCharacter(ctx, player.animFrame, {
        jacket: '#3377ee', jacketDark: '#2255bb', jacketLight: '#55aaff',
        pants: '#2a2a3e', pantsDark: '#1a1a2e', shoes: '#eeeeee', shoeSole: '#888',
        skin: '#f0c8a0', skinDark: '#d4a878', hair: '#3a2218',
        hat: null, hatBadge: null, isGuard: false,
        sliding: player.state === 'SLIDING', airY, sprint: speedManager.sprintActive,
      });
      ctx.restore();
    }
  }

  /**
   * Draw a sprite image anchored at the bottom-center (feet at groundY).
   * spriteW/spriteH are the desired draw dimensions in pixels.
   */
  _drawSpriteAtGround(ctx, img, centerX, groundY, drawW, drawH) {
    ctx.drawImage(img, centerX - drawW / 2, groundY - drawH, drawW, drawH);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Character system — filled vector art with clothing and body proportions
  //
  // Origin = bottom-center at ground level (y=0)
  // Canvas Y: positive = DOWN. Figure is drawn UPWARD (negative y).
  //
  // Body layout (approximate pixel positions for H=144px):
  //   Feet:     y = 0
  //   Knees:    y ≈ -38
  //   Pelvis:   y ≈ -76
  //   Waist:    y ≈ -80
  //   Chest:    y ≈ -105
  //   Shoulder: y ≈ -115
  //   Neck:     y ≈ -120
  //   Head top: y ≈ -144
  // ═══════════════════════════════════════════════════════════════════════════

  _drawCharacter(ctx, frame, opts) {
    const {
      jacket, jacketDark, jacketLight,
      pants, pantsDark,
      shoes, shoeSole,
      skin, skinDark, hair,
      hat, hatBadge,
      isGuard = false,
      sliding = false,
      airY = 0,
      sprint = false,
    } = opts;

    const H = PLAYER_HEIGHT * PIXELS_PER_METER; // 144px total height

    // Body part sizes
    const headH     = H * 0.15;   // 22px
    const headW     = H * 0.14;   // 20px
    const neckH     = H * 0.03;   // 4px
    const torsoH    = H * 0.27;   // 39px
    const torsoW    = H * 0.18;   // 26px
    const shoulderW = H * 0.22;   // 32px
    const hipW      = H * 0.16;   // 23px
    const thighH    = H * 0.22;   // 32px
    const shinH     = H * 0.20;   // 29px
    const limbW     = H * 0.065;  // 9px
    const footH     = H * 0.04;   // 6px
    const footW     = H * 0.09;   // 13px
    const upperArmH = H * 0.16;   // 23px
    const forearmH  = H * 0.14;   // 20px
    const armW      = H * 0.055;  // 8px
    const handR     = H * 0.025;  // 4px

    // Key y-positions
    const feetY     = 0;
    const pelvisY   = -(shinH + thighH);       // ≈-61
    const waistY    = pelvisY - 4;              // ≈-65
    const shoulderY = pelvisY - torsoH;         // ≈-100
    const neckY     = shoulderY - neckH;        // ≈-104
    const headBotY  = neckY;
    const headTopY  = headBotY - headH;         // ≈-126
    const headCY    = (headBotY + headTopY) / 2;

    ctx.save();
    ctx.translate(0, airY);
    ctx.lineCap  = 'round';
    ctx.lineJoin = 'round';

    if (sliding) {
      this._drawSlideCharacter(ctx, frame, {
        jacket, jacketDark, jacketLight, pants, pantsDark,
        shoes, shoeSole, skin, skinDark, hair,
        headH, headW, torsoH, torsoW, thighH, shinH,
        limbW, footH, footW, shoulderW, hipW,
        pelvisY, shoulderY, neckY, headBotY, headCY,
        armW, upperArmH, forearmH, handR,
      });
      ctx.restore();
      return;
    }

    const [frontDeg, backDeg] = RUN_LEG_FRAMES[frame % 4];
    const fa = frontDeg * Math.PI / 180;
    const ba = backDeg  * Math.PI / 180;
    const armFA = -fa * 0.55; // arms swing opposite

    // ── Draw order: back limbs → torso → front limbs → head ──────────────

    // 1) Back leg
    this._drawFilledLeg(ctx, pelvisY, ba, thighH, shinH, limbW, footH, footW, pantsDark, shoes, shoeSole);

    // 2) Back arm
    this._drawFilledArm(ctx, shoulderY, armFA + 0.45, upperArmH, forearmH, armW, handR, jacketDark, skinDark);

    // 3) Torso — filled trapezoid shape
    this._drawTorso(ctx, pelvisY, shoulderY, waistY, torsoW, shoulderW, hipW, jacket, jacketDark, jacketLight, isGuard);

    // 4) Front leg
    this._drawFilledLeg(ctx, pelvisY, fa, thighH, shinH, limbW, footH, footW, pants, shoes, shoeSole);

    // 5) Front arm
    this._drawFilledArm(ctx, shoulderY, armFA - 0.35, upperArmH, forearmH, armW, handR, jacket, skin);

    // 6) Neck
    ctx.fillStyle = skin;
    ctx.fillRect(-3, neckY, 6, neckH + 2);

    // 7) Head
    this._drawHead(ctx, headCY, headW, headH, skin, skinDark, hair, hat, hatBadge, isGuard);

    // Sprint wind lines
    if (sprint) {
      ctx.strokeStyle = 'rgba(255,200,100,0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const ly = shoulderY + i * 14 + Math.sin(Date.now() / 80 + i) * 6;
        const lx = -25 - Math.random() * 15;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx - 18 - Math.random() * 12, ly);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // ── Torso ─────────────────────────────────────────────────────────────────

  _drawTorso(ctx, pelvisY, shoulderY, waistY, torsoW, shoulderW, hipW, jacket, jacketDark, jacketLight, isGuard) {
    // Main jacket body — trapezoid (wider at shoulders, narrower at hips)
    ctx.fillStyle = jacket;
    ctx.beginPath();
    ctx.moveTo(-hipW / 2,      pelvisY);
    ctx.lineTo(hipW / 2,       pelvisY);
    ctx.lineTo(shoulderW / 2,  shoulderY);
    ctx.lineTo(-shoulderW / 2, shoulderY);
    ctx.closePath();
    ctx.fill();

    // Jacket highlight (left side)
    ctx.fillStyle = jacketLight;
    ctx.beginPath();
    ctx.moveTo(-hipW / 2, pelvisY);
    ctx.lineTo(-1, pelvisY);
    ctx.lineTo(-1, shoulderY);
    ctx.lineTo(-shoulderW / 2, shoulderY);
    ctx.closePath();
    ctx.fill();

    // Jacket shadow (right side)
    ctx.fillStyle = jacketDark;
    ctx.beginPath();
    ctx.moveTo(1, pelvisY);
    ctx.lineTo(hipW / 2, pelvisY);
    ctx.lineTo(shoulderW / 2, shoulderY);
    ctx.lineTo(1, shoulderY);
    ctx.closePath();
    ctx.fill();

    // Center zipper / button line
    ctx.strokeStyle = jacketDark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, pelvisY + 2);
    ctx.lineTo(0, shoulderY + 6);
    ctx.stroke();

    // Collar
    ctx.fillStyle = jacketDark;
    ctx.beginPath();
    ctx.moveTo(-shoulderW * 0.35, shoulderY);
    ctx.lineTo(shoulderW * 0.35, shoulderY);
    ctx.lineTo(shoulderW * 0.2, shoulderY - 5);
    ctx.lineTo(-shoulderW * 0.2, shoulderY - 5);
    ctx.closePath();
    ctx.fill();

    // Belt line
    ctx.fillStyle = isGuard ? '#222' : jacketDark;
    ctx.fillRect(-hipW / 2 + 1, waistY, hipW - 2, 3);

    if (isGuard) {
      // Badge/patch on chest
      ctx.fillStyle = '#dda020';
      ctx.fillRect(-5, shoulderY + 12, 10, 6);
      ctx.fillStyle = '#aa8018';
      ctx.fillRect(-4, shoulderY + 13, 8, 4);
    }
  }

  // ── Filled leg ────────────────────────────────────────────────────────────

  _drawFilledLeg(ctx, pelvisY, angle, thighH, shinH, limbW, footH, footW, pantsColor, shoeColor, soleColor) {
    // Thigh endpoint
    const kneeX = Math.sin(angle) * thighH;
    const kneeY = pelvisY + Math.cos(angle) * thighH;

    // Shin endpoint
    const shinAngle = angle * 0.4;
    const footX = kneeX + Math.sin(shinAngle) * shinH;
    const footY = kneeY + Math.cos(shinAngle) * shinH;

    const hw = limbW / 2;

    // Thigh (filled thick line with perpendicular width)
    const tPerp = Math.cos(angle);
    const tPerpY = -Math.sin(angle);
    ctx.fillStyle = pantsColor;
    ctx.beginPath();
    ctx.moveTo(-hw * tPerp,              pelvisY - hw * tPerpY);
    ctx.lineTo(hw * tPerp,               pelvisY + hw * tPerpY);
    ctx.lineTo(kneeX + hw * tPerp,       kneeY + hw * tPerpY);
    ctx.lineTo(kneeX - hw * tPerp,       kneeY - hw * tPerpY);
    ctx.closePath();
    ctx.fill();

    // Shin (same approach, slightly thinner)
    const sPerp = Math.cos(shinAngle);
    const sPerpY = -Math.sin(shinAngle);
    const shw = hw * 0.85;
    ctx.fillStyle = pantsColor;
    ctx.beginPath();
    ctx.moveTo(kneeX - shw * sPerp,        kneeY - shw * sPerpY);
    ctx.lineTo(kneeX + shw * sPerp,        kneeY + shw * sPerpY);
    ctx.lineTo(footX + shw * sPerp,        footY + shw * sPerpY);
    ctx.lineTo(footX - shw * sPerp,        footY - shw * sPerpY);
    ctx.closePath();
    ctx.fill();

    // Knee joint (small circle to smooth the join)
    ctx.fillStyle = pantsColor;
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, hw * 1.05, 0, Math.PI * 2);
    ctx.fill();

    // Shoe
    const shoeDir = Math.cos(shinAngle);
    ctx.fillStyle = shoeColor;
    // Shoe body
    ctx.beginPath();
    ctx.moveTo(footX - shw,                footY);
    ctx.lineTo(footX + footW * shoeDir,    footY);
    ctx.lineTo(footX + footW * shoeDir,    footY + footH);
    ctx.lineTo(footX - shw,                footY + footH);
    ctx.closePath();
    ctx.fill();

    // Sole (darker line under shoe)
    ctx.fillStyle = soleColor;
    ctx.fillRect(footX - shw, footY + footH - 2, footW + shw, 2);
  }

  // ── Filled arm ────────────────────────────────────────────────────────────

  _drawFilledArm(ctx, shoulderY, angle, upperLen, foreLen, armW, handR, sleeveColor, skinColor) {
    const hw = armW / 2;

    // Upper arm
    const elbowX = Math.sin(angle) * upperLen;
    const elbowY = shoulderY + Math.cos(angle) * upperLen;

    const uPerp  = Math.cos(angle);
    const uPerpY = -Math.sin(angle);
    ctx.fillStyle = sleeveColor;
    ctx.beginPath();
    ctx.moveTo(-hw * uPerp,             shoulderY - hw * uPerpY);
    ctx.lineTo(hw * uPerp,              shoulderY + hw * uPerpY);
    ctx.lineTo(elbowX + hw * uPerp,     elbowY + hw * uPerpY);
    ctx.lineTo(elbowX - hw * uPerp,     elbowY - hw * uPerpY);
    ctx.closePath();
    ctx.fill();

    // Forearm (slightly bent forward)
    const foreAngle = angle * 0.5 + 0.35;
    const handX = elbowX + Math.sin(foreAngle) * foreLen;
    const handY = elbowY + Math.cos(foreAngle) * foreLen;

    const fPerp  = Math.cos(foreAngle);
    const fPerpY = -Math.sin(foreAngle);
    const fhw = hw * 0.85;
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.moveTo(elbowX - fhw * fPerp,     elbowY - fhw * fPerpY);
    ctx.lineTo(elbowX + fhw * fPerp,     elbowY + fhw * fPerpY);
    ctx.lineTo(handX + fhw * fPerp,       handY + fhw * fPerpY);
    ctx.lineTo(handX - fhw * fPerp,       handY - fhw * fPerpY);
    ctx.closePath();
    ctx.fill();

    // Elbow joint
    ctx.beginPath();
    ctx.arc(elbowX, elbowY, hw * 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Hand
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(handX, handY, handR, 0, Math.PI * 2);
    ctx.fill();
  }

  // ── Head ──────────────────────────────────────────────────────────────────

  _drawHead(ctx, headCY, headW, headH, skin, skinDark, hairColor, hatColor, hatBadge, isGuard) {
    const hw = headW;
    const hh = headH / 2;

    // Hair (back layer — visible behind head)
    ctx.fillStyle = hairColor;
    if (!hatColor) {
      // Messy runner hair
      ctx.beginPath();
      ctx.ellipse(0, headCY - hh * 0.4, hw + 3, hh + 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head shape (rounded rectangle via ellipse)
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, headCY, hw, hh, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slight shadow on right side of face
    ctx.fillStyle = skinDark;
    ctx.beginPath();
    ctx.ellipse(hw * 0.2, headCY, hw * 0.55, hh * 0.9, 0, -0.3, Math.PI * 0.8);
    ctx.fill();

    // Eyes — forward-looking, slightly determined
    const eyeY = headCY - hh * 0.12;
    // Eye whites
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(hw * 0.35, eyeY, 3.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-hw * 0.15, eyeY, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pupils
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(hw * 0.42, eyeY, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-hw * 0.08, eyeY, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Eyebrows (guard: angry / player: focused)
    ctx.strokeStyle = hairColor;
    ctx.lineWidth = isGuard ? 2 : 1.5;
    const browY = eyeY - 4;
    if (isGuard) {
      // Angry V-shaped brows
      ctx.beginPath();
      ctx.moveTo(hw * 0.1, browY - 1);
      ctx.lineTo(hw * 0.55, browY + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hw * 0.4, browY + 1);
      ctx.lineTo(-hw * 0.05, browY - 1);
      ctx.stroke();
    } else {
      // Focused brows
      ctx.beginPath();
      ctx.moveTo(hw * 0.1, browY);
      ctx.lineTo(hw * 0.55, browY + 1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hw * 0.4, browY + 1);
      ctx.lineTo(-hw * 0.05, browY);
      ctx.stroke();
    }

    // Mouth — slight grimace / determination
    ctx.strokeStyle = skinDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hw * 0.05, headCY + hh * 0.45);
    ctx.lineTo(hw * 0.35, headCY + hh * 0.40);
    ctx.stroke();

    // Ear (right side, visible in side view)
    ctx.fillStyle = skinDark;
    ctx.beginPath();
    ctx.ellipse(hw + 1, headCY + 1, 3, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair on top (front layer — over head)
    if (!hatColor) {
      ctx.fillStyle = hairColor;
      // Spiky/messy hair on top
      ctx.beginPath();
      ctx.moveTo(-hw - 1, headCY - hh * 0.5);
      ctx.quadraticCurveTo(-hw * 0.5, headCY - hh - 8, 0, headCY - hh - 3);
      ctx.quadraticCurveTo(hw * 0.3, headCY - hh - 10, hw * 0.6, headCY - hh - 4);
      ctx.quadraticCurveTo(hw + 2, headCY - hh - 2, hw + 1, headCY - hh * 0.3);
      ctx.lineTo(hw, headCY - hh * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Hat (guard cap)
    if (hatColor) {
      const capTop = headCY - hh - 5;
      // Cap body
      ctx.fillStyle = hatColor;
      ctx.beginPath();
      ctx.moveTo(-hw - 2, headCY - hh * 0.45);
      ctx.lineTo(hw + 4,  headCY - hh * 0.45);
      ctx.lineTo(hw + 2,  capTop);
      ctx.quadraticCurveTo(0, capTop - 6, -hw, capTop);
      ctx.closePath();
      ctx.fill();

      // Visor/brim (extends forward)
      ctx.fillStyle = hatColor;
      ctx.beginPath();
      ctx.moveTo(hw * 0.3, headCY - hh * 0.45);
      ctx.lineTo(hw + 12, headCY - hh * 0.3);
      ctx.lineTo(hw + 10, headCY - hh * 0.5);
      ctx.lineTo(hw * 0.3, headCY - hh * 0.55);
      ctx.closePath();
      ctx.fill();

      // Visor underside shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.moveTo(hw * 0.3, headCY - hh * 0.45);
      ctx.lineTo(hw + 12, headCY - hh * 0.3);
      ctx.lineTo(hw + 10, headCY - hh * 0.35);
      ctx.lineTo(hw * 0.3, headCY - hh * 0.48);
      ctx.closePath();
      ctx.fill();

      // Cap band
      ctx.fillStyle = hatBadge || '#888';
      ctx.fillRect(-hw, headCY - hh * 0.5, hw * 2 + 4, 3);

      // Badge on cap
      if (hatBadge) {
        ctx.fillStyle = hatBadge;
        ctx.beginPath();
        ctx.arc(hw * 0.4, headCY - hh * 0.7, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ── Sliding character ─────────────────────────────────────────────────────

  _drawSlideCharacter(ctx, frame, p) {
    // Sliding: character is low to the ground, body roughly horizontal
    // One leg forward, one tucked. Leaning back with arms out.
    ctx.save();
    const slideH = p.thighH + p.shinH; // total leg height reference
    ctx.translate(0, -slideH * 0.30); // figure center at ~30% of leg height

    // Body tilt: leaning back, nearly horizontal
    ctx.rotate(-1.15); // ~66 degrees from vertical

    // Back leg (tucked)
    ctx.fillStyle = p.pantsDark;
    this._drawSlimLimb(ctx, 0, 0, -0.8, p.thighH * 0.55, p.limbW);
    this._drawSlimLimb(ctx,
      Math.sin(-0.8) * p.thighH * 0.55,
      Math.cos(-0.8) * p.thighH * 0.55,
      -0.5, p.shinH * 0.5, p.limbW * 0.85);

    // Back arm
    ctx.fillStyle = p.jacketDark;
    this._drawSlimLimb(ctx, 0, p.torsoH * -0.9, 0.9, p.upperArmH * 0.8, p.armW);

    // Torso (horizontal-ish)
    ctx.fillStyle = p.jacket;
    const tw = p.torsoW * 0.5;
    ctx.beginPath();
    ctx.moveTo(-p.hipW * 0.35, tw);
    ctx.lineTo(-p.hipW * 0.35, -tw);
    ctx.lineTo(-p.torsoH, -p.shoulderW * 0.4);
    ctx.lineTo(-p.torsoH, p.shoulderW * 0.4);
    ctx.closePath();
    ctx.fill();
    // Jacket light
    ctx.fillStyle = p.jacketLight;
    ctx.beginPath();
    ctx.moveTo(-p.hipW * 0.35, -tw);
    ctx.lineTo(-p.hipW * 0.35, 0);
    ctx.lineTo(-p.torsoH, 0);
    ctx.lineTo(-p.torsoH, -p.shoulderW * 0.4);
    ctx.closePath();
    ctx.fill();

    // Front leg (extended forward for the slide)
    ctx.fillStyle = p.pants;
    this._drawSlimLimb(ctx, 0, 0, 0.2, p.thighH * 0.85, p.limbW);
    const fkneeX = Math.sin(0.2) * p.thighH * 0.85;
    const fkneeY = Math.cos(0.2) * p.thighH * 0.85;
    this._drawSlimLimb(ctx, fkneeX, fkneeY, 0.1, p.shinH * 0.85, p.limbW * 0.85);
    // Shoe
    const ffootX = fkneeX + Math.sin(0.1) * p.shinH * 0.85;
    const ffootY = fkneeY + Math.cos(0.1) * p.shinH * 0.85;
    ctx.fillStyle = p.shoes;
    ctx.beginPath();
    ctx.arc(ffootX, ffootY, p.footH + 1, 0, Math.PI * 2);
    ctx.fill();

    // Front arm (reaching forward)
    ctx.fillStyle = p.jacket;
    this._drawSlimLimb(ctx, 0, p.torsoH * -0.85, -0.5, p.upperArmH * 0.7, p.armW);

    // Head
    ctx.fillStyle = p.skin;
    const hx = -p.torsoH - p.headH * 0.5;
    ctx.beginPath();
    ctx.ellipse(hx, 0, p.headH * 0.48, p.headW * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hair
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.ellipse(hx - p.headH * 0.15, 0, p.headH * 0.35, p.headW + 2, 0, Math.PI * 0.3, Math.PI * 1.7);
    ctx.fill();
    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(hx + p.headH * 0.12, -p.headW * 0.15, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(hx + p.headH * 0.16, -p.headW * 0.15, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** Draw a thick limb segment as a filled quad */
  _drawSlimLimb(ctx, x, y, angle, len, width) {
    const hw = width / 2;
    const endX = x + Math.sin(angle) * len;
    const endY = y + Math.cos(angle) * len;
    const pX   = Math.cos(angle);
    const pY   = -Math.sin(angle);

    ctx.beginPath();
    ctx.moveTo(x - hw * pX,    y - hw * pY);
    ctx.lineTo(x + hw * pX,    y + hw * pY);
    ctx.lineTo(endX + hw * pX, endY + hw * pY);
    ctx.lineTo(endX - hw * pX, endY - hw * pY);
    ctx.closePath();
    ctx.fill();
  }

  // ── Silhouette for sprint trail / speedwalk aura ──────────────────────────

  _drawCharacterSilhouette(ctx, frame, color) {
    const H = PLAYER_HEIGHT * PIXELS_PER_METER;
    const thighH = H * 0.22;
    const shinH  = H * 0.20;
    const torsoH = H * 0.27;
    const pelvisY   = -(shinH + thighH);
    const shoulderY = pelvisY - torsoH;
    const headCY    = shoulderY - H * 0.03 - H * 0.075;

    ctx.fillStyle = color;

    const [frontDeg, backDeg] = RUN_LEG_FRAMES[frame % 4];
    const fa = frontDeg * Math.PI / 180;
    const ba = backDeg  * Math.PI / 180;

    // Simplified silhouette: torso rect + head circle + leg lines
    ctx.beginPath();
    ctx.ellipse(0, headCY, H * 0.14, H * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillRect(-H * 0.1, shoulderY, H * 0.2, torsoH);

    ctx.lineWidth = H * 0.065;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';

    // Front leg
    const fkx = Math.sin(fa) * thighH;
    const fky = pelvisY + Math.cos(fa) * thighH;
    ctx.beginPath(); ctx.moveTo(0, pelvisY); ctx.lineTo(fkx, fky); ctx.stroke();
    const fsa = fa * 0.4;
    ctx.beginPath(); ctx.moveTo(fkx, fky); ctx.lineTo(fkx + Math.sin(fsa) * shinH, fky + Math.cos(fsa) * shinH); ctx.stroke();

    // Back leg
    const bkx = Math.sin(ba) * thighH;
    const bky = pelvisY + Math.cos(ba) * thighH;
    ctx.beginPath(); ctx.moveTo(0, pelvisY); ctx.lineTo(bkx, bky); ctx.stroke();
    const bsa = ba * 0.4;
    ctx.beginPath(); ctx.moveTo(bkx, bky); ctx.lineTo(bkx + Math.sin(bsa) * shinH, bky + Math.cos(bsa) * shinH); ctx.stroke();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // Dust particles — kicked up from feet while running
  // ═══════════════════════════════════════════════════════════════════════════

  _updateDustParticles(ctx, player, camera, speedManager) {
    const now = Date.now();

    // Spawn new dust when running on ground
    if (player.isOnGround() && player.state !== 'FELL') {
      const spawnRate = speedManager.sprintActive ? 25 : 65; // ms between spawns
      if (now - this._dustTimer > spawnRate) {
        this._dustTimer = now;
        const sx = camera.worldToScreenX(player.worldX);
        const count = speedManager.sprintActive ? 3 : 1;
        for (let i = 0; i < count; i++) {
          this._dustParticles.push({
            x:     sx + (Math.random() - 0.5) * 10,
            y:     GROUND_SCREEN_Y - 2 - Math.random() * 4,
            vx:    -(2 + Math.random() * 3) * (speedManager.sprintActive ? 2.5 : 1),
            vy:    -(0.5 + Math.random() * 2),
            life:  1.0, // 1.0 → 0.0
            decay: 1.5 + Math.random() * 1.5,
            size:  2 + Math.random() * (speedManager.sprintActive ? 4 : 2),
          });
        }
      }
    }

    // Update and draw
    ctx.save();
    for (let i = this._dustParticles.length - 1; i >= 0; i--) {
      const p = this._dustParticles[i];
      p.x    += p.vx;
      p.y    += p.vy;
      p.vy   += 0.05; // slight gravity
      p.life -= p.decay * 0.016;

      if (p.life <= 0) {
        this._dustParticles.splice(i, 1);
        continue;
      }

      ctx.globalAlpha = p.life * 0.4;
      ctx.fillStyle   = '#998877';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Cap particle pool
    if (this._dustParticles.length > 60) {
      this._dustParticles.splice(0, this._dustParticles.length - 60);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // HUD
  // ═══════════════════════════════════════════════════════════════════════════

  _drawHUD(ctx, player, guard, speedManager, scoreManager, playerName, world) {
    // Score (top-right)
    ctx.font      = 'bold 28px "Courier New", monospace';
    ctx.fillStyle = '#ff6b35';
    ctx.textAlign = 'right';
    ctx.fillText(`${scoreManager.getScore()} pts`, CANVAS_WIDTH - 20, 42);

    // Player name (top-left)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9999bb';
    ctx.font      = '20px "Courier New", monospace';
    ctx.fillText(playerName || 'Runner', 20, 38);

    // Speed readout
    ctx.font      = '13px "Courier New", monospace';
    ctx.fillStyle = '#555577';
    ctx.fillText(`${speedManager.getPlayerSpeed().toFixed(1)} m/s`, 20, 58);

    // Guard distance bar (bottom-left)
    this._drawGuardBar(ctx, guard);

    // Sprint bar (bottom-right)
    this._drawSprintBar(ctx, speedManager);

    // Status messages (center top)
    this._drawStatusMessages(ctx, speedManager);

    // Sprint warning overlay
    this._drawSprintWarning(ctx, world, player, speedManager);
  }

  _drawGuardBar(ctx, guard) {
    const x = 20, y = CANVAS_HEIGHT - 52, w = 200, h = 18;

    ctx.font      = '12px "Courier New", monospace';
    ctx.fillStyle = '#666688';
    ctx.textAlign = 'left';
    ctx.fillText('GUARD DISTANCE', x, y - 5);

    // Background
    ctx.fillStyle = '#111122';
    ctx.fillRect(x, y, w, h);

    // Fill (green→orange→red as threat increases)
    const t  = guard.threatFraction;
    const fw = w * t;
    const r  = Math.min(255, Math.floor(t * 510));
    const g  = Math.min(180, Math.floor((1 - t) * 280));
    ctx.fillStyle = `rgb(${r},${g},20)`;
    ctx.fillRect(x, y, fw, h);

    // Border
    ctx.strokeStyle = '#33334a';
    ctx.lineWidth   = 1;
    ctx.strokeRect(x, y, w, h);

    // Distance label
    ctx.fillStyle = '#bbbbcc';
    ctx.font      = '12px "Courier New", monospace';
    ctx.fillText(`${Math.max(0, guard.distanceBehind).toFixed(1)}m behind`, x + w + 8, y + 13);
  }

  _drawSprintBar(ctx, speedManager) {
    const x = CANVAS_WIDTH - 220, y = CANVAS_HEIGHT - 52, w = 200, h = 18;

    ctx.font      = '12px "Courier New", monospace';
    ctx.fillStyle = '#666688';
    ctx.textAlign = 'right';
    ctx.fillText('SPRINT [D]', x + w, y - 5);

    ctx.fillStyle = '#111122';
    ctx.fillRect(x, y, w, h);

    let fw, color;
    if (speedManager.sprintActive) {
      fw    = w * speedManager.sprintBarFraction();
      color = '#ff8822';
    } else if (speedManager.sprintCooldown > 0) {
      fw    = w * (1 - speedManager.sprintCooldownFraction());
      color = '#224466';
    } else {
      fw    = w;
      color = '#22aa44';
    }

    ctx.fillStyle = color;
    ctx.fillRect(x, y, fw, h);

    ctx.strokeStyle = '#33334a';
    ctx.lineWidth   = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#bbbbcc';
    ctx.font      = '12px "Courier New", monospace';
    ctx.textAlign = 'left';
    const label = speedManager.sprintActive
      ? `SPRINTING ${speedManager.sprintTimer.toFixed(1)}s`
      : speedManager.sprintCooldown > 0
        ? `CD ${speedManager.sprintCooldown.toFixed(1)}s`
        : 'READY';
    ctx.fillText(label, x + 5, y + 13);
  }

  _drawStatusMessages(ctx, speedManager) {
    ctx.textAlign = 'center';
    const cx = CANVAS_WIDTH / 2;

    if (speedManager.sprintTripped && speedManager.sprintTripTimer > 0) {
      const alpha = Math.sin(Date.now() / 110) * 0.25 + 0.75;
      ctx.font      = 'bold 19px "Courier New", monospace';
      ctx.fillStyle = `rgba(255, 80, 20, ${alpha})`;
      ctx.fillText('TRIPPED — Guard closing in!', cx, 78);
    } else if (speedManager.speedwalkActive) {
      const alpha = Math.sin(Date.now() / 300) * 0.15 + 0.7;
      ctx.font      = 'bold 18px "Courier New", monospace';
      ctx.fillStyle = `rgba(60, 140, 255, ${alpha})`;
      ctx.fillText('SPEEDWALK — Guard closing in!', cx, 78);
    } else if (speedManager.sprintActive) {
      ctx.font      = 'bold 17px "Courier New", monospace';
      ctx.fillStyle = 'rgba(255,160,60,0.85)';
      ctx.fillText('SPRINTING!', cx, 78);
    }
  }

  _drawSprintWarning(ctx, world, player, speedManager) {
    const nextGap = world.getNextSprintGap(player.worldX);
    if (!nextGap) return;

    const dist = nextGap.startX - player.worldX;
    if (dist < 0 || dist > SPRINT_WARN_DISTANCE) return;

    const urgency = Math.max(0, 1 - dist / SPRINT_WARN_DISTANCE);
    const alpha   = Math.sin(Date.now() / 200) * 0.28 + 0.52;
    const cx      = CANVAS_WIDTH / 2;
    const cy      = CANVAS_HEIGHT / 2;

    // Panel
    ctx.fillStyle   = `rgba(220, 90, 10, ${alpha * 0.22})`;
    ctx.strokeStyle = `rgba(255, 130, 30, ${alpha})`;
    ctx.lineWidth   = 2;
    const pw = 300, ph = 90;
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.strokeRect(cx - pw / 2, cy - ph / 2, pw, ph);

    // Text
    const fontSize = Math.floor(28 + urgency * 10);
    ctx.font      = `bold ${fontSize}px "Courier New", monospace`;
    ctx.fillStyle = `rgba(255, 170, 60, ${alpha})`;
    ctx.textAlign = 'center';
    ctx.fillText('SPRINT!  [D]', cx, cy - 6);

    ctx.font      = '16px "Courier New", monospace';
    ctx.fillStyle = `rgba(255, 200, 110, ${alpha * 0.88})`;
    ctx.fillText(`Wide gap in ${dist.toFixed(1)}m`, cx, cy + 22);
  }
}

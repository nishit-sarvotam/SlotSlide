import { BOARD_SIZE, sampleAtLength, tangentAtLength } from './geometry';
import { PIECE_PALETTES } from './palette';
import type { LevelDef, Particle, PieceRuntime, Vec2 } from './types';

export interface RenderState {
  level: LevelDef;
  pieces: PieceRuntime[];
  particles: Particle[];
  time: number;
  shakeX: number;
  shakeY: number;
  hoveredId: string | null;
  hintedId: string | null;
}

/**
 * Pure direct-vector Canvas2D renderer.
 * Draws every ring and slotted bar directly at native DPR resolution using exact
 * mathematical arcs, smooth rounded caps, and parallel offset paths — ZERO offscreen
 * bitmap buffers, ZERO destination-out clipping artifacts, and ZERO resampling blur.
 */
export class GameRenderer {
  /**
   * Computes uniform scale and offset to fill a 1080x1920 (9:16 portrait) frame cleanly.
   */
  public getBoardTransform(viewW: number, viewH: number): { scale: number; offsetX: number; offsetY: number } {
    const padX = Math.max(12, viewW * 0.045);
    const padY = Math.max(18, viewH * 0.04);
    const availW = Math.max(180, viewW - padX * 2);
    const availH = Math.max(180, viewH - padY * 2);
    const scale = Math.min(availW / BOARD_SIZE, availH / BOARD_SIZE);
    const offsetX = (viewW - BOARD_SIZE * scale) * 0.5;
    const offsetY = (viewH - BOARD_SIZE * scale) * 0.5;
    return { scale, offsetX, offsetY };
  }

  public render(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, state: RenderState): void {
    const { scale, offsetX, offsetY } = this.getBoardTransform(viewW, viewH);

    // 1. Clean warm ivory background matching the reference image exactly
    const bgGrad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.45,
      Math.min(viewW, viewH) * 0.12,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.78
    );
    bgGrad.addColorStop(0, '#FFFDF9');
    bgGrad.addColorStop(0.58, '#FFF8EE');
    bgGrad.addColorStop(1, '#FBF0DF');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Whisper-soft ambient corner rings so colored tubes stay 100% hero
    this.drawAmbientCreamRings(ctx, viewW, viewH);

    ctx.save();
    ctx.translate(offsetX + state.shakeX * scale, offsetY + state.shakeY * scale);
    ctx.scale(scale, scale);

    // 2. Ultra-delicate dashed guide rings etched cleanly on the ivory surface
    this.drawBoardTray(ctx, state.level);

    // 3. Subtle recessed sockets under each screw
    for (const p of state.pieces) {
      this.drawScrewSocket(ctx, p.screwPos, p.status === 'cleared');
    }

    const activePieces = state.pieces.filter((p) => p.status !== 'cleared');

    // Draw order so sliding/hovered/hinted pieces appear cleanly on top
    const sorted = [...activePieces].sort((a, b) => {
      const score = (p: PieceRuntime) => {
        if (p.status === 'sliding_free' || p.status === 'sliding_blocked' || p.status === 'returning') return 3;
        if (p.def.id === state.hoveredId) return 2;
        if (p.def.id === state.hintedId) return 1.5;
        return 0;
      };
      return score(a) - score(b);
    });

    // 4. Render each pure-vector glossy enamel slotted tube
    for (const p of sorted) {
      const isHovered = p.def.id === state.hoveredId;
      const isHinted = p.def.id === state.hintedId;
      this.drawPiece(ctx, p, isHovered, isHinted, state.time, scale);
    }

    // 5. Render crisp banded chrome machined collars/screws sitting cleanly in slots
    for (const p of state.pieces) {
      if (p.status === 'cleared') continue;
      const isHovered = p.def.id === state.hoveredId;
      this.drawScrewHead(ctx, p.screwPos, isHovered, p.status === 'sliding_free' ? p.progress : 0);
    }

    // 6. Crisp directional cue chevrons on hover/hint
    for (const p of sorted) {
      if (p.status !== 'idle') continue;
      const isHovered = p.def.id === state.hoveredId;
      const isHinted = p.def.id === state.hintedId;
      if (isHovered || isHinted) {
        this.drawMotionCue(ctx, p, state.time, isHinted);
      }
    }

    // 7. Crisp pop & spark particles
    this.drawParticles(ctx, state.particles);

    ctx.restore();
  }

  private drawAmbientCreamRings(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 208, 170, 0.14)';
    const unit = viewW;
    const rings = [
      { x: viewW * 0.14, y: viewH * 0.10, r: unit * 0.105, lw: unit * 0.032 },
      { x: viewW * 0.87, y: viewH * 0.14, r: unit * 0.085, lw: unit * 0.026 },
      { x: viewW * 0.10, y: viewH * 0.88, r: unit * 0.12, lw: unit * 0.038 },
      { x: viewW * 0.86, y: viewH * 0.85, r: unit * 0.1, lw: unit * 0.03 },
    ];
    for (const ring of rings) {
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.lineWidth = ring.lw;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawBoardTray(ctx: CanvasRenderingContext2D, level: LevelDef): void {
    ctx.save();

    if (level.guideRings) {
      for (const gr of level.guideRings) {
        ctx.beginPath();
        ctx.arc(300, 300, gr, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(205, 172, 125, 0.14)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 9]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    ctx.fillStyle = 'rgba(205, 172, 125, 0.22)';
    ctx.beginPath();
    ctx.arc(300, 300, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawScrewSocket(ctx: CanvasRenderingContext2D, pos: Vec2, empty: boolean): void {
    ctx.save();
    ctx.translate(pos.x, pos.y);

    if (empty) {
      ctx.beginPath();
      ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(222, 198, 162, 0.42)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
      ctx.fillStyle = '#E8D8BC';
      ctx.fill();
      ctx.strokeStyle = '#C9B18C';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(196, 160, 114, 0.16)';
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Computes exact tube cross-section dimensions matching collision radius pixel-for-pixel
   * while giving clean, sleek, reference-grade tube thickness.
   */
  private getTubeMetrics(radius: number): { innerGr: number; prongW: number; mid: number } {
    const innerGr = Math.max(5.8, Math.min(7.4, radius * 0.34));
    const prongW = radius - innerGr;
    const mid = (radius + innerGr) * 0.5;
    return { innerGr, prongW, mid };
  }

  /**
   * Traces ONE continuous razor-sharp U-shaped vector path centered along both prongs
   * and curving seamlessly around the closed screw end.
   *  - Rings use pure mathematical ctx.arc() calls (zero polygon facets!).
   *  - Straight bars use a single exact moveTo/lineTo/arc/lineTo path!
   *  - L-brackets use smooth parallel normal offsets with clean quadratic smoothing!
   *  - Open tips are pulled back by prongW * 0.5 so round caps land EXACTLY at spine end.
   */
  private traceUPath(
    ctx: CanvasRenderingContext2D,
    piece: PieceRuntime,
    mid: number,
    prongW: number
  ): void {
    const tipInset = prongW * 0.5;

    if (piece.kind === 'ring' && piece.ringCenter && piece.ringArcRadius !== undefined) {
      const c = piece.ringCenter;
      const R = piece.ringArcRadius;
      const startA = piece.ringStartAngle ?? 0;
      const endA = piece.ringEndAngle ?? 0;
      const dir = endA >= startA ? 1 : -1;
      const insetA = Math.min(Math.abs(endA - startA) * 0.3, tipInset / Math.max(20, R));
      const drawEndA = endA - dir * insetA;
      const capX = c.x + Math.cos(startA) * R;
      const capY = c.y + Math.sin(startA) * R;

      ctx.beginPath();
      // Outer prong from open mouth toward closed end
      ctx.arc(c.x, c.y, R + mid, drawEndA, startA, dir > 0);
      // Semicircular U-turn cap curving cleanly behind the screw
      ctx.arc(capX, capY, mid, startA, startA + Math.PI, dir > 0);
      // Inner prong returning cleanly to open mouth
      ctx.arc(c.x, c.y, R - mid, startA, drawEndA, dir < 0);
      return;
    }

    const pts = piece.baseSpine.points;
    if (pts.length < 2) return;

    // Pull open end back slightly so round tube caps finish right on the collision boundary
    const totalLen = piece.baseSpine.totalLen;
    const usableEnd = Math.max(4, totalLen - tipInset);

    // Check if straight 2-point bar (emit 100% pure analytical line segments!)
    const isStraight =
      pts.length <= 2 ||
      (() => {
        const dx = pts[pts.length - 1].x - pts[0].x;
        const dy = pts[pts.length - 1].y - pts[0].y;
        const len = Math.hypot(dx, dy);
        if (len < 1e-4) return true;
        const nx = -dy / len;
        const ny = dx / len;
        for (let i = 1; i < pts.length - 1; i++) {
          const d = Math.abs((pts[i].x - pts[0].x) * nx + (pts[i].y - pts[0].y) * ny);
          if (d > 0.35) return false;
        }
        return true;
      })();

    if (isStraight) {
      const p0 = pts[0];
      const pEnd = sampleAtLength(piece.baseSpine, usableEnd);
      const dx = pEnd.x - p0.x;
      const dy = pEnd.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const normalAngle = Math.atan2(ny, nx);

      ctx.beginPath();
      // Left prong from open mouth to closed end
      ctx.moveTo(pEnd.x + nx * mid, pEnd.y + ny * mid);
      ctx.lineTo(p0.x + nx * mid, p0.y + ny * mid);
      // Semicircular closed end wrapping behind p0 (away from pEnd)
      ctx.arc(p0.x, p0.y, mid, normalAngle, normalAngle + Math.PI, false);
      // Right prong back to open mouth
      ctx.lineTo(pEnd.x - nx * mid, pEnd.y - ny * mid);
      return;
    }

    // Curved / L-bracket bar: compute exact smooth parallel offset curves
    const step = 3;
    const count = Math.max(4, Math.ceil(usableEnd / step));
    const left: Vec2[] = [];
    const right: Vec2[] = [];
    let s0Tan: Vec2 = { x: 1, y: 0 };

    for (let i = 0; i <= count; i++) {
      const s = (usableEnd * i) / count;
      const p = sampleAtLength(piece.baseSpine, s);
      const t = tangentAtLength(piece.baseSpine, s);
      if (i === 0) s0Tan = t;
      const nx = -t.y;
      const ny = t.x;
      left.push({ x: p.x + nx * mid, y: p.y + ny * mid });
      right.push({ x: p.x - nx * mid, y: p.y - ny * mid });
    }

    const p0 = sampleAtLength(piece.baseSpine, 0);
    const n0Angle = Math.atan2(s0Tan.x, -s0Tan.y);

    ctx.beginPath();
    // Trace left prong backward smoothly via quadratic midpoints
    ctx.moveTo(left[left.length - 1].x, left[left.length - 1].y);
    for (let i = left.length - 2; i >= 1; i--) {
      const mx = (left[i].x + left[i - 1].x) * 0.5;
      const my = (left[i].y + left[i - 1].y) * 0.5;
      ctx.quadraticCurveTo(left[i].x, left[i].y, mx, my);
    }
    ctx.lineTo(left[0].x, left[0].y);

    // Semicircular closed end wrapping smoothly behind p0
    ctx.arc(p0.x, p0.y, mid, n0Angle, n0Angle + Math.PI, false);

    // Trace right prong forward smoothly via quadratic midpoints
    for (let i = 1; i < right.length - 1; i++) {
      const mx = (right[i].x + right[i + 1].x) * 0.5;
      const my = (right[i].y + right[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(right[i].x, right[i].y, mx, my);
    }
    ctx.lineTo(right[right.length - 1].x, right[right.length - 1].y);
  }

  private drawPiece(
    ctx: CanvasRenderingContext2D,
    piece: PieceRuntime,
    isHovered: boolean,
    isHinted: boolean,
    time: number,
    screenScale: number
  ): void {
    const pal = PIECE_PALETTES[piece.color];
    const { prongW, mid } = this.getTubeMetrics(piece.radius);

    // Crisp ~1.3px contour in screen pixels (thin, uniform, ultra-sharp like the reference image!)
    const outlineW = Math.max(1.25, 1.35 / Math.max(0.75, screenScale));
    const bevelOffset = 2.6 + piece.hoverAmt * 1.1 + piece.lift * 2.4;

    ctx.save();
    ctx.globalAlpha = piece.opacity;
    ctx.translate(piece.tx, piece.ty);

    const liftScale = 1 + piece.hoverAmt * 0.02 + piece.lift * 0.07;
    const pivot = this.getPiecePivotLocal(piece);
    if (liftScale !== 1) {
      ctx.translate(pivot.x, pivot.y);
      ctx.scale(liftScale, liftScale);
      ctx.translate(-pivot.x, -pivot.y);
    }

    if (piece.kind === 'ring' && piece.ringCenter) {
      ctx.translate(piece.ringCenter.x, piece.ringCenter.y);
      ctx.rotate(piece.rot);
      ctx.translate(-piece.ringCenter.x, -piece.ringCenter.y);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const strokeU = (style: string, width: number, dy = 0, alpha = 1) => {
      ctx.save();
      if (dy !== 0) ctx.translate(0, dy);
      if (alpha !== 1) ctx.globalAlpha *= alpha;
      this.traceUPath(ctx, piece, mid, prongW);
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.restore();
    };

    // Pass 1: Soft warm ground contact shadow ONLY (shadow is turned off immediately after so edges stay razor-sharp!)
    ctx.save();
    ctx.shadowColor = 'rgba(108, 72, 34, 0.16)';
    ctx.shadowBlur = 4.2 + piece.hoverAmt * 3.5 + piece.lift * 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3.2 + piece.hoverAmt * 2 + piece.lift * 7;
    this.traceUPath(ctx, piece, mid, prongW);
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = prongW + outlineW * 2 - 0.5;
    ctx.stroke();
    ctx.restore();

    // Pass 2: Subtle golden halo when hinted (clean vector glow behind contour)
    if (isHinted) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 5.2);
      strokeU('#FFC824', prongW + 9 + pulse * 4, 0, 0.28 + pulse * 0.16);
    }

    // Pass 3: Tight sleek 3D underside rim (gives the exact rounded vinyl-enamel thickness from the reference)
    strokeU(pal.outline, prongW + outlineW * 2, bevelOffset);
    strokeU(pal.rim, prongW, bevelOffset - 0.9);

    // Pass 4: Pure, razor-sharp dark-saturated outer contour around top enamel face
    strokeU(pal.outline, prongW + outlineW * 2, 0);

    // Pass 5: Vibrant glossy saturated tube body
    strokeU(pal.base, prongW, 0);

    // Pass 6: Smooth cylindrical sheen following the EXACT curve of every prong (zero drift or bleed!)
    strokeU(pal.highlight, prongW * 0.56, 0, isHovered ? 0.56 : 0.4);

    // Pass 7: Crisp narrow enamel specular filament centered cleanly along each rounded tube
    strokeU('#FFFFFF', Math.max(1.8, prongW * 0.2), -0.45, isHovered ? 0.78 : 0.58);

    // Pass 8: Clean soft white bump flash when blocked
    if (piece.flash > 0.01) {
      strokeU('#FFFFFF', prongW, 0, piece.flash * 0.56);
    }

    // Pass 9: Delicate crisp directional arrow indicator tucked neatly near closed end
    this.drawPieceChevron(ctx, piece, mid, pal.arrow, isHovered || isHinted, time);

    ctx.restore();
  }

  private getPiecePivotLocal(piece: PieceRuntime): Vec2 {
    if (piece.kind === 'ring' && piece.ringCenter) {
      return piece.ringCenter;
    }
    return sampleAtLength(piece.baseSpine, piece.baseSpine.totalLen * 0.5);
  }

  private drawPieceChevron(
    ctx: CanvasRenderingContext2D,
    piece: PieceRuntime,
    mid: number,
    arrowColor: string,
    active: boolean,
    time: number
  ): void {
    const startPt = piece.baseSpine.points[0];
    const startTan = tangentAtLength(piece.baseSpine, 0);
    // Arrow points straight out the exit direction (opposite startTan)
    const angle = Math.atan2(-startTan.y, -startTan.x);

    const cx = startPt.x - startTan.x * mid;
    const cy = startPt.y - startTan.y * mid;

    const pulse = active ? 1.0 : 0.86;
    const size = Math.max(3.6, Math.min(4.6, mid * 0.34));
    const bounce = active ? Math.sin(time * 7) * 0.8 : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.translate(bounce, 0);
    ctx.globalAlpha = pulse;

    ctx.beginPath();
    ctx.moveTo(-size * 0.45, -size * 0.82);
    ctx.lineTo(size * 0.65, 0);
    ctx.lineTo(-size * 0.45, size * 0.82);
    ctx.strokeStyle = arrowColor;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.restore();
  }

  private drawMotionCue(ctx: CanvasRenderingContext2D, piece: PieceRuntime, time: number, isHinted: boolean): void {
    const pal = PIECE_PALETTES[piece.color];
    const startPt = piece.baseSpine.points[0];
    const startTan = tangentAtLength(piece.baseSpine, 0);
    const dirX = -startTan.x;
    const dirY = -startTan.y;

    const animOffset = (time * 38) % 24;
    const color = isHinted ? '#F59E0B' : pal.base;

    ctx.save();
    for (let i = 0; i < 2; i++) {
      const dist = piece.radius + 11 + i * 15 + animOffset * 0.6;
      let px = startPt.x + dirX * dist;
      let py = startPt.y + dirY * dist;
      let angle = Math.atan2(dirY, dirX);

      if (piece.kind === 'ring' && piece.ringCenter && piece.ringArcRadius) {
        const arcR = piece.ringArcRadius;
        const rotDir = Math.sign(piece.ringUnlockDelta ?? -1);
        const startA = piece.ringStartAngle ?? 0;
        const a = startA + (dist / arcR) * rotDir;
        px = piece.ringCenter.x + Math.cos(a) * arcR;
        py = piece.ringCenter.y + Math.sin(a) * arcR;
        angle = a + rotDir * (Math.PI * 0.5);
      }

      const fade = 1 - (dist - piece.radius - 11) / 50;
      if (fade <= 0.05) continue;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.globalAlpha = fade * (isHinted ? 0.96 : 0.8);
      ctx.beginPath();
      ctx.moveTo(-5.5, -7.5);
      ctx.lineTo(5.5, 0);
      ctx.lineTo(-5.5, 7.5);
      ctx.strokeStyle = color;
      ctx.lineWidth = isHinted ? 4.0 : 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Razor-sharp banded-chrome machined collar/screw matching the metallic silver hardware
   * in the Ring Tangle reference image.
   */
  private drawScrewHead(ctx: CanvasRenderingContext2D, pos: Vec2, hovered: boolean, exitProgress: number): void {
    const r = 8.4;
    const popScale = exitProgress > 0.85 && exitProgress < 1.18 ? 1 + Math.sin((exitProgress - 0.85) * 9.5) * 0.14 : 1;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(popScale, popScale);

    // Subtle crisp drop shadow underneath flange
    ctx.save();
    ctx.shadowColor = 'rgba(42, 50, 62, 0.24)';
    ctx.shadowBlur = 3.0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#8896A8';
    ctx.fill();
    ctx.restore();

    // Banded machined-chrome outer flange
    const collarGrad = ctx.createLinearGradient(0, -r, 0, r);
    collarGrad.addColorStop(0, '#99A7B8');
    collarGrad.addColorStop(0.24, '#FFFFFF');
    collarGrad.addColorStop(0.45, '#DCE4EE');
    collarGrad.addColorStop(0.72, '#9CA8B8');
    collarGrad.addColorStop(1, '#687687');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = collarGrad;
    ctx.fill();

    // Sharp dark slate outer contour line
    ctx.strokeStyle = '#4B5766';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    // Machined inner cap
    const innerR = r * 0.72;
    const innerGrad = ctx.createLinearGradient(0, -innerR, 0, innerR);
    innerGrad.addColorStop(0, hovered ? '#FFFFFF' : '#F4F7FA');
    innerGrad.addColorStop(0.5, '#CFD8E3');
    innerGrad.addColorStop(1, '#8D9CAE');
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.strokeStyle = '#6A7789';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Crisp Phillips cross slot
    const arm = r * 0.42;
    ctx.strokeStyle = '#414C5C';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm);
    ctx.lineTo(0, arm);
    ctx.stroke();

    // Bright chrome pin specular flash
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.22, -r * 0.34, r * 0.22, r * 0.1, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha);
      if (pt.kind === 'ring') {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.5, 4 * pt.alpha);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

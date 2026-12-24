import { BOARD_SIZE, SCREW_RADIUS, sampleAtLength, tangentAtLength } from './geometry';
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

export class GameRenderer {
  // Reusable offscreen buffer for cutting true hollow see-through grooves with destination-out
  private pieceCanvas: HTMLCanvasElement;
  private pieceCtx: CanvasRenderingContext2D;
  private bufferSize = 760;
  private bufferPad = 80;

  constructor() {
    this.pieceCanvas = document.createElement('canvas');
    this.pieceCanvas.width = this.bufferSize;
    this.pieceCanvas.height = this.bufferSize;
    const ctx = this.pieceCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize offscreen canvas context');
    this.pieceCtx = ctx;
  }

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

    // 1. Warm sunlit butter-cream portrait backdrop matching Ring Tangle - Circle Puzzle
    const bgGrad = ctx.createRadialGradient(
      viewW * 0.5,
      viewH * 0.45,
      Math.min(viewW, viewH) * 0.08,
      viewW * 0.5,
      viewH * 0.5,
      Math.max(viewW, viewH) * 0.68
    );
    bgGrad.addColorStop(0, '#FFFDF7');
    bgGrad.addColorStop(0.55, '#FFF5E3');
    bgGrad.addColorStop(1, '#FBEAD0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle portrait cream rings gently floating above & below the puzzle
    this.drawAmbientCreamRings(ctx, viewW, viewH);

    ctx.save();
    ctx.translate(offsetX + state.shakeX * scale, offsetY + state.shakeY * scale);
    ctx.scale(scale, scale);

    // 2. Soft borderless warm sunlit stage halo & subtle perspective guide rings
    this.drawBoardTray(ctx, state.level);

    // 3. Soft recessed caramel screw mounting sockets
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

    // 4. Render each cylindrical glossy toy-tube piece with true hollow cut-out groove
    for (const p of sorted) {
      const isHovered = p.def.id === state.hoveredId;
      const isHinted = p.def.id === state.hintedId;
      this.drawPiece(ctx, p, isHovered, isHinted, state.time);
    }

    // 5. Render Ring Tangle-style machined chrome/silver screws inside active grooves
    for (const p of state.pieces) {
      if (p.status === 'cleared') continue;
      const isHovered = p.def.id === state.hoveredId;
      this.drawScrewHead(ctx, p.screwPos, isHovered, p.status === 'sliding_free' ? p.progress : 0);
    }

    // 6. Animated directional path chevrons on hover/hint
    for (const p of sorted) {
      if (p.status !== 'idle') continue;
      const isHovered = p.def.id === state.hoveredId;
      const isHinted = p.def.id === state.hintedId;
      if (isHovered || isHinted) {
        this.drawMotionCue(ctx, p, state.time, isHinted);
      }
    }

    // 7. Juicy pop & spark particles
    this.drawParticles(ctx, state.particles);

    ctx.restore();
  }

  private drawAmbientCreamRings(ctx: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 200, 154, 0.34)';
    const unit = viewW;
    const rings = [
      { x: viewW * 0.14, y: viewH * 0.10, r: unit * 0.11, lw: unit * 0.038 },
      { x: viewW * 0.87, y: viewH * 0.14, r: unit * 0.09, lw: unit * 0.032 },
      { x: viewW * 0.10, y: viewH * 0.86, r: unit * 0.13, lw: unit * 0.045 },
      { x: viewW * 0.86, y: viewH * 0.84, r: unit * 0.105, lw: unit * 0.036 },
      { x: viewW * 0.50, y: viewH * 0.92, r: unit * 0.075, lw: unit * 0.026 },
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
    // Soft elevated sunlit ivory play halo framing the center puzzle cleanly in 16:9
    ctx.save();
    const glow = ctx.createRadialGradient(300, 300, 30, 300, 300, 315);
    glow.addColorStop(0, 'rgba(255, 254, 250, 0.92)');
    glow.addColorStop(0.72, 'rgba(255, 249, 236, 0.46)');
    glow.addColorStop(1, 'rgba(255, 245, 224, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(300, 300, 315, 0, Math.PI * 2);
    ctx.fill();

    // Soft warm-caramel concentric guide rings echoing circular geometry
    if (level.guideRings) {
      for (const gr of level.guideRings) {
        ctx.beginPath();
        ctx.arc(300, 300, gr, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(209, 170, 114, 0.24)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 9]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Subtle warm center peg dot
    ctx.fillStyle = 'rgba(209, 170, 114, 0.32)';
    ctx.beginPath();
    ctx.arc(300, 300, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawScrewSocket(ctx: CanvasRenderingContext2D, pos: Vec2, empty: boolean): void {
    ctx.save();
    ctx.translate(pos.x, pos.y);

    ctx.beginPath();
    ctx.arc(0, 0, SCREW_RADIUS + 5.5, 0, Math.PI * 2);
    ctx.fillStyle = empty ? 'rgba(219, 189, 145, 0.44)' : 'rgba(196, 158, 108, 0.26)';
    ctx.fill();

    const holeGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, SCREW_RADIUS + 1);
    if (empty) {
      holeGrad.addColorStop(0, '#EFE0C4');
      holeGrad.addColorStop(0.75, '#E3CFAF');
      holeGrad.addColorStop(1, '#D1B891');
    } else {
      holeGrad.addColorStop(0, '#E6D5B8');
      holeGrad.addColorStop(1, '#C7AD85');
    }
    ctx.beginPath();
    ctx.arc(0, 0, SCREW_RADIUS + 0.6, 0, Math.PI * 2);
    ctx.fillStyle = holeGrad;
    ctx.fill();

    if (empty) {
      ctx.beginPath();
      ctx.arc(0, 0, SCREW_RADIUS - 3.2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 250, 238, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.restore();
  }

  private traceSpine(ctx: CanvasRenderingContext2D, piece: PieceRuntime, extraPastOpen = 0): void {
    const pts = piece.baseSpine.points;
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (extraPastOpen > 0) {
      const end = pts[pts.length - 1];
      const tan = tangentAtLength(piece.baseSpine, piece.baseSpine.totalLen);
      ctx.lineTo(end.x + tan.x * extraPastOpen, end.y + tan.y * extraPastOpen);
    }
  }

  private drawPiece(
    ctx: CanvasRenderingContext2D,
    piece: PieceRuntime,
    isHovered: boolean,
    isHinted: boolean,
    time: number
  ): void {
    const pal = PIECE_PALETTES[piece.color];
    const pctx = this.pieceCtx;
    const bs = this.bufferSize;
    const pad = this.bufferPad;

    // Render base untransformed shape (or ring rotated in place around center) onto scratch buffer
    // Translating bar pieces happens on the MAIN canvas so exiting bars never clip across 1920x1080!
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    pctx.clearRect(0, 0, bs, bs);
    pctx.save();
    pctx.translate(pad, pad);

    if (piece.kind === 'ring' && piece.ringCenter) {
      pctx.translate(piece.ringCenter.x, piece.ringCenter.y);
      pctx.rotate(piece.rot);
      pctx.translate(-piece.ringCenter.x, -piece.ringCenter.y);
    }

    const r = piece.radius;
    const gr = piece.grooveRadius;

    const drawLayerWithGrooveCutout = (
      offsetY: number,
      fillStyle: string | CanvasGradient,
      widthBonus = 0,
      cutExtra = 0
    ) => {
      pctx.save();
      pctx.translate(0, offsetY);
      pctx.globalCompositeOperation = 'source-over';
      this.traceSpine(pctx, piece, 0);
      pctx.strokeStyle = fillStyle;
      pctx.lineWidth = (r + widthBonus) * 2;
      pctx.lineCap = 'round';
      pctx.lineJoin = 'round';
      pctx.stroke();

      pctx.globalCompositeOperation = 'destination-out';
      this.traceSpine(pctx, piece, r + 30 + cutExtra);
      pctx.strokeStyle = '#000';
      pctx.lineWidth = gr * 2;
      pctx.lineCap = 'round';
      pctx.lineJoin = 'round';
      pctx.stroke();
      pctx.restore();
    };

    // Pass A: Soft golden-sunburst pulsing halo on hinted piece
    if (isHinted) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 5.2);
      pctx.save();
      pctx.globalCompositeOperation = 'source-over';
      this.traceSpine(pctx, piece, 0);
      pctx.strokeStyle = `rgba(255, 186, 40, ${0.34 + pulse * 0.28})`;
      pctx.lineWidth = (r + 9 + pulse * 4) * 2;
      pctx.lineCap = 'round';
      pctx.lineJoin = 'round';
      pctx.stroke();
      pctx.restore();
    }

    // Pass B: Plump rounded lower 3D tube rim (slightly deeper for crisp tabletop perspective)
    const depth = 7.0 + piece.hoverAmt * 2.4 + piece.lift * 4.5;
    drawLayerWithGrooveCutout(depth, pal.rimDark, 0, 0);

    // Pass C: Smooth mid-bevel curve
    drawLayerWithGrooveCutout(depth * 0.45, pal.rim, 0, 0);

    // Pass D: Primary vibrant rounded toy face
    const bodyGrad = pctx.createLinearGradient(0, 0, 0, BOARD_SIZE);
    bodyGrad.addColorStop(0, pal.highlight);
    bodyGrad.addColorStop(0.55, pal.base);
    bodyGrad.addColorStop(1, pal.base);
    drawLayerWithGrooveCutout(0, bodyGrad, 0, 0);

    // Pass E: Cylindrical glossy tube shading + soft recessed groove rim
    pctx.save();
    pctx.globalCompositeOperation = 'source-atop';

    this.traceSpine(pctx, piece, r + 14);
    pctx.strokeStyle = pal.grooveWall;
    pctx.lineWidth = (gr + 2.8) * 2;
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    pctx.stroke();

    // Soft rounded outer tube cushion highlight
    this.traceSpine(pctx, piece, 0);
    pctx.strokeStyle = isHovered ? 'rgba(255, 255, 255, 0.32)' : 'rgba(255, 255, 255, 0.22)';
    pctx.lineWidth = r * 1.48;
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    pctx.stroke();

    // Crisp bright cylindrical top specular highlight ribbon
    pctx.translate(0, -r * 0.42);
    this.traceSpine(pctx, piece, 0);
    pctx.strokeStyle = isHovered ? 'rgba(255, 255, 255, 0.64)' : 'rgba(255, 255, 255, 0.50)';
    pctx.lineWidth = Math.max(4.5, r * 0.34);
    pctx.lineCap = 'round';
    pctx.lineJoin = 'round';
    pctx.stroke();
    pctx.restore();

    // Pass F: Crisp soft white collision flash
    if (piece.flash > 0.01) {
      pctx.save();
      pctx.globalCompositeOperation = 'source-atop';
      pctx.fillStyle = `rgba(255, 255, 255, ${piece.flash * 0.58})`;
      pctx.fillRect(-pad, -pad, bs, bs);
      pctx.restore();
    }

    // Pass G: Playful rounded directional chevron embossed on closed-end prongs
    this.drawPieceChevron(pctx, piece, pal.arrow, isHovered || isHinted, time);

    pctx.restore();

    // Composite piece onto main 1920x1080 canvas with zero-clip translation & warm caramel shadow
    ctx.save();
    ctx.globalAlpha = piece.opacity;
    ctx.translate(piece.tx, piece.ty);

    const liftScale = 1 + piece.hoverAmt * 0.025 + piece.lift * 0.08;
    const pivot = this.getPiecePivotLocal(piece);
    if (liftScale !== 1) {
      ctx.translate(pivot.x, pivot.y);
      ctx.scale(liftScale, liftScale);
      ctx.translate(-pivot.x, -pivot.y);
    }

    const shadowBlur = 12 + piece.hoverAmt * 7 + piece.lift * 18;
    const shadowOffY = 8 + piece.hoverAmt * 4.5 + piece.lift * 14;
    ctx.shadowColor = 'rgba(128, 82, 34, 0.25)';
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = shadowOffY;

    ctx.drawImage(this.pieceCanvas, -pad, -pad);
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
    arrowColor: string,
    active: boolean,
    time: number
  ): void {
    const startPt = piece.baseSpine.points[0];
    const startTan = tangentAtLength(piece.baseSpine, 0);
    const angle = Math.atan2(-startTan.y, -startTan.x);

    const cx = startPt.x - startTan.x * (piece.radius * 0.08);
    const cy = startPt.y - startTan.y * (piece.radius * 0.08);

    const pulse = active ? 0.88 + 0.12 * Math.sin(time * 7) : 0.82;
    const size = Math.max(5.5, piece.radius * 0.28);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = pulse;

    const sideOffset = piece.grooveRadius + (piece.radius - piece.grooveRadius) * 0.52;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-size * 0.35, side * sideOffset - size * 0.55);
      ctx.lineTo(size * 0.58, side * sideOffset);
      ctx.lineTo(-size * 0.35, side * sideOffset + size * 0.55);
      ctx.strokeStyle = arrowColor;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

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
      const dist = piece.radius + 12 + i * 16 + animOffset * 0.65;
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

      const fade = 1 - (dist - piece.radius - 12) / 52;
      if (fade <= 0.05) continue;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.globalAlpha = fade * (isHinted ? 0.96 : 0.78);
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(-6, 8);
      ctx.strokeStyle = color;
      ctx.lineWidth = isHinted ? 4.5 : 3.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawScrewHead(ctx: CanvasRenderingContext2D, pos: Vec2, hovered: boolean, exitProgress: number): void {
    const r = SCREW_RADIUS + 0.8;
    const popScale = exitProgress > 0.85 && exitProgress < 1.18 ? 1 + Math.sin((exitProgress - 0.85) * 9.5) * 0.14 : 1;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(popScale, popScale);

    ctx.shadowColor = 'rgba(72, 46, 18, 0.34)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2.5;

    const collarGrad = ctx.createLinearGradient(0, -r, 0, r);
    collarGrad.addColorStop(0, '#EDF2F7');
    collarGrad.addColorStop(0.5, '#A8B5C4');
    collarGrad.addColorStop(1, '#5D6B7D');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = collarGrad;
    ctx.fill();

    ctx.shadowColor = 'transparent';

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#5B6675';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const domeGrad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
    domeGrad.addColorStop(0, hovered ? '#FFFFFF' : '#F8FAFC');
    domeGrad.addColorStop(0.45, '#DCE4EE');
    domeGrad.addColorStop(0.75, '#B2BECB');
    domeGrad.addColorStop(1, '#8492A3');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fillStyle = domeGrad;
    ctx.fill();

    const arm = r * 0.44;
    ctx.strokeStyle = '#4A5568';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm);
    ctx.lineTo(0, arm);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.22, -r * 0.36, r * 0.28, r * 0.14, -0.35, 0, Math.PI * 2);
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
        ctx.lineWidth = Math.max(1.5, 4.2 * pt.alpha);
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

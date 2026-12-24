import type { BarPieceDef, PieceDef, PieceRuntime, RingPieceDef, SampledPath, Vec2 } from './types';

export const BOARD_SIZE = 600;
export const DEFAULT_RADIUS = 23;
export const DEFAULT_GROOVE_RADIUS = 8.8;
export const SCREW_RADIUS = 9.5;
export const COLLISION_TOLERANCE = 3.2; // Slight forgiveness so close pieces glide cleanly

export function vecAdd(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function vecSub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function vecScale(a: Vec2, s: number): Vec2 {
  return { x: a.x * s, y: a.y * s };
}

export function vecLen(a: Vec2): number {
  return Math.hypot(a.x, a.y);
}

export function vecNorm(a: Vec2): Vec2 {
  const l = Math.hypot(a.x, a.y);
  return l > 1e-6 ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 };
}

export function distSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function rotatePoint(p: Vec2, center: Vec2, angle: number): Vec2 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = p.x - center.x;
  const dy = p.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/**
 * Builds a densely sampled rounded polyline path from control points.
 * Corners are smoothly filleted using quadratic/circular arcs.
 */
export function buildRoundedPolyline(points: Vec2[], cornerRadius = 36, step = 4): SampledPath {
  if (points.length < 2) {
    return { points: [...points], cumLen: [0], totalLen: 0 };
  }

  const dense: Vec2[] = [];
  const pushPt = (p: Vec2) => {
    if (dense.length === 0 || distSq(dense[dense.length - 1], p) > 0.25) {
      dense.push(p);
    }
  };

  pushPt(points[0]);

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1 = vecSub(prev, curr);
    const v2 = vecSub(next, curr);
    const l1 = vecLen(v1);
    const l2 = vecLen(v2);

    if (l1 < 1e-4 || l2 < 1e-4) {
      pushPt(curr);
      continue;
    }

    const d1 = vecScale(v1, 1 / l1);
    const d2 = vecScale(v2, 1 / l2);

    const maxR = Math.min(cornerRadius, l1 * 0.48, l2 * 0.48);
    const pStart = vecAdd(curr, vecScale(d1, maxR));
    const pEnd = vecAdd(curr, vecScale(d2, maxR));

    // Straight segment up to corner start
    const last = dense[dense.length - 1];
    const straightLen = dist(last, pStart);
    const nStraight = Math.max(1, Math.ceil(straightLen / step));
    for (let k = 1; k <= nStraight; k++) {
      const t = k / nStraight;
      pushPt({
        x: last.x + (pStart.x - last.x) * t,
        y: last.y + (pStart.y - last.y) * t,
      });
    }

    // Quadratic bezier fillet around corner
    const approxArcLen = maxR * 1.65;
    const nArc = Math.max(6, Math.ceil(approxArcLen / step));
    for (let k = 1; k <= nArc; k++) {
      const t = k / nArc;
      const it = 1 - t;
      pushPt({
        x: it * it * pStart.x + 2 * it * t * curr.x + t * t * pEnd.x,
        y: it * it * pStart.y + 2 * it * t * curr.y + t * t * pEnd.y,
      });
    }
  }

  // Final straight segment to end
  const finalPt = points[points.length - 1];
  const last = dense[dense.length - 1];
  const endLen = dist(last, finalPt);
  const nEnd = Math.max(1, Math.ceil(endLen / step));
  for (let k = 1; k <= nEnd; k++) {
    const t = k / nEnd;
    pushPt({
      x: last.x + (finalPt.x - last.x) * t,
      y: last.y + (finalPt.y - last.y) * t,
    });
  }

  return computeArcLengths(dense);
}

export function buildArcPath(
  center: Vec2,
  arcRadius: number,
  startAngle: number,
  endAngle: number,
  step = 4
): SampledPath {
  const sweep = Math.abs(endAngle - startAngle);
  const arcLen = sweep * arcRadius;
  const count = Math.max(12, Math.ceil(arcLen / step));
  const pts: Vec2[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const a = startAngle + (endAngle - startAngle) * t;
    pts.push({
      x: center.x + Math.cos(a) * arcRadius,
      y: center.y + Math.sin(a) * arcRadius,
    });
  }
  return computeArcLengths(pts);
}

export function computeArcLengths(points: Vec2[]): SampledPath {
  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist(points[i - 1], points[i]);
    cumLen.push(total);
  }
  return { points, cumLen, totalLen: total };
}

export function sampleAtLength(path: SampledPath, s: number): Vec2 {
  const clamped = Math.max(0, Math.min(path.totalLen, s));
  const { points, cumLen } = path;
  if (points.length === 1) return points[0];

  let lo = 0;
  let hi = cumLen.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumLen[mid] <= clamped) lo = mid;
    else hi = mid;
  }

  const segLen = cumLen[hi] - cumLen[lo];
  const t = segLen > 1e-6 ? (clamped - cumLen[lo]) / segLen : 0;
  return {
    x: points[lo].x + (points[hi].x - points[lo].x) * t,
    y: points[lo].y + (points[hi].y - points[lo].y) * t,
  };
}

export function tangentAtLength(path: SampledPath, s: number): Vec2 {
  const eps = 2;
  const a = sampleAtLength(path, Math.max(0, s - eps));
  const b = sampleAtLength(path, Math.min(path.totalLen, s + eps));
  return vecNorm(vecSub(b, a));
}

export function createPieceRuntime(def: PieceDef): PieceRuntime {
  const radius = def.radius ?? DEFAULT_RADIUS;
  const grooveRadius = def.grooveRadius ?? DEFAULT_GROOVE_RADIUS;

  if (def.kind === 'bar') {
    const bdef = def as BarPieceDef;
    const baseSpine = buildRoundedPolyline(bdef.points, bdef.cornerRadius ?? 42, 4);
    const screwFrac = bdef.screwFrac ?? 0.14;
    const screwS = screwFrac * baseSpine.totalLen;
    const screwPos = sampleAtLength(baseSpine, screwS);
    const exitTangent = tangentAtLength(baseSpine, baseSpine.totalLen);

    return {
      def,
      kind: 'bar',
      color: def.color,
      radius,
      grooveRadius,
      screwPos,
      baseSpine,
      screwS,
      exitTangent,
      status: 'idle',
      progress: 0,
      animTime: 0,
      blockedProgress: 0,
      flash: 0,
      hoverAmt: 0,
      hinted: false,
      lift: 0,
      opacity: 1,
      tx: 0,
      ty: 0,
      rot: 0,
    };
  }

  const rdef = def as RingPieceDef;
  const baseSpine = buildArcPath(rdef.center, rdef.arcRadius, rdef.startAngle, rdef.endAngle, 4);
  const screwFrac = rdef.screwFrac ?? 0.12;
  const ringScrewAngle = rdef.startAngle + (rdef.endAngle - rdef.startAngle) * screwFrac;
  const screwPos: Vec2 = {
    x: rdef.center.x + Math.cos(ringScrewAngle) * rdef.arcRadius,
    y: rdef.center.y + Math.sin(ringScrewAngle) * rdef.arcRadius,
  };
  // To pull the open end (endAngle) across ringScrewAngle, rotate by (ringScrewAngle - endAngle)
  const ringUnlockDelta = ringScrewAngle - rdef.endAngle;
  const exitTangent = tangentAtLength(baseSpine, baseSpine.totalLen);

  return {
    def,
    kind: 'ring',
    color: def.color,
    radius,
    grooveRadius,
    screwPos,
    baseSpine,
    screwS: screwFrac * baseSpine.totalLen,
    exitTangent,
    ringCenter: rdef.center,
    ringArcRadius: rdef.arcRadius,
    ringStartAngle: rdef.startAngle,
    ringEndAngle: rdef.endAngle,
    ringScrewAngle,
    ringUnlockDelta,
    status: 'idle',
    progress: 0,
    animTime: 0,
    blockedProgress: 0,
    flash: 0,
    hoverAmt: 0,
    hinted: false,
    lift: 0,
    opacity: 1,
    tx: 0,
    ty: 0,
    rot: 0,
  };
}

/**
 * Computes rigid transform { tx, ty, rot } for a piece at normalized slide progress p.
 *  - p = 0: resting position
 *  - p = 1: screw has just reached the open exit mouth
 *  - p > 1: continuing off the board (for bars) or detached pop-off (for rings)
 */
export function getPoseForProgress(piece: PieceRuntime, p: number): { tx: number; ty: number; rot: number } {
  if (piece.kind === 'bar') {
    const travelToExit = piece.baseSpine.totalLen - piece.screwS + piece.radius * 0.72;
    const distS = p * travelToExit;
    const targetS = piece.screwS + distS;

    if (targetS <= piece.baseSpine.totalLen) {
      const g = sampleAtLength(piece.baseSpine, targetS);
      return {
        tx: piece.screwPos.x - g.x,
        ty: piece.screwPos.y - g.y,
        rot: 0,
      };
    }

    // Past the open mouth: slide straight off along negative exit tangent
    const overflow = targetS - piece.baseSpine.totalLen;
    const endPt = piece.baseSpine.points[piece.baseSpine.points.length - 1];
    return {
      tx: piece.screwPos.x - endPt.x - piece.exitTangent.x * overflow,
      ty: piece.screwPos.y - endPt.y - piece.exitTangent.y * overflow,
      rot: 0,
    };
  }

  // Ring rotates rigidly around ringCenter until open mouth passes screw
  const marginRad = (piece.radius * 0.55) / (piece.ringArcRadius ?? 100);
  const dir = Math.sign(piece.ringUnlockDelta ?? -1);
  const totalAngle = (piece.ringUnlockDelta ?? 0) + dir * marginRad;
  return {
    tx: 0,
    ty: 0,
    rot: p * totalAngle,
  };
}

/**
 * Returns sampled spine points transformed into world space using {tx, ty, rot}.
 * Uses a coarser stride for super-fast collision detection.
 */
export function getWorldPoints(
  piece: PieceRuntime,
  pose: { tx: number; ty: number; rot: number },
  stride = 3
): Vec2[] {
  const src = piece.baseSpine.points;
  const out: Vec2[] = [];
  const lastIdx = src.length - 1;

  if (piece.kind === 'ring' && piece.ringCenter) {
    const c = piece.ringCenter;
    const cos = Math.cos(pose.rot);
    const sin = Math.sin(pose.rot);
    for (let i = 0; i <= lastIdx; i += stride) {
      const dx = src[i].x - c.x;
      const dy = src[i].y - c.y;
      out.push({
        x: c.x + dx * cos - dy * sin + pose.tx,
        y: c.y + dx * sin + dy * cos + pose.ty,
      });
    }
    if (lastIdx % stride !== 0) {
      const dx = src[lastIdx].x - c.x;
      const dy = src[lastIdx].y - c.y;
      out.push({
        x: c.x + dx * cos - dy * sin + pose.tx,
        y: c.y + dx * sin + dy * cos + pose.ty,
      });
    }
    return out;
  }

  for (let i = 0; i <= lastIdx; i += stride) {
    out.push({ x: src[i].x + pose.tx, y: src[i].y + pose.ty });
  }
  if (lastIdx % stride !== 0) {
    out.push({ x: src[lastIdx].x + pose.tx, y: src[lastIdx].y + pose.ty });
  }
  return out;
}

export function pointToSegmentDist(p: Vec2, a: Vec2, b: Vec2): number {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-8) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy));
}

function orientation(a: Vec2, b: Vec2, c: Vec2): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function segmentsIntersect(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

export function segmentToSegmentDist(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    pointToSegmentDist(a, c, d),
    pointToSegmentDist(b, c, d),
    pointToSegmentDist(c, a, b),
    pointToSegmentDist(d, a, b)
  );
}

/**
 * Checks whether a single point hits a piece (with optional padding for generous touch targeting).
 */
export function hitTestPiece(piece: PieceRuntime, pt: Vec2, extraPad = 8): boolean {
  const pts = getWorldPoints(piece, { tx: piece.tx, ty: piece.ty, rot: piece.rot }, 2);
  const hitR = piece.radius + extraPad;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pointToSegmentDist(pt, pts[i], pts[i + 1]) <= hitR) {
      return true;
    }
  }
  return false;
}

/**
 * Returns the minimum surface-to-surface distance between a moving piece at `pose`
 * and another stationary piece `other`. Negative = overlap/collision.
 */
export function checkPieceCollision(
  movingPts: Vec2[],
  movingRadius: number,
  other: PieceRuntime,
  tolerance = COLLISION_TOLERANCE
): { hit: boolean; minGap: number; contactPoint?: Vec2 } {
  const otherPts = getWorldPoints(other, { tx: other.tx, ty: other.ty, rot: other.rot }, 3);
  const minAllowed = movingRadius + other.radius - tolerance;
  let minGap = Infinity;
  let contactPoint: Vec2 | undefined;

  for (let i = 0; i < movingPts.length - 1; i++) {
    const a = movingPts[i];
    const b = movingPts[i + 1];
    for (let j = 0; j < otherPts.length - 1; j++) {
      const c = otherPts[j];
      const d = otherPts[j + 1];
      const dd = segmentToSegmentDist(a, b, c, d);
      const gap = dd - minAllowed;
      if (gap < minGap) {
        minGap = gap;
        if (gap <= 0) {
          contactPoint = {
            x: (a.x + b.x + c.x + d.x) * 0.25,
            y: (a.y + b.y + c.y + d.y) * 0.25,
          };
          return { hit: true, minGap: gap, contactPoint };
        }
      }
    }
  }

  return { hit: false, minGap, contactPoint };
}

/**
 * Computes how far a piece can slide along its groove before either escaping cleanly
 * or colliding with another active piece.
 */
export interface SweepResult {
  canExit: boolean;
  /** Progress value where collision occurs (if !canExit) or full exit progress (if canExit). */
  stopProgress: number;
  blockerId?: string;
  contactPoint?: Vec2;
}

export function evaluatePieceExit(piece: PieceRuntime, allPieces: PieceRuntime[]): SweepResult {
  const others = allPieces.filter((p) => p.def.id !== piece.def.id && p.status !== 'cleared');

  // Determine how far progress needs to go to fully escape
  const travelToExit =
    piece.kind === 'bar' ? piece.baseSpine.totalLen - piece.screwS + piece.radius * 0.72 : 1;
  // Bars must clear all remaining pieces all the way off the board!
  const maxProgress = piece.kind === 'bar' ? 1 + (BOARD_SIZE * 1.15) / Math.max(40, travelToExit) : 1.0;

  const stepSize = piece.kind === 'bar' ? Math.max(0.015, 7 / Math.max(40, travelToExit)) : 0.02;

  for (let p = stepSize; p <= maxProgress; p += stepSize) {
    const pose = getPoseForProgress(piece, p);
    const movingPts = getWorldPoints(piece, pose, 3);

    for (const other of others) {
      const res = checkPieceCollision(movingPts, piece.radius, other);
      if (res.hit) {
        return {
          canExit: false,
          stopProgress: Math.max(0.02, p - stepSize * 0.6),
          blockerId: other.def.id,
          contactPoint: res.contactPoint,
        };
      }
    }

    // For bar pieces, once every point is well outside the board, it's guaranteed clear
    if (piece.kind === 'bar' && p > 1.0) {
      const pad = piece.radius + 40;
      let anyInside = false;
      for (let i = 0; i < movingPts.length; i++) {
        const pt = movingPts[i];
        if (pt.x > -pad && pt.x < BOARD_SIZE + pad && pt.y > -pad && pt.y < BOARD_SIZE + pad) {
          anyInside = true;
          break;
        }
      }
      if (!anyInside) {
        return { canExit: true, stopProgress: p };
      }
    }
  }

  return { canExit: true, stopProgress: maxProgress };
}

/**
 * Finds the best currently-free piece IDs for hints & verification.
 */
export function findFreePieces(pieces: PieceRuntime[]): PieceRuntime[] {
  return pieces.filter((p) => p.status !== 'cleared' && evaluatePieceExit(p, pieces).canExit);
}

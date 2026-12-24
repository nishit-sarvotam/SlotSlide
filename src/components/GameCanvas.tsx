import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { soundEngine } from '../game/audio';
import {
  createPieceRuntime,
  evaluatePieceExit,
  findFreePieces,
  getPoseForProgress,
  hitTestPiece,
} from '../game/geometry';
import { PIECE_PALETTES } from '../game/palette';
import { GameRenderer } from '../game/renderer';
import type { LevelDef, Particle, PieceRuntime } from '../game/types';

export interface GameCanvasHandle {
  resetLevel: () => void;
  triggerHint: () => boolean;
}

interface GameCanvasProps {
  level: LevelDef;
  active: boolean;
  onMove: (moves: number) => void;
  onPieceCleared: (cleared: number, total: number) => void;
  onMistake: (heartsLeft: number) => void;
  onWin: (moves: number, mistakes: number) => void;
  onOutOfHearts: () => void;
  maxHearts: number;
}

function easeOutCubic(t: number): number {
  const f = 1 - Math.max(0, Math.min(1, t));
  return 1 - f * f * f;
}

function easeInQuad(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c;
}

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(
  function GameCanvas(
    { level, active, onMove, onPieceCleared, onMistake, onWin, onOutOfHearts, maxHearts },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const rendererRef = useRef<GameRenderer | null>(null);
    const piecesRef = useRef<PieceRuntime[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const hoveredIdRef = useRef<string | null>(null);
    const hintedIdRef = useRef<string | null>(null);
    const shakeMagRef = useRef(0);
    const movesRef = useRef(0);
    const mistakesRef = useRef(0);
    const heartsRef = useRef(maxHearts);
    const clearedCountRef = useRef(0);
    const endedRef = useRef(false);
    const timeRef = useRef(0);
    const activeRef = useRef(active);
    const levelRef = useRef(level);
    const blockerMapRef = useRef<Map<string, string>>(new Map());
    const pendingTimerRef = useRef<number | null>(null);

    // Keep latest callbacks in refs so RAF loop never restarts unnecessarily
    const cbRef = useRef({ onMove, onPieceCleared, onMistake, onWin, onOutOfHearts });
    cbRef.current = { onMove, onPieceCleared, onMistake, onWin, onOutOfHearts };
    activeRef.current = active;
    levelRef.current = level;

    const initLevel = (lvl: LevelDef) => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      blockerMapRef.current.clear();
      piecesRef.current = lvl.pieces.map(createPieceRuntime);
      particlesRef.current = [];
      hoveredIdRef.current = null;
      hintedIdRef.current = null;
      shakeMagRef.current = 0;
      movesRef.current = 0;
      mistakesRef.current = 0;
      heartsRef.current = maxHearts;
      clearedCountRef.current = 0;
      endedRef.current = false;
    };

    const spawnClearBurst = (x: number, y: number, color: string) => {
      particlesRef.current.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 12,
        color,
        alpha: 0.9,
        life: 0,
        maxLife: 0.42,
        kind: 'ring',
      });
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.25;
        const speed = 75 + Math.random() * 115;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size: 3 + Math.random() * 3.8,
          color: i % 3 === 0 ? '#FFFFFF' : color,
          alpha: 1,
          life: 0,
          maxLife: 0.46 + Math.random() * 0.18,
          kind: 'dot',
        });
      }
    };

    const spawnBumpSpark = (x: number, y: number) => {
      particlesRef.current.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 8,
        color: '#EF4444',
        alpha: 0.92,
        life: 0,
        maxLife: 0.34,
        kind: 'ring',
      });
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
        const speed = 60 + Math.random() * 80;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size: 2.5 + Math.random() * 2.5,
          color: i % 2 === 0 ? '#FF5B6E' : '#FDE047',
          alpha: 1,
          life: 0,
          maxLife: 0.28 + Math.random() * 0.1,
          kind: 'dot',
        });
      }
    };

    useImperativeHandle(ref, () => ({
      resetLevel: () => {
        initLevel(levelRef.current);
      },
      triggerHint: () => {
        if (endedRef.current) return false;
        const free = findFreePieces(piecesRef.current.filter((p) => p.status === 'idle'));
        if (free.length === 0) return false;
        // Prefer highlighting a piece that wasn't already hinted if multiple are free
        const pick = free.find((p) => p.def.id !== hintedIdRef.current) ?? free[0];
        hintedIdRef.current = pick.def.id;
        for (const p of piecesRef.current) p.hinted = p.def.id === pick.def.id;
        soundEngine.playHint();
        return true;
      },
    }));

    // Reset pieces whenever level changes
    useEffect(() => {
      initLevel(level);
    }, [level]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (!rendererRef.current) {
        rendererRef.current = new GameRenderer();
      }
      const renderer = rendererRef.current;

      let rafId = 0;
      let lastTs = performance.now();

      const resize = () => {
        const parent = canvas.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(rect.height * dpr));
        canvas.style.width = `${rect.width}px`;
        canvas.style.height = `${rect.height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      resize();
      const ro = new ResizeObserver(resize);
      if (canvas.parentElement) ro.observe(canvas.parentElement);

      const getBoardPoint = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        const { scale, offsetX, offsetY } = renderer.getBoardTransform(rect.width, rect.height);
        return {
          x: (clientX - rect.left - offsetX) / scale,
          y: (clientY - rect.top - offsetY) / scale,
        };
      };

      const findTopPieceAt = (x: number, y: number): PieceRuntime | null => {
        const idlePieces = piecesRef.current.filter((p) => p.status === 'idle');
        // Reverse order so visually topmost piece gets priority
        for (let i = idlePieces.length - 1; i >= 0; i--) {
          if (hitTestPiece(idlePieces[i], { x, y }, 9)) {
            return idlePieces[i];
          }
        }
        return null;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!activeRef.current || endedRef.current) {
          hoveredIdRef.current = null;
          canvas.style.cursor = 'default';
          return;
        }
        const pt = getBoardPoint(e.clientX, e.clientY);
        const hit = findTopPieceAt(pt.x, pt.y);
        const nextId = hit ? hit.def.id : null;
        if (nextId !== hoveredIdRef.current) {
          hoveredIdRef.current = nextId;
          canvas.style.cursor = nextId ? 'pointer' : 'default';
          if (nextId && e.pointerType === 'mouse') {
            soundEngine.playHover();
          }
        }
      };

      const onPointerLeave = () => {
        hoveredIdRef.current = null;
        canvas.style.cursor = 'default';
      };

      const onPointerDown = (e: PointerEvent) => {
        if (!activeRef.current || endedRef.current) return;
        soundEngine.unlock();
        const pt = getBoardPoint(e.clientX, e.clientY);
        const piece = findTopPieceAt(pt.x, pt.y);
        if (!piece) return;

        // Ignore if another piece is mid-collision bounce so feedback stays crisp
        if (piecesRef.current.some((p) => p.status === 'sliding_blocked' || p.status === 'returning')) {
          return;
        }

        // Clear hint if tapped
        if (hintedIdRef.current === piece.def.id) {
          hintedIdRef.current = null;
          piece.hinted = false;
        }

        movesRef.current += 1;
        cbRef.current.onMove(movesRef.current);

        const result = evaluatePieceExit(piece, piecesRef.current);
        soundEngine.playSlide();

        if (result.canExit) {
          piece.status = 'sliding_free';
          piece.animTime = 0;
          piece.blockedProgress = result.stopProgress;
          hoveredIdRef.current = null;
          canvas.style.cursor = 'default';
        } else {
          piece.status = 'sliding_blocked';
          piece.animTime = 0;
          piece.blockedProgress = Math.max(0.08, Math.min(0.95, result.stopProgress));
          piece.collisionPoint = result.contactPoint;
          blockerMapRef.current.set(piece.def.id, result.blockerId ?? '');
        }
      };

      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('pointerdown', onPointerDown);

      const frame = (ts: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;
        timeRef.current += dt;

        // Decay screen shake
        if (shakeMagRef.current > 0.05) {
          shakeMagRef.current *= Math.pow(0.0015, dt);
        } else {
          shakeMagRef.current = 0;
        }

        const shakeX = shakeMagRef.current > 0 ? (Math.random() * 2 - 1) * shakeMagRef.current : 0;
        const shakeY = shakeMagRef.current > 0 ? (Math.random() * 2 - 1) * shakeMagRef.current : 0;

        // Update pieces
        const pieces = piecesRef.current;
        for (const p of pieces) {
          // Smooth hover lift
          const targetHover = p.def.id === hoveredIdRef.current && p.status === 'idle' ? 1 : 0;
          p.hoverAmt += (targetHover - p.hoverAmt) * Math.min(1, dt * 16);

          // Decay impact flash
          if (p.flash > 0.01) {
            p.flash = Math.max(0, p.flash - dt * 3.8);
          }

          if (p.status === 'sliding_free') {
            p.animTime += dt;
            if (p.kind === 'bar') {
              // Slide briskly along groove off the board!
              const dur = 0.62;
              const t = p.animTime / dur;
              const eased = t < 0.35 ? easeOutCubic(t / 0.35) * 0.35 : 0.35 + easeInQuad((t - 0.35) / 0.65) * 0.65;
              const targetP = p.blockedProgress * eased;
              p.progress = targetP;
              const pose = getPoseForProgress(p, targetP);
              p.tx = pose.tx;
              p.ty = pose.ty;
              p.rot = pose.rot;
              p.lift = Math.min(0.6, Math.max(0, (t - 0.4) * 1.4));
              p.opacity = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;

              if (t >= 1) {
                p.status = 'cleared';
                clearedCountRef.current += 1;
                soundEngine.playClear(clearedCountRef.current - 1);
                spawnClearBurst(p.screwPos.x, p.screwPos.y, PIECE_PALETTES[p.color].base);
                cbRef.current.onPieceCleared(clearedCountRef.current, pieces.length);
                if (clearedCountRef.current >= pieces.length && !endedRef.current) {
                  endedRef.current = true;
                  pendingTimerRef.current = window.setTimeout(() => {
                    pendingTimerRef.current = null;
                    cbRef.current.onWin(movesRef.current, mistakesRef.current);
                  }, 320);
                }
              }
            } else {
              // Ring rotates cleanly until its open mouth passes the screw, then lifts gracefully off!
              const rotDur = 0.38;
              const popDur = 0.28;
              if (p.animTime <= rotDur) {
                const t = p.animTime / rotDur;
                p.progress = easeOutCubic(t);
                const pose = getPoseForProgress(p, p.progress);
                p.tx = pose.tx;
                p.ty = pose.ty;
                p.rot = pose.rot;
                p.lift = Math.max(0, (t - 0.72) * 1.2);
              } else {
                const popT = Math.min(1, (p.animTime - rotDur) / popDur);
                p.progress = 1 + popT * 0.25;
                const pose = getPoseForProgress(p, 1 + popT * 0.14);
                p.tx = pose.tx;
                p.ty = pose.ty;
                p.rot = pose.rot;
                p.lift = 0.34 + easeOutCubic(popT) * 1.25;
                p.opacity = Math.max(0, 1 - easeInQuad(popT));

                if (popT >= 1) {
                  p.status = 'cleared';
                  clearedCountRef.current += 1;
                  soundEngine.playClear(clearedCountRef.current - 1);
                  spawnClearBurst(p.screwPos.x, p.screwPos.y, PIECE_PALETTES[p.color].base);
                  cbRef.current.onPieceCleared(clearedCountRef.current, pieces.length);
                  if (clearedCountRef.current >= pieces.length && !endedRef.current) {
                    endedRef.current = true;
                    pendingTimerRef.current = window.setTimeout(() => {
                      pendingTimerRef.current = null;
                      cbRef.current.onWin(movesRef.current, mistakesRef.current);
                    }, 320);
                  }
                }
              }
            }
          } else if (p.status === 'sliding_blocked') {
            const dur = 0.16;
            p.animTime += dt;
            const t = Math.min(1, p.animTime / dur);
            p.progress = p.blockedProgress * easeOutCubic(t);
            const pose = getPoseForProgress(p, p.progress);
            p.tx = pose.tx;
            p.ty = pose.ty;
            p.rot = pose.rot;

            if (t >= 1) {
              p.status = 'returning';
              p.animTime = 0;
              p.flash = 1;
              shakeMagRef.current = 5.5;
              soundEngine.playBlocked();

              // Flash blocking piece too
              const blockerId = blockerMapRef.current.get(p.def.id);
              const blocker = pieces.find((q) => q.def.id === blockerId);
              if (blocker) blocker.flash = 0.95;

              const cp = p.collisionPoint ?? p.screwPos;
              spawnBumpSpark(cp.x, cp.y);

              mistakesRef.current += 1;
              heartsRef.current = Math.max(0, heartsRef.current - 1);
              cbRef.current.onMistake(heartsRef.current);

              if (heartsRef.current <= 0 && !endedRef.current) {
                endedRef.current = true;
                pendingTimerRef.current = window.setTimeout(() => {
                  pendingTimerRef.current = null;
                  soundEngine.playFail();
                  cbRef.current.onOutOfHearts();
                }, 380);
              }
            }
          } else if (p.status === 'returning') {
            const dur = 0.22;
            p.animTime += dt;
            const t = Math.min(1, p.animTime / dur);
            p.progress = p.blockedProgress * (1 - easeOutCubic(t));
            const pose = getPoseForProgress(p, p.progress);
            p.tx = pose.tx;
            p.ty = pose.ty;
            p.rot = pose.rot;
            if (t >= 1) {
              p.status = 'idle';
              p.progress = 0;
              p.tx = 0;
              p.ty = 0;
              p.rot = 0;
            }
          }
        }

        // Update particles
        const nextParticles: Particle[] = [];
        for (const pt of particlesRef.current) {
          pt.life += dt;
          if (pt.life >= pt.maxLife) continue;
          const k = pt.life / pt.maxLife;
          if (pt.kind === 'ring') {
            pt.size += dt * 110;
            pt.alpha = (1 - k) * 0.85;
          } else {
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vx *= Math.pow(0.08, dt);
            pt.vy *= Math.pow(0.08, dt);
            pt.alpha = 1 - k;
            pt.size *= Math.pow(0.45, dt);
          }
          nextParticles.push(pt);
        }
        particlesRef.current = nextParticles;

        // Render frame
        const rect = canvas.getBoundingClientRect();
        renderer.render(ctx, rect.width, rect.height, {
          level: levelRef.current,
          pieces,
          particles: particlesRef.current,
          time: timeRef.current,
          shakeX,
          shakeY,
          hoveredId: hoveredIdRef.current,
          hintedId: hintedIdRef.current,
        });

        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);

      return () => {
        cancelAnimationFrame(rafId);
        if (pendingTimerRef.current !== null) {
          window.clearTimeout(pendingTimerRef.current);
          pendingTimerRef.current = null;
        }
        ro.disconnect();
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('pointerdown', onPointerDown);
      };
    }, [maxHearts]);

    return (
      <div className="relative h-full w-full overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>
    );
  }
);

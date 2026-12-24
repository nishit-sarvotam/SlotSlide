import {
  ChevronRight,
  Grid2x2,
  Heart,
  Lightbulb,
  Lock,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas, type GameCanvasHandle } from './components/GameCanvas';
import { soundEngine } from './game/audio';
import { LEVELS } from './game/levels';
import { loadSavedData, recordLevelWin, saveGameData } from './game/storage';
import type { GameScreen, SavedGameData } from './game/types';

const MAX_HEARTS = 3;

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<GameCanvasHandle | null>(null);
  const [saved, setSaved] = useState<SavedGameData>(() => {
    const initial = loadSavedData();
    soundEngine.setMuted(initial.muted);
    return initial;
  });

  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [levelIdx, setLevelIdx] = useState(0);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [moves, setMoves] = useState(0);
  const [cleared, setCleared] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(LEVELS[0].hints ?? 3);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastResult, setLastResult] = useState<{ stars: number; moves: number; timeSec: number }>({
    stars: 3,
    moves: 0,
    timeSec: 0,
  });

  const level = LEVELS[levelIdx];
  const totalPieces = level.pieces.length;
  const totalStarsEarned = LEVELS.reduce((sum, l) => sum + (saved.levels[l.id]?.stars ?? 0), 0);

  useEffect(() => {
    if (screen !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen]);

  const startLevel = useCallback((idx: number) => {
    const safeIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    const lvl = LEVELS[safeIdx];
    soundEngine.unlock();
    setLevelIdx(safeIdx);
    setHearts(MAX_HEARTS);
    setMoves(0);
    setCleared(0);
    setHintsLeft(lvl.hints ?? 3);
    setElapsedSec(0);
    setScreen('PLAYING');
    setTimeout(() => canvasRef.current?.resetLevel(), 0);
  }, []);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    setHearts(MAX_HEARTS);
    setMoves(0);
    setCleared(0);
    setHintsLeft(level.hints ?? 3);
    setElapsedSec(0);
    setScreen('PLAYING');
    canvasRef.current?.resetLevel();
  }, [level.hints]);

  const handleHint = useCallback(() => {
    if (screen !== 'PLAYING' || hintsLeft <= 0) return;
    soundEngine.unlock();
    const ok = canvasRef.current?.triggerHint();
    if (ok) {
      setHintsLeft((prev) => Math.max(0, prev - 1));
    }
  }, [screen, hintsLeft]);

  const toggleMute = useCallback(() => {
    setSaved((prev) => {
      const nextMuted = !prev.muted;
      soundEngine.setMuted(nextMuted);
      const next = { ...prev, muted: nextMuted };
      saveGameData(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        if (screen === 'PLAYING' || screen === 'GAME_OVER') handleRestart();
      } else if (e.key === 'h' || e.key === 'H') {
        if (screen === 'PLAYING') handleHint();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      } else if (e.key === 'Escape') {
        if (screen === 'PLAYING') setScreen('TITLE_MENU');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, handleRestart, handleHint, toggleMute]);

  const handleWin = useCallback(
    (finalMoves: number, mistakes: number) => {
      const stars = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;
      setLastResult({ stars, moves: finalMoves, timeSec: elapsedSec });
      soundEngine.playWin();
      setSaved((prev) => recordLevelWin(prev, level.id, stars, finalMoves, elapsedSec, LEVELS.length));
      if (levelIdx >= LEVELS.length - 1) {
        setScreen('ALL_CLEAR');
      } else {
        setScreen('ROUND_SUMMARY');
      }
    },
    [elapsedSec, level.id, levelIdx]
  );

  const handleOutOfHearts = useCallback(() => {
    setScreen('GAME_OVER');
  }, []);

  return (
    <div className="relative flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#f2dcc0] text-[#7a4e24]">
      {/* Exact 1080x1920 (9:16) portrait stage — fills phones edge-to-edge, framed cleanly on desktop */}
      <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#fff6e6] sm:aspect-[9/16] sm:h-full sm:w-auto sm:max-h-full sm:max-w-full sm:shadow-[0_24px_70px_rgba(138,88,36,0.22)]">
        {/* Authentic Ring Tangle portrait top bar */}
        {screen !== 'TITLE_MENU' && (
          <header className="relative z-20 flex h-18 shrink-0 items-center justify-between gap-2 px-4 pt-2 sm:h-20 sm:px-5">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRestart}
                className="rt-icon-btn flex h-11 w-11 items-center justify-center rounded-2xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e09124] cursor-pointer"
                aria-label="Restart level"
                title="Restart (R)"
              >
                <RotateCcw className="h-5 w-5 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={() => setScreen('TITLE_MENU')}
                className="rt-icon-btn flex h-11 w-11 items-center justify-center rounded-2xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e09124] cursor-pointer"
                aria-label="Back to levels"
                title="Levels (Esc)"
              >
                <Grid2x2 className="h-5 w-5 stroke-[2.4]" />
              </button>
            </div>

            <div className="rt-pill-level flex h-11 items-center justify-center rounded-full px-6">
              <span className="font-display text-lg font-bold tracking-wide text-[#8f5c2d] tabular-nums whitespace-nowrap">
                LEVEL {level.id}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleMute}
              className="rt-icon-btn flex h-11 w-11 items-center justify-center rounded-2xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e09124] cursor-pointer shrink-0"
              aria-label={saved.muted ? 'Unmute audio' : 'Mute audio'}
              title={saved.muted ? 'Unmute (M)' : 'Mute (M)'}
            >
              {saved.muted ? <VolumeX className="h-5 w-5 stroke-[2.4]" /> : <Volume2 className="h-5 w-5 stroke-[2.4]" />}
            </button>
          </header>
        )}

        {/* Full-height portrait puzzle canvas */}
        <main className="relative min-h-0 flex-1 w-full">
          <GameCanvas
            ref={canvasRef}
            level={level}
            active={screen === 'PLAYING'}
            maxHearts={MAX_HEARTS}
            onMove={setMoves}
            onPieceCleared={(c) => setCleared(c)}
            onMistake={(h) => setHearts(h)}
            onWin={handleWin}
            onOutOfHearts={handleOutOfHearts}
          />

          {/* Centered Hearts + gentle subtitle directly above the puzzle */}
          {screen === 'PLAYING' && (
            <div className="pointer-events-none absolute inset-x-0 top-2 flex flex-col items-center gap-2 px-4">
              <div
                className="flex items-center gap-1.5 rounded-full bg-[#f8e8cc]/90 px-3.5 py-1.5 shadow-[inset_0_2px_3px_rgba(168,118,60,0.12)]"
                aria-label={`${hearts} of ${MAX_HEARTS} hearts left`}
              >
                {Array.from({ length: MAX_HEARTS }).map((_, i) => {
                  const intact = i < hearts;
                  return (
                    <Heart
                      key={i}
                      className={`h-5 w-5 transition-transform duration-200 ${
                        intact
                          ? 'fill-[#FF6B8A] text-[#D83D61] scale-100'
                          : 'fill-[#e6d1b0] text-[#d6bb91] scale-90'
                      }`}
                    />
                  );
                })}
              </div>
              {cleared === 0 && (
                <p className="text-center text-xs font-medium text-[#9f7447]">
                  {level.subtitle}
                </p>
              )}
            </div>
          )}

          {/* TITLE MENU overlay floating cleanly over sunlit live Level 1 rings */}
          {screen === 'TITLE_MENU' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#fff5e2]/58 p-5 backdrop-blur-[5px]">
              <div className="animate-modal-pop flex w-full max-w-[360px] flex-col items-center rounded-[34px] border-2 border-[#f2dec0] bg-[#fffcf5]/96 px-7 py-8 text-center shadow-[0_22px_54px_rgba(148,96,38,0.18)]">
                <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-b from-[#6ab0ff] to-[#3984f2] shadow-[0_5px_0_#1e5bbf,0_12px_24px_rgba(57,132,242,0.34)]">
                  <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none" aria-hidden="true">
                    <path
                      d="M11 30 A15 15 0 1 1 35 16"
                      stroke="#FFFFFF"
                      strokeWidth="7.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M11 30 A15 15 0 1 1 35 16"
                      stroke="#286EE0"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <circle cx="14.5" cy="19.5" r="4.2" fill="#F1F5F9" stroke="#5B6675" strokeWidth="1" />
                    <path d="M12.6 19.5 H16.4 M14.5 17.6 V21.4" stroke="#475569" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </div>

                <h1 className="rt-title-stroke font-display text-[44px] font-bold tracking-wide text-white leading-none">
                  SlotSlide
                </h1>
                <p className="mt-3 max-w-[260px] text-sm font-medium leading-relaxed text-[#8f6438]">
                  Slide slotted bars and curved rings free from their screws in the right order.
                </p>

                <div className="mt-6 w-full">
                  <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-[#9a6e40] tabular-nums">
                    <span>Select Level</span>
                    <span>{totalStarsEarned} / {LEVELS.length * 3} stars</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {LEVELS.map((lvl, idx) => {
                      const prog = saved.levels[lvl.id];
                      const unlocked = lvl.id <= saved.unlockedLevel;
                      const isSelected = idx === levelIdx;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => {
                            setLevelIdx(idx);
                            startLevel(idx);
                          }}
                          className={`flex h-15 flex-col items-center justify-center rounded-2xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e09124] tabular-nums ${
                            unlocked
                              ? isSelected
                                ? 'bg-gradient-to-b from-[#69d95f] to-[#47be3d] text-white shadow-[0_4px_0_#2b8c25,0_8px_16px_rgba(71,190,61,0.28)] cursor-pointer hover:brightness-105'
                                : 'bg-[#faecd4] text-[#7a4e24] shadow-[0_3px_0_#e6cfa8] hover:bg-[#f6e3c2] cursor-pointer'
                              : 'bg-[#f5ebd9]/70 text-[#bfa686] cursor-not-allowed'
                          }`}
                          aria-label={`Level ${lvl.id}: ${lvl.title}${unlocked ? '' : ' (locked)'}`}
                        >
                          {unlocked ? (
                            <>
                              <span className="font-display text-lg font-bold leading-none">{lvl.id}</span>
                              <div className="mt-1 flex items-center gap-0.5">
                                {[0, 1, 2].map((s) => (
                                  <Star
                                    key={s}
                                    className={`h-2.5 w-2.5 ${
                                      prog && s < prog.stars
                                        ? isSelected
                                          ? 'fill-[#FFE359] text-[#E0A309]'
                                          : 'fill-[#FFB824] text-[#DE9200]'
                                        : isSelected
                                          ? 'fill-[#2e9928]/40 text-[#2e9928]/40'
                                          : 'fill-[#dec6a0] text-[#dec6a0]'
                                    }`}
                                  />
                                ))}
                              </div>
                            </>
                          ) : (
                            <Lock className="h-4 w-4" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startLevel(Math.min(LEVELS.length - 1, saved.unlockedLevel - 1))}
                  className="mt-6 flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#69d95f] to-[#43ba3a] px-6 font-display text-lg font-bold tracking-wide text-white shadow-[0_5px_0_#288722,0_10px_22px_rgba(67,186,58,0.34)] transition-all hover:brightness-105 active:translate-y-[2px] active:shadow-[0_2px_0_#288722] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b8c25] cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span>{saved.levels[1]?.completed ? 'Continue' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  className="mt-4 flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#9a6e40] transition-colors hover:bg-[#f8ebd5] cursor-pointer"
                >
                  {saved.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  <span>{saved.muted ? 'Sound off' : 'Sound on'}</span>
                </button>
              </div>
            </div>
          )}

          {/* LEVEL COMPLETE / ALL CLEAR overlay */}
          {(screen === 'ROUND_SUMMARY' || screen === 'ALL_CLEAR') && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#fff5e2]/64 p-5 backdrop-blur-[5px]">
              <div className="animate-modal-pop flex w-full max-w-[330px] flex-col items-center rounded-[32px] border-2 border-[#f2dec0] bg-[#fffcf5] px-7 py-8 text-center shadow-[0_20px_50px_rgba(148,96,38,0.2)]">
                <div className="mb-3 flex items-center gap-2">
                  {[0, 1, 2].map((s) => (
                    <Star
                      key={s}
                      className={`h-10 w-10 transition-transform ${
                        s < lastResult.stars
                          ? 'fill-[#FFD233] text-[#DE9A00] scale-100 drop-shadow-[0_3px_0_rgba(181,123,0,0.4)]'
                          : 'fill-[#f0dfc2] text-[#e5cfa9] scale-90'
                      }`}
                    />
                  ))}
                </div>
                <h2 className="font-display text-3xl font-bold tracking-wide text-[#754720]">
                  {screen === 'ALL_CLEAR' ? 'All Cleared!' : 'Awesome!'}
                </h2>
                <p className="mt-1 text-sm font-medium text-[#9c6f42]">
                  {screen === 'ALL_CLEAR'
                    ? `You finished all 5 levels with ${totalStarsEarned} of 15 stars.`
                    : `${level.title} unlocked cleanly.`}
                </p>

                <div className="mt-5 flex w-full items-center justify-center gap-6 rounded-2xl bg-[#faf0de] py-3.5 text-sm tabular-nums">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-[#a57b4f]">Moves</span>
                    <span className="font-display text-xl font-bold text-[#754720]">{lastResult.moves}</span>
                  </div>
                  <div className="h-7 w-px bg-[#e7d0ae]" />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-[#a57b4f]">Time</span>
                    <span className="font-display text-xl font-bold text-[#754720]">{formatTime(lastResult.timeSec)}</span>
                  </div>
                </div>

                <div className="mt-6 flex w-full flex-col gap-3">
                  {screen === 'ROUND_SUMMARY' ? (
                    <button
                      type="button"
                      onClick={() => startLevel(levelIdx + 1)}
                      className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#69d95f] to-[#43ba3a] font-display text-lg font-bold text-white shadow-[0_4px_0_#288722,0_8px_18px_rgba(67,186,58,0.3)] transition-all hover:brightness-105 active:translate-y-[2px] cursor-pointer"
                    >
                      <span>Next Level</span>
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startLevel(0)}
                      className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-[#6ab0ff] to-[#3984f2] font-display text-lg font-bold text-white shadow-[0_4px_0_#1e5bbf,0_8px_18px_rgba(57,132,242,0.3)] transition-all hover:brightness-105 active:translate-y-[2px] cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Play Again</span>
                    </button>
                  )}

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="rt-icon-btn flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl text-sm font-bold cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Replay</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('TITLE_MENU')}
                      className="rt-icon-btn flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl text-sm font-bold cursor-pointer"
                    >
                      <Grid2x2 className="h-4 w-4" />
                      <span>Levels</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* OUT OF HEARTS overlay */}
          {screen === 'GAME_OVER' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#fff5e2]/64 p-5 backdrop-blur-[5px]">
              <div className="animate-modal-pop flex w-full max-w-[330px] flex-col items-center rounded-[32px] border-2 border-[#f2dec0] bg-[#fffcf5] px-7 py-8 text-center shadow-[0_20px_50px_rgba(148,96,38,0.2)]">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffe6ec] text-[#FF6B8A]">
                  <Heart className="h-7 w-7 fill-[#FF6B8A]" />
                </div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-[#754720]">
                  Out of Hearts
                </h2>
                <p className="mt-1.5 text-sm font-medium text-[#9c6f42]">
                  Check the groove exit arrows before tapping and clear blocked pieces first.
                </p>

                <div className="mt-6 flex w-full flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#ffab4f] to-[#ff8724] font-display text-lg font-bold text-white shadow-[0_4px_0_#cc5f0c,0_8px_18px_rgba(255,135,36,0.3)] transition-all hover:brightness-105 active:translate-y-[2px] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Try Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('TITLE_MENU')}
                    className="rt-icon-btn flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold cursor-pointer"
                  >
                    <Grid2x2 className="h-4 w-4" />
                    <span>Select Level</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Signature Ring Tangle portrait ring-patterned footer band */}
        {screen !== 'TITLE_MENU' && (
          <footer className="rt-ring-band relative z-20 flex h-20 shrink-0 items-center justify-between gap-3 border-t-2 border-[#f2dec0] px-5">
            <div className="flex flex-col text-left leading-tight tabular-nums">
              <span className="font-display text-base font-bold text-[#7a4e24]">
                {cleared} / {totalPieces} cleared
              </span>
              <span className="text-xs font-semibold text-[#a07446]">
                {moves} moves · {formatTime(elapsedSec)}
              </span>
            </div>

            <button
              type="button"
              disabled={hintsLeft <= 0 || screen !== 'PLAYING'}
              onClick={handleHint}
              className={`flex h-12 items-center gap-2 rounded-2xl px-5 font-display text-base font-bold tracking-wide transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e09124] whitespace-nowrap shrink-0 tabular-nums ${
                hintsLeft > 0 && screen === 'PLAYING'
                  ? 'bg-gradient-to-b from-[#ffe05c] to-[#ffc81f] text-[#754700] shadow-[0_4px_0_#d19400,0_8px_16px_rgba(255,196,20,0.3)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_#d19400] cursor-pointer'
                  : 'bg-[#efe1c8] text-[#b4966e] cursor-not-allowed'
              }`}
              title="Show an unobstructed piece (H)"
            >
              <Lightbulb className={`h-4.5 w-4.5 ${hintsLeft > 0 ? 'fill-[#fff9d6] text-[#8f5800]' : ''}`} />
              <span>Hint ({hintsLeft})</span>
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}

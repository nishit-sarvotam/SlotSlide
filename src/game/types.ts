export interface Vec2 {
  x: number;
  y: number;
}

export type PieceColorId =
  | 'coral'
  | 'cobalt'
  | 'amber'
  | 'emerald'
  | 'violet'
  | 'tangerine'
  | 'teal'
  | 'rose';

export interface PiecePalette {
  base: string;
  highlight: string;
  rim: string;
  rimDark: string;
  groove: string;
  grooveWall: string;
  arrow: string;
}

export type PieceKind = 'bar' | 'ring';

export interface BarPieceDef {
  id: string;
  kind: 'bar';
  color: PieceColorId;
  /** Centerline control points in board space (0..600). First point = closed end, last point = open exit mouth. */
  points: Vec2[];
  /** Corner fillet radius for L/S/U bends. */
  cornerRadius?: number;
  /** Half-width of the solid piece body. */
  radius?: number;
  /** Half-width of the carved groove channel. */
  grooveRadius?: number;
  /** Fraction along the arc length [0..1] where the fixed screw starts. */
  screwFrac?: number;
}

export interface RingPieceDef {
  id: string;
  kind: 'ring';
  color: PieceColorId;
  /** Center of the circular ring arc in board space (0..600). */
  center: Vec2;
  /** Radius of the ring centerline. */
  arcRadius: number;
  /** Closed end angle in radians (standard math angles, +y down). */
  startAngle: number;
  /** Open exit mouth angle in radians. Direction of sweep is sign(endAngle - startAngle). */
  endAngle: number;
  /** Half-width of the ring tube body. */
  radius?: number;
  /** Half-width of the carved groove channel. */
  grooveRadius?: number;
  /** Screw position as a fraction [0..1] from startAngle (0) to endAngle (1). */
  screwFrac?: number;
}

export type PieceDef = BarPieceDef | RingPieceDef;

export interface LevelDef {
  id: number;
  title: string;
  subtitle: string;
  boardSize: number;
  pieces: PieceDef[];
  /** Optional decorative concentric guide ring radii centered on the board. */
  guideRings?: number[];
  /** Free hints available on this level. */
  hints?: number;
}

export interface SampledPath {
  points: Vec2[];
  cumLen: number[];
  totalLen: number;
}

export interface PieceRuntime {
  def: PieceDef;
  kind: PieceKind;
  color: PieceColorId;
  radius: number;
  grooveRadius: number;
  screwPos: Vec2;
  /** Base spine in world coordinates (closed end -> open exit mouth). */
  baseSpine: SampledPath;
  /** Arc length along baseSpine where screw initially sits (for bar). */
  screwS: number;
  /** Exit tangent unit vector at open end (for bar flyout). */
  exitTangent: Vec2;
  /** Ring specific values. */
  ringCenter?: Vec2;
  ringArcRadius?: number;
  ringStartAngle?: number;
  ringEndAngle?: number;
  ringScrewAngle?: number;
  /** Angle delta required to bring open mouth cleanly past the screw (for ring). */
  ringUnlockDelta?: number;
  /** Dynamic runtime state */
  status: 'idle' | 'sliding_free' | 'sliding_blocked' | 'returning' | 'cleared';
  /** Current normalized slide progress: 0 = rest, 1 = screw just cleared open mouth, >1 = flying off board. */
  progress: number;
  /** Animation elapsed time in current status. */
  animTime: number;
  /** For blocked slide: max progress reached before colliding. */
  blockedProgress: number;
  /** For blocked slide: progress at impact bounce peak. */
  collisionPoint?: Vec2;
  /** Brief flash intensity [0..1] when blocking another piece or being hit. */
  flash: number;
  /** Hover lift [0..1] smoothed. */
  hoverAmt: number;
  /** Subtle hint pulse. */
  hinted: boolean;
  /** Optional pop/lift amount when cleared. */
  lift: number;
  /** Opacity [0..1]. */
  opacity: number;
  /** Current visual world translation (for bar) or rotation (for ring). */
  tx: number;
  ty: number;
  rot: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'dot' | 'ring' | 'spark';
}

export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER' | 'ALL_CLEAR';

export interface LevelProgress {
  completed: boolean;
  stars: number; // 0..3
  bestMoves: number;
  bestTimeSec: number;
}

export interface SavedGameData {
  unlockedLevel: number; // 1-indexed
  levels: Record<number, LevelProgress>;
  muted: boolean;
}

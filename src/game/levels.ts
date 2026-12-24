import type { LevelDef } from './types';

const PI = Math.PI;
const BOARD = 600;

/**
 * Five handcrafted puzzles blending Slide Free groove-exit mechanics with
 * Ring Tangle interlocking ring geometry.
 *
 * Coordinate convention:
 *  - Board space: 0..600 x 0..600 (center = 300, 300)
 *  - Bar pieces: points[0] = closed end (screw near here), points[last] = open mouth.
 *    When tapped, the bar slides toward points[0] (moving screw out through open mouth).
 *  - Ring pieces: rotates around `center` so `endAngle` (open mouth) clears `startAngle` (screw).
 *    sign(endAngle - startAngle) > 0 => rotates CCW (-angle).
 *    sign(endAngle - startAngle) < 0 => rotates CW (+angle).
 */
export const LEVELS: LevelDef[] = [
  // =========================================================================
  // LEVEL 1 — First Glide (4 pieces: 3 straight bars + 1 curved ring)
  // Clean visual intro: emerald ring & amber bar unlock cobalt & coral.
  // =========================================================================
  {
    id: 1,
    title: 'First Glide',
    subtitle: 'Tap a piece to slide it free from its screw',
    boardSize: BOARD,
    guideRings: [112, 186],
    hints: 3,
    pieces: [
      // Vertical cobalt bar on left — slides UP (FREE!)
      {
        id: 'l1_cobalt_left',
        kind: 'bar',
        color: 'cobalt',
        points: [
          { x: 165, y: 155 },
          { x: 165, y: 315 },
        ],
        screwFrac: 0.16,
        radius: 23,
      },
      // Top horizontal coral bar — slides LEFT (blocked by l1_cobalt_left!)
      {
        id: 'l1_coral_top',
        kind: 'bar',
        color: 'coral',
        points: [
          { x: 255, y: 205 },
          { x: 430, y: 205 },
        ],
        screwFrac: 0.16,
        radius: 23,
      },
      // Middle-right amber bar — slides RIGHT (FREE!)
      {
        id: 'l1_amber_mid',
        kind: 'bar',
        color: 'amber',
        points: [
          { x: 435, y: 300 },
          { x: 265, y: 300 },
        ],
        screwFrac: 0.16,
        radius: 23,
      },
      // Hero emerald ring arc below — rotates CCW toward right-bottom, free right away or blocked by amber!
      {
        id: 'l1_emerald_ring',
        kind: 'ring',
        color: 'emerald',
        center: { x: 300, y: 300 },
        arcRadius: 170,
        startAngle: PI * 0.24,
        endAngle: PI * 0.86,
        screwFrac: 0.15,
        radius: 22,
      },
    ],
  },

  // =========================================================================
  // LEVEL 2 — Pinwheel (6 pieces: 5 interlocking bars + 1 L-bracket)
  // Classic Slide Free cascade around the board.
  // =========================================================================
  {
    id: 2,
    title: 'Pinwheel',
    subtitle: 'Free the outer bars to break the lock',
    boardSize: BOARD,
    guideRings: [98, 172, 232],
    hints: 3,
    pieces: [
      // Top horizontal coral bar — slides LEFT (blocked by l2_violet!)
      {
        id: 'l2_coral',
        kind: 'bar',
        color: 'coral',
        points: [
          { x: 245, y: 195 },
          { x: 405, y: 195 },
        ],
        screwFrac: 0.16,
        radius: 22,
      },
      // Right vertical amber bar — slides UP (FREE!)
      {
        id: 'l2_amber',
        kind: 'bar',
        color: 'amber',
        points: [
          { x: 468, y: 145 },
          { x: 468, y: 320 },
        ],
        screwFrac: 0.16,
        radius: 22,
      },
      // Bottom horizontal cobalt bar — slides RIGHT (FREE!)
      {
        id: 'l2_cobalt',
        kind: 'bar',
        color: 'cobalt',
        points: [
          { x: 375, y: 382 },
          { x: 215, y: 382 },
        ],
        screwFrac: 0.16,
        radius: 22,
      },
      // Left vertical violet bar — slides DOWN (blocked by l2_emerald_l!)
      {
        id: 'l2_violet',
        kind: 'bar',
        color: 'violet',
        points: [
          { x: 142, y: 342 },
          { x: 142, y: 185 },
        ],
        screwFrac: 0.16,
        radius: 22,
      },
      // Center teal straight bar — slides RIGHT (blocked by l2_amber!)
      {
        id: 'l2_teal',
        kind: 'bar',
        color: 'teal',
        points: [
          { x: 382, y: 290 },
          { x: 228, y: 290 },
        ],
        screwFrac: 0.16,
        radius: 22,
      },
      // Bottom-right L-bracket — closed at (468, 412), corner at (468, 474), open at (142, 474) => exits UP then RIGHT!
      {
        id: 'l2_emerald_l',
        kind: 'bar',
        color: 'emerald',
        points: [
          { x: 468, y: 400 },
          { x: 468, y: 472 },
          { x: 145, y: 472 },
        ],
        cornerRadius: 40,
        screwFrac: 0.12,
        radius: 21,
      },
    ],
  },

  // =========================================================================
  // LEVEL 3 — Half Moon (7 pieces: concentric C-rings + radial blocker bars)
  // Signature Ring Tangle aesthetic with interlocking CW & CCW curved arcs!
  // =========================================================================
  {
    id: 3,
    title: 'Half Moon',
    subtitle: 'Rotate curved rings around their screws',
    boardSize: BOARD,
    guideRings: [118, 204],
    hints: 3,
    pieces: [
      // Outer top coral C-ring: rotates CW toward right (blocked by l3_bar_right!)
      {
        id: 'l3_ring_top',
        kind: 'ring',
        color: 'coral',
        center: { x: 300, y: 300 },
        arcRadius: 204,
        startAngle: -PI * 0.22,
        endAngle: -PI * 0.64,
        screwFrac: 0.14,
        radius: 21,
      },
      // Outer bottom teal C-ring: rotates CW toward left (blocked by l3_bar_left!)
      {
        id: 'l3_ring_bot',
        kind: 'ring',
        color: 'teal',
        center: { x: 300, y: 300 },
        arcRadius: 204,
        startAngle: PI * 0.78,
        endAngle: PI * 0.36,
        screwFrac: 0.14,
        radius: 21,
      },
      // Inner left cobalt C-ring: rotates CCW toward bottom-left
      {
        id: 'l3_ring_inner_l',
        kind: 'ring',
        color: 'cobalt',
        center: { x: 300, y: 300 },
        arcRadius: 118,
        startAngle: PI * 0.76,
        endAngle: PI * 1.12,
        screwFrac: 0.18,
        radius: 20,
      },
      // Inner right amber C-ring: rotates CCW toward top-right
      {
        id: 'l3_ring_inner_r',
        kind: 'ring',
        color: 'amber',
        center: { x: 300, y: 300 },
        arcRadius: 118,
        startAngle: -PI * 0.24,
        endAngle: PI * 0.12,
        screwFrac: 0.18,
        radius: 20,
      },
      // Right horizontal emerald locking pin — exits RIGHT (FREE! Unlocks l3_ring_top!)
      {
        id: 'l3_bar_right',
        kind: 'bar',
        color: 'emerald',
        points: [
          { x: 525, y: 300 },
          { x: 472, y: 300 },
        ],
        screwFrac: 0.22,
        radius: 20,
      },
      // Left horizontal violet locking pin — exits LEFT (FREE! Unlocks l3_ring_bot!)
      {
        id: 'l3_bar_left',
        kind: 'bar',
        color: 'violet',
        points: [
          { x: 75, y: 300 },
          { x: 128, y: 300 },
        ],
        screwFrac: 0.22,
        radius: 20,
      },
      // Center vertical tangerine bar — exits UP (blocked by l3_ring_top!)
      {
        id: 'l3_bar_center',
        kind: 'bar',
        color: 'tangerine',
        points: [
          { x: 300, y: 262 },
          { x: 300, y: 342 },
        ],
        screwFrac: 0.18,
        radius: 20,
      },
    ],
  },

  // =========================================================================
  // LEVEL 4 — Corner Turn (8 pieces: 4 L-brackets + 2 C-rings + 2 core bars)
  // Guide the brackets smoothly around corners to free the center rings!
  // =========================================================================
  {
    id: 4,
    title: 'Corner Turn',
    subtitle: 'Guide L-brackets cleanly around corners',
    boardSize: BOARD,
    guideRings: [118, 215],
    hints: 3,
    pieces: [
      // Top-left violet L-bracket — slides RIGHT then UP (blocked by l4_ring_top!)
      {
        id: 'l4_violet_l',
        kind: 'bar',
        color: 'violet',
        points: [
          { x: 228, y: 108 },
          { x: 108, y: 108 },
          { x: 108, y: 225 },
        ],
        cornerRadius: 46,
        screwFrac: 0.14,
        radius: 20,
      },
      // Top-right coral L-bracket — slides DOWN then RIGHT (blocked by l4_ring_top!)
      {
        id: 'l4_coral_l',
        kind: 'bar',
        color: 'coral',
        points: [
          { x: 492, y: 225 },
          { x: 492, y: 108 },
          { x: 372, y: 108 },
        ],
        cornerRadius: 46,
        screwFrac: 0.14,
        radius: 20,
      },
      // Bottom-right emerald L-bracket — slides LEFT then DOWN (blocked by l4_ring_bot!)
      {
        id: 'l4_emerald_l',
        kind: 'bar',
        color: 'emerald',
        points: [
          { x: 372, y: 492 },
          { x: 492, y: 492 },
          { x: 492, y: 375 },
        ],
        cornerRadius: 46,
        screwFrac: 0.14,
        radius: 20,
      },
      // Bottom-left amber L-bracket — slides UP then LEFT (blocked by l4_ring_bot!)
      {
        id: 'l4_amber_l',
        kind: 'bar',
        color: 'amber',
        points: [
          { x: 108, y: 375 },
          { x: 108, y: 492 },
          { x: 228, y: 492 },
        ],
        cornerRadius: 46,
        screwFrac: 0.14,
        radius: 20,
      },
      // Middle-top cobalt ring — sweeps CCW toward left (-0.78PI) (short sweep stays in top half!)
      {
        id: 'l4_ring_top',
        kind: 'ring',
        color: 'cobalt',
        center: { x: 300, y: 300 },
        arcRadius: 118,
        startAngle: -PI * 0.72,
        endAngle: -PI * 0.28,
        screwFrac: 0.16,
        radius: 20,
      },
      // Middle-bottom rose ring — sweeps CCW toward right (+0.28PI) (short sweep stays in bottom half!)
      {
        id: 'l4_ring_bot',
        kind: 'ring',
        color: 'rose',
        center: { x: 300, y: 300 },
        arcRadius: 118,
        startAngle: PI * 0.28,
        endAngle: PI * 0.72,
        screwFrac: 0.16,
        radius: 20,
      },
      // Inner horizontal teal bar — slides LEFT (FREE! opens sightline)
      {
        id: 'l4_core_teal',
        kind: 'bar',
        color: 'teal',
        points: [
          { x: 245, y: 270 },
          { x: 355, y: 270 },
        ],
        screwFrac: 0.18,
        radius: 19,
      },
      // Inner horizontal tangerine bar — slides RIGHT (FREE!)
      {
        id: 'l4_core_tang',
        kind: 'bar',
        color: 'tangerine',
        points: [
          { x: 355, y: 330 },
          { x: 245, y: 330 },
        ],
        screwFrac: 0.18,
        radius: 19,
      },
    ],
  },

  // =========================================================================
  // LEVEL 5 — Grand Tangle (10 pieces: 3 concentric rings + radial pins)
  // Signature interlocking mandala — every ring clears space for the next!
  // =========================================================================
  {
    id: 5,
    title: 'Grand Tangle',
    subtitle: 'Untangle every concentric ring and bar',
    boardSize: BOARD,
    guideRings: [142, 218],
    hints: 4,
    pieces: [
      // Outer Ring A (top) — coral: CW toward top-right (blocked by l5_out_amber!)
      {
        id: 'l5_out_coral',
        kind: 'ring',
        color: 'coral',
        center: { x: 300, y: 300 },
        arcRadius: 218,
        startAngle: -PI * 0.36,
        endAngle: -PI * 0.66,
        screwFrac: 0.18,
        radius: 19,
      },
      // Outer Ring B (right) — amber: CW toward bottom-right (blocked by l5_out_teal!)
      {
        id: 'l5_out_amber',
        kind: 'ring',
        color: 'amber',
        center: { x: 300, y: 300 },
        arcRadius: 218,
        startAngle: PI * 0.14,
        endAngle: -PI * 0.14,
        screwFrac: 0.18,
        radius: 19,
      },
      // Outer Ring C (bottom) — teal: rotates CCW into clear bottom-right gap (FREE leader!)
      {
        id: 'l5_out_teal',
        kind: 'ring',
        color: 'teal',
        center: { x: 300, y: 300 },
        arcRadius: 218,
        startAngle: PI * 0.42,
        endAngle: PI * 0.64,
        screwFrac: 0.18,
        radius: 19,
      },
      // Outer Ring D (left) — violet: CW toward top-left (blocked by l5_out_coral!)
      {
        id: 'l5_out_violet',
        kind: 'ring',
        color: 'violet',
        center: { x: 300, y: 300 },
        arcRadius: 218,
        startAngle: PI * 1.12,
        endAngle: PI * 0.88,
        screwFrac: 0.18,
        radius: 19,
      },
      // Inner top vertical pin — rose, slides UP (blocked by l5_mid_emerald!)
      {
        id: 'l5_pin_top',
        kind: 'bar',
        color: 'rose',
        points: [
          { x: 300, y: 222 },
          { x: 300, y: 278 },
        ],
        screwFrac: 0.18,
        radius: 18,
      },
      // Middle Ring 1 (upper) — emerald, rotates CW toward right (blocked by l5_in_right!)
      {
        id: 'l5_mid_emerald',
        kind: 'ring',
        color: 'emerald',
        center: { x: 300, y: 300 },
        arcRadius: 142,
        startAngle: -PI * 0.28,
        endAngle: -PI * 0.70,
        screwFrac: 0.18,
        radius: 19,
      },
      // Middle Ring 2 (lower) — cobalt, rotates CCW toward right (blocked by l5_in_right!)
      {
        id: 'l5_mid_cobalt',
        kind: 'ring',
        color: 'cobalt',
        center: { x: 300, y: 300 },
        arcRadius: 142,
        startAngle: PI * 0.28,
        endAngle: PI * 0.70,
        screwFrac: 0.18,
        radius: 19,
      },
      // Inner left horizontal bar — tangerine, slides LEFT (blocked by l5_out_violet!)
      {
        id: 'l5_in_left',
        kind: 'bar',
        color: 'tangerine',
        points: [
          { x: 140, y: 300 },
          { x: 212, y: 300 },
        ],
        screwFrac: 0.18,
        radius: 18,
      },
      // Inner right horizontal bar — amber, slides RIGHT (blocked by l5_out_amber!)
      {
        id: 'l5_in_right',
        kind: 'bar',
        color: 'amber',
        points: [
          { x: 460, y: 300 },
          { x: 388, y: 300 },
        ],
        screwFrac: 0.18,
        radius: 18,
      },
      // Inner bottom vertical bar — coral, slides DOWN (blocked by l5_mid_cobalt!)
      {
        id: 'l5_in_bot',
        kind: 'bar',
        color: 'coral',
        points: [
          { x: 300, y: 378 },
          { x: 300, y: 336 },
        ],
        screwFrac: 0.22,
        radius: 18,
      },
    ],
  },
];

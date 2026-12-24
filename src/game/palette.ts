import type { PieceColorId, PiecePalette } from './types';

/**
 * Exact sunny toybox candy palette sampled from Ring Tangle - Circle Puzzle:
 * bright rounded sky blue, sunburst yellow, leaf lime green, tangerine orange,
 * grape lavender purple, cerulean cyan, and warm berry coral.
 */
export const PIECE_PALETTES: Record<PieceColorId, PiecePalette> = {
  coral: {
    base: '#FF6B8A',
    highlight: '#FFB0C1',
    rim: '#DE4265',
    rimDark: '#B3294A',
    groove: '#8A1D37',
    grooveWall: '#C9385A',
    arrow: '#FFF1F4',
  },
  cobalt: {
    base: '#4794FF',
    highlight: '#96C7FF',
    rim: '#286EE0',
    rimDark: '#1A52B3',
    groove: '#133E8A',
    grooveWall: '#2563CC',
    arrow: '#EDF5FF',
  },
  amber: {
    base: '#FFD233',
    highlight: '#FFF08A',
    rim: '#E0A309',
    rimDark: '#B57B00',
    groove: '#8A5C00',
    grooveWall: '#CC9100',
    arrow: '#FFFBE6',
  },
  emerald: {
    base: '#54CF4A',
    highlight: '#A3EF98',
    rim: '#2FA32C',
    rimDark: '#207D20',
    groove: '#165E16',
    grooveWall: '#2B9128',
    arrow: '#EEFFEB',
  },
  violet: {
    base: '#9B5DF5',
    highlight: '#CEA8FF',
    rim: '#7536D4',
    rimDark: '#5620A6',
    groove: '#3F1480',
    grooveWall: '#6B2EC4',
    arrow: '#F5EDFF',
  },
  tangerine: {
    base: '#FF9233',
    highlight: '#FFC88C',
    rim: '#DE6810',
    rimDark: '#B04B04',
    groove: '#853600',
    grooveWall: '#CC5B0A',
    arrow: '#FFF4E8',
  },
  teal: {
    base: '#33C0F0',
    highlight: '#8FE5FF',
    rim: '#1393C4',
    rimDark: '#0B6E96',
    groove: '#075270',
    grooveWall: '#1285B3',
    arrow: '#E8FAFF',
  },
  rose: {
    base: '#F564B3',
    highlight: '#FFA8D7',
    rim: '#CF3A8E',
    rimDark: '#A1236C',
    groove: '#7A1750',
    grooveWall: '#BF3482',
    arrow: '#FFF0F8',
  },
};

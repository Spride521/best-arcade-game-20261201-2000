// NOVA BREAKER — tuning constants, palette and the eight wave layouts.
// One wave layout is a grid of characters, one row per line:
//   . empty   1 normal brick (1 hit)   2 alloy brick (2 hits)   3 crystal brick (3 hits)
//   V volatile brick (explodes its neighbours)   P phantom brick (slides sideways)   X nova core (unbreakable)

export const GAME = {
  livesStart: 3,
  maxBalls: 6,
  wavesTotal: 8,
  comboWindowMs: 2500,
  comboMax: 8,
  ballBaseSpeed: 430,
  ballSpeedPerWave: 26,
  ballSpeedPerBrick: 1.6,
  ballMaxSpeed: 780,
  paddleBaseWidth: 110,
  paddleSpeed: 620,
  laserDurationMs: 9000,
  wideDurationMs: 12000,
  slowDurationMs: 10000,
  magnetDurationMs: 12000,
  powerUpFallSpeed: 150,
  powerUpDropChance: 0.16,
  extraLifeDropChance: 0.02,
};

export const PALETTE = {
  background: '#05060f',
  wall: '#1b2340',
  hudText: '#eaf6ff',
  hudDim: '#8fa3c8',
  cyan: '#22e6ff',
  magenta: '#ff2e88',
  lime: '#a6ff3f',
  amber: '#ffb020',
  violet: '#8b5cff',
  white: '#ffffff',
  danger: '#ff4d5e',
  // Brick colours by row, top row first.
  rowColors: ['#ff2e88', '#ff7a1a', '#ffb020', '#a6ff3f', '#22e6ff', '#8b5cff', '#ff5ce1', '#37ffd2'],
};

export const BRICK_POINTS = { normal: 50, alloy: 120, crystal: 200, volatile: 150, phantom: 180, core: 0 };
export const BRICK_HITS = { normal: 1, alloy: 2, crystal: 3, volatile: 1, phantom: 1, core: Infinity };

// Power-up kinds: letter shown on the falling capsule, colour, and what it does.
export const POWER_UPS = {
  W: { label: 'WIDE', color: '#22e6ff' },
  M: { label: 'MULTI', color: '#ff2e88' },
  L: { label: 'LASER', color: '#ffb020' },
  S: { label: 'SLOW', color: '#a6ff3f' },
  G: { label: 'MAGNET', color: '#8b5cff' },
  E: { label: '1UP', color: '#ffffff' },
};

export const WAVES = [
  {
    name: 'FIRST LIGHT',
    speed: 1.0,
    rows: [
      '............',
      '.1111111111.',
      '.1111111111.',
      '..11111111..',
      '............',
    ],
  },
  {
    name: 'DOUBLE SHELL',
    speed: 1.06,
    rows: [
      '............',
      '.2222222222.',
      '.1111111111.',
      '.1111111111.',
      '..11111111..',
      '............',
    ],
  },
  {
    name: 'VOLATILE FIELD',
    speed: 1.12,
    rows: [
      '............',
      '.1V111111V1.',
      '.1111111111.',
      '..22222222..',
      '..1V1111V1..',
      '............',
    ],
  },
  {
    name: 'CRYSTAL RAIN',
    speed: 1.18,
    rows: [
      '............',
      '.3333333333.',
      '.1212121212.',
      '.1111111111.',
      '..11111111..',
      '............',
    ],
  },
  {
    name: 'PHANTOM LANES',
    speed: 1.25,
    rows: [
      '............',
      '.P11P11P11P.',
      '.1111111111.',
      '..22222222..',
      '.1V111111V1.',
      '............',
    ],
  },
  {
    name: 'NOVA CORE',
    speed: 1.32,
    rows: [
      '............',
      '.X11111111X.',
      '.2323232323.',
      '.1111111111.',
      '..P111111P..',
      '..1V1111V1..',
    ],
  },
  {
    name: 'STORM WALL',
    speed: 1.4,
    rows: [
      '............',
      '.3333333333.',
      '.2V222222V2.',
      '.P11111111P.',
      '.1212121212.',
      '..11111111..',
    ],
  },
  {
    name: 'THE LAST NOVA',
    speed: 1.48,
    rows: [
      '.X33333333X.',
      '.3V333333V3.',
      '.2323232323.',
      '.P11111111P.',
      '.1V111111V1.',
      '..33333333..',
    ],
  },
];

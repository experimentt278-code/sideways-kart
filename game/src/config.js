// SIDEWAYS - palette, tuning and the circuit.
//
// Everything a racer would want to change lives here: the colours, the numbers that decide how the
// kart feels, and the shape of the track. render.js, kart.js and track.js read this file and never
// carry a number of their own that belongs here.

export const PALETTE = {
  skyTop: '#1f9bf0',
  skyLow: '#8ed6ff',
  haze: '#ffedbe',
  sun: '#fff6be',
  hill: '#7cb342',
  vergeNear: '#63c24a',
  vergeFar: '#2e8b35',
  asphalt: '#3d434d',
  asphaltFar: '#767e8a',
  groove: 'rgba(20,22,28,0.18)',
  kerbRed: '#e63946',
  kerbWhite: '#f8f9fa',
  paint: 'rgba(255,255,255,0.85)',
  kartRed: '#ff2d2d',
  kartDeck: '#ffffff',
  kartTrim: '#23262e',
  tyre: '#101114',
  tyreRim: '#2c3038',
  helmet: '#f8fafc',
  visor: '#0b0d11',
  // the one bright thing on the track: main's note on the v7 still
  itemBox: '#ff2d95',
  itemBoxEdge: '#ffffff',
  itemGlyph: '#ffd166',
  boostLow: '#ffd166',
  boostMid: '#ff8c1a',
  boostHigh: '#ff2d2d',
  hudPanel: 'rgba(10,12,18,0.62)',
  hudEdge: 'rgba(255,255,255,0.22)',
  hudLabel: '#9fe7ff',
  hudValue: '#ffffff',
  hudWarn: '#ffd166',
  smoke: 'rgba(255,255,255,',
  grit: 'rgba(255,214,140,',
  rival: ['#1e88e5', '#8e24aa', '#ffb300', '#06d6a0', '#ef476f', '#118ab2', '#9e9e9e'],
  rivalTrim: ['#e3f2fd', '#f3e5f5', '#fff8e1', '#e0f2f1', '#ffebee', '#e3f2fd', '#f5f5f5'],
};

// The kart: speeds are world units a second, and the track is 1,000 units wide at its widest.
export const TUNING = {
  topSpeed: 640,
  boostSpeed: 880,
  accel: 420,
  brake: 760,
  reverseSpeed: 180,
  // grip falls as speed rises, which is what makes a hard turn at speed a slide
  gripHigh: 7.2,
  gripLow: 2.4,
  driftGrip: 0.9,
  driftSteer: 1.22,
  // holding a slide with the throttle charges the bar; letting go of the throttle spends it
  boostChargePerSecond: 0.55,
  boostSpendPerSecond: 1.6,
  boostMinToFire: 0.25,
  offTrackSpeedScale: 0.55,
  kartLength: 46,
  kartWidth: 30,
  rivalCount: 7,
  rivalSpeedSpread: 0.92,
};

export const RACE = {
  laps: 3,
  fieldSize: 8,
  countdownSeconds: 3,
  lapMessageSeconds: 1.6,
};

// The circuit: centre-line points in world units, y up the page as it is drawn, with a width that
// narrows through the corners. Six corners, a long start straight, and a hairpin at the far end.
export const TRACK = {
  width: 1000,
  halfWidth: 500,
  startLineAt: 0.02,
  points: [
    [0, 0],
    [0, 900],
    [120, 1500],
    [520, 1900],
    [1080, 2050],
    [1560, 1880],
    [1780, 1440],
    [1700, 980],
    [1320, 760],
    [900, 700],
    [700, 400],
    [820, 0],
    [700, -380],
    [300, -520],
    [0, -300],
  ],
  corners: [
    { name: 'Turn One', at: 2, radius: 260 },
    { name: 'The Sweep', at: 4, radius: 420 },
    { name: 'Hairpin', at: 6, radius: 150 },
    { name: 'Back Straight Kink', at: 8, radius: 380 },
    { name: 'The Chicane', at: 10, radius: 210 },
    { name: 'Last Corner', at: 12, radius: 190 },
  ],
  itemBoxRows: [3, 7, 11],
};

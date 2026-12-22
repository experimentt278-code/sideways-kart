const PALETTE = {
  kart: "#ff5a1f",
  sky: "#123b7a",
  verge: "#35a853",
  kerbRed: "#e52b2b",
  kerbWhite: "#ffffff",
  asphalt: "#17191d",
  boost: "#ffd928",
  itemBox: "#ff19c8",
};

const TUNING = {
  topSpeed: 360,
  boostSpeed: 520,
  acceleration: 220,
  brake: 340,
  gripHigh: 9,
  gripLow: 3.5,
  driftGrip: 1.8,
  driftSteer: 1.35,
  boostCharge: 0.16,
  boostSpend: 0.28,
  offTrackScale: 0.55,
};

const RACE = {
  laps: 3,
  fieldSize: 8,
  countdown: 3,
};

const TRACK = {
  width: 1000,
  halfWidth: 500,
  startLineAt: 0,
  centreLine: [
    { x: 0, y: 0 },
    { x: 1800, y: 0 },
    { x: 3000, y: 900 },
    { x: 3600, y: 2200 },
    { x: 3000, y: 3600 },
    { x: 1500, y: 4300 },
    { x: 0, y: 3900 },
    { x: -1200, y: 2800 },
    { x: -1100, y: 1200 },
    { x: -500, y: 300 },
  ],
  corners: [
    "Sunrise Bend",
    "Canyon Sweep",
    "Switchback",
    "Pine Hairpin",
    "Longshore Curve",
    "Lookout Turn",
    "Meadow Chicane",
    "Home Bend",
  ],
  itemBoxRows: [
    { point: 1, lateral: [-250, 0, 250] },
    { point: 3, lateral: [-250, 0, 250] },
    { point: 5, lateral: [-250, 0, 250] },
    { point: 7, lateral: [-250, 0, 250] },
  ],
};

const KART = TUNING;

export { PALETTE, TUNING, KART, RACE, TRACK };

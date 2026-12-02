// Sunset Coast GP — every tuning number, colour and car in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** How many laps make a race. */
export const TOTAL_LAPS = 3;

/** The track is a closed loop through these control points (Catmull-Rom). */
export const TRACK_POINTS = [
  [205, 185], [430, 118], [700, 108], [950, 148], [1105, 262],
  [1085, 432], [952, 562], [758, 602], [558, 558], [428, 622],
  [238, 558], [148, 398],
];

/** Half the asphalt width, in pixels. */
export const TRACK_HALF_WIDTH = 38;

/** How many samples the loop is flattened into for driving and timing. */
export const TRACK_SAMPLES = 800;

export const PLAYER_CAR = {
  name: 'YOU',
  number: 7,
  color: '#ff7a1a',
  accent: '#ffd23f',
  topSpeed: 385,
  accel: 310,
  brake: 560,
  steerRate: 2.9,
};

export const RIVALS = [
  { name: 'MIRA', number: 12, color: '#2f7fe0', accent: '#bfe0ff', topSpeed: 352, accel: 295, brake: 540, steerRate: 2.8 },
  { name: 'BAYU', number: 23, color: '#27a35c', accent: '#c8f5d8', topSpeed: 366, accel: 300, brake: 545, steerRate: 2.85 },
  { name: 'SARI', number: 44, color: '#8b46d6', accent: '#e6ccff', topSpeed: 341, accel: 288, brake: 530, steerRate: 2.75 },
];

export const PALETTE = {
  grass: '#3d7a45',
  grassDark: '#356b3d',
  grassLight: '#478a50',
  sand: '#d9c08a',
  asphalt: '#3a3d44',
  asphaltEdge: '#f2ede0',
  centreLine: '#ffd23f',
  curbRed: '#e0392f',
  curbWhite: '#f5f2e8',
  panel: 'rgba(12, 16, 24, 0.78)',
  text: '#f4f6f8',
  muted: '#aab4c0',
  gold: '#ffd23f',
  checkDark: '#14161a',
  checkLight: '#f5f2e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-coast-gp.best';

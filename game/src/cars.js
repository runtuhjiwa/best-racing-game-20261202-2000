// The race itself: the grid, the cars, lap timing, positions, dust and skid
// marks. One fixed step moves every car; the renderer only reads this state.
import { PLAYER_CAR, RIVALS, TOTAL_LAPS } from './config.js';
import { buildTrack, nearestSample, pointAt, wrapDistance } from './track.js';
import { driveCar } from './physics.js';
import { driveAi } from './ai.js';
import { createRandom, range } from './random.js';

export const EVENT_FINISH = 1;

/** A fresh car on the grid, `back` metres behind the line, `side` across it. */
function makeCar(def, track, back, side, laneOffset) {
  const spot = pointAt(track, track.length - back);
  const x = spot.x + -Math.sin(spot.angle) * side;
  const y = spot.y + Math.cos(spot.angle) * side;
  return {
    ...def,
    x, y,
    angle: spot.angle,
    speed: 0,
    progress: track.length - back,
    /** Progress where this car started: laps count from here, so crossing the
     * start line half a second after GO is the start of lap 1, not its end. */
    startProgress: track.length - back,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    offTrack: false,
    drifting: false,
    laneOffset,
    pace: 1,
    position: 1,
    dustTimer: 0,
  };
}

/** A brand-new race: the loop, four cars on the grid, no time run yet. */
export function createRace(seed) {
  const random = createRandom(seed);
  const track = buildTrack();
  const cars = [
    makeCar(PLAYER_CAR, track, 24, -13, 0),
    makeCar(RIVALS[0], track, 24, 13, -11),
    makeCar(RIVALS[1], track, 52, -13, 11),
    makeCar(RIVALS[2], track, 52, 13, -6),
  ];
  // A little scatter in the scenery so every seed dresses the grass differently.
  const trees = [];
  for (let i = 0; i < 46; i += 1) {
    const x = range(random, 30, 1250);
    const y = range(random, 90, 690);
    if (nearestSample(track, x, y).dist > track.halfWidth + 55) trees.push({ x, y, r: range(random, 7, 13) });
  }
  const tufts = [];
  for (let i = 0; i < 220; i += 1) {
    const x = range(random, 10, 1270);
    const y = range(random, 80, 710);
    if (nearestSample(track, x, y).dist > track.halfWidth + 8) tufts.push({ x, y });
  }
  const race = {
    track, cars, trees, tufts,
    time: 0,
    player: cars[0],
    started: false,
    over: false,
    dust: [],
    skids: [],
    events: 0,
  };
  updatePositions(race);
  return race;
}

/** Put every car back on the grid and zero the clock. */
export function resetRace(race, seed) {
  const fresh = createRace(seed);
  Object.assign(race, fresh);
}

/** Format seconds as M:SS.mmm for the lap board. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

/** Live position (1st..4th) for every car, by progress or finish time. */
export function updatePositions(race) {
  const order = [...race.cars].sort((a, b) => {
    const scoreA = a.finished ? 1e9 - a.finishTime : a.progress;
    const scoreB = b.finished ? 1e9 - b.finishTime : b.progress;
    return scoreB - scoreA;
  });
  order.forEach((car, i) => { car.position = i + 1; });
}

/**
 * One fixed step. `playerControl` is { throttle, brake, steer } for the
 * player's car; rivals drive themselves. Returns EVENT_FINISH when the
 * player's car crosses the line for the last lap.
 */
export function stepRace(race, playerControl, dt) {
  race.time += dt;
  let finished = 0;
  for (const car of race.cars) {
    const near = nearestSample(race.track, car.x, car.y);
    car.offTrack = near.dist > race.track.halfWidth + 6;

    let control;
    if (car === race.player) {
      control = playerControl;
    } else {
      // Rubber-band: a rival a long way back runs a touch faster, one far
      // ahead a touch slower, so the field stays close for a whole race.
      const gap = race.player.progress - car.progress;
      const pace = gap > 500 ? 1.06 : gap < -500 ? 0.95 : 1;
      control = driveAi(race.track, car, car.laneOffset, pace);
    }
    car.drifting = driveCar(car, control, dt, !car.offTrack);

    // Advance along the loop from the nearest sample, wrapping each lap.
    const sampleDist = (near.index / race.track.count) * race.track.length;
    let delta = sampleDist - wrapDistance(race.track, car.progress);
    if (delta > race.track.length / 2) delta -= race.track.length;
    if (delta < -race.track.length / 2) delta += race.track.length;
    if (Math.abs(delta) < 60) car.progress += delta;

    // A lap ends each time the car has travelled one more full loop from the
    // grid (not when it merely crosses the start line it started behind).
    const travelled = car.progress - car.startProgress;
    const lapNow = Math.floor(travelled / race.track.length) + 1;
    if (lapNow > car.lap && !car.finished) {
      car.lapTimes.push(race.time - car.lapStart);
      car.lapStart = race.time;
      car.lap = lapNow;
      if (car.lap > TOTAL_LAPS) {
        car.finished = true;
        car.finishTime = race.time;
        if (car === race.player) finished = EVENT_FINISH;
      }
    }

    // Dust: off the asphalt, or sliding sideways through a corner.
    car.dustTimer -= dt;
    if ((car.offTrack && Math.abs(car.speed) > 60) || car.drifting) {
      if (car.dustTimer <= 0) {
        car.dustTimer = 0.05;
        race.dust.push({
          x: car.x - Math.cos(car.angle) * 16,
          y: car.y - Math.sin(car.angle) * 16,
          r: 5 + Math.random() * 5,
          life: 0.7,
          maxLife: 0.7,
        });
        if (car.drifting) {
          race.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 1.6 });
          if (race.skids.length > 220) race.skids.shift();
        }
      }
    }
  }
  for (let i = race.dust.length - 1; i >= 0; i -= 1) {
    race.dust[i].life -= dt;
    if (race.dust[i].life <= 0) race.dust.splice(i, 1);
  }
  for (let i = race.skids.length - 1; i >= 0; i -= 1) {
    race.skids[i].life -= dt;
    if (race.skids[i].life <= 0) race.skids.splice(i, 1);
  }
  updatePositions(race);
  if (race.cars.every((car) => car.finished)) race.over = true;
  return finished;
}

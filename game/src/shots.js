// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// race forward from a fresh grid, the player's car steered by the same rival
// driver as the AI cars, so the frame is what a real race looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH, createRace, resetRace, stepRace, updatePositions } from './cars.js';
import { driveAi } from './ai.js';
import { SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_PLAY } from './render.js';

const START_SECONDS = 0;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 420;

/** The player's car, driven by the autopilot, for one fixed step. */
function autopilotStep(race) {
  const player = race.player;
  const control = driveAi(race.track, player, 0, 0.94);
  return stepRace(race, control, STEP);
}

/**
 * Set `race` to the named scene and return the screen to draw over it and
 * the countdown number to show (3 on the start scene, 0 elsewhere).
 * Unknown names are the start scene.
 */
export function stageShot(name, race, seed) {
  resetRace(race, seed);
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) autopilotStep(race);
    return { screen: SCREEN_PLAY, countdown: 0 };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (autopilotStep(race) & EVENT_FINISH) break;
    }
    // Let the rest of the field settle so the results card reads true.
    for (let i = 0; i < 8 / STEP; i += 1) {
      if (race.over) break;
      autopilotStep(race);
    }
    return { screen: SCREEN_FINISHED, countdown: 0 };
  }
  void START_SECONDS;
  updatePositions(race);
  return { screen: SCREEN_COUNTDOWN, countdown: 3 };
}

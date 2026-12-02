// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), the engine
// hum follows the player's speed, and the renderer paints what is there.
// The game moves between five screens: title, countdown, play, paused and
// finished. A countdown of 3-2-1-GO holds the cars on the grid, then the
// race runs until the player finishes 3 laps.
//
// ?seed=N fixes the track dressing and the race. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRace, EVENT_FINISH, resetRace, stepRace } from './cars.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_FINISHED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** Seconds each countdown number stays on screen. */
const COUNT_STEP = 0.9;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(seed);
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, race, seed);
  let painted = 0;
  function paint() {
    renderer.draw(race, scene.screen, scene.countdown, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let countdown = 3;
  let countdownTimer = 0;
  let lastBeep = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the changes.
  function announce(message) {
    status.textContent = message;
  }

  function startCountdown() {
    resetRace(race, seed);
    countdown = 3;
    countdownTimer = 0;
    lastBeep = 0;
    accumulator = 0;
    screen = SCREEN_COUNTDOWN;
    sound.idle();
    announce('Sunset Coast GP. Get ready — 3, 2, 1, go.');
  }

  function finishRace() {
    screen = SCREEN_FINISHED;
    sound.idle();
    sound.beep(660, 0.4);
    const total = race.player.finishTime;
    if (total > 0 && (best === 0 || total < best)) {
      best = total;
      saveBest(best);
    }
    announce(`Finished ${race.player.position} of 4 in ${total.toFixed(1)} seconds. Press R to race again.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      startCountdown();
      return;
    }
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startCountdown();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_FINISHED) startCountdown();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      sound.idle();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) {
      countdownTimer += STEP;
      const shown = 3 - Math.floor(countdownTimer / COUNT_STEP);
      if (shown !== countdown) {
        countdown = shown;
        if (shown > 0) sound.beep(880);
        else sound.beep(1320, 0.3);
      }
      if (countdownTimer >= COUNT_STEP * 4) {
        screen = SCREEN_PLAY;
        race.started = true;
        announce('Go! Race.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = stepRace(race, input.control(), STEP);
    const player = race.player;
    sound.engine(Math.min(Math.abs(player.speed) / player.topSpeed, 1), player.offTrack || player.drifting);
    if (events & EVENT_FINISH) finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race, screen, countdown, best);
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      sound.idle();
      announce('Paused.');
    }
  });
  // The first gesture unlocks the synthesised sound.
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
  window.addEventListener('keydown', () => sound.unlock(), { once: true });

  announce('Sunset Coast GP. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Rival driving: chase a point ahead on the racing line, brake early for
// sharp corners, and run a little faster when far behind so the field stays
// close. A rival never reverses: at low speed it rolls forward instead.
import { angleDifference } from './physics.js';
import { pointAt } from './track.js';

/**
 * The control { throttle, brake, steer } for a car following the loop.
 * `laneOffset` slides the target sideways so rivals do not stack on one line.
 * `pace` scales the target speed (rubber-banding lives in cars.js).
 */
export function driveAi(track, car, laneOffset, pace) {
  const lookAhead = 55 + Math.abs(car.speed) * 0.35;
  const target = pointAt(track, car.progress + lookAhead);
  // Slide the aim point sideways from the centre line.
  const px = -Math.sin(target.angle) * laneOffset;
  const py = Math.cos(target.angle) * laneOffset;
  const aimX = target.x + px;
  const aimY = target.y + py;
  const wanted = Math.atan2(aimY - car.y, aimX - car.x);
  const turn = angleDifference(car.angle, wanted);
  const steer = Math.max(-1, Math.min(1, turn * 2.4));

  // How sharp is the road ahead? Pick a corner speed early, then hold it:
  // a hairpin wants half speed, a sweeper three quarters, a straight full.
  const ahead = pointAt(track, car.progress + lookAhead + 140);
  const corner = Math.abs(angleDifference(target.angle, ahead.angle));
  const cornerPace = corner > 0.55 ? 0.48 : corner > 0.3 ? 0.72 : 1;
  const targetSpeed = car.topSpeed * pace * cornerPace;

  let throttle = 1;
  let brake = 0;
  if (car.speed > targetSpeed) {
    throttle = 0;
    if (car.speed > targetSpeed + 25) brake = 0.8;
  }
  if (Math.abs(turn) > 0.9 && Math.abs(car.speed) > 220) {
    throttle = 0.3;
    brake = 0.5;
  }
  // Never brake to a standstill: a stopped rival rolls forward again.
  if (car.speed < 30) {
    brake = 0;
    throttle = 1;
  }
  return { throttle, brake, steer };
}

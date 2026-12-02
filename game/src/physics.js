// Arcade car physics: one driven car, one fixed step. Throttle builds speed,
// braking (or reversing when stopped) sheds it, steering turns harder the
// faster the car goes, and leaving the asphalt caps the speed and throws dust.

/** Normalise an angle difference into [-PI, PI]. */
export function angleDifference(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

/**
 * Advance `car` one step. `control` is { throttle: 0..1, brake: 0..1,
 * steer: -1..1 }. `onTrack` tells whether the car is on asphalt.
 * Returns true while the car is drifting (hard steering at speed).
 */
export function driveCar(car, control, dt, onTrack) {
  const topSpeed = onTrack ? car.topSpeed : car.topSpeed * 0.42;
  if (control.throttle > 0) car.speed += car.accel * control.throttle * dt;
  if (control.brake > 0) {
    if (car.speed > 5) car.speed -= car.brake * control.brake * dt;
    else car.speed -= car.accel * 0.45 * control.brake * dt; // reverse
  }
  // Drag and rolling resistance, stronger off the asphalt.
  car.speed -= car.speed * (onTrack ? 0.22 : 0.85) * dt;
  if (car.speed > topSpeed) car.speed = topSpeed;
  if (car.speed < -140) car.speed = -140;

  const speedFactor = Math.min(Math.abs(car.speed) / car.topSpeed, 1);
  const grip = onTrack ? 1 : 0.55;
  car.angle += control.steer * car.steerRate * grip * speedFactor * dt * (car.speed >= 0 ? 1 : -1);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  const drifting = Math.abs(control.steer) > 0.85 && Math.abs(car.speed) > 235 && onTrack;
  if (drifting) car.speed -= car.speed * 0.12 * dt;
  return drifting;
}

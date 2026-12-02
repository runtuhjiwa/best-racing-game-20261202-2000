// The track: a closed Catmull-Rom loop flattened into evenly spaced samples.
// Everything that drives on it — cars, laps, the minimap — reads these helpers,
// so the shape lives in exactly one place.
import { TRACK_HALF_WIDTH, TRACK_POINTS, TRACK_SAMPLES } from './config.js';

/** The point on the loop between control points p1 and p2, t in [0, 1). */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build the sampled loop. Returns the samples (each {x, y, angle}), the
 * cumulative distance at each sample, the total length, and the curvature at
 * each sample (used for curbs and for AI braking).
 */
export function buildTrack() {
  const count = TRACK_POINTS.length;
  const raw = [];
  const perSegment = Math.ceil(TRACK_SAMPLES / count);
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    for (let j = 0; j < perSegment; j += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  // Resample to exactly TRACK_SAMPLES evenly spaced points by walking the polyline.
  const samples = [];
  let total = 0;
  const segLen = [];
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLen.push(len);
    total += len;
  }
  const step = total / TRACK_SAMPLES;
  let walked = 0;
  let seg = 0;
  for (let i = 0; i < TRACK_SAMPLES; i += 1) {
    const target = i * step;
    while (walked + segLen[seg] < target) {
      walked += segLen[seg];
      seg = (seg + 1) % raw.length;
    }
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    const f = segLen[seg] === 0 ? 0 : (target - walked) / segLen[seg];
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, angle: 0 });
  }
  const cum = [0];
  for (let i = 1; i < TRACK_SAMPLES; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y));
  }
  const length = cum[TRACK_SAMPLES - 1] + Math.hypot(samples[0].x - samples[TRACK_SAMPLES - 1].x, samples[0].y - samples[TRACK_SAMPLES - 1].y);
  const curvature = [];
  for (let i = 0; i < TRACK_SAMPLES; i += 1) {
    const a = samples[(i - 6 + TRACK_SAMPLES) % TRACK_SAMPLES];
    const b = samples[(i + 6) % TRACK_SAMPLES];
    const headingA = Math.atan2(samples[(i + 1) % TRACK_SAMPLES].y - samples[i].y, samples[(i + 1) % TRACK_SAMPLES].x - samples[i].x);
    const headingB = Math.atan2(samples[i].y - samples[(i - 1 + TRACK_SAMPLES) % TRACK_SAMPLES].y, samples[i].x - samples[(i - 1 + TRACK_SAMPLES) % TRACK_SAMPLES].x);
    let turn = headingA - headingB;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    curvature.push(Math.abs(turn));
    samples[i].angle = headingA;
    void a;
    void b;
  }
  return { samples, cum, length, curvature, halfWidth: TRACK_HALF_WIDTH, count: TRACK_SAMPLES };
}

/** Wrap a distance along the loop into [0, length). */
export function wrapDistance(track, distance) {
  let d = distance % track.length;
  if (d < 0) d += track.length;
  return d;
}

/** The sample (position + heading) at a distance along the loop. */
export function pointAt(track, distance) {
  const d = wrapDistance(track, distance);
  const index = Math.floor((d / track.length) * track.count) % track.count;
  return track.samples[index];
}

/** The index of the sample nearest (x, y), searching every sample. */
export function nearestSample(track, x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < track.count; i += 1) {
    const s = track.samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestDist) };
}

/** True when (x, y) is on the asphalt (a small margin past the edge counts). */
export function isOnTrack(track, x, y) {
  return nearestSample(track, x, y).dist <= track.halfWidth + 6;
}

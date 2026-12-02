// Everything the eye sees: the grass and trees, the asphalt loop with its
// curbs and checkered start line, the cars with dust and skid marks, the HUD
// (lap, position, speed, times, minimap) and the title / countdown / paused /
// results screens. The canvas is a fixed 1280x720 logical area scaled to fit.
import { FIELD, FONT, PALETTE, TOTAL_LAPS } from './config.js';
import { formatTime } from './cars.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISHED = 'finished';

const ORDINAL = ['1st', '2nd', '3rd', '4th'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function trackPath(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.samples[0].x, track.samples[0].y);
  for (let i = 1; i < track.count; i += 1) ctx.lineTo(track.samples[i].x, track.samples[i].y);
  ctx.closePath();
}

function drawGrass(ctx, race) {
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.grassDark;
  for (const tuft of race.tufts) {
    ctx.fillRect(tuft.x, tuft.y, 3, 3);
  }
  // A sandy runoff apron around the whole loop, so the asphalt reads at once.
  ctx.save();
  trackPath(ctx, race.track);
  ctx.lineWidth = race.track.halfWidth * 2 + 26;
  ctx.strokeStyle = PALETTE.sand;
  ctx.stroke();
  ctx.restore();
  for (const tree of race.trees) {
    ctx.fillStyle = '#2c5e33';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f8a48';
    ctx.beginPath();
    ctx.arc(tree.x - 2, tree.y - 2, tree.r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx, race) {
  const track = race.track;
  ctx.save();
  // White edge, then asphalt, then a dashed centre line.
  trackPath(ctx, track);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = track.halfWidth * 2 + 8;
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.stroke();
  ctx.lineWidth = track.halfWidth * 2;
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.stroke();
  ctx.setLineDash([20, 24]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.centreLine;
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on the tight corners, on both edges.
  for (let i = 0; i < track.count; i += 4) {
    if (track.curvature[i] < 0.016) continue;
    const s = track.samples[i];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const color = (i / 4) % 2 === 0 ? PALETTE.curbRed : PALETTE.curbWhite;
    ctx.strokeStyle = color;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(s.x + nx * (track.halfWidth + 2), s.y + ny * (track.halfWidth + 2));
    ctx.lineTo(s.x + nx * (track.halfWidth + 11), s.y + ny * (track.halfWidth + 11));
    ctx.moveTo(s.x - nx * (track.halfWidth + 2), s.y - ny * (track.halfWidth + 2));
    ctx.lineTo(s.x - nx * (track.halfWidth + 11), s.y - ny * (track.halfWidth + 11));
    ctx.stroke();
  }
  // The checkered start/finish line across the asphalt at sample 0.
  const s0 = track.samples[0];
  const nx = -Math.sin(s0.angle);
  const ny = Math.cos(s0.angle);
  const dx = Math.cos(s0.angle);
  const dy = Math.sin(s0.angle);
  const cols = 8;
  const rows = 2;
  const cellW = (track.halfWidth * 2) / cols;
  const cellH = 7;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      ctx.fillStyle = (c + r) % 2 === 0 ? PALETTE.checkLight : PALETTE.checkDark;
      const cx = s0.x - nx * track.halfWidth + nx * c * cellW + dx * r * cellH;
      const cy = s0.y - ny * track.halfWidth + ny * c * cellW + dy * r * cellH;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s0.angle);
      ctx.fillRect(0, 0, cellH, cellW);
      ctx.restore();
    }
  }
  // "START" painted on the road just past the line.
  ctx.save();
  ctx.translate(s0.x + dx * 34, s0.y + dy * 34);
  ctx.rotate(s0.angle);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -15, -6, 34, 18, 5);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -17, -9, 34, 18, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Rear wing, roof and windshield.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(-17, -9, 4, 18);
  ctx.fillStyle = car.accent;
  ctx.fillRect(-4, -6, 10, 12);
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(5, -6, 6, 12);
  // Headlights and taillights.
  ctx.fillStyle = '#fff8c9';
  ctx.fillRect(15, -7, 2, 4);
  ctx.fillRect(15, 3, 2, 4);
  ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(-17, -7, 2, 4);
  ctx.fillRect(-17, 3, 2, 4);
  // Race number on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), 1, 0);
  ctx.restore();
  if (isPlayer) {
    // A marker so the eye finds your car in one glance.
    ctx.save();
    ctx.translate(car.x, car.y - 26);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('YOU', 0, -10);
    ctx.restore();
  }
}

function drawHud(ctx, race, best) {
  const player = race.player;
  const speedKmh = Math.max(0, Math.round(player.speed * 0.6));
  ctx.save();
  // Top bar.
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, FIELD.width, 66);
  ctx.fillStyle = PALETTE.text;
  ctx.textBaseline = 'middle';
  // Lap counter.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('LAP', 24, 22);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 24, 46);
  // Race position.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('POSITION', 190, 22);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(ORDINAL[player.position - 1], 190, 46);
  // Race clock.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('TIME', 360, 22);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(formatTime(race.time), 360, 46);
  // Lap times.
  const last = player.lapTimes[player.lapTimes.length - 1];
  const bestLap = player.lapTimes.length ? Math.min(...player.lapTimes) : NaN;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`LAST  ${formatTime(last)}`, 560, 24);
  ctx.fillText(`BEST  ${formatTime(bestLap)}`, 560, 46);
  // Speed readout, big on the right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(String(speedKmh), 1180, 38);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('km/h', 1252, 40);
  ctx.restore();

  // Position tower, top-left under the bar.
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, 78, 150, 118, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 15px ${FONT}`;
  race.cars.slice().sort((a, b) => a.position - b.position).forEach((car, i) => {
    const y = 100 + i * 26;
    ctx.fillStyle = car.color;
    ctx.fillRect(28, y - 6, 12, 12);
    ctx.fillStyle = car === player ? PALETTE.gold : PALETTE.text;
    ctx.fillText(`${car.position}  ${car.name}`, 48, y);
  });
  ctx.restore();

  drawMinimap(ctx, race);

  // Controls hint, bottom-left.
  ctx.save();
  ctx.fillStyle = 'rgba(12,16,24,0.6)';
  roundRect(ctx, 16, 676, 470, 28, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('↑/W gas   ↓/S rem   ← →/A D belok   ·   P jeda   ·   R ulang   ·   M suara', 28, 691);
  ctx.restore();

  // Off-track warning.
  if (player.offTrack && player.speed > 40) {
    ctx.save();
    ctx.fillStyle = '#ff5a3c';
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOWING DOWN', FIELD.width / 2, 100);
    ctx.restore();
  }
}

function drawMinimap(ctx, race) {
  const track = race.track;
  const box = { x: 1030, y: 576, w: 234, h: 128 };
  ctx.save();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, box.x, box.y, box.w, box.h, 10);
  ctx.fill();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  const scale = Math.min((box.w - 24) / (maxX - minX), (box.h - 24) / (maxY - minY));
  const ox = box.x + 12 + ((box.w - 24) - (maxX - minX) * scale) / 2;
  const oy = box.y + 12 + ((box.h - 24) - (maxY - minY) * scale) / 2;
  const map = (x, y) => [ox + (x - minX) * scale, oy + (y - minY) * scale];
  ctx.beginPath();
  const first = map(track.samples[0].x, track.samples[0].y);
  ctx.moveTo(first[0], first[1]);
  for (let i = 1; i < track.count; i += 8) {
    const p = map(track.samples[i].x, track.samples[i].y);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.strokeStyle = '#9aa5b1';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of race.cars) {
    const p = map(car.x, car.y);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(p[0], p[1], car === race.player ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawOverlays(ctx, race, screen, countdown, best) {
  const player = race.player;
  if (screen === SCREEN_TITLE) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('★  SUNSET COAST GRAND PRIX  ★', FIELD.width / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 74px ${FONT}`;
    ctx.fillText('SUNSET COAST GP', FIELD.width / 2, 280);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `24px ${FONT}`;
    ctx.fillText('3 laps · 4 drivers · one coastal loop — brake late, win the corner', FIELD.width / 2, 335);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('↑ / W  gas      ↓ / S  brake & reverse      ← → / A D  steer', FIELD.width / 2, 410);
    ctx.fillText('Off the asphalt you slow down. First across the line after 3 laps wins.', FIELD.width / 2, 445);
    if (Number.isFinite(best) && best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`Best race: ${formatTime(best)}`, FIELD.width / 2, 485);
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 560);
    ctx.restore();
    return;
  }
  if (screen === SCREEN_COUNTDOWN) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 14, 22, 0.35)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const label = countdown > 0 ? String(countdown) : 'GO!';
    ctx.fillStyle = countdown > 0 ? PALETTE.text : '#7dff5e';
    ctx.font = `bold 150px ${FONT}`;
    ctx.fillText(label, FIELD.width / 2, FIELD.height / 2 + 40);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('SUNSET COAST GP — LAP 1/3', FIELD.width / 2, FIELD.height / 2 + 130);
    ctx.restore();
    return;
  }
  if (screen === SCREEN_PAUSED) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Press P or Space to keep racing · R to restart', FIELD.width / 2, FIELD.height / 2 + 50);
    ctx.restore();
    return;
  }
  if (screen === SCREEN_FINISHED) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const cardW = 560;
    const cardH = 400;
    const cardX = (FIELD.width - cardW) / 2;
    const cardY = 130;
    ctx.fillStyle = '#161c28';
    roundRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('🏁  RACE FINISHED  🏁', FIELD.width / 2, cardY + 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`YOU FINISHED ${ORDINAL[player.position - 1].toUpperCase()}`, FIELD.width / 2, cardY + 130);
    ctx.font = `24px ${FONT}`;
    ctx.fillText(`Total time   ${formatTime(player.finishTime || race.time)}`, FIELD.width / 2, cardY + 190);
    const bestLap = player.lapTimes.length ? Math.min(...player.lapTimes) : NaN;
    ctx.fillText(`Best lap   ${formatTime(bestLap)}`, FIELD.width / 2, cardY + 226);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    player.lapTimes.forEach((t, i) => {
      ctx.fillText(`Lap ${i + 1} — ${formatTime(t)}`, FIELD.width / 2, cardY + 262 + i * 28);
    });
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('PRESS R TO RACE AGAIN', FIELD.width / 2, cardY + cardH - 28);
    ctx.restore();
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    // Logical 1280x720 units, letterboxed, in device pixels.
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, (canvas.width - FIELD.width * dpr * scale) / 2, (canvas.height - FIELD.height * dpr * scale) / 2);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(-100, -100, FIELD.width + 200, FIELD.height + 200);
  }

  return {
    fitCanvas,
    /** Paint the whole frame for `screen` over the race state. */
    draw(race, screen, countdown, best) {
      fitCanvas();
      drawGrass(ctx, race);
      drawTrack(ctx, race);
      // Skid marks, then dust, then the cars.
      ctx.save();
      for (const skid of race.skids) {
        ctx.globalAlpha = Math.max(0, skid.life / 1.6) * 0.5;
        ctx.fillStyle = '#22242a';
        ctx.save();
        ctx.translate(skid.x, skid.y);
        ctx.rotate(skid.angle);
        ctx.fillRect(-14, -8, 28, 3);
        ctx.fillRect(-14, 5, 28, 3);
        ctx.restore();
      }
      ctx.restore();
      for (const puff of race.dust) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, puff.life / puff.maxLife) * 0.55;
        ctx.fillStyle = '#cbb98f';
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.r * (1.6 - puff.life / puff.maxLife), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Speed streaks behind the player's car at full tilt.
      const player = race.player;
      if (Math.abs(player.speed) > 300 && screen === SCREEN_PLAY) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 10; i += 1) {
          const a = Math.random() * Math.PI * 2;
          const r = 60 + Math.random() * 90;
          const x = player.x + Math.cos(a) * r;
          const y = player.y + Math.sin(a) * r;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - Math.cos(player.angle) * 26, y - Math.sin(player.angle) * 26);
          ctx.stroke();
        }
        ctx.restore();
      }
      const order = [...race.cars].sort((a, b) => a.y - b.y);
      for (const car of order) drawCar(ctx, car, car === player);
      drawHud(ctx, race, best);
      drawOverlays(ctx, race, screen, countdown, best);
    },
  };
}

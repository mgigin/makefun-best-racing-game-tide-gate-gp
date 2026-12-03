'use strict';
/* TIDE GATE GP — final-lap causeway sprint. All art drawn in canvas, no external assets. */
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720, HORIZON = 318;
const TOTAL = 2280;              // final lap length, metres
const GATE_EVERY = 380;          // a flood gate every 380 m
const GATE_TIME = 9.0;           // seconds before it closes
const SECTORS = [
  { water: 2.20, width: 1.00, label: 'SECTOR 1 · ROAD 100%' },
  { water: 2.35, width: 0.84, label: 'SECTOR 2 · ROAD 84%' },
  { water: 2.55, width: 0.66, label: 'SECTOR 3 · ROAD 66%' }
];
const RIVAL_DEFS = [
  { name: 'MARA', color: '#ffcf3f', dark: '#b57f00', off: 108, lane: 0.05, pace: 52.5 },
  { name: 'KAI',  color: '#27d3ff', dark: '#08779b', off: 58,  lane: 0.48, pace: 51.0 },
  { name: 'SOL',  color: '#ff5d8f', dark: '#a51f4d', off: 27,  lane: -0.46, pace: 49.5 },
  { name: 'IVY',  color: '#7dff6a', dark: '#2d8f1e', off: -34, lane: 0.42, pace: 50.5 },
  { name: 'REX',  color: '#b78bff', dark: '#6333b8', off: -78, lane: -0.40, pace: 49.0 },
  { name: 'NOA',  color: '#ff8a3d', dark: '#b34a08', off: -126, lane: 0.10, pace: 47.5 },
  { name: 'PIA',  color: '#e8f6ff', dark: '#7d9db3', off: -172, lane: -0.12, pace: 46.0 }
];

let mode = 'cover'; // cover | racing | paused | finished
let player, rivals, raceTime, gateTimer, nextGate, gatesMissed, sector, sectorStart, sectorTimes, message, messageUntil, spray, keys, pointer;
function reset() {
  player = { x: 0, speed: 47, dist: 0 };            // rolling start, 169 km/h
  rivals = RIVAL_DEFS.map((d, i) => ({ ...d, dist: d.off, x: d.lane, speed: d.pace, seed: i * 1.7 }));
  raceTime = 0; gateTimer = GATE_TIME; nextGate = GATE_EVERY; gatesMissed = 0;
  sector = 0; sectorStart = 0; sectorTimes = [null, null, null];
  message = ''; messageUntil = 0; spray = []; keys = {}; pointer = { down: false, x: 640 };
}
reset();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (t) => t == null ? '--:--.-' : Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + Math.floor((t % 1) * 10);
function standings() {
  const all = rivals.map(r => ({ name: r.name, dist: r.dist, you: false }));
  all.push({ name: 'YOU', dist: player.dist, you: true });
  return all.sort((a, b) => b.dist - a.dist);
}
function position() { return standings().findIndex(s => s.you) + 1; }
function say(text, secs) { message = text; messageUntil = raceTime + (secs || 2.2); }
function startRace() { reset(); mode = 'racing'; say('FINAL LAP 3/3 — BEAT THE GATE!', 2.4); }

function update(dt) {
  if (mode !== 'racing') return;
  raceTime += dt;
  const sec = SECTORS[sector];
  const gas = keys.ArrowUp || keys.KeyW || pointer.down;
  const brake = keys.ArrowDown || keys.KeyS;
  let steer = 0;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (pointer.down && Math.abs(pointer.x - 640) > 90) steer += pointer.x < 640 ? -0.85 : 0.85;

  const inWater = Math.abs(player.x) > sec.width;
  if (gas) player.speed += 13.5 * dt * (1 - player.speed / 72);
  else player.speed -= 4.5 * dt;                       // engine drag
  if (brake) player.speed -= 26 * dt;
  if (inWater) player.speed -= 20 * dt;                // flooded edge drags hard
  player.speed = clamp(player.speed, 0, inWater ? 34 : 61);
  player.x = clamp(player.x + steer * dt * (1.55 - player.speed / 90), -1.28, 1.28);
  player.dist += player.speed * dt;

  for (const r of rivals) {
    const target = r.pace + Math.sin(raceTime * 0.35 + r.seed) * 1.6;
    r.speed += clamp(target - r.speed, -6 * dt, 6 * dt);
    r.dist += r.speed * dt;
    r.x = clamp(r.lane + Math.sin(raceTime * 0.22 + r.seed) * 0.10, -0.72, 0.72);
    const rel = r.dist - player.dist;
    if (Math.abs(rel) < 6 && Math.abs(r.x - player.x) < 0.34 && player.speed > r.speed) {
      player.speed = Math.max(24, r.speed - 3);        // contact costs speed
      player.x += (player.x < r.x ? -1 : 1) * 0.10;
      say('CONTACT WITH ' + r.name + '!', 1.4);
    }
  }

  gateTimer -= dt;
  if (player.dist >= nextGate) {
    if (nextGate >= TOTAL) { finish(); return; }
    say('GATE CLEARED +' + GATE_TIME.toFixed(0) + 'S', 1.8);
    nextGate += GATE_EVERY; gateTimer = GATE_TIME;
  } else if (gateTimer <= 0) {
    gatesMissed++; player.speed = Math.min(player.speed, 27); gateTimer = GATE_TIME;
    say('GATE CLOSED — FLOOD SURGE! SPEED CUT', 2.4);
  }

  const newSector = clamp(Math.floor(player.dist / (TOTAL / 3)), 0, 2);
  if (newSector !== sector) {
    sectorTimes[sector] = raceTime - sectorStart; sectorStart = raceTime; sector = newSector;
    say('WATER ' + SECTORS[sector].water.toFixed(2) + 'M — ROAD NARROWS TO ' + Math.round(SECTORS[sector].width * 100) + '%', 2.6);
  }
  if (player.speed > 38 && (inWater || sector === 2) && spray.length < 90)
    for (let i = 0; i < 3; i++) spray.push({ x: player.x + (Math.random() - 0.5) * 0.5, y: Math.random() * 0.4, life: 0.55 });
  spray = spray.filter(p => (p.life -= dt) > 0);
}
function finish() {
  sectorTimes[sector] = raceTime - sectorStart;
  mode = 'finished';
}

/* ---------- drawing helpers ---------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(4,32,52,0.86)'; rr(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(94,231,255,0.75)'; ctx.lineWidth = 2; ctx.stroke();
}
function txt(s, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#fff'; ctx.font = (weight || 800) + ' ' + size + 'px Arial, sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x, y);
}
const curveAt = () => mode === 'cover' ? 0 : Math.sin(player.dist * 0.004) * 0.35;
function roadCenter(y) { const t = clamp((y - HORIZON) / (H - HORIZON), 0, 1); return 640 + curveAt() * 150 * (1 - t); }
function roadHalf(y) { const t = clamp((y - HORIZON) / (H - HORIZON), 0, 1); return 74 + 386 * Math.pow(t, 1.25); }
const projY = (rel) => HORIZON + 338 / (1 + Math.max(rel, 0) * 0.055);

function drawSkySea(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#ff9a3d'); sky.addColorStop(0.55, '#ffd23f'); sky.addColorStop(1, '#fff3b0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, HORIZON);
  ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(640, 252, 62, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [cx, cy, s] of [[180, 120, 1], [1050, 105, 1.25], [420, 82, 0.7], [860, 160, 0.8]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, 74 * s, 20 * s, 0, 0, 7); ctx.ellipse(cx + 44 * s, cy + 6, 52 * s, 16 * s, 0, 0, 7); ctx.fill();
  }
  const sea = ctx.createLinearGradient(0, HORIZON, 0, H);
  sea.addColorStop(0, '#19b8d6'); sea.addColorStop(0.5, '#0783b8'); sea.addColorStop(1, '#045a8c');
  ctx.fillStyle = sea; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // distant headlands + lighthouse + turbines
  ctx.fillStyle = '#0e7a6d';
  ctx.beginPath(); ctx.moveTo(0, HORIZON); ctx.lineTo(210, 272); ctx.lineTo(430, HORIZON); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(850, HORIZON); ctx.lineTo(1090, 282); ctx.lineTo(1280, HORIZON); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(258, 196, 22, 82);
  ctx.fillStyle = '#e63946'; ctx.fillRect(258, 214, 22, 16); ctx.fillRect(258, 246, 22, 16); ctx.fillRect(252, 182, 34, 16);
  ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 4;
  for (const tx of [980, 1075]) {
    ctx.beginPath(); ctx.moveTo(tx, HORIZON); ctx.lineTo(tx, 232); ctx.stroke();
    for (let i = 0; i < 3; i++) { const a = t * 0.7 + i * 2.1 + tx; ctx.beginPath(); ctx.moveTo(tx, 232); ctx.lineTo(tx + Math.cos(a) * 34, 232 + Math.sin(a) * 34); ctx.stroke(); }
  }
  // wave sparkle on both seas
  ctx.strokeStyle = 'rgba(220,255,255,0.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 16 + ((i * 67) % 360);
    const spread = roadHalf(y) + 46;
    const side = i % 2 ? 1 : -1;
    const x = 640 + side * (spread + ((i * 131 + Math.floor(t * 22)) % 330));
    if (x < 8 || x > W - 40) continue;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + (i % 4) * 7, y); ctx.stroke();
  }
}

function quad(x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
}
function drawRoad() {
  const sec = SECTORS[sector];
  // concrete causeway deck, wider than the asphalt
  quad(roadCenter(HORIZON) - roadHalf(HORIZON) - 34, HORIZON, roadCenter(HORIZON) + roadHalf(HORIZON) + 34, HORIZON,
       roadCenter(H) + roadHalf(H) + 88, H, roadCenter(H) - roadHalf(H) - 88, H, '#cfd8dc');
  quad(roadCenter(HORIZON) - roadHalf(HORIZON), HORIZON, roadCenter(HORIZON) + roadHalf(HORIZON), HORIZON,
       roadCenter(H) + roadHalf(H), H, roadCenter(H) - roadHalf(H), H, '#263746');
  // kerb bands + lane dashes, scrolling with distance
  const bands = 26;
  for (let i = bands - 1; i >= 0; i--) {
    const d0 = i * 14 + (player.dist % 14), d1 = d0 + 14;
    const y0 = projY(d0), y1 = projY(d1);
    if (y0 - y1 < 0.6) continue;
    const red = Math.floor((player.dist + d0) / 14) % 2 === 0;
    for (const s of [-1, 1]) {
      const c0 = roadCenter(y0), c1 = roadCenter(y1), h0 = roadHalf(y0), h1 = roadHalf(y1);
      quad(c0 + s * h0, y0, c0 + s * (h0 + 28 * (h0 / 460) + 4), y0,
           c1 + s * (h1 + 28 * (h1 / 460) + 4), y1, c1 + s * h1, y1, red ? '#e63946' : '#ffffff');
    }
    if (red) for (const lane of [-0.34, 0, 0.34]) {
      const w0 = Math.max(1.5, roadHalf(y0) * 0.016), w1 = Math.max(1, roadHalf(y1) * 0.016);
      quad(roadCenter(y0) + lane * roadHalf(y0) - w0, y0, roadCenter(y0) + lane * roadHalf(y0) + w0, y0,
           roadCenter(y1) + lane * roadHalf(y1) + w1, y1, roadCenter(y1) + lane * roadHalf(y1) - w1, y1,
           lane === 0 ? '#ffd23f' : 'rgba(255,255,255,0.85)');
    }
  }
  // flood water creeping over both edges as the tide rises
  if (sec.width < 1) for (const s of [-1, 1]) {
    const yT = HORIZON, yB = H;
    quad(roadCenter(yT) + s * roadHalf(yT) * sec.width, yT, roadCenter(yT) + s * roadHalf(yT), yT,
         roadCenter(yB) + s * roadHalf(yB), yB, roadCenter(yB) + s * roadHalf(yB) * sec.width, yB, 'rgba(64,199,238,0.78)');
    ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 5; ctx.beginPath();
    ctx.moveTo(roadCenter(yT) + s * roadHalf(yT) * sec.width, yT);
    ctx.lineTo(roadCenter(yB) + s * roadHalf(yB) * sec.width, yB); ctx.stroke();
  }
  // edge posts with lamps
  for (let i = 0; i < 9; i++) {
    const rel = i * 42 - (player.dist % 42); if (rel < 2) continue;
    const y = projY(rel), h = roadHalf(y), c = roadCenter(y), ph = clamp(12000 / (rel + 60), 14, 92);
    for (const s of [-1, 1]) {
      ctx.strokeStyle = '#123a52'; ctx.lineWidth = Math.max(2, ph * 0.07);
      ctx.beginPath(); ctx.moveTo(c + s * (h + 26), y); ctx.lineTo(c + s * (h + 26), y - ph); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(c + s * (h + 26), y - ph, Math.max(2.5, ph * 0.09), 0, 7); ctx.fill();
    }
  }
}

function drawGantry(rel, isFinish) {
  if (rel < 4 || rel > 430) return;
  const y = projY(rel), c = roadCenter(y), h = roadHalf(y) + 30;
  const towerH = clamp(26000 / (rel + 55), 88, 300);
  const top = y - towerH;
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#0b4f6c'; ctx.fillRect(c + s * h - 13, top, 26, towerH);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(c + s * h - 13, top, 26, 12);
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(c + s * h, top - 8, 8, 0, 7); ctx.fill();
  }
  // closing flood panels hang from the beam as the timer runs down
  const drop = isFinish ? 0 : (1 - gateTimer / GATE_TIME) * towerH * 0.52;
  if (drop > 4) { ctx.fillStyle = 'rgba(11,79,108,0.88)'; ctx.fillRect(c - h, top + 40, h * 2, drop); }
  ctx.fillStyle = isFinish ? '#ffffff' : '#ffd23f'; rr(c - h - 8, top - 6, h * 2 + 16, 48, 8); ctx.fill();
  ctx.strokeStyle = '#06283d'; ctx.lineWidth = 3; ctx.stroke();
  if (isFinish) { // chequer strip
    for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(c - h + i * (h * 2 / 16), top + 34, h * 2 / 16, 10); }
  }
  txt(isFinish ? 'FINISH · LAP 3/3' : 'FLOOD GATE · ' + Math.max(0, Math.round(rel)) + 'M',
      c, top + 30, clamp(h * 0.20, 17, 40), '#06283d', 'center', 900);
  // gate line painted across the asphalt
  const y2 = projY(rel + 7);
  quad(roadCenter(y) - roadHalf(y), y, roadCenter(y) + roadHalf(y), y,
       roadCenter(y2) + roadHalf(y2), y2, roadCenter(y2) - roadHalf(y2), y2, isFinish ? '#ffffff' : 'rgba(255,210,63,0.9)');
}

function drawCar(cx, baseY, w, color, dark, number) {
  const h = w * 0.54;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx, baseY + 4, w * 0.54, h * 0.13, 0, 0, 7); ctx.fill();
  // wheels, perfectly symmetric — car points straight up the road
  ctx.fillStyle = '#10151c';
  rr(cx - w * 0.52, baseY - h * 0.34, w * 0.17, h * 0.36, w * 0.05); ctx.fill();
  rr(cx + w * 0.35, baseY - h * 0.34, w * 0.17, h * 0.36, w * 0.05); ctx.fill();
  // rear wing
  ctx.fillStyle = dark; ctx.fillRect(cx - w * 0.10, baseY - h * 0.98, w * 0.05, h * 0.30);
  ctx.fillRect(cx + w * 0.05, baseY - h * 0.98, w * 0.05, h * 0.30);
  rr(cx - w * 0.55, baseY - h * 1.12, w * 1.10, h * 0.17, h * 0.06); ctx.fill();
  ctx.fillStyle = '#ffffff'; txt('TIDE', cx, baseY - h * 0.985, h * 0.13, '#fff', 'center', 900);
  // body
  const grad = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  grad.addColorStop(0, dark); grad.addColorStop(0.5, color); grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.50, baseY - h * 0.06); ctx.lineTo(cx - w * 0.50, baseY - h * 0.52);
  ctx.quadraticCurveTo(cx - w * 0.50, baseY - h * 0.72, cx - w * 0.30, baseY - h * 0.76);
  ctx.lineTo(cx + w * 0.30, baseY - h * 0.76);
  ctx.quadraticCurveTo(cx + w * 0.50, baseY - h * 0.72, cx + w * 0.50, baseY - h * 0.52);
  ctx.lineTo(cx + w * 0.50, baseY - h * 0.06); ctx.closePath(); ctx.fill();
  // cabin + glass
  ctx.fillStyle = dark; rr(cx - w * 0.30, baseY - h * 0.96, w * 0.60, h * 0.32, h * 0.13); ctx.fill();
  ctx.fillStyle = '#bdefff'; rr(cx - w * 0.24, baseY - h * 0.91, w * 0.48, h * 0.20, h * 0.09); ctx.fill();
  // centre stripe, number roundel, tail-light bar, diffuser, exhausts
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(cx - w * 0.055, baseY - h * 0.76, w * 0.11, h * 0.70);
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, baseY - h * 0.47, h * 0.20, 0, 7); ctx.fill();
  txt(number, cx, baseY - h * 0.40, h * 0.24, '#06283d', 'center', 900);
  ctx.fillStyle = '#ff2233'; rr(cx - w * 0.44, baseY - h * 0.30, w * 0.88, h * 0.09, h * 0.04); ctx.fill();
  ctx.fillStyle = '#10151c'; ctx.fillRect(cx - w * 0.42, baseY - h * 0.16, w * 0.84, h * 0.13);
  ctx.fillStyle = '#cfd8dc';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + s * w * 0.22, baseY - h * 0.095, h * 0.055, 0, 7); ctx.fill(); }
}

function drawHUD() {
  const sec = SECTORS[sector], pos = position(), board = standings();
  const leaderGap = Math.max(0, board[0].dist - player.dist);
  // top banner — the quantified twist
  ctx.fillStyle = '#c1121f'; ctx.fillRect(0, 0, W, 96);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(0, 96, W, 6);
  txt('TIDE GATE GP', 640, 46, 52, '#ffffff', 'center', 900);
  txt('WATER ' + sec.water.toFixed(1) + 'M  ·  DECK 2.4M  ·  GATE CLOSES IN ' + Math.ceil(gateTimer) + 'S',
      640, 84, 31, '#ffd23f', 'center', 900);
  txt('P' + pos + '/8', 22, 52, 44, '#ffffff', 'left', 900);
  txt('FINAL LAP', 22, 84, 20, '#ffd23f', 'left', 900);
  txt(gateTimer.toFixed(1) + 's', 1258, 52, 44, gateTimer < 3 ? '#ffffff' : '#ffd23f', 'right', 900);
  txt('TO GATE ' + Math.max(0, Math.round(nextGate - player.dist)) + 'M', 1258, 84, 20, '#ffffff', 'right', 900);

  // left: standings + gap
  panel(14, 116, 204, 332);
  txt('STANDINGS', 28, 144, 20, '#5ee7ff', 'left', 900);
  board.forEach((s, i) => {
    const y = 174 + i * 28;
    if (s.you) { ctx.fillStyle = 'rgba(255,210,63,0.28)'; rr(22, y - 21, 188, 27, 6); ctx.fill(); }
    txt((i + 1) + ' ' + s.name, 30, y, 21, s.you ? '#ffd23f' : '#ffffff', 'left', 900);
    txt(i === 0 ? 'LEADER' : '+' + Math.round(board[0].dist - s.dist) + 'm', 204, y, 17, '#bdefff', 'right', 800);
  });
  txt('GAP TO LEADER', 28, 404, 16, '#5ee7ff', 'left', 900);
  txt('+' + (leaderGap / Math.max(player.speed, 1)).toFixed(2) + 's · ' + Math.round(leaderGap) + 'm', 28, 428, 19, '#ffffff', 'left', 900);

  // right: water gauge + sector times + minimap
  panel(1062, 116, 204, 300);
  txt('TIDE GAUGE', 1076, 144, 20, '#5ee7ff', 'left', 900);
  const gx = 1092, gy = 158, gh = 150;
  ctx.fillStyle = '#0b4f6c'; rr(gx, gy, 34, gh, 6); ctx.fill();
  const frac = clamp((sec.water - 1.6) / 1.2, 0, 1);
  ctx.fillStyle = sec.water > 2.4 ? '#ff5d5d' : '#27d3ff';
  rr(gx, gy + gh * (1 - frac), 34, gh * frac, 6); ctx.fill();
  const deckY = gy + gh * (1 - (2.4 - 1.6) / 1.2);
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gx - 8, deckY); ctx.lineTo(gx + 62, deckY); ctx.stroke();
  txt('DECK 2.4M', gx + 42, deckY + 6, 16, '#ffd23f', 'left', 900);
  txt(sec.water.toFixed(2) + 'M', gx + 42, gy + gh * (1 - frac) + 6, 22, '#ffffff', 'left', 900);
  txt(sec.water > 2.4 ? 'OVER THE DECK!' : (2.4 - sec.water).toFixed(2) + 'M TO FLOOD', 1076, 336, 17,
      sec.water > 2.4 ? '#ff8a8a' : '#bdefff', 'left', 900);
  txt('SECTOR TIMES', 1076, 366, 16, '#5ee7ff', 'left', 900);
  txt('S1 ' + fmt(sectorTimes[0]) + '  S2 ' + fmt(sectorTimes[1]), 1076, 390, 17, '#fff', 'left', 800);
  txt('S3 ' + fmt(sectorTimes[2]) + '  T ' + fmt(raceTime), 1076, 412, 17, '#fff', 'left', 800);

  // minimap strip, right edge
  panel(1062, 428, 204, 132);
  txt('CAUSEWAY MAP', 1076, 454, 16, '#5ee7ff', 'left', 900);
  ctx.strokeStyle = '#bdefff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(1096, 546); ctx.lineTo(1096, 466); ctx.stroke();
  for (let g = GATE_EVERY; g <= TOTAL; g += GATE_EVERY) {
    const y = 546 - (g / TOTAL) * 80;
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(1084, y); ctx.lineTo(1108, y); ctx.stroke();
  }
  txt('FINISH', 1118, 472, 15, '#ffd23f', 'left', 900);
  txt(Math.max(0, Math.round(TOTAL - player.dist)) + 'M TO GO', 1118, 500, 17, '#fff', 'left', 900);
  txt('SECTOR ' + (sector + 1) + ' · ROAD ' + Math.round(sec.width * 100) + '%', 1114, 526, 13, '#bdefff', 'left', 800);
  for (const r of rivals) {
    ctx.fillStyle = r.color; ctx.beginPath();
    ctx.arc(1096 + r.x * 9, 546 - clamp((r.dist + 200) / (TOTAL + 200), 0, 1) * 80, 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#06283d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(1096 + player.x * 9, 546 - clamp((player.dist + 200) / (TOTAL + 200), 0, 1) * 80, 8, 0, 7); ctx.fill(); ctx.stroke();

  // bottom-left: lap + controls
  panel(14, 572, 300, 134);
  txt('LAP 3/3', 30, 632, 54, '#ffd23f', 'left', 900);
  txt('FINAL LAP · ENDGAME', 30, 660, 19, '#ffffff', 'left', 900);
  txt('WASD/ARROWS · mouse hold = gas', 30, 686, 14, '#bdefff', 'left', 700);

  // bottom-right: speed readout
  panel(946, 572, 320, 134);
  txt(String(Math.round(player.speed * 3.6)), 1150, 664, 84, '#ffffff', 'right', 900);
  txt('km/h', 1250, 664, 30, '#5ee7ff', 'right', 900);
  ctx.fillStyle = '#0b4f6c'; rr(966, 680, 280, 14, 7); ctx.fill();
  ctx.fillStyle = player.speed > 54 ? '#ff5d5d' : '#ffd23f';
  rr(966, 680, 280 * clamp(player.speed / 61, 0, 1), 14, 7); ctx.fill();

  if (message && raceTime < messageUntil && mode === 'racing') {
    ctx.fillStyle = 'rgba(4,32,52,0.88)'; rr(390, 512, 500, 46, 12); ctx.fill();
    txt(message, 640, 544, 25, '#ffd23f', 'center', 900);
  }
  if (mode === 'cover') {
    ctx.fillStyle = 'rgba(4,32,52,0.92)'; rr(340, 110, 600, 50, 14); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
    txt('▶ SPACE / CLICK — RACE THE FINAL LAP', 640, 143, 27, '#ffffff', 'center', 900);
  }
  if (mode === 'paused') {
    ctx.fillStyle = 'rgba(4,32,52,0.75)'; ctx.fillRect(0, 0, W, H);
    txt('PAUSED — P TO RESUME', 640, 380, 44, '#fff', 'center', 900);
  }
  if (mode === 'finished') {
    panel(340, 210, 600, 300);
    txt('FINISH — P' + pos + '/8', 640, 282, 52, '#ffd23f', 'center', 900);
    txt('TIME ' + fmt(raceTime) + ' · GATES MISSED ' + gatesMissed, 640, 336, 28, '#fff', 'center', 900);
    txt('S1 ' + fmt(sectorTimes[0]) + ' · S2 ' + fmt(sectorTimes[1]) + ' · S3 ' + fmt(sectorTimes[2]), 640, 382, 24, '#bdefff', 'center', 800);
    txt(pos === 1 ? 'YOU BEAT THE TIDE!' : 'THE TIDE GATE WINS THIS TIME', 640, 430, 26, '#fff', 'center', 900);
    txt('R / CLICK — RACE AGAIN', 640, 478, 24, '#ffd23f', 'center', 900);
  }
}

function draw() {
  const t = mode === 'cover' ? 0 : raceTime;   // cover frame is a frozen crisis moment
  drawSkySea(t);
  drawRoad();
  drawGantry(nextGate + GATE_EVERY - player.dist, nextGate + GATE_EVERY >= TOTAL);
  drawGantry(nextGate - player.dist, nextGate >= TOTAL);
  const sorted = [...rivals].sort((a, b) => b.dist - a.dist);
  for (const r of sorted) {
    const rel = r.dist - player.dist;
    if (rel < 4 || rel > 240) continue;
    const y = projY(rel);
    const cx = roadCenter(y) + r.x * roadHalf(y) * SECTORS[sector].width * 0.82;
    drawCar(cx, y, clamp(330 / (1 + rel * 0.085), 26, 240), r.color, r.dark, String(RIVAL_DEFS.indexOf(RIVAL_DEFS.find(d => d.name === r.name)) + 2).padStart(2, '0'));
    if (rel < 130) txt(r.name, cx, y - clamp(330 / (1 + rel * 0.085), 26, 240) * 0.86, 17, '#ffffff', 'center', 900);
  }
  // spray behind the hero car
  ctx.fillStyle = 'rgba(234,255,255,0.8)';
  for (const p of spray) {
    ctx.beginPath(); ctx.arc(640 + player.x * 330 + p.x * 190, 676 - p.y * 90, 7 + p.y * 16, 0, 7); ctx.fill();
  }
  drawCar(640 + player.x * 330, 694, 342, '#ff3b30', '#8f130d', '07');  // hero, large and straight
  drawHUD();
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  update(dt); draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'Space' && mode === 'cover') startRace();
  else if (e.code === 'KeyR' && mode !== 'cover') startRace();
  else if (e.code === 'KeyP' && mode === 'racing') mode = 'paused';
  else if (e.code === 'KeyP' && mode === 'paused') mode = 'racing';
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
function pointerPos(e) {
  const r = cv.getBoundingClientRect();
  pointer.x = (e.clientX - r.left) / r.width * W;
}
cv.addEventListener('pointerdown', (e) => {
  pointerPos(e);
  if (mode === 'cover' || mode === 'finished') { startRace(); return; }
  pointer.down = true;
});
addEventListener('pointermove', pointerPos);
addEventListener('pointerup', () => { pointer.down = false; });

/* small hook for automated playtests */
window.__tideGate = {
  get state() { return { mode, dist: player.dist, speed: player.speed, pos: position(), sector, gateTimer, raceTime, gatesMissed, x: player.x }; },
  start: startRace,
  press(code, down) { keys[code] = !!down; },
  step(seconds) { const n = Math.round(seconds * 60); for (let i = 0; i < n; i++) update(1 / 60); draw(); }
};
draw(); // first frame = the frozen crisis cover

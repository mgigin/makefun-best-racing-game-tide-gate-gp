// TIDE GATE GP — a final-lap sprint on a causeway the tide is taking back.
// Water 2.2m, deck 2.4m, and every flood gate closes 9 seconds after you
// see its gantry. Cross all six gates, beat seven rivals, finish the lap.
"use strict";
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = 1280;
const H = 720;
const TRACK_LENGTH = 2280;
const GATE_EVERY = 380;
const GATE_COUNT = 6;
const GATE_WINDOW = 9;
const DECK_HEIGHT = 2.4;
const keys = {};
let mouseSteer = 0;
let state = null;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
}
function waterAt(distance) {
  if (distance < 760) return 2.2;
  if (distance < 1520) return 2.35;
  return 2.55;
}
function roadWidthAt(distance) {
  if (distance < 760) return 1;
  if (distance < 1520) return 0.84;
  return 0.66;
}
function sectorAt(distance) {
  if (distance < 760) return 1;
  if (distance < 1520) return 2;
  return 3;
}

const RIVAL_NAMES = ["KAI", "MIRA", "OTTO", "SABLE", "JUNIPER", "REX", "NOOR"];
const RIVAL_COLORS = ["#2ec4b6", "#ffd166", "#8ecae6", "#f497b6", "#95d5b2", "#ffb703", "#cdb4db"];

function makeRivals() {
  const rivals = [];
  for (let i = 0; i < RIVAL_NAMES.length; i++) {
    rivals.push({
      name: RIVAL_NAMES[i],
      color: RIVAL_COLORS[i],
      distance: 90 + i * 55,
      lane: -0.55 + (i % 4) * 0.36,
      speed: 43 + i * 1.7,
      wobble: i * 1.31,
    });
  }
  return rivals;
}

function resetRace() {
  state = {
    time: 0,
    distance: 0,
    lane: 0,
    speed: 0,
    finished: false,
    finishTime: 0,
    gatesPassed: 0,
    gatesMissed: 0,
    gateTimer: GATE_WINDOW,
    nextGate: GATE_EVERY,
    rivals: makeRivals(),
    message: "GATE CLOSES IN 9S",
    shake: 0,
  };
}
resetRace();

addEventListener("keydown", (e) => {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === "r") resetRace();
});
addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});
canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseSteer = ((e.clientX - rect.left) / rect.width) * 2 - 1;
});
canvas.addEventListener("click", () => {
  if (state.finished) resetRace();
});

function playerPosition() {
  let pos = 1;
  for (const r of state.rivals) {
    if (r.distance > state.distance) pos++;
  }
  return pos;
}
function gapToLeader() {
  let leader = state.distance;
  for (const r of state.rivals) leader = Math.max(leader, r.distance);
  return leader - state.distance;
}

function update(dt) {
  if (state.finished) return;
  state.time += dt;
  const throttle = keys["arrowup"] || keys["w"] ? 1 : 0.55;
  const braking = keys["arrowdown"] || keys["s"];
  const target = braking ? 18 : 62 * throttle;
  state.speed = lerp(state.speed, target, dt * (braking ? 2.2 : 0.55));
  let steer = 0;
  if (keys["arrowleft"] || keys["a"]) steer -= 1;
  if (keys["arrowright"] || keys["d"]) steer += 1;
  if (steer === 0 && Math.abs(mouseSteer) > 0.25) steer = mouseSteer * 0.7;
  const width = roadWidthAt(state.distance);
  state.lane = clamp(state.lane + steer * dt * 1.5, -width, width);
  state.distance += state.speed * dt;
  for (const r of state.rivals) {
    r.distance += r.speed * dt;
    r.lane += Math.sin(state.time * 0.7 + r.wobble) * dt * 0.08;
    const ahead = r.distance - state.distance;
    if (Math.abs(ahead) < 9 && Math.abs(r.lane - state.lane) < 0.22) {
      state.speed *= 0.82;
      state.shake = 6;
      state.message = "CONTACT! SPEED CUT";
    }
  }
  state.gateTimer -= dt;
  if (state.distance >= state.nextGate) {
    if (state.gateTimer >= 0) {
      state.gatesPassed++;
      state.message = "GATE " + state.gatesPassed + "/" + GATE_COUNT + " CLEAR";
    } else {
      state.gatesMissed++;
      state.speed *= 0.55;
      state.message = "GATE MISSED — FLOOD SURGE";
    }
    state.nextGate += GATE_EVERY;
    state.gateTimer = GATE_WINDOW;
  }
  if (state.distance >= TRACK_LENGTH) {
    state.finished = true;
    state.finishTime = state.time;
  }
  state.shake = Math.max(0, state.shake - dt * 18);
}

function drawSkyAndSea() {
  const sky = ctx.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, "#8fd8ef");
  sky.addColorStop(1, "#e8fbff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 330);
  ctx.fillStyle = "#fff3b0";
  ctx.beginPath();
  ctx.arc(1110, 86, 42, 0, Math.PI * 2);
  ctx.fill();
  const sea = ctx.createLinearGradient(0, 300, 0, H);
  sea.addColorStop(0, "#1593b8");
  sea.addColorStop(1, "#064e6e");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 300, W, H - 300);
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = 330 + ((i * 53 + state.distance * 2) % 360);
    const x = (i * 197) % W;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 46, y);
    ctx.stroke();
  }
  // Lighthouse on the left point.
  ctx.fillStyle = "#f8f9fa";
  ctx.fillRect(96, 168, 34, 150);
  ctx.fillStyle = "#e63946";
  ctx.fillRect(96, 196, 34, 24);
  ctx.fillRect(96, 248, 34, 24);
  ctx.fillRect(88, 146, 50, 24);
  // Wind turbines on the right.
  for (let t = 0; t < 3; t++) {
    const x = 1000 + t * 105;
    const y = 300;
    ctx.strokeStyle = "#eef6f8";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 118);
    ctx.stroke();
    for (let b = 0; b < 3; b++) {
      const a = state.time * 1.4 + b * 2.09 + t;
      ctx.beginPath();
      ctx.moveTo(x, y - 118);
      ctx.lineTo(x + Math.cos(a) * 44, y - 118 + Math.sin(a) * 44);
      ctx.stroke();
    }
  }
}

function roadHalfWidthAtY(y) {
  const t = clamp((y - 318) / (H - 318), 0, 1);
  return lerp(38, 430, Math.pow(t, 1.35)) * roadWidthAt(state.distance);
}

function drawCauseway() {
  ctx.beginPath();
  ctx.moveTo(W / 2 - roadHalfWidthAtY(318), 318);
  ctx.lineTo(W / 2 + roadHalfWidthAtY(318), 318);
  ctx.lineTo(W / 2 + roadHalfWidthAtY(H), H);
  ctx.lineTo(W / 2 - roadHalfWidthAtY(H), H);
  ctx.closePath();
  ctx.fillStyle = "#3d405b";
  ctx.fill();
  ctx.strokeStyle = "#f4f1de";
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + side * roadHalfWidthAtY(318), 318);
    ctx.lineTo(W / 2 + side * roadHalfWidthAtY(H), H);
    ctx.stroke();
  }
  // Centre dashes rushing toward the camera.
  ctx.fillStyle = "#ffd166";
  for (let i = 0; i < 12; i++) {
    const phase = ((i * 90 - state.distance * 3) % 1080 + 1080) % 1080;
    const y = 326 + phase * 0.37;
    const w = lerp(3, 16, (y - 326) / 400);
    ctx.fillRect(W / 2 - w / 2, y, w, lerp(5, 34, (y - 326) / 400));
  }
  // Flood water creeping over the deck edges in sector 3.
  if (waterAt(state.distance) > DECK_HEIGHT) {
    ctx.fillStyle = "rgba(21,147,184,0.55)";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(W / 2 + side * roadHalfWidthAtY(430), 430);
      ctx.lineTo(W / 2 + side * roadHalfWidthAtY(H), H);
      ctx.lineTo(W / 2 + side * (roadHalfWidthAtY(H) - 120), H);
      ctx.lineTo(W / 2 + side * (roadHalfWidthAtY(430) - 14), 430);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawGate() {
  const ahead = state.nextGate - state.distance;
  if (ahead < 0 || ahead > 420 || state.finished) return;
  const t = 1 - ahead / 420;
  const y = lerp(322, 560, Math.pow(t, 1.6));
  const half = roadHalfWidthAtY(y) + 26;
  const postH = lerp(30, 190, t);
  ctx.fillStyle = "#14213d";
  ctx.fillRect(W / 2 - half - 12, y - postH, 16, postH);
  ctx.fillRect(W / 2 + half - 4, y - postH, 16, postH);
  ctx.fillRect(W / 2 - half - 12, y - postH, half * 2 + 16, lerp(14, 44, t));
  if (t > 0.35) {
    ctx.fillStyle = "#ffd166";
    ctx.font = "900 " + Math.round(lerp(13, 34, t)) + "px Arial";
    ctx.textAlign = "center";
    ctx.fillText("FLOOD GATE · " + Math.max(0, Math.round(ahead)) + "M", W / 2, y - postH + lerp(12, 34, t));
  }
}

function drawCar(x, y, scale, color, label) {
  const w = 150 * scale;
  const h = 86 * scale;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + h * 0.52, w * 0.58, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#151515";
  for (const s of [-1, 1]) {
    ctx.fillRect(x + s * w * 0.52 - w * 0.09, y + h * 0.18, w * 0.18, h * 0.42);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 18 * scale);
  ctx.fill();
  ctx.fillStyle = "#102a43";
  ctx.beginPath();
  ctx.roundRect(x - w * 0.34, y - h * 0.62, w * 0.68, h * 0.5, 14 * scale);
  ctx.fill();
  ctx.fillStyle = "#ffe66d";
  ctx.fillRect(x - w * 0.44, y + h * 0.22, w * 0.2, h * 0.14);
  ctx.fillRect(x + w * 0.24, y + h * 0.22, w * 0.2, h * 0.14);
  ctx.fillStyle = color;
  ctx.fillRect(x - w * 0.56, y - h * 0.72, w * 1.12, h * 0.14);
  if (label) {
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 " + Math.round(17 * scale + 4) + "px Arial";
    ctx.textAlign = "center";
    ctx.fillText(label, x, y - h * 0.86);
  }
}

function drawRivals() {
  const sorted = [...state.rivals].sort((a, b) => b.distance - a.distance);
  for (const r of sorted) {
    const ahead = r.distance - state.distance;
    if (ahead < -20 || ahead > 300) continue;
    const t = clamp(1 - ahead / 300, 0.08, 1);
    const y = lerp(336, 600, Math.pow(t, 1.5));
    const x = W / 2 + r.lane * roadHalfWidthAtY(y) * 0.82;
    drawCar(x, y, lerp(0.22, 0.95, t), r.color, t > 0.4 ? r.name : "");
  }
}

function panel(x, y, w, h) {
  ctx.fillStyle = "rgba(6,32,51,0.86)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();
}
function text(str, x, y, size, color, align) {
  ctx.fillStyle = color || "#ffffff";
  ctx.font = "900 " + size + "px Arial";
  ctx.textAlign = align || "left";
  ctx.fillText(str, x, y);
}

function drawHud() {
  const water = waterAt(state.distance);
  const pos = playerPosition();
  const kmh = Math.round(state.speed * 3.6);
  const gateAhead = Math.max(0, Math.round(state.nextGate - state.distance));
  // Top banner: the one numbered twist, readable at thumbnail size.
  panel(240, 14, 800, 74);
  text("TIDE GATE GP", W / 2, 48, 34, "#ffd166", "center");
  text(
    "WATER " + water.toFixed(2) + "M · DECK " + DECK_HEIGHT.toFixed(1) + "M · GATE CLOSES IN " +
      Math.max(0, Math.ceil(state.gateTimer)) + "S",
    W / 2, 78, 24, "#ffffff", "center"
  );
  // Left: standings.
  panel(16, 104, 218, 252);
  text("STANDINGS", 30, 134, 20, "#ffd166");
  const order = [...state.rivals, { name: "YOU", distance: state.distance }]
    .sort((a, b) => b.distance - a.distance);
  order.forEach((r, i) => {
    const mine = r.name === "YOU";
    text("P" + (i + 1) + "  " + r.name, 30, 164 + i * 26, 19, mine ? "#ffe66d" : "#dbeafe");
  });
  text("GAP +" + (gapToLeader() / 47).toFixed(2) + "s · " + Math.round(gapToLeader()) + "m", 30, 348, 16, "#a5f3fc");
  // Right: tide gauge against the deck line.
  panel(1046, 104, 218, 252);
  text("TIDE GAUGE", 1060, 134, 20, "#ffd166");
  ctx.fillStyle = "#0b3954";
  ctx.fillRect(1090, 152, 54, 150);
  const fillH = clamp((water / 3) * 150, 0, 150);
  ctx.fillStyle = water > DECK_HEIGHT ? "#ef476f" : "#1593b8";
  ctx.fillRect(1090, 302 - fillH, 54, fillH);
  const deckY = 302 - (DECK_HEIGHT / 3) * 150;
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1078, deckY);
  ctx.lineTo(1156, deckY);
  ctx.stroke();
  text("DECK 2.4M", 1162, deckY + 5, 15, "#ffd166");
  text(water.toFixed(2) + "M", 1060, 338, 30, water > DECK_HEIGHT ? "#ef476f" : "#a5f3fc");
  if (water > DECK_HEIGHT) text("OVER THE DECK", 1060, 352, 15, "#ef476f");
  // Bottom left: lap, sector, gates.
  panel(16, 560, 300, 144);
  text("LAP 3/3 · FINAL LAP", 30, 596, 24, "#ffd166");
  text("SECTOR " + sectorAt(state.distance) + "/3 · ENDGAME", 30, 628, 19);
  text("GATES " + state.gatesPassed + "/" + GATE_COUNT + " · MISSED " + state.gatesMissed, 30, 656, 19);
  text("ROAD " + Math.round(roadWidthAt(state.distance) * 100) + "% WIDE", 30, 684, 19, "#a5f3fc");
  // Bottom right: speed and distance to the next decision.
  panel(964, 560, 300, 144);
  text(kmh + " km/h", 1250, 622, 46, "#ffffff", "right");
  text(state.finished ? "FINISH" : "FLOOD GATE " + gateAhead + "M", 1250, 656, 21, "#ffd166", "right");
  text("TIME " + fmtTime(state.time) + " · P" + pos + "/8", 1250, 686, 19, "#a5f3fc", "right");
  // Centre message.
  if (state.message) {
    text(state.message, W / 2, 128, 26, "#ffffff", "center");
  }
  // Minimap strip along the bottom centre.
  ctx.fillStyle = "rgba(6,32,51,0.8)";
  ctx.fillRect(360, 688, 560, 14);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(360, 688, 560 * clamp(state.distance / TRACK_LENGTH, 0, 1), 14);
  ctx.fillStyle = "#ffffff";
  for (let g = 1; g <= GATE_COUNT; g++) {
    ctx.fillRect(360 + (560 * g) / GATE_COUNT - 2, 684, 4, 22);
  }
}

function drawFinish() {
  panel(340, 190, 600, 330);
  text("FINISH P" + playerPosition() + "/8", W / 2, 282, 58, "#ffd166", "center");
  text("TIME " + fmtTime(state.finishTime), W / 2, 344, 34, "#ffffff", "center");
  text("GATES MISSED " + state.gatesMissed, W / 2, 394, 28, "#a5f3fc", "center");
  text("WATER " + waterAt(state.distance).toFixed(2) + "M · DECK 2.4M", W / 2, 440, 24, "#ffffff", "center");
  text("CLICK OR PRESS R TO RACE AGAIN", W / 2, 492, 20, "#ffd166", "center");
}

function draw() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawSkyAndSea();
  drawCauseway();
  drawGate();
  drawRivals();
  const heroX = W / 2 + state.lane * roadHalfWidthAtY(640) * 0.82;
  drawCar(heroX, 626, 1.35, "#e63946", "");
  ctx.restore();
  drawHud();
  if (state.finished) drawFinish();
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

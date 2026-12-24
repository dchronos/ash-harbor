// Ash Harbor: boot, input, the one animation loop and all Canvas 2D painting.
// State is split into world geometry (world.js), warden/skiff (hero.js),
// movement/camera (travel.js), beacon task/dawn (task.js), relics discovery (discovery.js),
// sound (audio.js), and painting split across scenery/chart/hud (to be extracted).
// ?shot=cover|map|boat|task stages a fixed, ready frame for the screenshots.

import {
  WORLD,
  ISLANDS,
  LANDMARKS,
  DOCKS,
  BEACONS,
  ISLAND_TRAILS,
  BUOY_ROUTES,
  CHART_ROUTE,
  islandContaining,
  edgeRadius,
} from './world.js';
import { drawWarden, drawSkiff, drawLanternLight } from './hero.js';
import {
  createTravelState,
  updateFoot,
  updateBoat,
  updateCamera,
  tryBoardOrLand,
  nearestDockOnFoot,
  nearestDockByBoat,
  resetTravel,
  seedBoatWake,
} from './travel.js';
import {
  createTaskState,
  updateTask,
  nearestBeacon,
  lightBeacon,
  formatTime,
  taskFraction,
  resetTask,
} from './task.js';
import {
  createDiscoveryState,
  resetDiscovery,
  nearestCollectible,
  tryCollect,
  discoveryFraction,
  getItemBob,
} from './discovery.js';
import {
  unlockAudio,
  sfxBeacon,
  sfxSplash,
  sfxWin,
  sfxClick,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot') || '';

const travel = createTravelState();
const task = createTaskState();
const discovery = createDiscoveryState();
const ui = {
  time: 0,
  mapOpen: false,
  mouse: { x: -1, y: -1 },
  buttonHover: false,
  buttonRect: { x: 510, y: 236, w: 300, h: 58 },
  panelRect: { x: 120, y: 150, w: 880, h: 505 },
  toast: '',
  toastTime: 0,
  lastKey: '',
  hintPulse: 0,
};

const keys = new Set();

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDecor() {
  const lists = [];
  for (const isle of ISLANDS) {
    const rnd = mulberry32(isle.seed * 7919 + 3);
    const items = [];
    for (let i = 0; i < 48; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.sqrt(rnd()) * 0.84;
      const x = isle.cx + Math.cos(ang) * isle.rx * rad;
      const y = isle.cy + Math.sin(ang) * isle.ry * rad;
      const t = rnd();
      items.push({
        x,
        y,
        type: t < 0.48 ? 'tuft' : t < 0.8 ? 'rock' : 'reed',
        s: 0.7 + rnd() * 0.8,
        a: rnd() * Math.PI,
      });
    }
    lists.push(items);
  }
  return lists;
}

function buildWaves() {
  const rnd = mulberry32(90210);
  const waves = [];
  for (let i = 0; i < 130; i++) {
    waves.push({
      x: rnd() * WORLD.w,
      y: rnd() * WORLD.h,
      len: 14 + rnd() * 34,
      ph: rnd() * Math.PI * 2,
      amp: 1.5 + rnd() * 2.5,
      tilt: -0.25 + rnd() * 0.5,
    });
  }
  return waves;
}

function buildFog() {
  const bands = [];
  const rnd = mulberry32(4411);
  for (let i = 0; i < 9; i++) {
    bands.push({
      x: rnd() * WORLD.w,
      y: rnd() * WORLD.h,
      rx: 180 + rnd() * 220,
      ry: 60 + rnd() * 60,
      ph: rnd() * 6.28,
      speed: 4 + rnd() * 8,
      alpha: 0.05 + rnd() * 0.05,
    });
  }
  return bands;
}

const DECOR = buildDecor();
const WAVES = buildWaves();
const FOG = buildFog();

function applyShot(name) {
  if (name === 'cover') {
    travel.mode = 'foot';
    travel.x = 685;
    travel.y = 615;
    travel.facing = -0.95;
    travel.walkPhase = 0.6;
    travel.moving = false;
    travel.boat.x = 780;
    travel.boat.y = 555;
    travel.boat.angle = -0.55;
    travel.boat.wake.length = 0;
    travel.camera.x = 255;
    travel.camera.y = 180;
    travel.camera.zoom = 0.92;
    travel.cameraReady = true;
    task.lit = [true, false, false];
    task.count = 1;
    task.elapsed = 52;
    discovery.collected = new Set([0]);
    ui.mapOpen = false;
  } else if (name === 'map') {
    travel.mode = 'foot';
    travel.x = 566;
    travel.y = 694;
    travel.facing = -0.62;
    travel.walkPhase = 0.4;
    travel.boat.x = DOCKS[0].water.x;
    travel.boat.y = DOCKS[0].water.y;
    travel.boat.angle = DOCKS[0].angle;
    travel.camera.x = 226;
    travel.camera.y = 204;
    travel.camera.zoom = 1;
    travel.cameraReady = true;
    task.lit = [true, false, false];
    task.count = 1;
    task.elapsed = 96;
    discovery.collected = new Set([0, 4]);
    ui.mapOpen = true;
  } else if (name === 'boat') {
    travel.mode = 'boat';
    travel.boat.x = 886;
    travel.boat.y = 564;
    travel.boat.angle = -0.96;
    travel.boat.moving = true;
    seedBoatWake(travel.boat);
    travel.camera.x = 245;
    travel.camera.y = 185;
    travel.camera.zoom = 0.95;
    travel.cameraReady = true;
    task.lit = [true, false, false];
    task.count = 1;
    task.elapsed = 138;
    discovery.collected = new Set([2]);
    ui.mapOpen = false;
  } else if (name === 'task') {
    travel.mode = 'foot';
    travel.x = 1254;
    travel.y = 880;
    travel.facing = -0.62;
    travel.walkPhase = 0.3;
    travel.boat.x = DOCKS[0].water.x;
    travel.boat.y = DOCKS[0].water.y;
    travel.boat.angle = DOCKS[0].angle;
    travel.camera.x = 365;
    travel.camera.y = 355;
    travel.camera.zoom = 1;
    travel.cameraReady = true;
    task.lit = [true, true, true];
    task.count = 3;
    task.complete = true;
    task.elapsed = 222;
    task.dawn = 0.72;
    task.litFlash = 2;
    task.litFlashTime = 0.88;
    task.completeAt = 1.2;
    discovery.collected = new Set([0, 1, 2, 3, 4]);
    ui.mapOpen = false;
  }
}

function resetGame() {
  resetTravel(travel);
  resetTask(task);
  resetDiscovery(discovery);
  ui.mapOpen = false;
  ui.time = 0;
  ui.toast = '';
  ui.toastTime = 0;
  travel.camera.x = 0;
  travel.camera.y = 0;
  travel.camera.zoom = 1;
  updateCamera(travel, 0, true);
}

applyShot(shotName);

// ---------------------------------------------------------------- input

function keyName(e) {
  return e.key.length === 1 ? e.key.toLowerCase() : e.key;
}

window.addEventListener('keydown', (e) => {
  const k = keyName(e);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) e.preventDefault();
  disableAudioLock();
  keys.add(k);
  if (e.repeat) return;

  if (k === 'm' || k === 'Tab') {
    if (!task.complete) {
      ui.mapOpen = !ui.mapOpen;
      sfxClick();
    }
    return;
  }
  if (k === 'Escape') {
    ui.mapOpen = false;
    return;
  }
  if (k === 'r' && task.complete) {
    resetGame();
    sfxClick();
    return;
  }
  if (ui.mapOpen || task.complete) return;

  if (k === 'e') {
    // Collect relic first (works on foot or boat), then beacon if on foot.
    const posX = travel.mode === 'boat' ? travel.boat.x : travel.x;
    const posY = travel.mode === 'boat' ? travel.boat.y : travel.y;
    const relic = nearestCollectible(discovery, posX, posY);
    if (relic) {
      const item = tryCollect(discovery, posX, posY);
      if (item) {
        ui.toast = `Recovered ${item.label.toLowerCase()}`;
        ui.toastTime = 2.2;
        sfxBeacon(false);
        statusEl.textContent = `Discovery! ${discoveryFraction(discovery)} relics found.`;
        return;
      }
    }
    if (travel.mode === 'foot') {
      const beacon = nearestBeacon(travel.x, travel.y);
      if (beacon && !task.lit[beacon.index]) {
        const result = lightBeacon(task, beacon.index);
        if (result.lit) {
          ui.toast = `${beacon.name} lit`;
          ui.toastTime = 2.2;
          sfxBeacon(result.complete);
          if (result.complete) {
            sfxWin();
            statusEl.textContent = `Harbor open! All three beacons are lit in ${formatTime(task.elapsed)}.`;
          } else {
            statusEl.textContent = `Beacon lit. ${task.count} of 3 beacons burning.`;
          }
        }
      } else if (beacon && task.lit[beacon.index]) {
        ui.toast = `${beacon.name} is already burning`;
        ui.toastTime = 1.4;
      }
    }
    return;
  }
  if (k === 'f') {
    const result = tryBoardOrLand(travel);
    if (result) {
      sfxSplash();
      ui.toast = result.action === 'boarded' ? 'Aboard the skiff' : `Landed at ${result.dock.label}`;
      ui.toastTime = 2.0;
      statusEl.textContent = ui.toast;
    }
  }
  if (k === ' ') unlockAudio();
});

window.addEventListener('keyup', (e) => {
  keys.delete(keyName(e));
});

window.addEventListener('blur', () => keys.clear());

let audioUnlocked = false;
function disableAudioLock() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  unlockAudio();
}

function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / WORLD.viewW, r.height / WORLD.viewH);
  const ox = r.left + (r.width - WORLD.viewW * scale) / 2;
  const oy = r.top + (r.height - WORLD.viewH * scale) / 2;
  return { x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale };
}

function insideRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  ui.mouse = p;
  ui.buttonHover = task.complete && insideRect(p, ui.buttonRect);
  canvas.style.cursor = ui.buttonHover ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (e) => {
  disableAudioLock();
  const p = toLogical(e);
  ui.mouse = p;
  if (task.complete) {
    if (insideRect(p, ui.buttonRect)) {
      sfxClick();
      resetGame();
    }
    return;
  }
  if (ui.mapOpen) {
    if (!insideRect(p, ui.panelRect)) {
      ui.mapOpen = false;
      sfxClick();
    }
  }
});

function inputVector() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('d') || keys.has('ArrowRight')) x += 1;
  if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('s') || keys.has('ArrowDown')) y += 1;
  return { x, y };
}

// ---------------------------------------------------------------- painting: water & islands

function islandPath(isle, scale = 1) {
  const N = 72;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = edgeRadius(isle, a) * scale;
    const x = isle.cx + Math.cos(a) * isle.rx * rr;
    const y = isle.cy + Math.sin(a) * isle.ry * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawSea(time, dawn) {
  const g = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  g.addColorStop(0, '#071b29');
  g.addColorStop(0.45, '#0a2634');
  g.addColorStop(1, '#081d29');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  // Cool chartreuse-teal shallows linking the three islands.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const isle of ISLANDS) {
    const sg = ctx.createRadialGradient(isle.cx, isle.cy, isle.rx * 0.55, isle.cx, isle.cy, isle.rx * 1.62);
    sg.addColorStop(0, 'rgba(42, 112, 120, 0.24)');
    sg.addColorStop(0.6, 'rgba(34, 96, 108, 0.11)');
    sg.addColorStop(1, 'rgba(30, 86, 96, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(isle.cx, isle.cy, isle.rx * 1.66, isle.ry * 1.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shallow bridge shimmer between the docks.
  for (const [a, b] of [[DOCKS[0].water, DOCKS[1].water], [DOCKS[1].water, DOCKS[2].water]]) {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const rg = ctx.createRadialGradient(mx, my, 10, mx, my, 170);
    rg.addColorStop(0, 'rgba(64, 148, 150, 0.18)');
    rg.addColorStop(1, 'rgba(40, 110, 120, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(mx, my, 185, 120, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sea-glass wave strokes.
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const w of WAVES) {
    const x = w.x + Math.sin(time * 0.22 + w.ph) * 12;
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 0.85 + w.ph));
    ctx.strokeStyle = `rgba(132, 208, 214, ${0.05 + 0.1 * pulse * (1 - dawn * 0.2)})`;
    ctx.beginPath();
    ctx.moveTo(x - w.len / 2, w.y);
    ctx.quadraticCurveTo(x, w.y + w.amp * Math.sin(time * 0.7 + w.ph), x + w.len / 2, w.y + w.tilt * 4);
    ctx.stroke();
  }

  // Drifting harbor fog.
  for (const f of FOG) {
    const fx = f.x + Math.sin(time * 0.05 + f.ph) * 70 + time * f.speed * 0.15;
    const wrappedX = ((fx % (WORLD.w + 500)) + (WORLD.w + 500)) % (WORLD.w + 500) - 250;
    const fy = f.y + Math.sin(time * 0.11 + f.ph * 2) * 18;
    const fg = ctx.createRadialGradient(wrappedX, fy, 0, wrappedX, fy, f.rx);
    fg.addColorStop(0, `rgba(160, 205, 210, ${f.alpha})`);
    fg.addColorStop(0.55, `rgba(130, 180, 190, ${f.alpha * 0.45})`);
    fg.addColorStop(1, 'rgba(120, 170, 180, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse(wrappedX, fy, f.rx, f.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawIsland(isle, index, time) {
  // Drop shadow under the land mass.
  ctx.save();
  ctx.translate(7, 10);
  islandPath(isle, 1.03);
  ctx.fillStyle = 'rgba(1, 8, 12, 0.52)';
  ctx.fill();
  ctx.restore();

  // Outer surf ring.
  islandPath(isle, 1.075);
  ctx.fillStyle = 'rgba(133, 201, 203, 0.2)';
  ctx.fill();
  islandPath(isle, 1.032);
  ctx.fillStyle = 'rgba(222, 224, 195, 0.14)';
  ctx.fill();

  // Sandy shore rim.
  islandPath(isle, 1.0);
  ctx.fillStyle = isle.sand;
  ctx.fill();

  // Grassy top, slightly inset.
  islandPath(isle, 0.925);
  ctx.fillStyle = isle.grass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(157, 194, 160, 0.16)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Moss patches for painterly variation.
  ctx.save();
  ctx.clip();
  const rnd = mulberry32(isle.seed * 131 + 17);
  for (let i = 0; i < 9; i++) {
    const px = isle.cx + (rnd() - 0.5) * isle.rx * 1.5;
    const py = isle.cy + (rnd() - 0.5) * isle.ry * 1.4;
    const rr = 26 + rnd() * 54;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 93, 72, 0.36)' : 'rgba(15, 40, 38, 0.34)';
    ctx.beginPath();
    ctx.ellipse(px, py, rr, rr * 0.55, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Small ground details.
  for (const d of DECOR[index]) {
    if (d.type === 'rock') {
      ctx.fillStyle = 'rgba(40, 52, 50, 0.85)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 5.5 * d.s, 3.4 * d.s, d.a, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(140, 160, 152, 0.25)';
      ctx.beginPath();
      ctx.ellipse(d.x - 1, d.y - 1, 2.4 * d.s, 1.4 * d.s, d.a, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'tuft') {
      ctx.strokeStyle = 'rgba(98, 143, 106, 0.5)';
      ctx.lineWidth = 1.5;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + k * 4 * d.s, d.y - 7 * d.s);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(120, 155, 118, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.quadraticCurveTo(d.x + 3 * d.s, d.y - 10 * d.s, d.x + 6 * d.s + Math.sin(time + d.a) * 1.5, d.y - 14 * d.s);
      ctx.stroke();
    }
  }
}

function drawTrails() {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const trail of ISLAND_TRAILS) {
    ctx.beginPath();
    trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.setLineDash([2, 12]);
    ctx.strokeStyle = 'rgba(18, 28, 27, 0.55)';
    ctx.lineWidth = 11;
    ctx.stroke();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(214, 190, 142, 0.52)';
    ctx.lineWidth = 4.4;
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- painting: harbor props

function drawDock(dock, time) {
  const { pier, water } = dock;
  const ang = Math.atan2(water.y - pier.y, water.x - pier.x);
  const len = Math.hypot(water.x - pier.x, water.y - pier.y);
  ctx.save();
  ctx.translate(pier.x, pier.y);
  ctx.rotate(ang);

  // Shadow on the water.
  ctx.fillStyle = 'rgba(2, 8, 12, 0.4)';
  ctx.beginPath();
  ctx.roundRect(-8, 8, len - 10, 16, 5);
  ctx.fill();

  // Plank bed.
  ctx.fillStyle = '#4a3629';
  ctx.beginPath();
  ctx.roundRect(-10, -12, len - 15, 24, 4);
  ctx.fill();
  ctx.strokeStyle = '#8a623f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 16, 12, 0.55)';
  ctx.lineWidth = 1.4;
  for (let x = -4; x < len - 18; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, -11);
    ctx.lineTo(x, 11);
    ctx.stroke();
  }
  // Mooring posts and their lamps at the seaward end.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#2c2019';
    ctx.beginPath();
    ctx.roundRect(len - 34, side * 15 - 4, 8, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#c07c3c';
    ctx.beginPath();
    ctx.arc(len - 30, side * 15, 3.4, 0, Math.PI * 2);
    ctx.fill();
    drawLanternLight(ctx, len - 30, side * 15, 34, 0.42);
  }
  // A cleat and rope loop on the pier head.
  ctx.strokeStyle = '#d3b07c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(len - 52, 0, 5, 0, Math.PI * 1.7);
  ctx.stroke();
  ctx.restore();
}

function drawBuoyRoutes(time) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.setLineDash([3, 19]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(128, 224, 224, 0.24)';
  for (const chain of BUOY_ROUTES) {
    ctx.beginPath();
    chain.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  ctx.restore();

  let n = 0;
  for (const chain of BUOY_ROUTES) {
    for (const p of chain) {
      n++;
      const bob = Math.sin(time * 2.1 + n * 0.9) * 1.8;
      const y = p.y + bob;
      ctx.save();
      ctx.translate(p.x, y);
      // Glow and water ring.
      drawLanternLight(ctx, 0, -9, 34, 0.6);
      ctx.strokeStyle = 'rgba(150, 230, 230, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 3, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Little floating copper lamp.
      ctx.fillStyle = 'rgba(2, 9, 12, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 5, 8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6e4a2d';
      ctx.beginPath();
      ctx.roundRect(-5, -4, 10, 9, 3);
      ctx.fill();
      ctx.fillStyle = '#ffd88a';
      ctx.beginPath();
      ctx.arc(0, -6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e3';
      ctx.beginPath();
      ctx.arc(0, -6.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c88444';
      ctx.beginPath();
      ctx.roundRect(-6, -10, 12, 3, 1.5);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawLampQuay(time) {
  ctx.save();
  ctx.translate(468, 762);
  drawLanternLight(ctx, 6, -30, 190, 0.55);

  // Shadow and round stone quay.
  ctx.fillStyle = 'rgba(2, 8, 10, 0.46)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 94, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#39464a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 88, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5e6c6d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 204, 196, 0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -2, 73, 24, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Paving spokes.
  ctx.strokeStyle = 'rgba(24, 32, 34, 0.4)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 10);
    ctx.lineTo(Math.cos(a) * 78, Math.sin(a) * 28);
    ctx.stroke();
  }

  // Warden's little hut on the quay.
  ctx.fillStyle = 'rgba(2, 8, 10, 0.4)';
  ctx.beginPath();
  ctx.ellipse(-30, 4, 34, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d3028';
  ctx.beginPath();
  ctx.roundRect(-54, -40, 46, 42, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 15, 12, 0.55)';
  ctx.lineWidth = 1.3;
  for (let x = -46; x < -12; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, -39);
    ctx.lineTo(x, 1);
    ctx.stroke();
  }
  // Warm window and door.
  drawLanternLight(ctx, -38, -26, 34, 0.5);
  ctx.fillStyle = '#ffc978';
  ctx.beginPath();
  ctx.roundRect(-46, -33, 16, 16, 2);
  ctx.fill();
  ctx.strokeStyle = '#2a1c14';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-38, -33);
  ctx.lineTo(-38, -17);
  ctx.moveTo(-46, -25);
  ctx.lineTo(-30, -25);
  ctx.stroke();
  ctx.fillStyle = '#231a15';
  ctx.beginPath();
  ctx.roundRect(-25, -24, 12, 26, 2);
  ctx.fill();
  // Steep copper-teal roof.
  ctx.fillStyle = '#26525b';
  ctx.beginPath();
  ctx.moveTo(-62, -38);
  ctx.lineTo(-31, -66);
  ctx.lineTo(0, -38);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4e8589';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201, 127, 64, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-43, -53);
  ctx.lineTo(-19, -53);
  ctx.stroke();
  // Small chimney curl.
  ctx.fillStyle = 'rgba(190, 205, 205, 0.18)';
  ctx.beginPath();
  ctx.arc(-18, -68 + Math.sin(time * 1.2) * 2, 6, 0, Math.PI * 2);
  ctx.arc(-13, -78 + Math.sin(time * 1.2 + 1) * 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Three tall quay lamps.
  const posts = [
    { x: 42, y: -8, h: 86 },
    { x: 8, y: -22, h: 74 },
    { x: 68, y: 8, h: 62 },
  ];
  for (const p of posts) {
    ctx.strokeStyle = '#2a2927';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - p.h);
    ctx.stroke();
    ctx.strokeStyle = '#85653d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x + 4, p.y);
    ctx.lineTo(p.x + 4, p.y - p.h + 8);
    ctx.stroke();
    // Cross-arm and lantern.
    ctx.strokeStyle = '#2a2927';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 8, p.y - p.h + 6);
    ctx.lineTo(p.x + 8, p.y - p.h + 6);
    ctx.stroke();
    const ly = p.y - p.h + 14;
    drawLanternLight(ctx, p.x, ly, 80, 0.88);
    ctx.fillStyle = '#b76a30';
    ctx.beginPath();
    ctx.roundRect(p.x - 7, ly - 9, 14, 17, 3);
    ctx.fill();
    ctx.fillStyle = '#ffe1a0';
    ctx.beginPath();
    ctx.roundRect(p.x - 4.5, ly - 6, 9, 11, 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe9';
    ctx.beginPath();
    ctx.arc(p.x, ly, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crates and barrel at the quay edge.
  ctx.fillStyle = '#5a402e';
  ctx.beginPath();
  ctx.roundRect(22, 8, 18, 13, 2);
  ctx.roundRect(43, 12, 15, 11, 2);
  ctx.fill();
  ctx.strokeStyle = '#a87848';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(22, 8, 18, 13);
  ctx.strokeRect(43, 12, 15, 11);
  ctx.restore();
}

function drawBellTower(time) {
  ctx.save();
  ctx.translate(950, 274);
  ctx.fillStyle = 'rgba(2, 8, 10, 0.46)';
  ctx.beginPath();
  ctx.ellipse(4, 8, 56, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stone plinth and scattered rubble.
  ctx.fillStyle = '#3a4447';
  ctx.beginPath();
  ctx.roundRect(-42, -10, 84, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#616d6c';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#4a5557';
  for (const [rx, ry, rw, rh] of [[-58, 0, 16, 9], [47, 4, 19, 10], [58, -6, 10, 8], [-47, 10, 11, 7]]) {
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 2);
    ctx.fill();
  }

  ctx.save();
  ctx.rotate(-0.045);
  // Broken-leaning tower body with a torn top edge.
  ctx.fillStyle = '#465155';
  ctx.beginPath();
  ctx.moveTo(-31, 0);
  ctx.lineTo(-25, -112);
  ctx.lineTo(-15, -126);
  ctx.lineTo(-6, -116);
  ctx.lineTo(4, -134);
  ctx.lineTo(15, -116);
  ctx.lineTo(24, -104);
  ctx.lineTo(31, 0);
  ctx.closePath();
  ctx.fill();
  // Shaded right face and exposed brick of the break.
  ctx.fillStyle = '#323c40';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(8, -121);
  ctx.lineTo(15, -116);
  ctx.lineTo(24, -104);
  ctx.lineTo(31, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9da49e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-15, -126);
  ctx.lineTo(-6, -116);
  ctx.lineTo(4, -134);
  ctx.lineTo(15, -116);
  ctx.stroke();
  // Stone courses.
  ctx.strokeStyle = 'rgba(18, 25, 27, 0.45)';
  ctx.lineWidth = 1.3;
  for (let y = -18; y > -108; y -= 18) {
    ctx.beginPath();
    ctx.moveTo(-28 + Math.abs(y) * 0.02, y);
    ctx.lineTo(29, y);
    ctx.stroke();
  }
  const rnd = mulberry32(707);
  for (let y = -18; y > -108; y -= 18) {
    for (let i = 0; i < 4; i++) {
      const x = -24 + rnd() * 48;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 18);
      ctx.stroke();
    }
  }
  // Crack running down the face.
  ctx.strokeStyle = 'rgba(12, 18, 20, 0.8)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4, -130);
  ctx.lineTo(-2, -106);
  ctx.lineTo(6, -92);
  ctx.lineTo(-1, -72);
  ctx.lineTo(3, -60);
  ctx.stroke();

  // Open belfry with a bronze bell in the broken crown.
  ctx.fillStyle = '#0e1b20';
  ctx.beginPath();
  ctx.moveTo(-14, -104);
  ctx.lineTo(-10, -120);
  ctx.lineTo(8, -110);
  ctx.lineTo(6, -98);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-15, -106);
  ctx.lineTo(7, -96);
  ctx.stroke();
  ctx.fillStyle = '#b87a36';
  ctx.beginPath();
  ctx.moveTo(-1, -112);
  ctx.quadraticCurveTo(-9, -104, -8, -95);
  ctx.lineTo(8, -95);
  ctx.quadraticCurveTo(8, -104, 1, -112);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e6b66a';
  ctx.beginPath();
  ctx.ellipse(-1, -103, 2.2, 5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7b5228';
  ctx.beginPath();
  ctx.arc(0, -92, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Arched window glowing amber and the low oak door.
  drawLanternLight(ctx, 0, -62, 58, 0.8);
  ctx.fillStyle = '#ffca76';
  ctx.beginPath();
  ctx.moveTo(-7, -48);
  ctx.lineTo(-7, -68);
  ctx.quadraticCurveTo(0, -80, 7, -68);
  ctx.lineTo(7, -48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b2118';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -74);
  ctx.lineTo(0, -48);
  ctx.moveTo(-7, -60);
  ctx.lineTo(7, -60);
  ctx.stroke();
  ctx.fillStyle = '#2b2119';
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.lineTo(-11, -22);
  ctx.quadraticCurveTo(0, -34, 11, -22);
  ctx.lineTo(11, 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6339';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ivy creeping up the left side.
  ctx.strokeStyle = 'rgba(91, 148, 94, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-27, -4);
  ctx.quadraticCurveTo(-34, -38, -22, -64);
  ctx.quadraticCurveTo(-31, -86, -20, -102);
  ctx.stroke();
  ctx.fillStyle = 'rgba(112, 172, 104, 0.85)';
  for (const [lx, ly] of [[-28, -22], [-30, -44], [-22, -62], [-27, -82], [-21, -98]]) {
    ctx.beginPath();
    ctx.ellipse(lx, ly, 5.5, 3.4, 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

function drawStall(px, py, w, h, colorA, colorB, kelp, time) {
  ctx.save();
  ctx.translate(px, py);
  // Stall shadow.
  ctx.fillStyle = 'rgba(2, 8, 10, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 6, w * 0.55, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Posts and back cloth.
  ctx.fillStyle = '#2e2520';
  ctx.fillRect(-w / 2, -h - 12, 5, h + 14);
  ctx.fillRect(w / 2 - 5, -h - 10, 5, h + 12);
  ctx.fillStyle = 'rgba(40, 31, 25, 0.85)';
  ctx.fillRect(-w / 2 + 4, -h + 2, w - 8, 24);

  // Counter.
  ctx.fillStyle = '#6a4a33';
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 4, -16, w + 8, 20, 3);
  ctx.fill();
  ctx.fillStyle = '#8e6444';
  ctx.beginPath();
  ctx.roundRect(-w / 2 - 4, -20, w + 8, 7, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(35, 22, 15, 0.55)';
  ctx.lineWidth = 1.4;
  for (let x = -w / 2 + 4; x < w / 2; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, -9);
    ctx.lineTo(x, 3);
    ctx.stroke();
  }

  // Goods on the counter: baskets of kelp and jars.
  ctx.fillStyle = '#58763a';
  for (let i = 0; i < 3; i++) {
    const gx = -w / 2 + 16 + i * (w / 3 - 4);
    ctx.beginPath();
    ctx.ellipse(gx, -22, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9fbf5d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx - 6, -22);
    ctx.quadraticCurveTo(gx, -33, gx + 7, -23);
    ctx.stroke();
  }
  if (kelp) {
    // Hanging kelp ribbons beneath the awning.
    for (let i = 0; i < 4; i++) {
      const kx = -w / 2 + 16 + i * (w / 4 - 2);
      const sway = Math.sin(time * 1.3 + i) * 2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(121, 158, 68, 0.95)' : 'rgba(95, 138, 72, 0.95)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(kx, -h + 16);
      ctx.quadraticCurveTo(kx + 5 + sway, -h + 30, kx - 2 + sway, -h + 44);
      ctx.stroke();
    }
  }

  // Striped awning drawn as a pitched canopy.
  const topY = -h - 40;
  const stripeCount = 6;
  for (let i = 0; i < stripeCount; i++) {
    const x0 = -w / 2 - 10 + (i / stripeCount) * (w + 20);
    const x1 = -w / 2 - 10 + ((i + 1) / stripeCount) * (w + 20);
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.beginPath();
    ctx.moveTo(x0 + 8, topY);
    ctx.lineTo(x1 + 8, topY);
    ctx.lineTo(x1, topY + 30);
    ctx.quadraticCurveTo((x0 + x1) / 2, topY + 38, x0, topY + 30);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20, 14, 10, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 2, topY + 31);
  ctx.quadraticCurveTo(0, topY + 41, w / 2 + 2, topY + 31);
  ctx.stroke();
  // Ridge pole.
  ctx.strokeStyle = '#d7b177';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w / 2, topY);
  ctx.lineTo(w / 2, topY);
  ctx.stroke();
  // Little lamp under the awning.
  const ly = -h + 4;
  drawLanternLight(ctx, 0, ly, 74, 0.85);
  ctx.fillStyle = '#ffd88a';
  ctx.beginPath();
  ctx.arc(0, ly, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.arc(0, ly, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawKelpMarket(time) {
  ctx.save();
  ctx.translate(1430, 786);
  drawLanternLight(ctx, 0, -26, 190, 0.5);
  // Wooden boardwalk under the stalls.
  ctx.fillStyle = 'rgba(2, 8, 10, 0.42)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 112, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#493528';
  ctx.beginPath();
  ctx.roundRect(-106, -18, 206, 30, 8);
  ctx.fill();
  ctx.strokeStyle = '#8a6240';
  ctx.lineWidth = 1.6;
  for (let x = -96; x < 96; x += 15) {
    ctx.beginPath();
    ctx.moveTo(x, -17);
    ctx.lineTo(x, 11);
    ctx.stroke();
  }
  drawStall(-60, 0, 64, 54, '#c8614a', '#ecdfc4', true, time);
  drawStall(2, 8, 78, 62, '#22626d', '#ecdfc4', true, time);
  drawStall(66, -2, 56, 48, '#c8923f', '#ecdfc4', false, time);
  // Barrels and kelp bundles at the edge.
  ctx.fillStyle = '#573d2b';
  ctx.beginPath();
  ctx.ellipse(-98, 14, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d5a3b';
  ctx.beginPath();
  ctx.ellipse(-98, 11, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(115, 160, 76, 0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(88 + i * 5, 6);
    ctx.quadraticCurveTo(96 + i * 5, 16, 90 + i * 5, 25);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTideGate(time) {
  ctx.save();
  ctx.translate(1510, 688);
  // Dark sluice pool and bright gate water.
  ctx.fillStyle = 'rgba(2, 8, 10, 0.42)';
  ctx.beginPath();
  ctx.ellipse(2, 10, 74, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b303c';
  ctx.beginPath();
  ctx.roundRect(-56, -2, 112, 28, 10);
  ctx.fill();
  ctx.strokeStyle = '#2d7c86';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(105, 208, 214, 0.55)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const off = ((time * 12 + i * 14) % 42) - 21;
    ctx.beginPath();
    ctx.moveTo(off - 12, 12);
    ctx.quadraticCurveTo(off, 7, off + 12, 12);
    ctx.stroke();
  }

  // Two heavy stone piers.
  for (const side of [-1, 1]) {
    const px = side * 44;
    ctx.fillStyle = '#3a464a';
    ctx.beginPath();
    ctx.roundRect(px - 14, -62, 28, 68, 3);
    ctx.fill();
    ctx.fillStyle = '#4e5c5f';
    ctx.beginPath();
    ctx.roundRect(px - 16, -67, 32, 9, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(20, 28, 30, 0.45)';
    ctx.beginPath();
    ctx.roundRect(px + 4, -60, 9, 64, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 170, 168, 0.2)';
    ctx.lineWidth = 1.2;
    for (let y = -46; y < 0; y += 15) {
      ctx.beginPath();
      ctx.moveTo(px - 13, y);
      ctx.lineTo(px + 13, y);
      ctx.stroke();
    }
  }

  // Iron gate hanging between the piers, lifted just above the flow.
  ctx.fillStyle = '#182428';
  ctx.beginPath();
  ctx.roundRect(-31, -52, 62, 42, 2);
  ctx.fill();
  ctx.strokeStyle = '#5c6e73';
  ctx.lineWidth = 3.4;
  for (let x = -26; x <= 26; x += 8.6) {
    ctx.beginPath();
    ctx.moveTo(x, -52);
    ctx.lineTo(x, -10);
    ctx.stroke();
  }
  ctx.strokeStyle = '#7c8f92';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-30, -44);
  ctx.lineTo(30, -44);
  ctx.moveTo(-30, -20);
  ctx.lineTo(30, -20);
  ctx.stroke();
  // Water spilling under the raised gate.
  ctx.fillStyle = 'rgba(106, 212, 218, 0.65)';
  ctx.beginPath();
  ctx.roundRect(-27, -10, 54, 6, 3);
  ctx.fill();
  drawLanternLight(ctx, 0, -4, 44, 0.35);

  // Big wheel and chains on top.
  ctx.strokeStyle = '#a96b38';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.arc(0, -70, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, -70 + Math.sin(a) * 4);
    ctx.lineTo(Math.cos(a) * 20, -70 + Math.sin(a) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8823f';
  ctx.beginPath();
  ctx.arc(0, -70, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 154, 130, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, -70);
  ctx.lineTo(-44, -58);
  ctx.moveTo(20, -70);
  ctx.lineTo(44, -58);
  ctx.stroke();

  // Signal lamp on the right pier.
  drawLanternLight(ctx, 44, -72, 56, 0.8);
  ctx.fillStyle = '#b76a30';
  ctx.beginPath();
  ctx.roundRect(39, -79, 10, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#ffe3a6';
  ctx.beginPath();
  ctx.roundRect(41, -76.5, 6, 7, 1);
  ctx.fill();
  ctx.restore();
}

function drawBeacon(beacon, time) {
  const lit = task.lit[beacon.index];
  const x = beacon.x;
  const y = beacon.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(2, 8, 10, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 27, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3b484b';
  ctx.beginPath();
  ctx.roundRect(-24, -7, 48, 14, 5);
  ctx.fill();
  ctx.strokeStyle = '#627170';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Tapered copper-bronze pillar.
  ctx.fillStyle = '#5b452f';
  ctx.beginPath();
  ctx.moveTo(-7, -4);
  ctx.lineTo(-4, -70);
  ctx.lineTo(4, -70);
  ctx.lineTo(7, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a86e3b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(3, -12);
  ctx.lineTo(2, -66);
  ctx.stroke();
  // Cross rings and brace.
  ctx.strokeStyle = '#7c5a36';
  ctx.lineWidth = 2.4;
  for (const ry of [-22, -46]) {
    ctx.beginPath();
    ctx.moveTo(-6, ry);
    ctx.lineTo(6, ry - 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8f5a2d';
  ctx.beginPath();
  ctx.roundRect(-9, -76, 18, 9, 3);
  ctx.fill();

  if (lit) {
    drawLanternLight(ctx, 0, -92, 160, 1.12);
    // Soft radiating spokes, slow and calm.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const spin = time * 0.32;
    for (let i = 0; i < 10; i++) {
      const a = spin + (i / 10) * Math.PI * 2;
      const len = i % 2 === 0 ? 104 : 68;
      const grad = ctx.createLinearGradient(0, -92, Math.cos(a) * len, -92 + Math.sin(a) * len);
      grad.addColorStop(0, 'rgba(255, 190, 98, 0.26)');
      grad.addColorStop(1, 'rgba(255, 160, 70, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = i % 2 === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(0, -92);
      ctx.lineTo(Math.cos(a) * len, -92 + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.restore();

    // Layered flame.
    const flick = Math.sin(time * 9.2 + beacon.index * 2.1) * 4;
    const flick2 = Math.cos(time * 7.7 + beacon.index) * 3;
    ctx.fillStyle = '#ff8230';
    ctx.beginPath();
    ctx.moveTo(-12, -76);
    ctx.quadraticCurveTo(-18, -96, flick * 0.5, -120 + flick);
    ctx.quadraticCurveTo(17, -98, 12, -76);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc35a';
    ctx.beginPath();
    ctx.moveTo(-8, -77);
    ctx.quadraticCurveTo(-11, -94, flick2 * 0.5, -110 + flick2);
    ctx.quadraticCurveTo(10, -94, 8, -77);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff4ce';
    ctx.beginPath();
    ctx.ellipse(flick2 * 0.3, -91 + flick * 0.25, 4.4, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Embers.
    for (let i = 0; i < 5; i++) {
      const t = (time * 0.6 + i * 0.2) % 1;
      const ex = Math.sin(i * 3.1 + time * 1.4) * 20 * t;
      const ey = -100 - t * 58;
      ctx.fillStyle = `rgba(255, 206, 120, ${(1 - t) * 0.8})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe6ad';
    ctx.beginPath();
    ctx.arc(0, -92, 4.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cold, unlit brazier lantern.
    ctx.fillStyle = 'rgba(100, 160, 170, 0.08)';
    ctx.beginPath();
    ctx.arc(0, -88, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#15262b';
    ctx.beginPath();
    ctx.roundRect(-10, -98, 20, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#546c70';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(104, 136, 140, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -98);
    ctx.lineTo(0, -76);
    ctx.moveTo(-10, -87);
    ctx.lineTo(10, -87);
    ctx.stroke();
    ctx.fillStyle = '#b76a30';
    ctx.beginPath();
    ctx.roundRect(-12, -102, 24, 6, 2.5);
    ctx.fill();
    ctx.fillStyle = '#7f4c27';
    ctx.beginPath();
    ctx.roundRect(-8, -74, 16, 5, 2);
    ctx.fill();
  }

  // Lighting streak when a beacon catches.
  if (task.litFlash === beacon.index && task.litFlashTime > 0) {
    const k = task.litFlashTime / 1.15;
    for (let ring = 0; ring < 3; ring++) {
      const r = 26 + (1 - k) * (120 + ring * 38);
      ctx.strokeStyle = `rgba(255, 214, 140, ${k * (0.7 - ring * 0.18)})`;
      ctx.lineWidth = 4 - ring;
      ctx.beginPath();
      ctx.arc(0, -88, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const dist = 20 + (1 - k) * 118 + (i % 3) * 12;
      const sx = Math.cos(a) * dist;
      const sy = -88 + Math.sin(a) * dist * 0.8;
      ctx.fillStyle = `rgba(255, 224, 150, ${k * 0.95})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.6 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawWorldLabel(x, y, text, opts = {}) {
  const cam = travel.camera;
  const zoom = cam.zoom || 1;
  const sx = (x - cam.x) * zoom;
  const sy = (y - cam.y) * zoom;
  const font = opts.font || '700 17px "DejaVu Sans", "Trebuchet MS", sans-serif';
  ctx.save();
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const padX = opts.padX ?? 13;
  const h = opts.h ?? 28;
  const w = textW + padX * 2;
  // small supporting label-clamp logic: draw only if full pill fits viewport margin (no edge clips, no HUD overlap)
  const margin = 26;
  const bottomClear = 118;
  if (!ui.mapOpen && (sx - w / 2 < margin || sx + w / 2 > WORLD.viewW - margin || sy - h / 2 < margin || sy + h / 2 > WORLD.viewH - bottomClear)) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = opts.bg || 'rgba(5, 14, 18, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = opts.border || 'rgba(230, 176, 98, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = opts.color || '#f4e8ce';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

function drawHarborProps(time) {
  for (const dock of DOCKS) drawDock(dock, time);
  drawBuoyRoutes(time);
  drawLampQuay(time);
  drawBellTower(time);
  drawKelpMarket(time);
  drawTideGate(time);
  for (const beacon of BEACONS) drawBeacon(beacon, time);

  // Landmark name plates.
  drawWorldLabel(495, 735, 'Lamp Quay');
  drawWorldLabel(950, 334, 'Broken Bell Tower');
  drawWorldLabel(1435, 810, 'Kelp Market');
  drawWorldLabel(1510, 750, 'Tide Gate');

  // Tiny beacon plates.
  for (const beacon of BEACONS) {
    const lit = task.lit[beacon.index];
    const label = lit ? `${beacon.short} · lit` : `${beacon.short} · dark`;
    drawWorldLabel(beacon.x, beacon.y + 34, label, {
      font: '700 13px "DejaVu Sans", sans-serif',
      h: 22,
      padX: 9,
      color: lit ? '#ffd48c' : '#b9c7c5',
      border: lit ? 'rgba(255, 190, 96, 0.75)' : 'rgba(120, 150, 152, 0.5)',
      bg: 'rgba(4, 12, 16, 0.78)',
    });
  }
}

// ---------------------------------------------------------------- painting: HUD, chart, banner

function wrapText(text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, y);
  return y;
}

function drawTaskHud() {
  const x = 24;
  const y = 18;
  const w = 344;
  const h = 126;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 16, 23, 0.86)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 160, 86, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Left amber accent.
  ctx.fillStyle = '#d99a4e';
  ctx.beginPath();
  ctx.roundRect(x, y + 14, 4, h - 28, 2);
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(214, 176, 114, 0.9)';
  ctx.font = '700 12px "DejaVu Sans", sans-serif';
  ctx.fillText('T A S K', x + 20, y + 25);
  ctx.fillStyle = '#f6ead0';
  ctx.font = '700 25px "DejaVu Sans", "Trebuchet MS", sans-serif';
  ctx.fillText('Light three beacons', x + 20, y + 57);

  ctx.textAlign = 'right';
  ctx.fillStyle = task.complete ? '#ffd684' : '#f3b562';
  ctx.font = '700 28px "DejaVu Sans", sans-serif';
  ctx.fillText(taskFraction(task), x + w - 18, y + 57);

  // Three beacon pips.
  for (let i = 0; i < 3; i++) {
    const px = x + 30 + i * 34;
    const py = y + 82;
    const lit = task.lit[i];
    if (lit) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(px, py, 0, px, py, 20);
      g.addColorStop(0, 'rgba(255, 192, 96, 0.55)');
      g.addColorStop(1, 'rgba(255, 160, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffbf5c';
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff4d2';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#17272f';
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#566d73';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  // Timer.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(220, 230, 224, 0.72)';
  ctx.font = '600 14px "DejaVu Sans", sans-serif';
  ctx.fillText(`Time ${formatTime(task.elapsed)}`, x + w - 18, y + 88);

  // Discovery counter (rewards route choice and exploration).
  ctx.fillStyle = 'rgba(165, 235, 205, 0.88)';
  ctx.font = '600 13px "DejaVu Sans", sans-serif';
  ctx.fillText(`Relics ${discoveryFraction(discovery)}`, x + w - 18, y + 109);
  ctx.restore();
}

function worldToMini(x, y) {
  const ox = 1047;
  const oy = 46;
  const s = 0.104;
  return { x: ox + x * s, y: oy + y * s };
}

function drawMiniIsland(isle, fill, stroke) {
  const s = 0.104;
  ctx.beginPath();
  const N = 44;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const rr = edgeRadius(isle, a);
    const p = worldToMini(isle.cx + Math.cos(a) * isle.rx * rr, isle.cy + Math.sin(a) * isle.ry * rr);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

function drawMinimap() {
  const x = 1018;
  const y = 18;
  const w = 246;
  const h = 152;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 16, 23, 0.9)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 160, 86, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = 'rgba(222, 184, 124, 0.92)';
  ctx.font = '700 11px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('H A R B O R   M A P   ·   M', x + 14, y + 20);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 28, w - 16, h - 36, 8);
  ctx.clip();
  ctx.fillStyle = '#061926';
  ctx.fillRect(x + 8, y + 28, w - 16, h - 36);

  for (const isle of ISLANDS) drawMiniIsland(isle, '#2c5046', '#a99d78');

  // Dotted route.
  ctx.beginPath();
  CHART_ROUTE.forEach((p, i) => {
    const q = worldToMini(p.x, p.y);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.setLineDash([2, 3]);
  ctx.strokeStyle = 'rgba(255, 205, 130, 0.85)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Beacons.
  for (const b of BEACONS) {
    const p = worldToMini(b.x, b.y);
    const lit = task.lit[b.index];
    if (lit) {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
      g.addColorStop(0, 'rgba(255, 190, 90, 0.75)');
      g.addColorStop(1, 'rgba(255, 170, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lit ? '#ffc260' : '#142a31';
    ctx.strokeStyle = lit ? '#fff0c8' : '#7e9698';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Relic markers on minimap (encourages discovery of side routes).
  for (const item of discovery.items) {
    if (discovery.collected.has(item.id)) continue;
    const p = worldToMini(item.x, item.y);
    const pulse = 0.7 + 0.3 * Math.sin(ui.time * 5.5 + item.id * 1.3);
    ctx.fillStyle = '#ffebaf';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boat marker always on the chart.
  const bp = worldToMini(travel.boat.x, travel.boat.y);
  ctx.save();
  ctx.translate(bp.x, bp.y);
  ctx.rotate(travel.boat.angle);
  ctx.fillStyle = '#e7d5b2';
  ctx.strokeStyle = '#553b2a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -3.4);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-5, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Player dot.
  const pp = travel.mode === 'boat' ? bp : worldToMini(travel.x, travel.y);
  ctx.fillStyle = '#9fe9ef';
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0a1a22';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawChartPanel() {
  if (!ui.mapOpen) return;
  const P = ui.panelRect;
  const ox = 227;
  const oy = 222;
  const s = 0.37;

  ctx.save();
  ctx.fillStyle = 'rgba(2, 8, 12, 0.58)';
  ctx.fillRect(0, 0, WORLD.viewW, WORLD.viewH);

  // Panel body.
  ctx.fillStyle = 'rgba(7, 21, 30, 0.96)';
  ctx.beginPath();
  ctx.roundRect(P.x, P.y, P.w, P.h, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 158, 86, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 225, 178, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(P.x + 8, P.y + 8, P.w - 16, P.h - 16, 14);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f4e8cf';
  ctx.font = '700 25px Georgia, "DejaVu Serif", serif';
  ctx.fillText('Ash Harbor — Harbor Chart', P.x + 28, P.y + 40);
  ctx.fillStyle = 'rgba(214, 184, 132, 0.8)';
  ctx.font = '600 14px "DejaVu Sans", sans-serif';
  ctx.fillText('Dotted route links the four landmarks · follow the buoy lamps', P.x + 30, P.y + 62);

  // Chart field.
  const mapX = 198;
  const mapY = 220;
  const mapW = 724;
  const mapH = 407;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mapX, mapY, mapW, mapH, 12);
  ctx.clip();
  const sg = ctx.createLinearGradient(mapX, mapY, mapX + mapW, mapY + mapH);
  sg.addColorStop(0, '#092330');
  sg.addColorStop(1, '#0d2f3a');
  ctx.fillStyle = sg;
  ctx.fillRect(mapX, mapY, mapW, mapH);
  // Grid.
  ctx.strokeStyle = 'rgba(142, 200, 204, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = mapX + 20; gx < mapX + mapW; gx += 46) {
    ctx.beginPath();
    ctx.moveTo(gx, mapY);
    ctx.lineTo(gx, mapY + mapH);
    ctx.stroke();
  }
  for (let gy = mapY + 20; gy < mapY + mapH; gy += 46) {
    ctx.beginPath();
    ctx.moveTo(mapX, gy);
    ctx.lineTo(mapX + mapW, gy);
    ctx.stroke();
  }

  const toMap = (wx, wy) => ({ x: ox + wx * s, y: oy + wy * s });

  // Shallow halos.
  for (const isle of ISLANDS) {
    const c = toMap(isle.cx, isle.cy);
    ctx.fillStyle = 'rgba(72, 150, 155, 0.12)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, isle.rx * s * 1.16, isle.ry * s * 1.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Islands.
  for (const isle of ISLANDS) {
    ctx.beginPath();
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const rr = edgeRadius(isle, a);
      const p = toMap(isle.cx + Math.cos(a) * isle.rx * rr, isle.cy + Math.sin(a) * isle.ry * rr);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = '#295147';
    ctx.fill();
    ctx.strokeStyle = '#c9b98d';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Inner contour.
    ctx.strokeStyle = 'rgba(170, 200, 160, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Dotted route.
  ctx.beginPath();
  CHART_ROUTE.forEach((p, i) => {
    const q = toMap(p.x, p.y);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.setLineDash([1.5, 9]);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 208, 134, 0.95)';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.setLineDash([]);

  // Route direction arrows.
  for (const idx of [4, 10, 14]) {
    const a = toMap(CHART_ROUTE[idx].x, CHART_ROUTE[idx].y);
    const b = toMap(CHART_ROUTE[idx + 1].x, CHART_ROUTE[idx + 1].y);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffe0a4';
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, -4.5);
    ctx.lineTo(-4, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Beacons on the chart.
  for (const b of BEACONS) {
    const q = toMap(b.x, b.y);
    const lit = task.lit[b.index];
    if (lit) {
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 22);
      g.addColorStop(0, 'rgba(255, 190, 92, 0.55)');
      g.addColorStop(1, 'rgba(255, 170, 70, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lit ? '#ffc15d' : '#14272e';
    ctx.strokeStyle = lit ? '#fff2cc' : '#9cb0af';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = lit ? '#4a2b0e' : '#d7e2e0';
    ctx.font = '700 9px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(b.index + 1), q.x, q.y + 0.5);
  }

  // Landmarks, numbered in route order.
  for (const lm of LANDMARKS) {
    const q = toMap(lm.x, lm.y);
    ctx.fillStyle = '#ffcf7c';
    ctx.strokeStyle = '#21140a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#231609';
    ctx.font = '700 15px "DejaVu Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(lm.order), q.x, q.y + 1);
    // Label plate.
    ctx.font = '700 14px "DejaVu Sans", sans-serif';
    const label = lm.name;
    const tw = ctx.measureText(label).width;
    let lx = q.x + 20;
    let ly = q.y;
    if (lm.id === 'kelp-market') {
      lx = q.x - 20;
      ctx.textAlign = 'right';
      ly = q.y - 22;
    } else if (lm.id === 'tide-gate') {
      lx = q.x - 4;
      ctx.textAlign = 'center';
      ly = q.y + 30;
    } else {
      ctx.textAlign = 'left';
    }
    const bx = ctx.textAlign === 'right' ? lx - tw - 8 : ctx.textAlign === 'center' ? lx - tw / 2 - 8 : lx - 8;
    ctx.fillStyle = 'rgba(4, 14, 18, 0.84)';
    ctx.beginPath();
    ctx.roundRect(bx, ly - 12, tw + 16, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#f6ead1';
    ctx.fillText(label, ctx.textAlign === 'right' ? lx : ctx.textAlign === 'center' ? lx : lx, ly + 1);
  }

  // Relics on chart (uncollected glows reward map reading and route planning).
  for (const item of discovery.items) {
    if (discovery.collected.has(item.id)) continue;
    const q = toMap(item.x, item.y);
    const pulse = 0.6 + 0.4 * Math.sin(ui.time * 4 + item.id);
    ctx.save();
    ctx.globalAlpha = 0.85;
    const g2 = ctx.createRadialGradient(q.x, q.y - 2, 2, q.x, q.y + 6, 19);
    g2.addColorStop(0, '#ffeb9e');
    g2.addColorStop(1, 'transparent');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 17 * pulse * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9b4';
    ctx.strokeStyle = '#2c2a22';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(q.x, q.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Boat marker.
  const bp = toMap(travel.boat.x, travel.boat.y);
  ctx.save();
  ctx.translate(bp.x, bp.y);
  ctx.rotate(travel.boat.angle);
  ctx.fillStyle = '#ecd9b6';
  ctx.strokeStyle = '#553b2a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, -5);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-7, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#d8c49d';
  ctx.font = '600 12px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Skiff', bp.x + 13, bp.y + 4);

  // Player marker.
  const px = travel.mode === 'boat' ? travel.boat.x : travel.x;
  const py = travel.mode === 'boat' ? travel.boat.y : travel.y;
  const pp = toMap(px, py);
  const pulse = 0.5 + 0.5 * Math.sin(ui.time * 3);
  ctx.strokeStyle = `rgba(149, 233, 239, ${0.45 + 0.35 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 16 + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#a8f0f4';
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pp.x, pp.y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#07181f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f4fbfa';
  ctx.font = '700 13px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('You', pp.x + 16, pp.y - 12);

  // Compass.
  const cx = mapX + mapW - 46;
  const cy = mapY + 44;
  ctx.strokeStyle = 'rgba(244, 232, 207, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f4e8cf';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 26);
  ctx.lineTo(cx + 5, cy);
  ctx.lineTo(cx, cy - 5);
  ctx.lineTo(cx - 5, cy);
  ctx.closePath();
  ctx.fill();
  ctx.font = '700 11px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 30);

  ctx.restore();

  // Legend row under the chart.
  const ly = 641;
  ctx.font = '600 13px "DejaVu Sans", sans-serif';
  ctx.textBaseline = 'middle';
  let lx = 220;
  ctx.fillStyle = '#ffc15d';
  ctx.beginPath();
  ctx.arc(lx, ly, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1e5ca';
  ctx.textAlign = 'left';
  ctx.fillText('beacon lit', lx + 12, ly);
  lx += 104;
  ctx.fillStyle = '#14272e';
  ctx.strokeStyle = '#9cb0af';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(lx, ly, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f1e5ca';
  ctx.fillText('beacon dark', lx + 12, ly);
  lx += 120;
  ctx.strokeStyle = '#ffd086';
  ctx.setLineDash([2, 5]);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(lx - 12, ly);
  ctx.lineTo(lx + 12, ly);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f1e5ca';
  ctx.fillText('route', lx + 20, ly);
  lx += 78;
  ctx.fillStyle = '#a8f0f4';
  ctx.beginPath();
  ctx.arc(lx, ly, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1e5ca';
  ctx.fillText('you', lx + 12, ly);
  lx += 58;
  ctx.fillStyle = '#ecd9b6';
  ctx.beginPath();
  ctx.moveTo(lx + 10, ly);
  ctx.lineTo(lx - 6, ly - 5);
  ctx.lineTo(lx - 4, ly);
  ctx.lineTo(lx - 6, ly + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f1e5ca';
  ctx.fillText('skiff', lx + 18, ly);
  ctx.restore();
}

function currentShotPrompt() {
  if (task.complete) return null;
  if (travel.mode === 'boat') {
    const dock = nearestDockByBoat(travel.boat.x, travel.boat.y);
    return {
      key: 'F',
      kicker: 'ABOARD',
      text: dock ? `Aboard · F to land at ${dock.label}` : 'Aboard the skiff · F to land at a dock',
    };
  }
  const beacon = nearestBeacon(travel.x, travel.y);
  if (beacon && !task.lit[beacon.index]) {
    return { key: 'E', kicker: 'BEACON', text: `Light ${beacon.name}` };
  }
  const dock = nearestDockOnFoot(travel.x, travel.y);
  if (dock) {
    return { key: 'F', kicker: 'SKIFF', text: `Board skiff at ${dock.label}` };
  }
  return null;
}

function locationName() {
  if (travel.mode === 'boat') return 'Open channel';
  const isle = islandContaining(travel.x, travel.y, 1.05);
  return isle ? isle.name : 'Ash Harbor';
}

function drawBottomHud() {
  // Location chip.
  const loc = `${locationName()} · Harbor Warden`;
  ctx.save();
  ctx.font = '700 16px "DejaVu Sans", sans-serif';
  const lw = ctx.measureText(loc).width + 42;
  ctx.fillStyle = 'rgba(5, 16, 23, 0.82)';
  ctx.beginPath();
  ctx.roundRect(24, 660, lw, 38, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 160, 86, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffcf84';
  ctx.beginPath();
  ctx.arc(44, 679, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1e5ca';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(loc, 58, 680);

  // Controls hint, bottom right.
  const hint = 'WASD move · E interact · F skiff · M map';
  ctx.font = '600 15px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(218, 230, 222, 0.66)';
  ctx.fillText(hint, 1256, 692);
  ctx.restore();

  // Context prompt, bottom centre.
  if (!task.complete) {
    const prompt = currentShotPrompt();
    if (prompt) {
      ctx.save();
      ctx.font = '700 20px "DejaVu Sans", sans-serif';
      const tw = ctx.measureText(prompt.text).width;
      const w = tw + 128;
      const x = 640 - w / 2;
      const y = 616;
      const h = 52;
      ctx.fillStyle = 'rgba(5, 16, 23, 0.9)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 196, 112, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Keycap.
      ctx.fillStyle = '#ffcf84';
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 10, 38, 32, 9);
      ctx.fill();
      ctx.fillStyle = '#1b130a';
      ctx.font = '700 20px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prompt.key, x + 31, y + 27);
      ctx.textAlign = 'left';
      if (prompt.kicker) {
        ctx.fillStyle = 'rgba(255, 206, 132, 0.92)';
        ctx.font = '700 11px "DejaVu Sans", sans-serif';
        ctx.fillText(prompt.kicker, x + 62, y + 17);
      }
      ctx.fillStyle = '#f6ead0';
      ctx.font = '700 19px "DejaVu Sans", sans-serif';
      ctx.fillText(prompt.text, x + 62, y + 36);
      ctx.restore();
    }
  }
}

function drawToast() {
  if (ui.toastTime <= 0 || !ui.toast) return;
  const alpha = Math.min(1, ui.toastTime * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 20px "DejaVu Sans", sans-serif';
  const tw = ctx.measureText(ui.toast).width;
  const w = tw + 48;
  ctx.fillStyle = 'rgba(5, 16, 23, 0.9)';
  ctx.beginPath();
  ctx.roundRect(640 - w / 2, 126, w, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 196, 112, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe2ae';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ui.toast, 640, 149);
  ctx.restore();
}

function drawCollectibles(ctx, discovery, time) {
  ctx.save();
  for (const item of discovery.items) {
    if (discovery.collected.has(item.id)) continue;
    const bob = getItemBob(item, time);
    const lx = item.x;
    const ly = item.y + bob * 0.6;
    // Soft glow halo (lantern warm, charm cool).
    ctx.globalCompositeOperation = 'lighter';
    const glowColor = item.type === 'lantern' ? 'rgba(255, 225, 120, 0.85)' : 'rgba(160, 245, 215, 0.7)';
    const g = ctx.createRadialGradient(lx, ly - 6, 4, lx + 2, ly + 8, 34);
    g.addColorStop(0, glowColor);
    g.addColorStop(0.6, 'rgba(255, 245, 190, 0.15)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(lx, ly + 4, 29, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = item.type === 'lantern' ? '#ffe9a8' : item.type === 'charm' ? '#b8e6d4' : '#e8d9b0';
    ctx.strokeStyle = '#2c2a22';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (item.type === 'lantern' || item.type === 'note') {
      ctx.roundRect(lx - 6.5, ly - 13, 13, 18, 2.5);
    } else {
      ctx.arc(lx, ly - 3, 9, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    // Inner detail.
    if (item.type === 'lantern') {
      ctx.fillStyle = '#fff7d0';
      ctx.beginPath();
      ctx.arc(lx, ly - 17, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Wick.
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 20);
      ctx.lineTo(lx, ly - 13);
      ctx.stroke();
    } else if (item.type === 'note') {
      ctx.fillStyle = '#2c2115';
      ctx.font = '900 10px "DejaVu Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✉', lx, ly - 3);
    } else {
      ctx.fillStyle = '#2a4a3b';
      ctx.beginPath();
      ctx.arc(lx, ly - 3, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWinBanner() {
  if (!task.complete) return;
  const bx = 380;
  const by = 24;
  const bw = 620;
  const bh = 300;
  ctx.save();
  // Soft dawn vignette on top of the world before the panel.
  ctx.fillStyle = 'rgba(255, 176, 108, 0.08)';
  ctx.fillRect(0, 0, WORLD.viewW, WORLD.viewH);

  ctx.fillStyle = 'rgba(9, 21, 26, 0.93)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 196, 112, 0.9)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 230, 180, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx + 8, by + 8, bw - 16, bh - 16, 16);
  ctx.stroke();

  // Little rising sun motif behind the title.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const sg = ctx.createRadialGradient(690, by + 78, 0, 690, by + 78, 160);
  sg.addColorStop(0, 'rgba(255, 188, 106, 0.38)');
  sg.addColorStop(0.55, 'rgba(255, 140, 80, 0.14)');
  sg.addColorStop(1, 'rgba(255, 140, 80, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(690, by + 78, 160, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255, 205, 136, 0.95)';
  ctx.font = '700 13px "DejaVu Sans", sans-serif';
  ctx.fillText('A S H   H A R B O R   ·   D A W N', 690, by + 36);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 170, 90, 0.65)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fff2d6';
  ctx.font = '700 58px Georgia, "DejaVu Serif", serif';
  ctx.fillText('Harbor open', 690, by + 104);
  ctx.restore();

  ctx.fillStyle = '#f0e0bf';
  ctx.font = '600 21px "DejaVu Sans", sans-serif';
  ctx.fillText('All three beacons are lit — the harbor wakes.', 690, by + 142);

  ctx.fillStyle = '#ffc875';
  ctx.font = '700 23px "DejaVu Sans", sans-serif';
  ctx.fillText(`Time taken  ${formatTime(task.elapsed)}`, 690, by + 180);

  // Walk again button.
  const r = ui.buttonRect;
  r.x = 510;
  r.y = by + 210;
  r.w = 360;
  r.h = 58;
  const hover = ui.buttonHover;
  const btnGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  btnGrad.addColorStop(0, hover ? '#ffe1a8' : '#ffd084');
  btnGrad.addColorStop(1, hover ? '#f1ad5e' : '#e09a4c');
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 29);
  ctx.fill();
  ctx.strokeStyle = hover ? '#fff4d8' : 'rgba(90, 52, 20, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#21160b';
  ctx.font = '700 25px "DejaVu Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Walk again', r.x + r.w / 2, r.y + r.h / 2 + 1);
  ctx.restore();
}

// ---------------------------------------------------------------- frame

function drawScene() {
  const time = ui.time;
  const cam = travel.camera;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, WORLD.viewW, WORLD.viewH);
  ctx.fillStyle = '#040a10';
  ctx.fillRect(0, 0, WORLD.viewW, WORLD.viewH);

  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawSea(time, task.dawn);
  ISLANDS.forEach((isle, i) => drawIsland(isle, i, time));
  drawTrails();

  // Soft lit reflection rings beneath the landmarks.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of BEACONS) {
    if (task.lit[b.index]) {
      const g = ctx.createRadialGradient(b.x, b.y + 12, 0, b.x, b.y + 12, 115);
      g.addColorStop(0, 'rgba(255, 168, 78, 0.28)');
      g.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y + 12, 118, 74, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  drawHarborProps(time);
  drawCollectibles(ctx, discovery, time);
  drawSkiff(ctx, travel.boat, time, true);

  if (travel.mode === 'foot') {
    drawWarden(
      ctx,
      {
        x: travel.x,
        y: travel.y,
        facing: travel.facing,
        walkPhase: travel.walkPhase,
        moving: travel.moving,
      },
      time,
    );
  }

  ctx.restore();

  // Screen-space dawn wash.
  if (task.dawn > 0.001) {
    const d = task.dawn;
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.viewH);
    g.addColorStop(0, `rgba(255, 132, 96, ${0.38 * d})`);
    g.addColorStop(0.42, `rgba(255, 176, 118, ${0.2 * d})`);
    g.addColorStop(1, `rgba(255, 218, 170, ${0.07 * d})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, WORLD.viewW, WORLD.viewH);
    const sun = ctx.createRadialGradient(1040, 20, 0, 1040, 20, 620);
    sun.addColorStop(0, `rgba(255, 220, 166, ${0.42 * d})`);
    sun.addColorStop(0.45, `rgba(255, 160, 104, ${0.16 * d})`);
    sun.addColorStop(1, 'rgba(255, 150, 100, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, WORLD.viewW, WORLD.viewH);
  }

  // Gentle vignette framing the harbor.
  const vg = ctx.createRadialGradient(640, 350, 250, 640, 350, 780);
  vg.addColorStop(0, 'rgba(2, 8, 12, 0)');
  vg.addColorStop(0.72, 'rgba(2, 8, 12, 0.2)');
  vg.addColorStop(1, 'rgba(2, 8, 12, 0.62)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, WORLD.viewW, WORLD.viewH);

  drawChartPanel();
  drawTaskHud();
  drawMinimap();
  drawBottomHud();
  drawToast();
  drawWinBanner();
}

let lastTs = performance.now();
let elapsedForToast = 0;

function frame(ts) {
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  ui.time += dt;

  if (!shotName) {
    if (!ui.mapOpen && !task.complete) {
      const input = inputVector();
      if (travel.mode === 'foot') updateFoot(travel, input, dt, ui.time);
      else updateBoat(travel, input, dt, ui.time);
    } else {
      travel.moving = false;
      travel.boat.moving = false;
    }
    updateTask(task, dt, !ui.mapOpen);
    updateCamera(travel, dt);
    if (ui.toastTime > 0) ui.toastTime -= dt;
    if (ui.toastTime <= 0) ui.toast = '';
  } else {
    // Screenshot scenes are already staged; only ambient water and flames drift.
    if (ui.toastTime > 0) ui.toastTime -= dt;
  }

  drawScene();
  requestAnimationFrame(frame);
}

// Snap camera on boot for a normal play session.
if (!shotName) updateCamera(travel, 0, true);
drawScene();
requestAnimationFrame(frame);

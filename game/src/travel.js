// Travel on foot and by skiff: walking keeps the warden on island ground, the skiff keeps
// to open water, docks switch between the two, and the camera follows with a little lag.
// Wake foam is left behind the skiff so a crossing reads as motion even in a still frame.

import { DOCKS, WORLD, islandContaining, isWater } from './world.js';

export const FOOT_SPEED = 212;
export const BOAT_SPEED = 248;

export function createTravelState() {
  return {
    mode: 'foot',
    x: 548,
    y: 696,
    facing: -0.72,
    walkPhase: 0,
    moving: false,
    boat: {
      x: DOCKS[0].water.x,
      y: DOCKS[0].water.y,
      angle: DOCKS[0].angle,
      wake: [],
      wakeTimer: 0,
      moving: false,
    },
    camera: { x: 0, y: 0, zoom: 1 },
    cameraReady: false,
  };
}

export function resetTravel(travel) {
  travel.mode = 'foot';
  travel.x = 548;
  travel.y = 696;
  travel.facing = -0.72;
  travel.walkPhase = 0;
  travel.moving = false;
  travel.boat.x = DOCKS[0].water.x;
  travel.boat.y = DOCKS[0].water.y;
  travel.boat.angle = DOCKS[0].angle;
  travel.boat.wake.length = 0;
  travel.boat.wakeTimer = 0;
  travel.boat.moving = false;
  travel.cameraReady = false;
}

export function updateFoot(travel, input, dt, time) {
  let ix = input.x;
  let iy = input.y;
  const len = Math.hypot(ix, iy);
  travel.moving = len > 0.01;
  if (!travel.moving) return;

  ix /= len;
  iy /= len;
  const step = FOOT_SPEED * dt;
  const nx = travel.x + ix * step;
  const ny = travel.y + iy * step;

  // Slide along the shoreline instead of stopping dead.
  if (islandContaining(nx, ny, 0.985)) {
    travel.x = nx;
    travel.y = ny;
  } else if (islandContaining(nx, travel.y, 0.985)) {
    travel.x = nx;
  } else if (islandContaining(travel.x, ny, 0.985)) {
    travel.y = ny;
  }

  const target = Math.atan2(iy, ix);
  travel.facing = lerpAngle(travel.facing, target, 1 - Math.exp(-dt * 14));
  travel.walkPhase += dt * 8.4;
}

export function updateBoat(travel, input, dt, time) {
  const boat = travel.boat;
  let ix = input.x;
  let iy = input.y;
  const len = Math.hypot(ix, iy);
  boat.moving = len > 0.01;
  if (!boat.moving) {
    updateWake(boat, dt, false);
    return;
  }

  ix /= len;
  iy /= len;
  const step = BOAT_SPEED * dt;
  const nx = boat.x + ix * step;
  const ny = boat.y + iy * step;

  if (isWater(nx, ny, 1.03)) {
    boat.x = nx;
    boat.y = ny;
  } else if (isWater(nx, boat.y, 1.03)) {
    boat.x = nx;
  } else if (isWater(boat.x, ny, 1.03)) {
    boat.y = ny;
  }

  const target = Math.atan2(iy, ix);
  boat.angle = lerpAngle(boat.angle, target, 1 - Math.exp(-dt * 7.5));
  updateWake(boat, dt, true);
}

function updateWake(boat, dt, moving) {
  for (let i = boat.wake.length - 1; i >= 0; i--) {
    const w = boat.wake[i];
    w.life -= dt;
    w.x += w.driftX * dt;
    w.y += w.driftY * dt;
    if (w.life <= 0) boat.wake.splice(i, 1);
  }
  if (!moving) {
    boat.wakeTimer = Math.max(0, boat.wakeTimer - dt);
    return;
  }
  boat.wakeTimer -= dt;
  if (boat.wakeTimer <= 0) {
    boat.wakeTimer = 0.055;
    const back = boat.angle + Math.PI;
    const bx = boat.x + Math.cos(back) * 24;
    const by = boat.y + Math.sin(back) * 24;
    const perp = boat.angle + Math.PI / 2;
    for (const side of [-1, 1]) {
      boat.wake.push({
        x: bx + Math.cos(perp) * side * 9,
        y: by + Math.sin(perp) * side * 9,
        life: 1.25,
        maxLife: 1.25,
        r: 7 + Math.random() * 2,
        angle: boat.angle + Math.PI / 2,
        driftX: Math.cos(perp) * side * 5,
        driftY: Math.sin(perp) * side * 5,
      });
    }
    if (boat.wake.length > 70) boat.wake.splice(0, boat.wake.length - 70);
  }
}

export function seedBoatWake(boat) {
  boat.wake.length = 0;
  const back = boat.angle + Math.PI;
  const perp = boat.angle + Math.PI / 2;
  for (let i = 0; i < 22; i++) {
    const dist = 26 + i * 9;
    const spread = 7 + i * 0.75;
    for (const side of [-1, 1]) {
      boat.wake.push({
        x: boat.x + Math.cos(back) * dist + Math.cos(perp) * side * spread,
        y: boat.y + Math.sin(back) * dist + Math.sin(perp) * side * spread,
        life: 1.25 - i * 0.052,
        maxLife: 1.25,
        r: 7 + i * 0.34,
        angle: boat.angle + Math.PI / 2,
        driftX: 0,
        driftY: 0,
      });
    }
  }
}

export function nearestDockOnFoot(x, y, radius = 84) {
  let best = null;
  let bestD = radius;
  for (const dock of DOCKS) {
    const d = Math.hypot(x - dock.pier.x, y - dock.pier.y);
    if (d < bestD) {
      bestD = d;
      best = dock;
    }
  }
  return best;
}

export function nearestDockByBoat(x, y, radius = 92) {
  let best = null;
  let bestD = radius;
  for (const dock of DOCKS) {
    const d = Math.hypot(x - dock.water.x, y - dock.water.y);
    if (d < bestD) {
      bestD = d;
      best = dock;
    }
  }
  return best;
}

export function tryBoardOrLand(travel) {
  if (travel.mode === 'foot') {
    const dock = nearestDockOnFoot(travel.x, travel.y);
    if (!dock) return null;
    travel.mode = 'boat';
    travel.boat.x = dock.water.x;
    travel.boat.y = dock.water.y;
    travel.boat.angle = dock.angle;
    travel.boat.wake.length = 0;
    travel.boat.wakeTimer = 0;
    travel.boat.moving = false;
    return { action: 'boarded', dock };
  }
  const dock = nearestDockByBoat(travel.boat.x, travel.boat.y);
  if (!dock) return null;
  travel.mode = 'foot';
  travel.x = dock.pier.x;
  travel.y = dock.pier.y;
  travel.facing = dock.angle + Math.PI;
  travel.moving = false;
  return { action: 'landed', dock };
}

export function updateCamera(travel, dt, snap = false) {
  const tx = travel.mode === 'boat' ? travel.boat.x : travel.x;
  const ty = travel.mode === 'boat' ? travel.boat.y : travel.y;
  const wantX = clamp(tx - WORLD.viewW / 2, 0, WORLD.w - WORLD.viewW);
  const wantY = clamp(ty - WORLD.viewH / 2, 0, WORLD.h - WORLD.viewH);
  if (snap || !travel.cameraReady) {
    travel.camera.x = wantX;
    travel.camera.y = wantY;
    travel.camera.zoom = 1;
    travel.cameraReady = true;
    return;
  }
  const k = 1 - Math.exp(-dt * 4.2);
  travel.camera.x += (wantX - travel.camera.x) * k;
  travel.camera.y += (wantY - travel.camera.y) * k;
  travel.camera.zoom += (1 - travel.camera.zoom) * k;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

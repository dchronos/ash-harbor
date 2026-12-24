// The "Light three beacons" task: which beacons burn, the countdown, the streak of light
// when one catches, and the dawn that breaks over Ash Harbor once all three are lit.

import { BEACONS } from './world.js';

export function createTaskState() {
  return {
    lit: [false, false, false],
    count: 0,
    complete: false,
    elapsed: 0,
    dawn: 0,
    litFlash: -1,
    litFlashTime: 0,
    completeAt: 0,
  };
}

export function resetTask(task) {
  task.lit = [false, false, false];
  task.count = 0;
  task.complete = false;
  task.elapsed = 0;
  task.dawn = 0;
  task.litFlash = -1;
  task.litFlashTime = 0;
  task.completeAt = 0;
}

export function updateTask(task, dt, running) {
  if (running && !task.complete) task.elapsed += dt;
  if (task.complete) {
    task.dawn = Math.min(1, task.dawn + dt * 0.42);
    task.completeAt += dt;
  }
  if (task.litFlashTime > 0) {
    task.litFlashTime -= dt;
    if (task.litFlashTime <= 0) {
      task.litFlashTime = 0;
      task.litFlash = -1;
    }
  }
}

export function nearestBeacon(x, y, radius = 86) {
  let best = null;
  let bestD = radius;
  for (const beacon of BEACONS) {
    const d = Math.hypot(x - beacon.x, y - beacon.y);
    if (d < bestD) {
      bestD = d;
      best = beacon;
    }
  }
  return best;
}

export function lightBeacon(task, beaconIndex) {
  if (task.lit[beaconIndex]) return { lit: false, complete: task.complete };
  task.lit[beaconIndex] = true;
  task.count += 1;
  task.litFlash = beaconIndex;
  task.litFlashTime = 1.15;
  const complete = task.count >= 3;
  if (complete) {
    task.complete = true;
    task.completeAt = 0;
    task.dawn = Math.max(task.dawn, 0.08);
  }
  return { lit: true, complete };
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function taskFraction(task) {
  return `${task.count}/3`;
}

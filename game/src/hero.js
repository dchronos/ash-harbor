// The harbor warden and the little skiff, drawn entirely with Canvas 2D paths.
// The warden wears a cream coat and carries a copper lantern that throws warm light
// onto the quay; the skiff carries its own prow lamp and leaves a foamy wake.

function warmGlow(ctx, x, y, radius, strength = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(255, 190, 96, ${0.45 * strength})`);
  g.addColorStop(0.35, `rgba(255, 156, 66, ${0.22 * strength})`);
  g.addColorStop(0.72, `rgba(224, 112, 46, ${0.08 * strength})`);
  g.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawLanternLight(ctx, x, y, radius, strength = 1) {
  warmGlow(ctx, x, y, radius, strength);
}

export function drawWarden(ctx, warden, time) {
  const { x, y, facing, walkPhase, moving } = warden;
  const bob = moving ? Math.sin(walkPhase * 2.1) * 1.3 : Math.sin(time * 1.8) * 0.5;
  const stride = moving ? Math.sin(walkPhase * 2.1) : 0;
  const scale = 1.12;
  const facingLeft = Math.cos(facing) < -0.05;

  ctx.save();
  ctx.translate(x, y);

  // Soft grounded shadow, plus the amber pool beneath the lantern.
  ctx.fillStyle = 'rgba(3, 9, 12, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 21, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(facingLeft ? -scale : scale, scale);
  ctx.translate(0, bob);

  // Glow behind the body so the coat pops against the night.
  warmGlow(ctx, 25, -27, 92, 0.95);

  // Boots and legs.
  ctx.fillStyle = '#231d1b';
  ctx.beginPath();
  ctx.roundRect(-10 + stride * 2.5, -12, 8, 14, 3);
  ctx.roundRect(3 - stride * 2.5, -12, 8, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#3a302b';
  ctx.beginPath();
  ctx.roundRect(-12 + stride * 2.5, -3, 11, 5, 2.5);
  ctx.roundRect(1 - stride * 2.5, -3, 11, 5, 2.5);
  ctx.fill();

  // Cream warden coat: a long flared silhouette with warm shading.
  ctx.fillStyle = '#f2e4c4';
  ctx.beginPath();
  ctx.moveTo(-13, -56);
  ctx.lineTo(13, -56);
  ctx.lineTo(18, -15);
  ctx.quadraticCurveTo(0, -11, -18, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cfbb94';
  ctx.beginPath();
  ctx.moveTo(6, -56);
  ctx.lineTo(13, -56);
  ctx.lineTo(18, -15);
  ctx.quadraticCurveTo(12, -14, 8, -14);
  ctx.closePath();
  ctx.fill();
  // Coat seam and copper buttons.
  ctx.strokeStyle = 'rgba(74, 58, 42, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(1, -52);
  ctx.lineTo(2, -16);
  ctx.stroke();
  ctx.fillStyle = '#b36a2f';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(1.5, -44 + i * 9, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Leather belt.
  ctx.fillStyle = '#4b3426';
  ctx.beginPath();
  ctx.roundRect(-14, -35, 29, 5, 2);
  ctx.fill();
  ctx.fillStyle = '#d9974d';
  ctx.beginPath();
  ctx.roundRect(0, -35.5, 5, 6, 1.5);
  ctx.fill();

  // Scarf at the throat.
  ctx.fillStyle = '#1e5560';
  ctx.beginPath();
  ctx.roundRect(-11, -61, 22, 7, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7, -58);
  ctx.lineTo(15, -51);
  ctx.lineTo(12, -47);
  ctx.lineTo(5, -55);
  ctx.closePath();
  ctx.fill();

  // Head, hair and warden's wide-brimmed hat.
  ctx.fillStyle = '#e4b187';
  ctx.beginPath();
  ctx.arc(0, -69, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2b22';
  ctx.beginPath();
  ctx.arc(-2, -71, 8.4, Math.PI * 0.95, Math.PI * 1.85);
  ctx.fill();
  // Tiny face highlight.
  ctx.fillStyle = '#2a1f1b';
  ctx.beginPath();
  ctx.arc(3.5, -69, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Hat crown and brim.
  ctx.fillStyle = '#183b45';
  ctx.beginPath();
  ctx.moveTo(-10, -76);
  ctx.quadraticCurveTo(0, -90, 10, -76);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#24505a';
  ctx.beginPath();
  ctx.ellipse(0, -75, 16, 4.6, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cf8642';
  ctx.beginPath();
  ctx.roundRect(-10, -79.5, 20, 3, 1.5);
  ctx.fill();
  // Hat lamp glint.
  ctx.fillStyle = '#ffd489';
  ctx.beginPath();
  ctx.arc(7, -80, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Forward arm holds the copper lantern out ahead.
  const sway = moving ? Math.sin(walkPhase * 2.1 + 0.7) * 1.5 : Math.sin(time * 1.6) * 0.8;
  ctx.strokeStyle = '#f2e4c4';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9, -52);
  ctx.quadraticCurveTo(18, -44, 22 + sway * 0.3, -36);
  ctx.stroke();
  ctx.fillStyle = '#d6a16e';
  ctx.beginPath();
  ctx.arc(22 + sway * 0.3, -34.5, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // Copper lantern: handle, cap, glass and bright flame.
  const lx = 23 + sway;
  const ly = -27 + sway * 0.35;
  ctx.strokeStyle = '#9a5a2a';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(lx, ly - 10, 4.5, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#b7682c';
  ctx.beginPath();
  ctx.moveTo(lx - 6, ly - 6);
  ctx.lineTo(lx + 6, ly - 6);
  ctx.lineTo(lx + 4, ly - 9);
  ctx.lineTo(lx - 4, ly - 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd88a';
  ctx.beginPath();
  ctx.roundRect(lx - 5, ly - 6, 10, 13, 2.5);
  ctx.fill();
  ctx.fillStyle = '#fff7dc';
  ctx.beginPath();
  ctx.ellipse(lx, ly + 1, 2.6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a4e24';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(lx - 5, ly - 6, 10, 13, 2.5);
  ctx.stroke();
  ctx.fillStyle = '#9d5728';
  ctx.beginPath();
  ctx.roundRect(lx - 5.5, ly + 5, 11, 3.2, 1.5);
  ctx.fill();

  // A brighter local star on the glass.
  ctx.fillStyle = 'rgba(255,255,235,0.95)';
  ctx.beginPath();
  ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  warmGlow(ctx, x + (facingLeft ? -25 : 25) * scale, y - 27 * scale + bob, 70, 0.35);
}

export function drawWake(ctx, wake, time) {
  for (const w of wake) {
    const k = w.life / w.maxLife;
    if (k <= 0) continue;
    const alpha = k * 0.5;
    const radius = w.r * (1.5 - k * 0.5);
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    ctx.strokeStyle = `rgba(198, 238, 238, ${alpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(210, 244, 244, ${alpha * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.6, radius * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // A soft shimmer where the keel just passed.
  if (wake.length > 0) {
    const newest = wake[wake.length - 1];
    const k = newest.life / newest.maxLife;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(125, 214, 224, ${0.22 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(newest.x, newest.y);
    for (let i = wake.length - 2; i >= Math.max(0, wake.length - 12); i--) {
      ctx.lineTo(wake[i].x, wake[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export function drawSkiff(ctx, boat, time, showWake = true) {
  if (showWake) drawWake(ctx, boat.wake, time);

  ctx.save();
  ctx.translate(boat.x, boat.y);

  // Shadow on the water.
  ctx.save();
  ctx.rotate(boat.angle);
  ctx.fillStyle = 'rgba(2, 10, 16, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 34, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(boat.angle);
  const rock = Math.sin(time * 2.1) * 0.025;
  ctx.rotate(rock);

  // Oar trailing from the starboard quarter.
  ctx.strokeStyle = '#5b3e2b';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 8);
  ctx.lineTo(-26, 23);
  ctx.stroke();
  ctx.fillStyle = '#7a563c';
  ctx.beginPath();
  ctx.ellipse(-29, 26, 7, 3.2, 0.7, 0, Math.PI * 2);
  ctx.fill();

  // Hull.
  ctx.fillStyle = '#3a2a21';
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.quadraticCurveTo(22, -13, 6, -14);
  ctx.lineTo(-22, -12);
  ctx.quadraticCurveTo(-33, -8, -31, 0);
  ctx.quadraticCurveTo(-33, 8, -22, 12);
  ctx.lineTo(6, 14);
  ctx.quadraticCurveTo(22, 13, 34, 0);
  ctx.closePath();
  ctx.fill();

  // Inner deck.
  ctx.fillStyle = '#7a5740';
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(18, -9, 5, -10);
  ctx.lineTo(-20, -8.5);
  ctx.quadraticCurveTo(-26, -5, -25, 0);
  ctx.quadraticCurveTo(-26, 5, -20, 8.5);
  ctx.lineTo(5, 10);
  ctx.quadraticCurveTo(18, 9, 27, 0);
  ctx.closePath();
  ctx.fill();
  // Deck planks.
  ctx.strokeStyle = 'rgba(53, 34, 24, 0.55)';
  ctx.lineWidth = 1.2;
  for (let i = -14; i <= 12; i += 7) {
    ctx.beginPath();
    ctx.moveTo(i, -9 + Math.abs(i) * 0.08);
    ctx.lineTo(i, 9 - Math.abs(i) * 0.08);
    ctx.stroke();
  }
  // Warm gunwale rim.
  ctx.strokeStyle = '#c1874a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(21, -12, 6, -13);
  ctx.lineTo(-22, -11);
  ctx.quadraticCurveTo(-31, -7, -29.5, 0);
  ctx.quadraticCurveTo(-31, 7, -22, 11);
  ctx.lineTo(6, 13);
  ctx.quadraticCurveTo(21, 12, 32, 0);
  ctx.stroke();
  // Bow rope coil.
  ctx.strokeStyle = '#d6b27a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(18, 4, 4.5, 0, Math.PI * 1.7);
  ctx.stroke();

  // Prow lantern on a short curved staff.
  ctx.strokeStyle = '#6d4527';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(22, -7);
  ctx.quadraticCurveTo(26, -20, 15, -22);
  ctx.stroke();
  warmGlow(ctx, 14, -17, 78, 1.05);
  ctx.fillStyle = '#b7682c';
  ctx.beginPath();
  ctx.roundRect(10.5, -21, 8, 10, 2);
  ctx.fill();
  ctx.fillStyle = '#ffe2a0';
  ctx.beginPath();
  ctx.roundRect(12, -19.5, 5, 7, 1.5);
  ctx.fill();
  ctx.fillStyle = '#fffbe8';
  ctx.beginPath();
  ctx.arc(14.5, -16, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Seated warden in cream coat at the tiller.
  ctx.fillStyle = '#e9dabd';
  ctx.beginPath();
  ctx.moveTo(-18, -2);
  ctx.quadraticCurveTo(-17, -16, -8, -17);
  ctx.quadraticCurveTo(0, -16, 1, -1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cfbb94';
  ctx.beginPath();
  ctx.moveTo(-5, -16);
  ctx.quadraticCurveTo(0, -15, 1, -1);
  ctx.lineTo(-4, -1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e5560';
  ctx.beginPath();
  ctx.roundRect(-15, -19, 11, 4, 2);
  ctx.fill();
  ctx.fillStyle = '#e4b187';
  ctx.beginPath();
  ctx.arc(-9, -24, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#183b45';
  ctx.beginPath();
  ctx.ellipse(-9, -28, 9, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-15, -28);
  ctx.quadraticCurveTo(-9, -38, -3, -28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cf8642';
  ctx.beginPath();
  ctx.roundRect(-14, -30.5, 10, 2.2, 1);
  ctx.fill();

  ctx.restore();
  warmGlow(ctx, boat.x + Math.cos(boat.angle) * 14, boat.y + Math.sin(boat.angle) * 14, 66, 0.38);
}

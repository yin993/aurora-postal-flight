// Aurora Postal world rendering: sunset sky, layered mountains, patchwork
// valley, river, runway, courier rings, landmarks, and the chase-view aircraft.
import { WORLD, wrapDeg, angleDiff } from "./flight-model.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Project a world point into screen space relative to the aircraft.
// Returns null when behind the camera.
export function project(state, x, y, alt, w, h) {
  const p = state.plane;
  const dx = x - p.x, dy = y - p.y;
  const rad = p.heading * Math.PI / 180;
  const ahead = dx * Math.sin(rad) + dy * Math.cos(rad);
  const side = dx * Math.cos(rad) - dy * Math.sin(rad);
  if (ahead < 18) return null;
  const focal = h * 1.05;
  const horizon = h * 0.46 + p.pitch * h * 0.008;
  return {
    x: w / 2 + (side / ahead) * focal,
    y: horizon + ((p.alt - alt) / ahead) * focal,
    scale: focal / ahead,
    ahead,
  };
}

function ridge(ctx, w, baseY, amp, colour, phase, heading, snow = false) {
  const peaks = [];
  for (let x = -60; x <= w + 60; x += 54) {
    const t = (x / w) * 5.4 + phase - heading * 0.01;
    const lift = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.9)) + 0.18 * Math.sin(t * 5.1);
    peaks.push([x, baseY - lift * amp]);
  }
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-60, baseY + 90);
  peaks.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(w + 60, baseY + 90);
  ctx.closePath(); ctx.fill();
  if (snow) {
    ctx.fillStyle = "rgba(255,246,232,.92)";
    peaks.forEach(([x, y], i) => {
      if (y > baseY - amp * 0.82 || i === 0 || i === peaks.length - 1) return;
      ctx.beginPath();
      ctx.moveTo(x - 17, y + 20); ctx.lineTo(x, y + 1); ctx.lineTo(x + 17, y + 20);
      ctx.lineTo(x + 6, y + 13); ctx.lineTo(x, y + 19); ctx.lineTo(x - 7, y + 12);
      ctx.closePath(); ctx.fill();
    });
  }
}

export function drawSkyAndTerrain(ctx, state, w, h, time) {
  const p = state.plane;
  const horizon = h * 0.46 + p.pitch * h * 0.008;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  sky.addColorStop(0, "#123a63");
  sky.addColorStop(0.42, "#2e7fa8");
  sky.addColorStop(0.74, "#f2a65a");
  sky.addColorStop(1, "#ffd9a0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 70);

  // Sun with halo, drifting against heading.
  const sunX = w * (0.72 - angleDiff(p.heading, 300) * 0.0016);
  const sunY = horizon - h * 0.24;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.34);
  halo.addColorStop(0, "rgba(255,236,190,.95)");
  halo.addColorStop(0.18, "rgba(255,190,110,.55)");
  halo.addColorStop(1, "rgba(255,170,90,0)");
  ctx.fillStyle = halo; ctx.fillRect(0, 0, w, horizon + 40);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.045, 0, 7); ctx.fill();

  ridge(ctx, w, horizon + 6, h * 0.21, "#5b7d9c", 1.7, p.heading, true);
  ridge(ctx, w, horizon + 14, h * 0.14, "#3a5f7d", 4.1, p.heading, true);
  ridge(ctx, w, horizon + 24, h * 0.085, "#274b63", 8.4, p.heading);

  // Valley floor: perspective patchwork fields scrolling under the aircraft.
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, "#7fae5c");
  ground.addColorStop(0.5, "#4d8a4a");
  ground.addColorStop(1, "#2d5d3a");
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, w, h - horizon);

  const fieldColours = ["#8fbc5e", "#c9b458", "#5d9a52", "#a8c66c", "#7a9a4e", "#d9a05b"];
  const cell = 420;
  const gx = Math.floor(p.x / cell), gy = Math.floor(p.y / cell);
  for (let j = 0; j < 15; j++) {
    for (let i = -7; i <= 7; i++) {
      const wx = (gx + i) * cell, wy = (gy + j) * cell;
      const corners = [[wx, wy], [wx + cell, wy], [wx + cell, wy + cell], [wx, wy + cell]]
        .map(([x, y]) => project(state, x, y, 0, w, h));
      if (corners.some((c) => !c)) continue;
      if (corners.every((c) => c.x < -80 || c.x > w + 80)) continue;
      const hash = Math.abs(Math.sin((gx + i) * 127.1 + (gy + j) * 311.7)) ;
      ctx.fillStyle = fieldColours[Math.floor(hash * fieldColours.length)];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      corners.forEach((c, k) => k ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // River ribbon winding down the valley.
  ctx.strokeStyle = "rgba(110,205,235,.9)";
  ctx.lineCap = "round";
  for (let s = 0; s < 26; s++) {
    const y0 = p.y - 300 + s * 260, y1 = y0 + 260;
    const x0 = -950 + Math.sin(y0 * 0.00055) * 520;
    const x1 = -950 + Math.sin(y1 * 0.00055) * 520;
    const a = project(state, x0, y0, 0, w, h), b = project(state, x1, y1, 0, w, h);
    if (!a || !b) continue;
    ctx.lineWidth = clamp(46 * a.scale, 1.5, 60);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  drawRunway(ctx, state, w, h, time);
}

function drawRunway(ctx, state, w, h, time) {
  const rw = WORLD.runway;
  const hw = rw.width / 2, hl = rw.length / 2;
  const corners = [
    [rw.x - hw, rw.y - hl], [rw.x + hw, rw.y - hl],
    [rw.x + hw, rw.y + hl], [rw.x - hw, rw.y + hl],
  ].map(([x, y]) => project(state, x, y, 0, w, h));
  if (corners.some((c) => !c)) return;
  ctx.fillStyle = "#2b3440";
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#f5f2e4"; ctx.lineWidth = 2; ctx.stroke();
  // threshold stripes + centreline dashes + edge lights
  for (let i = 0; i < 10; i++) {
    const y = rw.y - hl + 60 + i * 86;
    const a = project(state, rw.x, y, 0, w, h), b = project(state, rw.x, y + 42, 0, w, h);
    if (!a || !b) continue;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = clamp(5 * a.scale, 1, 9);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 0; i <= 12; i++) {
    const y = rw.y - hl + i * (rw.length / 12);
    for (const sx of [-hw - 6, hw + 6]) {
      const pt = project(state, rw.x + sx, y, 0, w, h);
      if (!pt) continue;
      const blink = 0.65 + 0.35 * Math.sin(time * 4 + i);
      ctx.fillStyle = `rgba(255,214,110,${blink})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, clamp(3.4 * pt.scale, 1.2, 6), 0, 7); ctx.fill();
    }
  }
  const label = project(state, rw.x, rw.y - hl + 26, 0, w, h);
  if (label && label.scale > 0.12) {
    ctx.fillStyle = "#fff";
    ctx.font = `700 ${clamp(30 * label.scale, 8, 34)}px system-ui`;
    ctx.textAlign = "center";
    ctx.fillText("36", label.x, label.y);
  }
}

export function drawRingsAndLandmarks(ctx, state, w, h, time, landmarks) {
  const drawables = [];
  for (const lm of landmarks) {
    const alt = lm.kind === "cloud" ? lm.alt : 0;
    const pt = project(state, lm.x, lm.y, alt, w, h);
    if (pt && pt.ahead < 6500 && pt.x > -160 && pt.x < w + 160) drawables.push({ lm, pt });
  }
  drawables.sort((a, b) => b.pt.ahead - a.pt.ahead);
  for (const { lm, pt } of drawables) drawLandmark(ctx, lm, pt, time);

  // Rings far-to-near so the next one pops.
  const rings = state.rings
    .map((ring) => ({ ring, pt: project(state, ring.x, ring.y, ring.alt, w, h) }))
    .filter((r) => r.pt && r.pt.ahead < 7000)
    .sort((a, b) => b.pt.ahead - a.pt.ahead);
  for (const { ring, pt } of rings) {
    const isNext = ring.id - 1 === state.nextRing;
    const radius = ring.r * pt.scale;
    if (radius < 3) continue;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.045 : 1;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.scale(1, 0.92);
    ctx.lineWidth = clamp(radius * 0.09, 2, 16);
    ctx.strokeStyle = ring.done ? "rgba(140,255,190,.55)" : isNext ? "#ffd166" : "rgba(120,230,255,.75)";
    ctx.shadowColor = isNext ? "#ffb703" : "#38b6ff";
    ctx.shadowBlur = isNext ? 26 : 10;
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.5, radius * 0.03);
    ctx.strokeStyle = "rgba(255,255,255,.9)";
    ctx.beginPath(); ctx.arc(0, 0, radius * pulse * 0.93, 0, 7); ctx.stroke();
    // chevrons pointing through the ring
    if (isNext && radius > 26) {
      ctx.fillStyle = "#fff3cf";
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * radius * 0.32, -radius * 0.16);
        ctx.lineTo(s * radius * 0.52, 0);
        ctx.lineTo(s * radius * 0.32, radius * 0.16);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    if (isNext) {
      ctx.fillStyle = "#ffe9b0";
      ctx.font = "700 15px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`RING ${ring.id} · ${Math.round(pt.ahead)} m`, pt.x, pt.y - radius - 12);
    }
  }
}

function drawLandmark(ctx, lm, pt, time) {
  const s = pt.scale * lm.s;
  if (lm.kind === "cloud") {
    ctx.fillStyle = "rgba(255,246,235,.88)";
    for (const [ox, oy, r] of [[-46, 6, 34], [0, -10, 46], [48, 8, 36], [8, 12, 40]]) {
      ctx.beginPath();
      ctx.ellipse(pt.x + ox * s, pt.y + oy * s, r * s, r * 0.52 * s, 0, 0, 7);
      ctx.fill();
    }
    return;
  }
  if (s < 0.012) return;
  if (lm.kind === "pine") {
    const th = 54 * s;
    ctx.fillStyle = "#5b3a24";
    ctx.fillRect(pt.x - 2.4 * s, pt.y - th * 0.22, 4.8 * s, th * 0.22);
    ctx.fillStyle = lm.hue > 0.5 ? "#1f5c3d" : "#2a6e45";
    for (let i = 0; i < 3; i++) {
      const ww = (30 - i * 7) * s, yy = pt.y - th * (0.18 + i * 0.27);
      ctx.beginPath();
      ctx.moveTo(pt.x - ww / 2, yy); ctx.lineTo(pt.x + ww / 2, yy); ctx.lineTo(pt.x, yy - th * 0.42);
      ctx.closePath(); ctx.fill();
    }
  } else if (lm.kind === "house") {
    const bw = 52 * s, bh = 30 * s;
    ctx.fillStyle = lm.hue > 0.5 ? "#e8dcc4" : "#d9c8ae";
    ctx.fillRect(pt.x - bw / 2, pt.y - bh, bw, bh);
    ctx.fillStyle = "#9c4a32";
    ctx.beginPath();
    ctx.moveTo(pt.x - bw * 0.62, pt.y - bh); ctx.lineTo(pt.x + bw * 0.62, pt.y - bh); ctx.lineTo(pt.x, pt.y - bh * 1.75);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd98a";
    ctx.fillRect(pt.x - bw * 0.28, pt.y - bh * 0.62, bw * 0.18, bh * 0.3);
    ctx.fillRect(pt.x + bw * 0.12, pt.y - bh * 0.62, bw * 0.18, bh * 0.3);
  } else if (lm.kind === "tower") {
    const th = 150 * s;
    ctx.fillStyle = "#cfd8dc"; ctx.fillRect(pt.x - 11 * s, pt.y - th, 22 * s, th);
    ctx.fillStyle = "#16425e"; ctx.fillRect(pt.x - 30 * s, pt.y - th - 34 * s, 60 * s, 36 * s);
    ctx.fillStyle = "#9fe8ff"; ctx.fillRect(pt.x - 26 * s, pt.y - th - 29 * s, 52 * s, 18 * s);
    ctx.fillStyle = Math.sin(time * 3) > 0 ? "#ff5a5a" : "#7a2020";
    ctx.beginPath(); ctx.arc(pt.x, pt.y - th - 44 * s, 5 * s, 0, 7); ctx.fill();
  } else if (lm.kind === "hangar") {
    const bw = 190 * s, bh = 74 * s;
    ctx.fillStyle = "#7d8b96";
    ctx.beginPath();
    ctx.moveTo(pt.x - bw / 2, pt.y); ctx.lineTo(pt.x - bw / 2, pt.y - bh * 0.55);
    ctx.quadraticCurveTo(pt.x, pt.y - bh * 1.35, pt.x + bw / 2, pt.y - bh * 0.55);
    ctx.lineTo(pt.x + bw / 2, pt.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4c5a64"; ctx.fillRect(pt.x - bw * 0.3, pt.y - bh * 0.72, bw * 0.6, bh * 0.72);
  } else if (lm.kind === "lighthouse") {
    const th = 190 * s;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? "#f2ede2" : "#c8433c";
      ctx.fillRect(pt.x - 17 * s + i * 1.4 * s, pt.y - th * (i + 1) / 5, (34 - i * 2.8) * s, th / 5);
    }
    ctx.fillStyle = "rgba(255,240,180,.5)";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - th - 8 * s);
    ctx.lineTo(pt.x + 320 * s, pt.y - th + 44 * s);
    ctx.lineTo(pt.x + 320 * s, pt.y - th - 60 * s);
    ctx.closePath(); ctx.fill();
  }
}

// The courier plane in chase view: banking wings, spinning prop, lit canopy,
// navigation lights, tail stripes, and a soft shadow blob far below.
export function drawAircraft(ctx, state, w, h, time) {
  const p = state.plane;
  const cx = w / 2 + Math.sin(time * 2.1) * 3;
  const cy = h * 0.635 + Math.sin(time * 3.3) * 4 - p.pitch * 1.6;
  const u = Math.min(w, h) / 720; // unit scale
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * Math.PI / 180 * 0.82);

  // contrail puffs from wingtips at speed
  if (p.speed > 105) {
    ctx.fillStyle = "rgba(255,255,255,.35)";
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(s * 252 * u, (26 + i * 15) * u, (16 + i * 9) * u, (6 + i * 3) * u, 0, 0, 7);
        ctx.fill();
      }
    }
  }

  // main wing (behind fuselage), tapered with orange tips
  const wing = ctx.createLinearGradient(-270 * u, 0, 270 * u, 0);
  wing.addColorStop(0, "#e4572e"); wing.addColorStop(0.16, "#f4f1e6");
  wing.addColorStop(0.5, "#fdfaf0"); wing.addColorStop(0.84, "#f4f1e6"); wing.addColorStop(1, "#e4572e");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-268 * u, 34 * u); ctx.lineTo(-58 * u, -6 * u); ctx.lineTo(58 * u, -6 * u); ctx.lineTo(268 * u, 34 * u);
  ctx.lineTo(252 * u, 58 * u); ctx.lineTo(52 * u, 30 * u); ctx.lineTo(-52 * u, 30 * u); ctx.lineTo(-252 * u, 58 * u);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(30,50,70,.35)"; ctx.lineWidth = 2 * u; ctx.stroke();
  // aileron lines + mail roundels
  ctx.strokeStyle = "rgba(30,50,70,.3)";
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 120 * u, 8 * u); ctx.lineTo(s * 238 * u, 40 * u); ctx.stroke();
    ctx.fillStyle = "#177e89";
    ctx.beginPath(); ctx.ellipse(s * 168 * u, 24 * u, 27 * u, 11 * u, s * 0.12, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.ellipse(s * 168 * u, 24 * u, 13 * u, 5.5 * u, s * 0.12, 0, 7); ctx.fill();
  }
  // navigation lights: red left, green right, strobing white tail
  const strobe = (time % 1.1) < 0.09;
  for (const [x, colour] of [[-262, "#ff3b30"], [262, "#2ee66b"]]) {
    ctx.fillStyle = colour; ctx.shadowColor = colour; ctx.shadowBlur = 16 * u;
    ctx.beginPath(); ctx.arc(x * u, 42 * u, 6 * u, 0, 7); ctx.fill();
  }
  ctx.shadowBlur = 0;

  // tailplane + fin
  ctx.fillStyle = "#f4f1e6";
  ctx.beginPath();
  ctx.moveTo(-104 * u, 118 * u); ctx.lineTo(-24 * u, 96 * u); ctx.lineTo(24 * u, 96 * u); ctx.lineTo(104 * u, 118 * u);
  ctx.lineTo(94 * u, 134 * u); ctx.lineTo(-94 * u, 134 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#e4572e";
  ctx.beginPath();
  ctx.moveTo(-7 * u, 96 * u); ctx.lineTo(0, 34 * u); ctx.lineTo(26 * u, 62 * u); ctx.lineTo(18 * u, 104 * u);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.font = `800 ${17 * u}px system-ui`; ctx.textAlign = "center";
  ctx.fillText("✉", 8 * u, 84 * u);

  // fuselage: rounded body tapering to the tail
  const body = ctx.createLinearGradient(0, -70 * u, 0, 130 * u);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.55, "#f1ead8"); body.addColorStop(1, "#cbbfa4");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -88 * u);
  ctx.bezierCurveTo(40 * u, -80 * u, 46 * u, -28 * u, 38 * u, 34 * u);
  ctx.bezierCurveTo(30 * u, 86 * u, 16 * u, 116 * u, 0, 124 * u);
  ctx.bezierCurveTo(-16 * u, 116 * u, -30 * u, 86 * u, -38 * u, 34 * u);
  ctx.bezierCurveTo(-46 * u, -28 * u, -40 * u, -80 * u, 0, -88 * u);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // cheatline stripe
  ctx.fillStyle = "#177e89";
  ctx.beginPath();
  ctx.moveTo(-39 * u, 6 * u); ctx.quadraticCurveTo(0, 20 * u, 39 * u, 6 * u);
  ctx.lineTo(36 * u, 30 * u); ctx.quadraticCurveTo(0, 44 * u, -36 * u, 30 * u);
  ctx.closePath(); ctx.fill();

  // canopy with pilot silhouette and sunset glint
  const glass = ctx.createLinearGradient(-30 * u, -70 * u, 30 * u, 0);
  glass.addColorStop(0, "#bfefff"); glass.addColorStop(0.5, "#2e6f8e"); glass.addColorStop(1, "#123a52");
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -34 * u, 27 * u, 42 * u, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#263238";
  ctx.beginPath(); ctx.arc(0, -30 * u, 11 * u, 0, 7); ctx.fill(); // helmet
  ctx.fillRect(-13 * u, -22 * u, 26 * u, 20 * u); // shoulders
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.beginPath(); ctx.ellipse(-12 * u, -52 * u, 7 * u, 18 * u, 0.5, 0, 7); ctx.fill();
  // mail sacks behind the seat
  ctx.fillStyle = "#c98f4e";
  ctx.beginPath(); ctx.ellipse(-14 * u, 52 * u, 15 * u, 19 * u, 0.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(15 * u, 56 * u, 14 * u, 17 * u, -0.2, 0, 7); ctx.fill();
  ctx.fillStyle = "#8a5a2b"; ctx.font = `700 ${13 * u}px system-ui`;
  ctx.fillText("MAIL", 0, 60 * u);

  // propeller blur disc at the nose
  const spin = time * (14 + p.throttle * 46);
  ctx.fillStyle = "rgba(220,235,245,.28)";
  ctx.beginPath(); ctx.ellipse(0, -92 * u, 86 * u, 15 * u, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "rgba(40,50,60,.75)"; ctx.lineWidth = 7 * u; ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const a = spin + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.moveTo(0, -92 * u);
    ctx.lineTo(Math.cos(a) * 82 * u, -92 * u + Math.sin(a) * 13 * u);
    ctx.stroke();
  }
  ctx.fillStyle = "#e4572e";
  ctx.beginPath(); ctx.ellipse(0, -92 * u, 13 * u, 10 * u, 0, 0, 7); ctx.fill();
  if (strobe) {
    ctx.fillStyle = "#ffffff"; ctx.shadowColor = "#fff"; ctx.shadowBlur = 22 * u;
    ctx.beginPath(); ctx.arc(0, 122 * u, 5 * u, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }
  // landing gear
  if (p.gear) {
    ctx.strokeStyle = "#37474f"; ctx.lineWidth = 6 * u;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 30 * u, 44 * u); ctx.lineTo(s * 48 * u, 92 * u); ctx.stroke();
      ctx.fillStyle = "#1c262e";
      ctx.beginPath(); ctx.ellipse(s * 50 * u, 100 * u, 11 * u, 15 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#b0bec5";
      ctx.beginPath(); ctx.arc(s * 50 * u, 100 * u, 4.5 * u, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

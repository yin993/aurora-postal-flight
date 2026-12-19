// Aurora Postal HUD: lit instrument panel with attitude ball, airspeed,
// altimeter, compass ribbon, throttle/fuel bars, minimap, and screens.
import { WORLD, MISSIONS, wrapDeg, bearingTo, distanceTo, angleDiff } from "./flight-model.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pad3 = (n) => String(Math.round(wrapDeg(n))).padStart(3, "0");

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(8,24,38,.78)";
  ctx.strokeStyle = "rgba(140,220,255,.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function gauge(ctx, cx, cy, r, label, value, min, max, unit, dangerFrom = null) {
  ctx.fillStyle = "#0d2233";
  ctx.strokeStyle = "#8fd8f2"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.78 : r * 0.86;
    ctx.strokeStyle = dangerFrom !== null && min + (max - min) * i / 10 >= dangerFrom ? "#ff6b5e" : "#cfeeff";
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, 7); ctx.fill();
  ctx.fillStyle = "#eaf7ff"; ctx.textAlign = "center";
  ctx.font = "700 13px system-ui";
  ctx.fillText(`${Math.round(value)}`, cx, cy + r * 0.52);
  ctx.font = "600 9.5px system-ui"; ctx.fillStyle = "#9fd4ea";
  ctx.fillText(`${label} ${unit}`, cx, cy + r * 0.52 + 13);
}

function attitudeBall(ctx, cx, cy, r, pitch, roll) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll * Math.PI / 180);
  const shift = pitch * r * 0.045;
  ctx.fillStyle = "#3d9bd6"; ctx.fillRect(-r * 1.6, -r * 1.6 + shift, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a5a33"; ctx.fillRect(-r * 1.6, shift, r * 3.2, r * 1.6);
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, shift); ctx.lineTo(r * 1.6, shift); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const d of [-20, -10, 10, 20]) {
    const y = shift + d * r * 0.045, half = Math.abs(d) === 10 ? r * 0.34 : r * 0.22;
    ctx.beginPath(); ctx.moveTo(-half, y); ctx.lineTo(half, y); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#8fd8f2"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.16);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = "#9fd4ea"; ctx.font = "600 9.5px system-ui"; ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", cx, cy + r + 13);
}

export function drawHud(ctx, state, w, h, time) {
  const p = state.plane;
  // Compass ribbon across the top.
  panel(ctx, w / 2 - 210, 14, 420, 46, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(w / 2 - 210, 14, 420, 46, 12); ctx.clip();
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 5) {
    const heading = wrapDeg(Math.round((p.heading + d) / 5) * 5);
    const x = w / 2 + angleDiff(heading, p.heading) * 3.4;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? "#ffd166" : "rgba(207,238,255,.6)";
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, major ? 30 : 37); ctx.stroke();
    if (major) {
      ctx.fillStyle = "#eaf7ff"; ctx.font = "700 13px system-ui";
      const label = { 0: "N", 90: "E", 180: "S", 270: "W" }[heading] || pad3(heading);
      ctx.fillText(label, x, 27);
    }
  }
  ctx.restore();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.moveTo(w / 2 - 8, 60); ctx.lineTo(w / 2 + 8, 60); ctx.lineTo(w / 2, 48); ctx.closePath(); ctx.fill();
  ctx.font = "800 15px system-ui"; ctx.textAlign = "center";
  ctx.fillText(`HDG ${pad3(p.heading)}°`, w / 2, 80);

  // Mission card, top-left.
  panel(ctx, 16, 14, 292, 104);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166"; ctx.font = "800 16px system-ui";
  ctx.fillText(state.mission.name.toUpperCase(), 32, 40);
  ctx.fillStyle = "#eaf7ff"; ctx.font = "600 14px system-ui";
  const ring = state.rings[state.nextRing];
  const target = ring || WORLD.runway;
  const dist = Math.round(distanceTo(p, target));
  ctx.fillText(ring ? `Next: RING ${ring.id} · ${dist} m · brg ${pad3(bearingTo(p, ring))}°`
                    : `Next: RUNWAY 36 · ${dist} m · brg ${pad3(bearingTo(p, WORLD.runway))}°`, 32, 64);
  ctx.fillText(`Rings ${state.nextRing}/${state.rings.length}    Score ${state.score}`, 32, 86);
  const left = Math.max(0, state.mission.timeLimit - state.elapsed);
  ctx.fillStyle = left < 45 ? "#ff8a7a" : "#9fd4ea";
  ctx.fillText(`Dusk in ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}   Wind ${WORLD.wind.from}°/${WORLD.wind.knots}kt`, 32, 106);

  // Direction arrow to target, right of compass.
  const rel = angleDiff(bearingTo(p, target), p.heading) * Math.PI / 180;
  ctx.save();
  ctx.translate(w / 2 + 262, 38);
  ctx.rotate(rel);
  ctx.fillStyle = ring ? "#ffd166" : "#7dffb0";
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(10, 12); ctx.lineTo(0, 5); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill();
  ctx.restore();

  drawMinimap(ctx, state, w - 176, 14, 160, 160);

  // Instrument panel along the bottom.
  const pw = Math.min(860, w - 32), px = (w - pw) / 2, py = h - 138;
  panel(ctx, px, py, pw, 124, 18);
  const gy = py + 58;
  gauge(ctx, px + 76, gy, 46, "SPEED", p.speed, 0, 200, "KT", 175);
  attitudeBall(ctx, px + 196, gy, 46, p.pitch, p.roll);
  gauge(ctx, px + 316, gy, 46, "ALT", p.alt, 0, 1600, "M");
  gauge(ctx, px + 428, gy, 46, "VERT", p.vspeed, -20, 20, "M/S");

  // Throttle + fuel bars and gear/flap lamps.
  const bx = px + 510, bw = pw - 540;
  bar(ctx, bx, py + 26, bw, 16, p.throttle, "#ffb703", `THROTTLE ${Math.round(p.throttle * 100)}%`);
  bar(ctx, bx, py + 58, bw, 16, p.fuel / 100, p.fuel < 18 ? "#ff6b5e" : "#2ee6a8", `FUEL ${Math.round(p.fuel)}%`);
  ctx.font = "800 13px system-ui"; ctx.textAlign = "left";
  lamp(ctx, bx, py + 98, p.gear, "GEAR " + (p.gear ? "DOWN" : "UP"));
  lamp(ctx, bx + 128, py + 98, p.flaps > 0, "FLAPS " + ["UP", "1", "2"][p.flaps]);
  if (p.stalled && Math.sin(time * 9) > -0.2) {
    ctx.fillStyle = "#ff5147"; ctx.font = "900 17px system-ui";
    ctx.fillText("⚠ STALL — nose down, add power", bx + 216, py + 102);
  } else if (p.fuel < 18) {
    ctx.fillStyle = "#ffb703"; ctx.font = "800 14px system-ui";
    ctx.fillText("LOW FUEL", bx + 216, py + 102);
  }

  if (state.messageT > 0) {
    ctx.globalAlpha = clamp(state.messageT, 0, 1);
    ctx.fillStyle = "#ffe9b0"; ctx.font = "900 30px system-ui"; ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = 8;
    ctx.fillText(state.message, w / 2, h * 0.24);
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  if (state.ringFlash > 0) {
    ctx.strokeStyle = `rgba(255,209,102,${state.ringFlash * 0.8})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }
}

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = "rgba(255,255,255,.14)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(10, w * clamp(frac, 0, 1)), h, 8); ctx.fill();
  ctx.fillStyle = "#eaf7ff"; ctx.font = "700 11.5px system-ui"; ctx.textAlign = "left";
  ctx.fillText(label, x + 8, y + h - 4);
}
function lamp(ctx, x, y, on, label) {
  ctx.fillStyle = on ? "#2ee66b" : "#546e7a";
  ctx.shadowColor = on ? "#2ee66b" : "transparent"; ctx.shadowBlur = on ? 10 : 0;
  ctx.beginPath(); ctx.arc(x + 6, y - 4, 6, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#eaf7ff"; ctx.fillText(label, x + 18, y);
}

function drawMinimap(ctx, state, x, y, w, h) {
  const p = state.plane;
  panel(ctx, x, y, w, h, 14);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.clip();
  ctx.fillStyle = "#173d2c"; ctx.fillRect(x, y, w, h);
  const scale = w / 5200;
  const mx = (wx) => x + w / 2 + (wx - p.x) * scale;
  const my = (wy) => y + h / 2 - (wy - p.y) * scale;
  ctx.strokeStyle = "rgba(110,205,235,.8)"; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let wy = p.y - 2600; wy <= p.y + 2600; wy += 260) {
    const wx = -950 + Math.sin(wy * 0.00055) * 520;
    wy === p.y - 2600 ? ctx.moveTo(mx(wx), my(wy)) : ctx.lineTo(mx(wx), my(wy));
  }
  ctx.stroke();
  // runway
  ctx.strokeStyle = "#f5f2e4"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(mx(WORLD.runway.x), my(WORLD.runway.y - 450));
  ctx.lineTo(mx(WORLD.runway.x), my(WORLD.runway.y + 450));
  ctx.stroke();
  for (const ring of state.rings) {
    const isNext = ring.id - 1 === state.nextRing;
    ctx.strokeStyle = ring.done ? "#2ee66b" : isNext ? "#ffd166" : "rgba(120,230,255,.8)";
    ctx.lineWidth = isNext ? 3 : 2;
    ctx.beginPath(); ctx.arc(mx(ring.x), my(ring.y), isNext ? 8 : 6, 0, 7); ctx.stroke();
  }
  // aircraft arrow
  ctx.save();
  ctx.translate(mx(p.x), my(p.y));
  ctx.rotate(p.heading * Math.PI / 180);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 9); ctx.lineTo(0, 4); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = "#9fd4ea"; ctx.font = "700 10.5px system-ui"; ctx.textAlign = "left";
  ctx.fillText("VALLEY MAP · N ↑", x + 10, y + 16);
}

export function drawTitle(ctx, state, w, h, time) {
  ctx.fillStyle = "rgba(4,18,30,.42)";
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd166"; ctx.font = "900 64px system-ui";
  ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 14;
  ctx.fillText("AURORA POSTAL", w / 2, h * 0.2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#eaf7ff"; ctx.font = "700 21px system-ui";
  ctx.fillText("✉  Sky courier of the sunset valley  ✉", w / 2, h * 0.2 + 38);
  ctx.font = "600 16.5px system-ui"; ctx.fillStyle = "#cfeeff";
  ctx.fillText("Thread the glowing rings, mind your fuel and stall speed,", w / 2, h * 0.2 + 72);
  ctx.fillText("then land gently on runway 36 before dusk.", w / 2, h * 0.2 + 96);

  MISSIONS.forEach((m, i) => {
    const bw = 330, bh = 76, bx = w / 2 - bw / 2, by = h * 0.42 + i * 90;
    const selected = state.missionIndex === i;
    ctx.fillStyle = selected ? "rgba(255,183,3,.92)" : "rgba(8,24,38,.82)";
    ctx.strokeStyle = selected ? "#ffe9b0" : "rgba(140,220,255,.5)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = selected ? "#231600" : "#ffd166";
    ctx.font = "800 19px system-ui";
    ctx.fillText(m.name, w / 2, by + 30);
    ctx.fillStyle = selected ? "#4a3200" : "#cfeeff";
    ctx.font = "600 13px system-ui";
    ctx.fillText(m.brief, w / 2, by + 54);
  });

  ctx.fillStyle = "#ffffff"; ctx.font = "800 18px system-ui";
  if (Math.sin(time * 3.4) > -0.55) ctx.fillText("Press ENTER or click to take off", w / 2, h * 0.42 + 292);
  ctx.font = "600 14.5px system-ui"; ctx.fillStyle = "#cfeeff";
  ctx.fillText("↑↓ / W S pitch · ←→ / A D bank · SHIFT/CTRL or mouse wheel throttle", w / 2, h - 64);
  ctx.fillText("Mouse steers too · G gear · F flaps · P pause · M mute · 1/2/3 mission", w / 2, h - 40);
}

export function drawResult(ctx, state, w, h) {
  const r = state.result;
  ctx.fillStyle = "rgba(4,18,30,.55)";
  ctx.fillRect(0, 0, w, h);
  const bw = 560, bh = 320, bx = w / 2 - bw / 2, by = h / 2 - bh / 2;
  panel(ctx, bx, by, bw, bh, 20);
  ctx.textAlign = "center";
  ctx.font = "64px system-ui";
  ctx.fillText(r.won ? "✉️" : "🛬", w / 2, by + 92);
  ctx.fillStyle = r.won ? "#7dffb0" : "#ffb703";
  ctx.font = "900 40px system-ui";
  ctx.fillText(r.title, w / 2, by + 146);
  ctx.fillStyle = "#eaf7ff"; ctx.font = "600 17px system-ui";
  ctx.fillText(r.detail, w / 2, by + 184);
  ctx.fillStyle = "#ffd166"; ctx.font = "900 30px system-ui";
  ctx.fillText(`SCORE ${r.score}`, w / 2, by + 232);
  ctx.fillStyle = "#9fd4ea"; ctx.font = "600 15px system-ui";
  ctx.fillText(`Sortie time ${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, "0")} · Rings ${state.nextRing}/${state.rings.length} · Fuel left ${Math.round(state.plane.fuel)}%`, w / 2, by + 262);
  ctx.fillStyle = "#ffffff"; ctx.font = "800 17px system-ui";
  ctx.fillText("ENTER fly again · 1/2/3 choose mission", w / 2, by + 296);
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = "rgba(4,18,30,.5)"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff"; ctx.font = "900 44px system-ui"; ctx.textAlign = "center";
  ctx.fillText("⏸ PAUSED", w / 2, h / 2);
  ctx.font = "600 17px system-ui"; ctx.fillStyle = "#cfeeff";
  ctx.fillText("P to resume · the mail can wait a moment", w / 2, h / 2 + 40);
}

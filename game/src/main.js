// Aurora Postal — entry point: input (keyboard + mouse), game loop,
// screen flow, and deterministic screenshot poses (?shot=cover|start|landing).
import { MISSIONS, newFlight, makeLandmarks, stepFlight } from "./flight-model.js";
import { drawSkyAndTerrain, drawRingsAndLandmarks, drawAircraft } from "./render-world.js";
import { drawHud, drawTitle, drawResult, drawPaused } from "./hud.js";
import { initAudio, updateEngine, sfx, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");
const landmarks = makeLandmarks();
let state = newFlight(0);
let paused = false;
let last = performance.now();
let stallBeepAt = 0;
const keys = new Set();
const mouse = { x: 0.5, y: 0.5, active: false };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener("resize", resize);
resize();

function startMission(index) {
  state = newFlight(index);
  state.screen = "flying";
  paused = false;
  initAudio(); sfx.click();
  status.textContent = `${state.mission.name}. ${state.mission.brief}`;
}
function toTitle(index = state.missionIndex) {
  state = newFlight(index);
  state.screen = "title";
}

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === "1" || k === "2" || k === "3") {
    const idx = Number(k) - 1;
    if (state.screen === "flying") startMission(idx); else toTitle(idx);
  }
  if (k === "enter") {
    if (state.screen === "title" || state.screen === "result") startMission(state.missionIndex);
  }
  if (k === "p" && state.screen === "flying") paused = !paused;
  if (k === "m") { initAudio(); status.textContent = toggleMute() ? "Muted" : "Sound on"; }
  if (state.screen === "flying" && !paused) {
    if (k === "g") { state.plane.gear = !state.plane.gear; sfx.gear(); }
    if (k === "f") { state.plane.flaps = (state.plane.flaps + 1) % 3; sfx.click(); }
  }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("pointermove", (e) => {
  mouse.x = e.clientX / innerWidth;
  mouse.y = e.clientY / innerHeight;
  mouse.active = true;
});
canvas.addEventListener("pointerdown", (e) => {
  initAudio();
  if (state.screen === "title") {
    // mission cards are centred; a click in a card band picks that mission
    const h = innerHeight;
    for (let i = 0; i < MISSIONS.length; i++) {
      const by = h * 0.42 + i * 90;
      if (e.clientY > by && e.clientY < by + 76 && Math.abs(e.clientX - innerWidth / 2) < 165) {
        if (state.missionIndex === i) { startMission(i); return; }
        toTitle(i); return;
      }
    }
    startMission(state.missionIndex);
  } else if (state.screen === "result") {
    startMission(state.missionIndex);
  }
});
addEventListener("wheel", (e) => {
  if (state.screen !== "flying") return;
  state.plane.throttle = Math.max(0, Math.min(1, state.plane.throttle - Math.sign(e.deltaY) * 0.06));
}, { passive: true });

function readInput() {
  let pitch = 0, roll = 0;
  if (keys.has("arrowup") || keys.has("w")) pitch -= 1;   // push nose down
  if (keys.has("arrowdown") || keys.has("s")) pitch += 1; // pull nose up
  if (keys.has("arrowleft") || keys.has("a")) roll -= 1;
  if (keys.has("arrowright") || keys.has("d")) roll += 1;
  if (mouse.active && pitch === 0 && roll === 0) {
    roll = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.4));
    pitch = Math.max(-1, Math.min(1, (0.5 - mouse.y) * 2.0));
    if (Math.abs(roll) < 0.08) roll = 0;
    if (Math.abs(pitch) < 0.08) pitch = 0;
  }
  return {
    pitch, roll,
    throttleUp: keys.has("shift") || keys.has("=") || keys.has("+"),
    throttleDown: keys.has("control") || keys.has("-") || keys.has("_"),
  };
}

let prevRings = 0, prevScreen = "title";
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  const w = innerWidth, h = innerHeight;

  if (state.screen === "flying" && !paused && !shotPose) {
    stepFlight(state, readInput(), dt);
    if (state.nextRing > prevRings) sfx.ring();
    prevRings = state.nextRing;
    if (state.plane.stalled && time > stallBeepAt) { sfx.stall(); stallBeepAt = time + 0.55; }
    if (prevScreen === "flying" && state.screen === "result") {
      if (state.result.won) { sfx.thump(); sfx.fanfare(); } else sfx.crash();
      status.textContent = `${state.result.title}. Score ${state.result.score}.`;
    }
  }
  prevScreen = state.screen;
  updateEngine(state.plane.throttle, state.plane.speed, state.screen === "flying" && !paused);

  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * state.shake, (Math.random() - 0.5) * 10 * state.shake);
  drawSkyAndTerrain(ctx, state, w, h, time);
  drawRingsAndLandmarks(ctx, state, w, h, time, landmarks);
  drawAircraft(ctx, state, w, h, time);
  ctx.restore();

  if (state.screen === "title") drawTitle(ctx, state, w, h, time);
  else {
    drawHud(ctx, state, w, h, time);
    if (state.screen === "result") drawResult(ctx, state, w, h);
    if (paused) drawPaused(ctx, w, h);
  }
  requestAnimationFrame(frame);
}

// Deterministic poses for screenshots: real game state, posed mid-sortie.
function poseShot(name) {
  if (name === "start") { toTitle(0); return; }
  if (name === "cover") {
    state = newFlight(0);
    state.screen = "flying";
    Object.assign(state.plane, { x: -40, y: -260, alt: 475, heading: 341, speed: 126, throttle: 0.78, pitch: 3, roll: -16, fuel: 86 });
    state.rings[0].done = true; state.nextRing = 1; state.score = 470; state.elapsed = 42;
    state.message = "Ring 1 threaded  +470"; state.messageT = 2;
    return;
  }
  if (name === "canyon") {
    state = newFlight(1);
    state.screen = "flying";
    Object.assign(state.plane, { x: -260, y: 330, alt: 235, heading: 42, speed: 141, throttle: 0.88, pitch: -2, roll: 22, fuel: 47, gear: false });
    state.rings[0].done = true; state.nextRing = 1; state.score = 430; state.elapsed = 65;
    return;
  }
  if (name === "landing") {
    state = newFlight(2);
    state.screen = "flying";
    Object.assign(state.plane, { x: 18, y: 1520, alt: 128, heading: 2, speed: 92, throttle: 0.34, pitch: -4, roll: 4, fuel: 31, flaps: 2, vspeed: -3.2 });
    state.rings.forEach((r) => { r.done = true; });
    state.nextRing = state.rings.length; state.score = 940; state.elapsed = 118;
    return;
  }
  if (name === "result") {
    state = newFlight(0);
    state.screen = "result";
    Object.assign(state.plane, { x: 0, y: 2450, alt: 0, heading: 0, speed: 0, throttle: 0, fuel: 58 });
    state.rings.forEach((r) => { r.done = true; });
    state.nextRing = state.rings.length; state.score = 4380; state.elapsed = 176;
    state.result = { won: true, title: "Mail delivered!", detail: "Every ring threaded · touchdown 2.8 m/s · landing bonus +920", score: 4380, time: 176 };
  }
}
const shot = new URLSearchParams(location.search).get("shot");
const shotPose = Boolean(shot);
if (shot) poseShot(shot);

window.__aurora = { get state() { return state; }, startMission, poseShot };
requestAnimationFrame(frame);

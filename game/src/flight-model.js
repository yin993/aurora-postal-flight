// Aurora Postal flight model: missions, terrain landmarks, aircraft physics,
// ring scoring, fuel and damage, stall behaviour, and landing judgement.

export const WORLD = {
  runway: { x: 0, y: 2600, heading: 0, length: 900, width: 46 },
  wind: { from: 285, knots: 9 },
  ceiling: 2600,
};

export const MISSIONS = [
  {
    id: "ring-run",
    name: "1 · Dawn Ring Run",
    brief: "8 rings over the valley, then land.",
    fuel: 100,
    timeLimit: 300,
    start: { x: 0, y: -900, alt: 420, heading: 0, speed: 118, throttle: 0.72 },
    rings: [
      [0, -350, 430], [-260, 250, 500], [240, 850, 390], [520, 1450, 560],
      [120, 2050, 470], [-420, 2550, 620], [-180, 3250, 520], [0, 3900, 430],
    ],
  },
  {
    id: "canyon-mail",
    name: "2 · Canyon Mail",
    brief: "7 low gates · gusts · tight fuel.",
    fuel: 62,
    timeLimit: 270,
    start: { x: -900, y: -500, alt: 260, heading: 38, speed: 132, throttle: 0.82 },
    rings: [
      [-520, 80, 250], [-80, 620, 210], [430, 1120, 300], [760, 1780, 240],
      [420, 2440, 330], [-80, 3020, 280], [-40, 3720, 360],
    ],
  },
  {
    id: "sunset-landing",
    name: "3 · Sunset Landing",
    brief: "Crosswind approach, greased landing.",
    fuel: 48,
    timeLimit: 210,
    start: { x: 650, y: -1500, alt: 650, heading: 342, speed: 108, throttle: 0.55 },
    rings: [[180, -350, 520], [0, 900, 400]],
  },
];

export function makeLandmarks() {
  const items = [];
  let seed = 191219;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 260; i++) {
    const x = -3600 + rnd() * 7200;
    const y = -2200 + rnd() * 8200;
    if (Math.abs(x) < 150 && y > 1900 && y < 3300) continue; // keep runway clear
    items.push({ kind: rnd() < 0.72 ? "pine" : "house", x, y, s: 0.7 + rnd() * 1.1, hue: rnd() });
  }
  for (let i = 0; i < 46; i++) {
    items.push({ kind: "cloud", x: -4200 + rnd() * 8400, y: -1800 + rnd() * 8200, alt: 850 + rnd() * 900, s: 0.8 + rnd() * 1.8 });
  }
  items.push({ kind: "tower", x: 210, y: 2480, s: 1 });
  items.push({ kind: "hangar", x: -230, y: 2780, s: 1 });
  items.push({ kind: "lighthouse", x: -1500, y: 4300, s: 1 });
  return items;
}

export function newFlight(missionIndex = 0) {
  const mission = MISSIONS[missionIndex];
  return {
    screen: "title",
    missionIndex,
    mission,
    plane: {
      ...mission.start,
      pitch: 2, roll: 0, vspeed: 0, gear: true, flaps: 0,
      fuel: mission.fuel, damage: 0, stalled: false, onGround: false,
    },
    rings: mission.rings.map(([x, y, alt], i) => ({ x, y, alt, r: 62, done: false, id: i + 1 })),
    nextRing: 0,
    score: 0,
    elapsed: 0,
    message: "",
    messageT: 0,
    result: null,
    shake: 0,
    trail: [],
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const wrapDeg = (d) => ((d % 360) + 360) % 360;
export function angleDiff(a, b) {
  let d = wrapDeg(a - b);
  if (d > 180) d -= 360;
  return d;
}
export function distanceTo(plane, target) {
  return Math.hypot(target.x - plane.x, target.y - plane.y);
}
export function bearingTo(plane, target) {
  return wrapDeg(Math.atan2(target.x - plane.x, target.y - plane.y) * 180 / Math.PI);
}

export function stepFlight(state, input, dt) {
  if (state.screen !== "flying") return;
  const p = state.plane;
  state.elapsed += dt;
  state.messageT = Math.max(0, state.messageT - dt);
  state.shake = Math.max(0, state.shake - dt * 2.2);

  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);

  const authority = clamp(p.speed / 95, 0.25, 1.25);
  const targetRoll = clamp((input.roll || 0) * 52, -58, 58);
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 4.2);
  const targetPitch = clamp((input.pitch || 0) * 17, -19, 19);
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 3.4);

  // Coordinated turn: bank makes the heading move, more bank = tighter turn.
  p.heading = wrapDeg(p.heading + Math.tan(p.roll * Math.PI / 180) * 13.5 * authority * dt);

  const flapDrag = p.flaps * 9;
  const gearDrag = p.gear ? 5 : 0;
  const climbCost = Math.max(0, p.pitch) * 0.72;
  const diveGain = Math.max(0, -p.pitch) * 0.9;
  const targetSpeed = 42 + p.throttle * 128 - flapDrag - gearDrag - climbCost + diveGain;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * (p.throttle > 0.05 ? 0.42 : 0.3));
  if (p.fuel <= 0) {
    p.throttle = 0;
    p.speed += (58 - p.speed) * Math.min(1, dt * 0.25);
  }

  const stallSpeed = 62 - p.flaps * 7;
  p.stalled = p.speed < stallSpeed && !p.onGround;
  let climb = Math.sin(p.pitch * Math.PI / 180) * p.speed * 0.52;
  climb += (p.throttle - 0.48) * 7.5;
  if (p.stalled) climb -= 15;
  if (state.missionIndex === 1) climb += Math.sin(state.elapsed * 1.7 + p.x * 0.002) * 2.4; // canyon gusts
  p.vspeed += (climb - p.vspeed) * Math.min(1, dt * 2.4);
  p.alt += p.vspeed * dt;
  p.alt = Math.min(p.alt, WORLD.ceiling);

  const metresPerSecond = p.speed * 0.514;
  const rad = p.heading * Math.PI / 180;
  const windRad = WORLD.wind.from * Math.PI / 180;
  p.x += (Math.sin(rad) * metresPerSecond - Math.sin(windRad) * WORLD.wind.knots * 0.16) * dt;
  p.y += (Math.cos(rad) * metresPerSecond - Math.cos(windRad) * WORLD.wind.knots * 0.16) * dt;
  p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.5));

  state.trail.push({ x: p.x, y: p.y, alt: p.alt });
  if (state.trail.length > 90) state.trail.shift();

  // Ring capture: pass near the ring centre at its altitude.
  const ring = state.rings[state.nextRing];
  if (ring) {
    const flat = distanceTo(p, ring);
    if (flat < ring.r && Math.abs(p.alt - ring.alt) < 58) {
      ring.done = true;
      state.nextRing++;
      const centred = 1 - Math.min(1, Math.hypot(flat, p.alt - ring.alt) / 85);
      const gained = 250 + Math.round(centred * 250);
      state.score += gained;
      state.message = `Ring ${ring.id} threaded  +${gained}`;
      state.messageT = 2.4;
      state.ringFlash = 1;
    }
  }
  state.ringFlash = Math.max(0, (state.ringFlash || 0) - dt * 1.6);

  if (p.alt <= 2) judgeTouchdown(state);
  if (state.elapsed > state.mission.timeLimit && state.screen === "flying") {
    finish(state, false, "Dusk caught you", "The courier lights came on without you. Fly the rings tighter and land sooner.");
  }
}

function judgeTouchdown(state) {
  const p = state.plane;
  const rw = WORLD.runway;
  const along = p.y - (rw.y - rw.length / 2);
  const across = Math.abs(p.x - rw.x);
  const onRunway = along > -60 && along < rw.length + 60 && across < rw.width;
  const aligned = Math.abs(angleDiff(p.heading, rw.heading)) < 14;
  const gentle = p.vspeed > -6.5;
  const slowEnough = p.speed < 118;
  p.alt = 0;
  if (onRunway && aligned && gentle && slowEnough && p.gear) {
    const ringsDone = state.nextRing >= state.rings.length;
    const landingBonus = Math.round(500 + Math.max(0, 300 - Math.abs(p.vspeed) * 45) + p.fuel * 4 - p.damage * 3);
    state.score += landingBonus;
    finish(state, true, ringsDone ? "Mail delivered!" : "Landed — mail short",
      `${ringsDone ? "Every ring threaded" : `${state.nextRing}/${state.rings.length} rings`} · touchdown ${Math.abs(p.vspeed).toFixed(1)} m/s · landing bonus +${landingBonus}`);
  } else {
    p.damage = 100;
    state.shake = 1;
    const why = !p.gear ? "Gear was still up." : !onRunway ? "That was not the runway."
      : !aligned ? "Too much angle across the strip." : !gentle ? "Arrived like a dropped piano."
      : "Too fast to stop.";
    finish(state, false, "Hard arrival", why + " The mail survived. The paint did not.");
  }
}

function finish(state, won, title, detail) {
  state.screen = "result";
  state.result = { won, title, detail, score: state.score, time: state.elapsed };
}

// Aurora Postal sound: synthesized engine hum, wind, ring chime, stall
// warning, touchdown thump, and a little delivery fanfare. No audio files.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    // wind: filtered noise
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 700; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
  } catch { ctx = null; }
}

export function updateEngine(throttle, speed, flying) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + throttle * 88, t, 0.12);
  engineGain.gain.setTargetAtTime(muted || !flying ? 0 : 0.018 + throttle * 0.05, t, 0.15);
  windGain.gain.setTargetAtTime(muted || !flying ? 0 : Math.min(0.06, speed / 2600), t, 0.2);
}

function tone(freq, dur, type = "sine", vol = 0.16, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  ring() { tone(880, 0.22, "sine", 0.18); tone(1318, 0.34, "sine", 0.16, 0.09); },
  click() { tone(660, 0.07, "triangle", 0.1); },
  gear() { tone(180, 0.16, "square", 0.06, 0, 90); },
  stall() { tone(1240, 0.14, "square", 0.045); },
  thump() { tone(72, 0.4, "sine", 0.3, 0, 40); },
  crash() { tone(120, 0.7, "sawtooth", 0.2, 0, 38); tone(60, 0.8, "sine", 0.3, 0.05, 30); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, "triangle", 0.17, i * 0.14)); },
};
export function toggleMute() { muted = !muted; return muted; }

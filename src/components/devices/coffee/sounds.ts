import { primeAudio } from "@/game/audio";

/*
 * Sounds of the coffee machine, synthesized (no file): button bips, the
 * grinder, the pump and the pour, the cup dropping. The AudioContext is
 * primed by the click that opened the machine.
 */

function noise(ctx: AudioContext, seconds: number): AudioBufferSourceNode {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  return source;
}

/** Bip of a panel button. */
export function playButton() {
  const ctx = primeAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.005;
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = 2100;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.08);
}

/** Three bips: the drink is ready. */
export function playReady() {
  const ctx = primeAudio();
  if (!ctx) return;
  for (let i = 0; i < 3; i++) {
    const t = ctx.currentTime + 0.01 + i * 0.16;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 1700;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }
}

/** A plastic cup falling on the grid: a hollow clack and a small bounce. */
export function playCupDrop(delay = 0) {
  const ctx = primeAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01 + delay;
  for (const [at, level] of [
    [0, 0.35],
    [0.09, 0.12],
  ]) {
    const source = noise(ctx, 0.08);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1300;
    band.Q.value = 3;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, t + at);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.07);
    source.connect(band).connect(gain).connect(ctx.destination);
    source.start(t + at);
    const knock = ctx.createOscillator();
    knock.frequency.setValueAtTime(420, t + at);
    knock.frequency.exponentialRampToValueAtTime(240, t + at + 0.05);
    const knockGain = ctx.createGain();
    knockGain.gain.setValueAtTime(level * 0.5, t + at);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.06);
    knock.connect(knockGain).connect(ctx.destination);
    knock.start(t + at);
    knock.stop(t + at + 0.07);
  }
}

/**
 * Brewing: the grinder (if `grind`), then the pump humming and the drink
 * pouring for `seconds`. Returns a stop function (closing mid-brew).
 */
export function playBrew(seconds: number, grind: boolean): () => void {
  const ctx = primeAudio();
  if (!ctx) return () => {};
  const t = ctx.currentTime + 0.01;
  const nodes: AudioScheduledSourceNode[] = [];
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const grindS = grind ? 1.4 : 0;

  if (grind) {
    // Motor buzz + crunchy noise
    const motor = ctx.createOscillator();
    motor.type = "sawtooth";
    motor.frequency.setValueAtTime(95, t);
    motor.frequency.linearRampToValueAtTime(120, t + 0.3);
    const motorFilter = ctx.createBiquadFilter();
    motorFilter.type = "lowpass";
    motorFilter.frequency.value = 600;
    const motorGain = ctx.createGain();
    motorGain.gain.setValueAtTime(0.0001, t);
    motorGain.gain.exponentialRampToValueAtTime(0.08, t + 0.15);
    motorGain.gain.setValueAtTime(0.08, t + grindS - 0.15);
    motorGain.gain.exponentialRampToValueAtTime(0.0001, t + grindS);
    motor.connect(motorFilter).connect(motorGain).connect(out);
    motor.start(t);
    motor.stop(t + grindS);
    nodes.push(motor);

    const crunch = noise(ctx, grindS);
    const crunchFilter = ctx.createBiquadFilter();
    crunchFilter.type = "bandpass";
    crunchFilter.frequency.value = 2500;
    crunchFilter.Q.value = 0.7;
    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.0001, t);
    crunchGain.gain.exponentialRampToValueAtTime(0.07, t + 0.15);
    crunchGain.gain.setValueAtTime(0.07, t + grindS - 0.15);
    crunchGain.gain.exponentialRampToValueAtTime(0.0001, t + grindS);
    crunch.connect(crunchFilter).connect(crunchGain).connect(out);
    crunch.start(t);
    nodes.push(crunch);
  }

  // Pump: a low hum under the pour
  const start = t + grindS;
  const end = start + seconds;
  const pump = ctx.createOscillator();
  pump.type = "triangle";
  pump.frequency.value = 50;
  const pumpGain = ctx.createGain();
  pumpGain.gain.setValueAtTime(0.0001, start);
  pumpGain.gain.exponentialRampToValueAtTime(0.09, start + 0.2);
  pumpGain.gain.setValueAtTime(0.09, end - 0.3);
  pumpGain.gain.exponentialRampToValueAtTime(0.0001, end);
  pump.connect(pumpGain).connect(out);
  pump.start(start);
  pump.stop(end);
  nodes.push(pump);

  // Pour: filtered noise with a gurgle (a slow wobble of its pitch)
  const pour = noise(ctx, seconds);
  const pourFilter = ctx.createBiquadFilter();
  pourFilter.type = "bandpass";
  pourFilter.frequency.value = 900;
  pourFilter.Q.value = 1.4;
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 7;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 250;
  wobble.connect(wobbleDepth).connect(pourFilter.frequency);
  const pourGain = ctx.createGain();
  pourGain.gain.setValueAtTime(0.0001, start);
  pourGain.gain.exponentialRampToValueAtTime(0.12, start + 0.25);
  // The pitch of a cup filling rises.
  pourFilter.frequency.linearRampToValueAtTime(1500, end);
  pourGain.gain.setValueAtTime(0.12, end - 0.4);
  pourGain.gain.exponentialRampToValueAtTime(0.0001, end);
  pour.connect(pourFilter).connect(pourGain).connect(out);
  pour.start(start);
  wobble.start(start);
  wobble.stop(end);
  nodes.push(pour, wobble);

  return () => {
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    for (const node of nodes) {
      try {
        node.stop(ctx.currentTime + 0.15);
      } catch {
        // already stopped
      }
    }
  };
}

import { primeAudio } from "@/game/audio";

/*
 * Device sounds, synthesized (no file to download): the camera's shutter,
 * the scanner's carriage and the badge reader's beep. The AudioContext is primed by the click that opened
 * the device (actions.ts).
 */

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** One mechanical click: filtered noise burst + a short low thump. */
function click(ctx: AudioContext, at: number, gain: number, pitch: number) {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx, 0.05);
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = pitch;
  band.Q.value = 1.2;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, at);
  env.gain.exponentialRampToValueAtTime(0.001, at + 0.045);
  noise.connect(band).connect(env).connect(ctx.destination);
  noise.start(at);

  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(180, at);
  thump.frequency.exponentialRampToValueAtTime(60, at + 0.04);
  const thumpEnv = ctx.createGain();
  thumpEnv.gain.setValueAtTime(gain * 0.6, at);
  thumpEnv.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
  thump.connect(thumpEnv).connect(ctx.destination);
  thump.start(at);
  thump.stop(at + 0.06);
}

/** DSLR shutter: mirror up, curtain, mirror down ("clac-clac"). */
export function playShutter() {
  const ctx = primeAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  click(ctx, t, 0.5, 2600);
  click(ctx, t + 0.018, 0.25, 4200);
  click(ctx, t + 0.11, 0.42, 2200);
}

/**
 * Scanner pass: motor hum that rises then falls, carriage ticks, a clunk at
 * each end. Returns a stop function (closing the view mid-scan).
 */
export function playScan(seconds: number): () => void {
  const ctx = primeAudio();
  if (!ctx) return () => {};
  const t = ctx.currentTime + 0.02;
  const end = t + seconds;
  click(ctx, t, 0.3, 900);

  const motor = ctx.createOscillator();
  motor.type = "sawtooth";
  motor.frequency.setValueAtTime(95, t);
  motor.frequency.linearRampToValueAtTime(140, t + 0.4);
  motor.frequency.setValueAtTime(140, end - 0.5);
  motor.frequency.linearRampToValueAtTime(80, end);
  const wobble = ctx.createOscillator();
  wobble.frequency.value = 7;
  const wobbleDepth = ctx.createGain();
  wobbleDepth.gain.value = 4;
  wobble.connect(wobbleDepth).connect(motor.frequency);
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 700;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.09, t + 0.3);
  env.gain.setValueAtTime(0.09, end - 0.3);
  env.gain.exponentialRampToValueAtTime(0.0001, end);
  motor.connect(low).connect(env).connect(ctx.destination);
  motor.start(t);
  wobble.start(t);
  motor.stop(end + 0.05);
  wobble.stop(end + 0.05);
  click(ctx, end, 0.35, 800);

  return () => {
    env.gain.cancelScheduledValues(ctx.currentTime);
    env.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
  };
}

/** Badge reader: two short high beeps (accepted) or a low buzz (refused). */
export function playBeep(accepted: boolean) {
  const ctx = primeAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const tones = accepted
    ? [
        { at: 0, freq: 1760, length: 0.09 },
        { at: 0.13, freq: 2350, length: 0.14 },
      ]
    : [{ at: 0, freq: 220, length: 0.35 }];
  for (const tone of tones) {
    const osc = ctx.createOscillator();
    osc.type = accepted ? "sine" : "square";
    osc.frequency.value = tone.freq;
    const env = ctx.createGain();
    const start = t + tone.at;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(accepted ? 0.25 : 0.12, start + 0.01);
    env.gain.setValueAtTime(accepted ? 0.25 : 0.12, start + tone.length - 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, start + tone.length);
    osc.connect(env).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + tone.length + 0.02);
  }
}

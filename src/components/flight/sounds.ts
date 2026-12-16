import { primeAudio } from "@/game/audio";

/*
 * Sounds of a picked-up item, synthesized (no file): a soft whoosh when it
 * rises or dives into the inventory, and keys jingling. The AudioContext was
 * primed by the click on the item.
 */

function noise(ctx: AudioContext, seconds: number): AudioBufferSourceNode {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  return source;
}

/** Air moved by the item: band-passed noise sweeping up (or down). */
export function playWhoosh(down = false) {
  const ctx = primeAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01;
  const length = down ? 0.45 : 0.7;
  const source = noise(ctx, length);
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = 0.9;
  band.frequency.setValueAtTime(down ? 1800 : 400, t);
  band.frequency.exponentialRampToValueAtTime(down ? 300 : 1600, t + length);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.16, t + length * 0.45);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(band).connect(gain).connect(ctx.destination);
  source.start(t);
}

/** One metal ping: a few inharmonic partials that die fast. */
function ping(ctx: AudioContext, at: number, base: number, level: number) {
  for (const [ratio, amp] of [
    [1, 1],
    [2.76, 0.5],
    [5.4, 0.25],
  ]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = base * ratio;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level * amp, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18 + 0.1 / ratio);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.35);
  }
}

/** A bunch of keys shaken: a dozen pings, with the clicks of the ring. */
export function playJingle(delay = 0) {
  const ctx = primeAudio();
  if (!ctx) return;
  const t = ctx.currentTime + 0.01 + delay;
  for (let i = 0; i < 12; i++) {
    const at = t + i * 0.045 + Math.random() * 0.03;
    ping(ctx, at, 2400 + Math.random() * 2600, 0.05 + Math.random() * 0.05);
  }
  // Clicks of metal on metal
  const source = noise(ctx, 0.6);
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 5000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  for (let i = 0; i < 8; i++) {
    const at = t + i * 0.07 + Math.random() * 0.02;
    gain.gain.setValueAtTime(0.09, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.025);
  }
  source.connect(high).connect(gain).connect(ctx.destination);
  source.start(t);
}

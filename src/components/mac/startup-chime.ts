import { primeAudio } from "@/game/audio";

/*
 * Startup "bong" synthesized on the fly (no recording): a wide F♯ major chord,
 * bright attack, low-pass closing and a long decay, with a slight detune for
 * width and a short feedback echo for the room. Nothing to download.
 */
const NOTES = [92.5, 138.59, 185, 233.08, 277.18, 369.99, 466.16];
const DECAY = 3.2; // s

export function playStartupChime(volume = 0.32) {
  const ctx = primeAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;

  const master = ctx.createGain();
  master.gain.value = volume;
  const echo = ctx.createDelay();
  echo.delayTime.value = 0.11;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = "lowpass";
  echoTone.frequency.value = 1800;
  master.connect(ctx.destination);
  master.connect(echo);
  echo.connect(echoTone);
  echoTone.connect(feedback);
  feedback.connect(echo);
  echoTone.connect(ctx.destination);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(5200, t0);
  filter.frequency.exponentialRampToValueAtTime(900, t0 + 1.6);
  filter.connect(master);

  for (const [i, freq] of NOTES.entries()) {
    for (const [type, detune, level] of [
      ["sawtooth", -6, 0.05],
      ["sawtooth", 6, 0.05],
      ["triangle", 0, 0.11],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const gain = ctx.createGain();
      // Higher notes a little softer and shorter, like a struck chord.
      const peak = level * (1 - i * 0.06);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(peak * 0.45, t0 + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + DECAY - i * 0.15);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(t0);
      osc.stop(t0 + DECAY);
    }
  }
  // Let the echo die out, then free the graph.
  window.setTimeout(
    () => {
      master.disconnect();
      echoTone.disconnect();
      feedback.disconnect();
    },
    (DECAY + 1.5) * 1000,
  );
}

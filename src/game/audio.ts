/*
 * One shared AudioContext. Browsers (Safari above all) only let it play if it
 * was created or resumed during a user gesture: `primeAudio()` is called from
 * the click that opens something which will make a sound later (the Mac's
 * startup chime plays a second after the click).
 */
let context: AudioContext | null = null;

export function primeAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!context) {
    try {
      context = new AudioContext();
    } catch {
      return null;
    }
  }
  if (context.state === "suspended") void context.resume();
  return context;
}

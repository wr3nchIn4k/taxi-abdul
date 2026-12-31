/** Claxon de dos notas generado al vuelo, sin archivo de sonido. */
let audio: AudioContext | undefined;

export function honk(): void {
  audio ??= new AudioContext();
  const ctx = audio;
  void ctx.resume();
  [0, 0.2].forEach((delay, n) => {
    const t = ctx.currentTime + delay;
    const len = n ? 0.32 : 0.12;
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1900;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.015);
    gain.gain.setValueAtTime(0.09, t + len);
    gain.gain.linearRampToValueAtTime(0, t + len + 0.06);
    gain.connect(filter).connect(ctx.destination);
    for (const hz of [415, 523]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + len + 0.1);
    }
  });
}

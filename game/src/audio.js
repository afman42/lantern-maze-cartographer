// Tiny oscillator instruments, unlocked only by user input; no audio files are loaded.
export function createAudio() {
  let context = null;
  let muted = false;
  function unlock() {
    if (!context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (AudioContext) context = new AudioContext();
    }
    if (context?.state === 'suspended') context.resume().catch(() => {});
  }
  function tone(frequency, delay, duration, volume, type = 'sine') {
    if (!context || muted || context.state !== 'running') return;
    const now = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }
  return {
    unlock,
    setMuted(value) { muted = value; },
    play(event) {
      if (event === 'step') tone(140, 0, 0.035, 0.018, 'triangle');
      if (event === 'gem') { tone(880, 0, 0.11, 0.05); tone(1320, 0.06, 0.15, 0.04); }
      if (event === 'key') [440, 660, 880].forEach((f, i) => tone(f, i * 0.06, 0.2, 0.055));
      if (event === 'gate') { tone(220, 0, 0.16, 0.05, 'triangle'); tone(330, 0.1, 0.23, 0.04); }
      if (event === 'oil') tone(520, 0, 0.15, 0.04);
      if (event === 'caught') { tone(170, 0, 0.2, 0.07, 'sawtooth'); tone(100, 0.1, 0.25, 0.05); }
      if (event === 'win') [392, 494, 587, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.35, 0.055));
    },
  };
}

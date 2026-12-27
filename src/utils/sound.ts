let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    audioCtx = new AudioContextCtor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.09,
  delay = 0,
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playClick(enabled: boolean) {
  if (!enabled) return;
  playTone(520, 0.06, 'triangle', 0.045);
}

export function playCorrect(enabled: boolean, combo = 1) {
  if (!enabled) return;
  const step = Math.min(combo - 1, 6);
  const semitoneRatio = Math.pow(2, step / 12);
  const base = 523.25 * semitoneRatio; // C5 rising gently with combo
  playTone(base, 0.13, 'triangle', 0.085, 0);
  playTone(base * 1.25, 0.18, 'sine', 0.08, 0.075);
}

export function playWrong(enabled: boolean) {
  if (!enabled) return;
  playTone(230, 0.16, 'sawtooth', 0.045, 0);
  playTone(185, 0.22, 'triangle', 0.055, 0.09);
}

export function playMatch(enabled: boolean) {
  if (!enabled) return;
  playTone(659.25, 0.12, 'sine', 0.08, 0);
  playTone(783.99, 0.16, 'sine', 0.08, 0.06);
}

export function playComplete(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.16, 'triangle', 0.08, 0);
  playTone(659.25, 0.16, 'triangle', 0.08, 0.1);
  playTone(783.99, 0.18, 'triangle', 0.08, 0.2);
  playTone(1046.5, 0.34, 'sine', 0.09, 0.32);
}

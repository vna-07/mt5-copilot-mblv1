export type FeedbackMode = 'sound_haptics' | 'haptics_only' | 'muted';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number = 0.06,
  type: OscillatorType = 'sine'
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function triggerHaptic(pattern: number | number[] = 15, mode: FeedbackMode = 'sound_haptics') {
  if (mode === 'muted') return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore unsupported vibration environments
    }
  }
}

export function playKeypadTap(mode: FeedbackMode = 'sound_haptics') {
  triggerHaptic(10, mode);
  if (mode !== 'sound_haptics') return;
  playTone(620, 0, 0.045, 0.035, 'sine');
}

export function playSilkWhoosh(mode: FeedbackMode = 'sound_haptics') {
  triggerHaptic(12, mode);
  if (mode !== 'sound_haptics') return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(280, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.03, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

// Crystal copy bell: C6 (1046.50 Hz) -> G6 (1567.98 Hz)
export function playCopyChime(mode: FeedbackMode = 'sound_haptics') {
  triggerHaptic(18, mode);
  if (mode !== 'sound_haptics') return;
  playTone(1046.5, 0, 0.12, 0.055, 'sine');
  playTone(1567.98, 0.055, 0.18, 0.05, 'sine');
}

// Champagne unlock chord: F5 (698.46 Hz) - A5 (880.00 Hz) - C6 (1046.50 Hz)
export function playUnlockChime(mode: FeedbackMode = 'sound_haptics') {
  triggerHaptic([15, 28, 22], mode);
  if (mode !== 'sound_haptics') return;
  playTone(698.46, 0, 0.18, 0.055, 'sine');
  playTone(880.0, 0.06, 0.2, 0.055, 'sine');
  playTone(1046.5, 0.12, 0.28, 0.06, 'sine');
}

export function playTpHitChime(mode: FeedbackMode = 'sound_haptics') {
  triggerHaptic([20, 25, 40], mode);
  if (mode !== 'sound_haptics') return;
  playTone(698.46, 0, 0.15, 0.055, 'triangle');
  playTone(880.0, 0.07, 0.18, 0.055, 'triangle');
  playTone(1046.5, 0.14, 0.28, 0.06, 'sine');
}

// Marimba-style soft warning: D4 (293.66 Hz) -> A3 (220.00 Hz)
export function playErrorTap(mode: FeedbackMode = 'sound_haptics') {
  triggerHaptic([28, 20, 28], mode);
  if (mode !== 'sound_haptics') return;
  playTone(293.66, 0, 0.1, 0.06, 'triangle');
  playTone(220.0, 0.08, 0.15, 0.055, 'triangle');
}

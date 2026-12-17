let sharedCtx: AudioContext | null = null;
let ringInterval: ReturnType<typeof setInterval> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => undefined);
  }
  return sharedCtx;
}

export function unlockAudioEngine(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
}

function safeVibrate(pattern: VibratePattern): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const navWithActivation = navigator as Navigator & {
    userActivation?: { hasBeenActive: boolean };
  };
  if (navWithActivation.userActivation && !navWithActivation.userActivation.hasBeenActive) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore vibration blocked before user gesture
  }
}

export function playMessageChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [880, 1174.66]; // A5 -> D6 crisp notification chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.09 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.24);
    });

    safeVibrate([70]);
  } catch {
    // Ignore audio blocked before gesture
  }
}

function playSingleRingBurst(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.26].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(659.25, now + offset); // E5
      osc.frequency.setValueAtTime(783.99, now + offset + 0.09); // G5

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.16, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.22);
    });

    safeVibrate([180, 100, 180]);
  } catch {
    // Ignore audio blocked before gesture
  }
}

export function startRingtoneLoop(): void {
  stopRingtoneLoop();
  playSingleRingBurst();
  ringInterval = setInterval(() => {
    playSingleRingBurst();
  }, 2200);
}

export function stopRingtoneLoop(): void {
  const wasRinging = ringInterval !== null;
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
  if (wasRinging) {
    safeVibrate(0);
  }
}

"use client";

const SOUND_STORAGE_KEY = "ajedrez_familia_sound_v1";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const val = window.localStorage.getItem(SOUND_STORAGE_KEY);
  return val !== "off";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "triangle",
  gainPeak = 0.2,
  delaySec = 0
) {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.65), now + durationSec);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/** Woody piece tap */
export function playMoveSound(): void {
  playTone(260, 0.065, "triangle", 0.22);
  playTone(135, 0.05, "sine", 0.18);
}

/** Crisper heavier capture clack */
export function playCaptureSound(): void {
  playTone(340, 0.08, "sawtooth", 0.16);
  playTone(150, 0.09, "triangle", 0.25, 0.015);
}

/** Double tap for castling */
export function playCastleSound(): void {
  playMoveSound();
  playTone(290, 0.065, "triangle", 0.2, 0.09);
}

/** Distinct check alert */
export function playCheckSound(): void {
  playTone(580, 0.11, "sine", 0.2);
  playTone(760, 0.14, "triangle", 0.18, 0.07);
}

/** Cheerful chime for solved puzzle/lesson */
export function playSuccessSound(): void {
  playTone(523.25, 0.12, "sine", 0.18, 0);
  playTone(659.25, 0.12, "sine", 0.18, 0.09);
  playTone(783.99, 0.22, "sine", 0.2, 0.18);
}

/** Low gentle buzz for wrong move or blunder alert */
export function playErrorSound(): void {
  playTone(185, 0.14, "sawtooth", 0.14, 0);
  playTone(145, 0.18, "sawtooth", 0.14, 0.1);
}

/** Checkmate / game-end fanfare */
export function playGameEndSound(): void {
  playTone(523.25, 0.14, "triangle", 0.2, 0);
  playTone(659.25, 0.14, "triangle", 0.2, 0.11);
  playTone(783.99, 0.14, "triangle", 0.2, 0.22);
  playTone(1046.5, 0.35, "triangle", 0.22, 0.33);
}

export function playChessMoveSound(opts: {
  captured?: boolean;
  isCheck?: boolean;
  isCheckmate?: boolean;
  isCastle?: boolean;
}): void {
  if (opts.isCheckmate) {
    playGameEndSound();
  } else if (opts.isCheck) {
    playCheckSound();
  } else if (opts.isCastle) {
    playCastleSound();
  } else if (opts.captured) {
    playCaptureSound();
  } else {
    playMoveSound();
  }
}

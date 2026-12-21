export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const silentFlag = localStorage.getItem('moalog_silent_camera');
    if (silentFlag === 'true') return false;
    if (silentFlag === 'false') return true;
    const raw = localStorage.getItem('moalog_user_stats');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.soundEnabled === false) return false;
    }
  } catch {}
  return true;
}

export function isHapticsEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const hapticsFlag = localStorage.getItem('moalog_haptics_enabled');
    if (hapticsFlag === 'false') return false;
    if (hapticsFlag === 'true') return true;
    const raw = localStorage.getItem('moalog_user_stats');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.hapticsEnabled === false) return false;
    }
  } catch {}
  return true;
}

export function syncSilentCameraStorage(soundEnabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('moalog_silent_camera', soundEnabled ? 'false' : 'true');
  } catch {}
}

export function syncHapticsStorage(hapticsEnabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('moalog_haptics_enabled', hapticsEnabled ? 'true' : 'false');
  } catch {}
}

export function saveDataUrlToDevice(imageUrl: string, filename = `moalog-${Date.now()}.jpg`) {
  if (typeof document === 'undefined' || !imageUrl) return;
  try {
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {}
}

// Web Audio Synthesis for camera shutter, sticker swoosh, and celebratory chimes
class SoundEffects {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  triggerHaptic(pattern: number | number[] = 30) {
    if (!isHapticsEnabled()) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  // Focused beep tone
  playTone(freq = 880, duration = 0.05) {
    if (!isSoundEnabled()) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }

  // Camera mechanical shutter click
  playShutter() {
    this.triggerHaptic(40);
    if (!isSoundEnabled()) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    } catch {
      // Audio context might be restricted before interaction
    }
  }

  // Sticker swoosh when added to Archive
  playSwoosh() {
    this.triggerHaptic([20, 30, 20]);
    if (!isSoundEnabled()) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.18);

      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {}
  }

  // Chime when discovering or unlocking a badge
  playChime() {
    if (!isSoundEnabled()) return;
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const freqs = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);

        gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.4);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.45);
      });
    } catch {}
  }
}

export const sounds = new SoundEffects();

// Format current environment metadata
export function getFormattedNow() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? '오후' : '오전';
  const displayHours = hours % 12 || 12;

  return {
    date: `${year}.${month}.${day}`,
    time: `${ampm} ${displayHours}:${minutes}`,
    militaryTime: `${String(hours).padStart(2, '0')}:${minutes}`,
  };
}

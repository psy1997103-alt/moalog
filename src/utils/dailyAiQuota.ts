export const FREE_DAILY_PRECISION_LIMIT = 5;
const DAILY_PRECISION_STORAGE_KEY = 'moalog_daily_precision_ai_v1';

interface StoredQuotaState {
  date: string;
  used: number;
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyPrecisionQuota(isProUser?: boolean): {
  isUnlimited: boolean;
  limit: number;
  used: number;
  remaining: number;
} {
  if (isProUser) {
    return { isUnlimited: true, limit: Infinity, used: 0, remaining: Infinity };
  }
  const today = getTodayKey();
  let used = 0;
  try {
    const raw = localStorage.getItem(DAILY_PRECISION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredQuotaState;
      if (parsed && parsed.date === today && typeof parsed.used === 'number' && parsed.used >= 0) {
        used = Math.floor(parsed.used);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const remaining = Math.max(0, FREE_DAILY_PRECISION_LIMIT - used);
  return {
    isUnlimited: false,
    limit: FREE_DAILY_PRECISION_LIMIT,
    used,
    remaining,
  };
}

export function consumeDailyPrecisionQuota(isProUser?: boolean): {
  allowed: boolean;
  isUnlimited: boolean;
  limit: number;
  used: number;
  remaining: number;
} {
  if (isProUser) {
    return { allowed: true, isUnlimited: true, limit: Infinity, used: 0, remaining: Infinity };
  }
  const current = getDailyPrecisionQuota(false);
  if (current.remaining <= 0) {
    return { allowed: false, ...current };
  }
  const nextUsed = current.used + 1;
  try {
    localStorage.setItem(
      DAILY_PRECISION_STORAGE_KEY,
      JSON.stringify({ date: getTodayKey(), used: nextUsed })
    );
  } catch {
    // Ignore storage write errors
  }
  return {
    allowed: true,
    isUnlimited: false,
    limit: FREE_DAILY_PRECISION_LIMIT,
    used: nextUsed,
    remaining: Math.max(0, FREE_DAILY_PRECISION_LIMIT - nextUsed),
  };
}

import { UserStats } from '../types';

const AI_CONSENT_STORAGE_KEY = 'moalog_ai_consent';

export function hasAiDataConsent(userStats?: UserStats): boolean {
  if (userStats?.aiDataConsentAccepted) return true;
  if (typeof window !== 'undefined') {
    try {
      return localStorage.getItem(AI_CONSENT_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }
  return false;
}

export function persistAiDataConsent(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(AI_CONSENT_STORAGE_KEY, 'true');
    } catch {}
  }
}

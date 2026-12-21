import { UserAccount, UserStats } from '../types';

export const BASE_FREE_SLOTS = 5;
export const LAUNCH_REFERRAL_BONUS_PER_FRIEND = 1;
export const LAUNCH_REFERRAL_MAX_INVITES = 5;
export const LAUNCH_REFERRAL_EVENT_ACTIVE = true;
export const LAUNCH_REFERRAL_EVENT_PERIOD = '출시 초창기 한정 이벤트';
export const PENDING_REFERRAL_STORAGE_KEY = 'moalog_pending_referral_code';

export interface FreeSlotSummary {
  baseSlots: number;
  inviterBonusSlots: number;
  inviteeBonusSlots: number;
  totalBonusSlots: number;
  totalFreeSlots: number;
  usedSlots: number;
  remainingSlots: number;
  isFull: boolean;
  isOverLimit: boolean;
  completedInvitesCount: number;
  joinedPendingCount: number;
  maxInvites: number;
  remainingInvites: number;
  canEarnMoreInvites: boolean;
  inviteeBonusPending: boolean;
}

export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function isValidReferralCodeFormat(raw: string): boolean {
  const normalized = normalizeReferralCode(raw);
  return /^MOA-[A-Z0-9]{4,8}$/.test(normalized) || /^[A-Z0-9]{4,10}$/.test(normalized);
}

export function generateReferralCode(userAccount?: UserAccount): string {
  const seedSource = (userAccount?.id || userAccount?.email || userAccount?.nickname || userAccount?.name || 'MOALOG').toUpperCase();
  let hash = 2166136261;
  for (let i = 0; i < seedSource.length; i++) {
    hash ^= seedSource.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  let n = Math.abs(hash);
  for (let i = 0; i < 4; i++) {
    suffix += charset[n % charset.length];
    n = Math.floor(n / charset.length) + (i + 7) * 13;
  }
  return `MOA-${suffix}`;
}

export function getOrCreateReferralCode(userStats?: UserStats, userAccount?: UserAccount): string {
  if (userStats?.referralCode && userStats.referralCode.trim()) {
    return normalizeReferralCode(userStats.referralCode);
  }
  return generateReferralCode(userAccount);
}

export function getFreeSlotSummary(userStats: UserStats | undefined, usedSlotsRaw: number): FreeSlotSummary {
  const usedSlots = Math.max(0, usedSlotsRaw);
  const invites = userStats?.referralInvites || [];
  const completedInvitesCount = invites.filter((inv) => inv.status === 'completed').length;
  const joinedPendingCount = invites.filter((inv) => inv.status === 'joined').length;
  const cappedCompletedInvites = Math.min(LAUNCH_REFERRAL_MAX_INVITES, completedInvitesCount);

  const inviterBonusSlots = cappedCompletedInvites * LAUNCH_REFERRAL_BONUS_PER_FRIEND;
  const inviteeBonusSlots = userStats?.inviteeBonusClaimed ? LAUNCH_REFERRAL_BONUS_PER_FRIEND : 0;
  const totalBonusSlots = inviterBonusSlots + inviteeBonusSlots;
  const totalFreeSlots = BASE_FREE_SLOTS + totalBonusSlots;
  const remainingSlots = Math.max(0, totalFreeSlots - usedSlots);
  const remainingInvites = Math.max(0, LAUNCH_REFERRAL_MAX_INVITES - cappedCompletedInvites);

  return {
    baseSlots: BASE_FREE_SLOTS,
    inviterBonusSlots,
    inviteeBonusSlots,
    totalBonusSlots,
    totalFreeSlots,
    usedSlots,
    remainingSlots,
    isFull: usedSlots >= totalFreeSlots,
    isOverLimit: usedSlots > totalFreeSlots,
    completedInvitesCount: cappedCompletedInvites,
    joinedPendingCount,
    maxInvites: LAUNCH_REFERRAL_MAX_INVITES,
    remainingInvites,
    canEarnMoreInvites: LAUNCH_REFERRAL_EVENT_ACTIVE && remainingInvites > 0,
    inviteeBonusPending: Boolean(userStats?.inviteeBonusPending && !userStats?.inviteeBonusClaimed),
  };
}

export function buildInviteShareUrl(code: string): string {
  if (typeof window === 'undefined') {
    return `https://moalog.app/?ref=${encodeURIComponent(code)}`;
  }
  const url = new URL(window.location.origin);
  url.searchParams.set('ref', code);
  return url.toString();
}

export function readPendingReferralFromUrlOrStorage(): string {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam && isValidReferralCodeFormat(refParam)) {
      const normalized = normalizeReferralCode(refParam);
      localStorage.setItem(PENDING_REFERRAL_STORAGE_KEY, normalized);
      return normalized;
    }
    const stored = localStorage.getItem(PENDING_REFERRAL_STORAGE_KEY);
    return stored ? normalizeReferralCode(stored) : '';
  } catch {
    return '';
  }
}

export function clearPendingReferralStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_REFERRAL_STORAGE_KEY);
  } catch {}
}

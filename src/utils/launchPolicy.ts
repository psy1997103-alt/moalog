import { UserAccount } from '../types';
import { getUnder14DesignFlags } from './levelPolicy';

/**
 * 1단계 출시 기능 플래그 (§0-1 · §0-6)
 * 14세 미만 판정(under14)과 섞지 않고 출시 단계로만 켜고 끈다.
 * 2단계 전환 시 아래 플래그를 true로 바꾸면 숨겨졌던 실제 화면이 활성화된다.
 */
export const STAGE_1_LAUNCH_FLAGS = {
  communityEnabled: false,
  rankingEnabled: false,
  friendInviteEnabled: false,
} as const;

export interface AppFeatureFlags {
  isStage1: boolean;
  under14: boolean;
  showShare: boolean;
  /** 실제 커뮤니티(메모·댓글·하트) 동작 활성 여부 */
  communityActive: boolean;
  /** 실제 탐험 랭킹 동작 활성 여부 */
  rankingActive: boolean;
  /** 실제 친구 초대 이벤트 활성 여부 */
  friendInviteActive: boolean;
  /** 커뮤니티/랭킹/친구초대 진입 버튼 노출 여부 (§0-6: 1단계에서도 숨기지 않고 '곧 열려요' 안내) */
  showSoonOpenEntries: boolean;
  /** 1단계 또는 14세 미만에서는 커뮤니티 뱃지 3개 제외 -> N / 42 */
  hideCommunityBadges: boolean;
  totalBadgesCount: number;
}

export function isStage2PreviewMode(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = localStorage.getItem('moalog_stage2_preview_mode');
    if (val === null) return true;
    return val === 'true';
  } catch {
    return true;
  }
}

export function setStage2PreviewMode(enabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('moalog_stage2_preview_mode', enabled ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('moalog:stage2-toggled', { detail: enabled }));
  } catch {}
}

export function getAppFeatureFlags(userAccount?: UserAccount): AppFeatureFlags {
  const { under14 } = getUnder14DesignFlags(userAccount);
  const stage2Preview = isStage2PreviewMode();
  const communityActive = !under14 && (stage2Preview || STAGE_1_LAUNCH_FLAGS.communityEnabled);
  const rankingActive = stage2Preview || STAGE_1_LAUNCH_FLAGS.rankingEnabled;
  const friendInviteActive = !under14 && (stage2Preview || STAGE_1_LAUNCH_FLAGS.friendInviteEnabled);
  const hideCommunityBadges = under14 && !stage2Preview && !STAGE_1_LAUNCH_FLAGS.communityEnabled;

  return {
    isStage1: !stage2Preview && !STAGE_1_LAUNCH_FLAGS.communityEnabled,
    under14,
    showShare: !under14,
    communityActive,
    rankingActive,
    friendInviteActive,
    showSoonOpenEntries: true,
    hideCommunityBadges,
    totalBadgesCount: hideCommunityBadges ? 42 : 45,
  };
}

export type SoonOpenFeatureKey = 'community' | 'ranking' | 'friend_invite';

export const SOON_OPEN_CONTENT: Record<
  SoonOpenFeatureKey,
  {
    badgeLabel: string;
    title: string;
    description: string;
    subNote: string;
  }
> = {
  community: {
    badgeLabel: '곧 열려요',
    title: '탐험맵 커뮤니티가 곧 열려요',
    description:
      '다른 탐험가의 현장 메모, 댓글, 하트 기능을 더 안전하게 다듬고 있어요. 지금은 내 발견 기록과 개인 지도를 자유롭게 모아보세요.',
    subNote: '커뮤니티 기능은 2단계 업데이트에서 만나보실 수 있어요.',
  },
  ranking: {
    badgeLabel: '곧 열려요',
    title: '탐험 랭킹이 곧 열려요',
    description:
      '다른 탐험가와 이번 주·이번 달 탐험 기록을 함께 나누는 랭킹을 준비하고 있어요.',
    subNote: '1단계에서는 내 도감과 리포트에서 성장을 먼저 확인해보세요.',
  },
  friend_invite: {
    badgeLabel: '곧 열려요',
    title: '친구 초대 이벤트가 곧 열려요',
    description:
      '친구를 초대하고 무료 도감 칸 보너스를 함께 나누는 기능을 준비하고 있어요.',
    subNote: '2단계 오픈과 함께 바로 이용하실 수 있어요.',
  },
};

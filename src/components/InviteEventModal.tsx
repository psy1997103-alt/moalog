import React, { useState } from 'react';
import {
  X,
  Copy,
  Share2,
  Check,
  UserPlus,
  Gift,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ReferralInviteRecord, UserAccount, UserStats } from '../types';
import {
  buildInviteShareUrl,
  getFreeSlotSummary,
  getOrCreateReferralCode,
  isValidReferralCodeFormat,
  LAUNCH_REFERRAL_EVENT_PERIOD,
  LAUNCH_REFERRAL_MAX_INVITES,
  normalizeReferralCode,
} from '../utils/referralEvent';
import { getAppFeatureFlags, SOON_OPEN_CONTENT } from '../utils/launchPolicy';

interface InviteEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  userStats: UserStats;
  userAccount?: UserAccount;
  collectedCount: number;
  onUpdateStats: (patch: Partial<UserStats>) => void;
  onShowToast: (msg: string) => void;
}

const SAMPLE_FRIEND_NAMES = ['솔방울탐험가', '한강물총새', '숲속도토리', '민들레기록가', '새벽이슬', '푸른잠자리'];

export const InviteEventModal: React.FC<InviteEventModalProps> = ({
  isOpen,
  onClose,
  userStats,
  userAccount,
  collectedCount,
  onUpdateStats,
  onShowToast,
}) => {
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isOpen) return null;

  const { friendInviteActive } = getAppFeatureFlags(userAccount);

  if (!friendInviteActive) {
    const content = SOON_OPEN_CONTENT.friend_invite;
    return (
      <AnimatePresence>
        <div
          className="fixed inset-0 z-[95] bg-black/50 backdrop-blur-xs flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 select-none"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 310 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] sm:rounded-[28px] max-w-sm w-full px-6 pt-3 pb-7 shadow-2xl border border-[#e6e9e5] space-y-5 text-center relative"
          >
            <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto mb-1 sm:hidden" />
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3.5 right-3.5 w-11 h-11 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] flex items-center justify-center cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f4fbdd] border border-[#c4eb43] text-[#6d8911] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{content.badgeLabel}</span>
            </div>

            <div className="space-y-2">
              <h3 className="text-[19px] font-bold text-[#202320] tracking-tight">
                {content.title}
              </h3>
              <p className="text-[13px] text-[#555c54] leading-relaxed break-keep">
                {content.description}
              </p>
              <p className="text-[12px] text-[#8c948a] leading-relaxed break-keep">
                {content.subNote}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full h-13 bg-black hover:bg-[#202320] text-white text-[15px] font-bold rounded-2xl transition-colors cursor-pointer"
            >
              확인
            </button>
          </motion.div>
        </div>
      </AnimatePresence>
    );
  }

  const myCode = getOrCreateReferralCode(userStats, userAccount);
  const shareUrl = buildInviteShareUrl(myCode);
  const summary = getFreeSlotSummary(userStats, collectedCount);
  const invites = userStats.referralInvites || [];

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(myCode);
    } catch {}
    setCopiedCode(true);
    onShowToast(`초대 코드(${myCode})를 복사했어요.`);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleShareInvite = async () => {
    const text = `[Moalog] 자연 도감 같이 채워요! 초대 코드 ${myCode}로 가입 후 첫 생물 1종을 기록하면 나도 친구도 무료 도감 +1칸을 드려요.`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Moalog 친구 초대 이벤트',
          text,
          url: shareUrl,
        });
        if (!userStats.referralCode) {
          onUpdateStats({ referralCode: myCode });
        }
        return;
      } catch {
        // User cancelled or share unsupported; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${shareUrl}`);
    } catch {}
    if (!userStats.referralCode) {
      onUpdateStats({ referralCode: myCode });
    }
    onShowToast('초대 링크와 코드를 복사했어요.');
  };

  const handleApplyFriendCode = () => {
    const normalized = normalizeReferralCode(friendCodeInput);
    if (!normalized || !isValidReferralCodeFormat(normalized)) {
      setCodeError('올바른 초대 코드를 입력해 주세요 (예: MOA-AB12)');
      return;
    }
    if (normalized === myCode) {
      setCodeError('내 초대 코드는 입력할 수 없어요');
      return;
    }
    setCodeError('');

    // 이미 1종 이상 기록한 유저가 초대 코드를 입력하면 즉시 +1칸 지급, 0종이면 첫 기록 완료 시 지급
    const hasFirstRecord = summary.usedSlots > 0;
    if (hasFirstRecord) {
      onUpdateStats({
        referralCode: myCode,
        referredByCode: normalized,
        inviteeBonusPending: false,
        inviteeBonusClaimed: true,
        freeScans: !userStats.isProUser
          ? Math.max(0, summary.totalFreeSlots + 1 - summary.usedSlots)
          : userStats.freeScans,
      });
      onShowToast('초대 코드 적용 완료! 무료 도감 +1칸이 바로 추가되었어요.');
    } else {
      onUpdateStats({
        referralCode: myCode,
        referredByCode: normalized,
        inviteeBonusPending: true,
        inviteeBonusClaimed: false,
      });
      onShowToast('초대 코드가 등록되었어요! 첫 생물 1종을 기록하면 +1칸이 열려요.');
    }
    setFriendCodeInput('');
  };

  const handleSimulateFriendJoinAndRecord = () => {
    if (summary.completedInvitesCount >= LAUNCH_REFERRAL_MAX_INVITES) {
      onShowToast(`출시 이벤트 초대 보너스(${LAUNCH_REFERRAL_MAX_INVITES}명)를 모두 받았어요.`);
      return;
    }

    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const pendingJoinedIdx = invites.findIndex((i) => i.status === 'joined');

    if (pendingJoinedIdx >= 0) {
      const target = invites[pendingJoinedIdx];
      const nextInvites: ReferralInviteRecord[] = invites.map((inv, idx) =>
        idx === pendingJoinedIdx
          ? { ...inv, status: 'completed', completedAt: today }
          : inv
      );
      onUpdateStats({
        referralCode: myCode,
        referralInvites: nextInvites,
        freeScans: !userStats.isProUser
          ? Math.max(0, summary.totalFreeSlots + 1 - summary.usedSlots)
          : userStats.freeScans,
      });
      onShowToast(`${target.friendName}님이 첫 생물을 기록해 무료 도감 +1칸을 받았어요!`);
      return;
    }

    const friendName = SAMPLE_FRIEND_NAMES[invites.length % SAMPLE_FRIEND_NAMES.length];
    const newRecord: ReferralInviteRecord = {
      id: `inv-${Date.now()}`,
      friendName,
      status: 'completed',
      invitedAt: today,
      completedAt: today,
    };
    const nextInvites = [newRecord, ...invites];
    onUpdateStats({
      referralCode: myCode,
      referralInvites: nextInvites,
      freeScans: !userStats.isProUser
        ? Math.max(0, summary.totalFreeSlots + 1 - summary.usedSlots)
        : userStats.freeScans,
    });
    onShowToast(`${friendName}님이 설치 후 첫 기록을 마쳐 양쪽 모두 +1칸이 추가되었어요!`);
  };

  const handleCompletePendingInvite = (inviteId: string) => {
    if (summary.completedInvitesCount >= LAUNCH_REFERRAL_MAX_INVITES) {
      onShowToast(`최대 ${LAUNCH_REFERRAL_MAX_INVITES}명 보상을 모두 받았어요.`);
      return;
    }
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    const target = invites.find((i) => i.id === inviteId);
    const nextInvites: ReferralInviteRecord[] = invites.map((inv) =>
      inv.id === inviteId ? { ...inv, status: 'completed', completedAt: today } : inv
    );
    onUpdateStats({
      referralCode: myCode,
      referralInvites: nextInvites,
      freeScans: !userStats.isProUser
        ? Math.max(0, summary.totalFreeSlots + 1 - summary.usedSlots)
        : userStats.freeScans,
    });
    onShowToast(`${target?.friendName || '친구'}님 첫 기록 완료! 무료 도감 +1칸이 열렸어요.`);
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[95] bg-black/50 backdrop-blur-xs flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 select-none"
        onClick={onClose}
      >
        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 310 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-[#fbfbfb] rounded-t-[28px] sm:rounded-[28px] max-w-md w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col shadow-2xl overflow-hidden border border-[#e6e9e5]"
        >
          {/* Drag Handle */}
          <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto mt-3 mb-1 sm:hidden shrink-0" />

          {/* Header */}
          <div className="px-4 pt-3 pb-2.5 flex items-center justify-between border-b border-[#e6e9e5] bg-white shrink-0">
            <div className="min-w-0">
              <h3 className="text-[17px] font-bold text-[#202320] tracking-tight">
                친구 초대 이벤트
              </h3>
              <p className="text-[12px] text-[#6d8911] font-semibold mt-0.5">
                {LAUNCH_REFERRAL_EVENT_PERIOD} · 나도 +1칸, 친구도 +1칸
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] flex items-center justify-center cursor-pointer shrink-0"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scrollbar-none">
            {/* 1. Slot & Reward Progress Summary */}
            <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#8c948a] whitespace-nowrap">현재 내 무료 도감</p>
                  <p className="text-[22px] font-bold text-[#202320] tabular-nums mt-0.5 whitespace-nowrap">
                    {summary.usedSlots} / {summary.totalFreeSlots}칸
                  </p>
                  <p className="text-[12px] text-[#626961] mt-0.5 tabular-nums break-keep">
                    기본 {summary.baseSlots}칸
                    {summary.totalBonusSlots > 0 ? ` + 이벤트 보너스 ${summary.totalBonusSlots}칸` : ''}
                    {' · '}
                    {summary.remainingSlots}칸 남음
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[12px] font-semibold text-[#8c948a] whitespace-nowrap">초대 보상</p>
                  <p className="text-[18px] font-bold text-[#6d8911] tabular-nums mt-0.5 whitespace-nowrap">
                    {summary.completedInvitesCount} / {summary.maxInvites}명
                  </p>
                </div>
              </div>

              {/* 5-invite cap bars */}
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: LAUNCH_REFERRAL_MAX_INVITES }).map((_, idx) => {
                  const filled = idx < summary.completedInvitesCount;
                  return (
                    <div key={idx} className="space-y-1 text-center">
                      <div
                        className={`h-2 rounded-full transition-colors ${
                          filled ? 'bg-[#c4eb43]' : 'bg-[#f4f5f4]'
                        }`}
                      />
                      <span
                        className={`text-[11px] font-semibold tabular-nums block ${
                          filled ? 'text-[#202320]' : 'text-[#a5aca4]'
                        }`}
                      >
                        +1칸
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className="text-[12px] text-[#8c948a] pt-1 border-t border-[#f4f5f4] leading-relaxed">
                최대 {LAUNCH_REFERRAL_MAX_INVITES}명(+5칸, 총 15칸) · 받은 칸은 평생 유지
              </p>
            </div>

            {/* 2. How it works */}
            <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-2.5">
              <p className="text-[13px] font-bold text-[#202320]">이렇게 보상받아요</p>
              <div className="space-y-2 text-[13px] text-[#555c54]">
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#f4fbdd] text-[#6d8911] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    1
                  </span>
                  <p className="leading-snug">
                    초대 링크나 코드를 친구에게 공유하세요.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#f4fbdd] text-[#6d8911] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    2
                  </span>
                  <p className="leading-snug">
                    친구가 가입 후 <strong className="text-[#202320]">첫 생물 1종 기록</strong> 시 나도 친구도 +1칸 즉시 지급!
                  </p>
                </div>
              </div>
            </div>

            {/* 3. My Invite Code & Share CTA */}
            <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12px] text-[#8c948a] font-medium">내 초대 코드</p>
                  <p className="text-[20px] font-bold text-[#202320] tracking-wider font-mono tabular-nums mt-0.5">
                    {myCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="h-11 px-4 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copiedCode ? <Check className="w-4 h-4 text-[#6d8911]" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? '복사됨' : '코드 복사'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleShareInvite}
                className="w-full h-12 rounded-xl bg-black hover:bg-[#202320] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Share2 className="w-4 h-4 text-[#c4eb43]" />
                <span>초대 링크 공유하기</span>
              </button>

              {summary.canEarnMoreInvites && (
                <button
                  type="button"
                  onClick={handleSimulateFriendJoinAndRecord}
                  className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#202320] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-[#6d8911] shrink-0" />
                  <span>친구 설치·첫 기록 완료 체험 (+1칸)</span>
                </button>
              )}
            </div>

            {/* 4. Invitee Code Input / Status */}
            <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#6d8911] shrink-0" />
                <p className="text-[13px] font-bold text-[#202320]">친구에게 초대받으셨나요?</p>
              </div>

              {userStats.inviteeBonusClaimed ? (
                <p className="text-[13px] text-[#6d8911] font-semibold">
                  초대 코드({userStats.referredByCode}) 적용 완료 · 보너스 +1칸을 받았어요.
                </p>
              ) : summary.inviteeBonusPending ? (
                <p className="text-[13px] text-[#626961] leading-relaxed">
                  코드(<strong className="text-[#202320] font-mono">{userStats.referredByCode}</strong>) 등록됨 · 첫 생물 1종 기록 시 +1칸 오픈!
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={friendCodeInput}
                      onChange={(e) => {
                        setFriendCodeInput(e.target.value.toUpperCase());
                        if (codeError) setCodeError('');
                      }}
                      placeholder="초대 코드 입력 (예: MOA-AB12)"
                      className="flex-1 h-11 px-3.5 rounded-xl bg-[#fbfbfb] border border-[#e6e9e5] focus:border-black focus:outline-none text-[13px] font-mono text-[#202320] placeholder:text-[#a5aca4]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyFriendCode}
                      className="h-11 px-4 rounded-xl bg-black hover:bg-[#202320] text-white text-[13px] font-bold cursor-pointer shrink-0"
                    >
                      적용
                    </button>
                  </div>
                  {codeError && (
                    <p className="text-[12px] text-[#ff5100] font-medium">{codeError}</p>
                  )}
                </div>
              )}
            </div>

            {/* 5. Invited Friends List */}
            {invites.length > 0 && (
              <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-bold text-[#202320]">초대한 친구 내역</p>
                  <span className="text-[12px] text-[#8c948a] tabular-nums">{invites.length}명</span>
                </div>
                <div className="divide-y divide-[#f4f5f4]">
                  {invites.map((inv) => (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#f4f5f4] flex items-center justify-center text-[#555c54] shrink-0">
                          <UserPlus className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#202320] truncate">
                            {inv.friendName}
                          </p>
                          <p className="text-[11px] text-[#8c948a] tabular-nums">
                            {inv.status === 'completed'
                              ? `${inv.completedAt || inv.invitedAt} · 첫 기록 완료 · +1칸 지급`
                              : `${inv.invitedAt} · 가입 완료 · 첫 기록 대기`}
                          </p>
                        </div>
                      </div>
                      {inv.status === 'joined' && summary.canEarnMoreInvites ? (
                        <button
                          type="button"
                          onClick={() => handleCompletePendingInvite(inv.id)}
                          className="h-9 px-3 rounded-lg bg-[#f4fbdd] text-[#6d8911] text-[12px] font-bold cursor-pointer shrink-0"
                        >
                          첫 기록 완료
                        </button>
                      ) : (
                        <span className="text-[12px] font-bold text-[#6d8911] tabular-nums shrink-0">
                          +1칸
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

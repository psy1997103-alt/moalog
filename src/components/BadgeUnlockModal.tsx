import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Share2, Sparkles, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { EvaluatedBadge } from '../data/badges';
import { sounds } from '../utils/cutoutHelper';

interface BadgeUnlockModalProps {
  badge: EvaluatedBadge | null;
  queueCount?: number;
  currentIndex?: number;
  unlockedTotal?: number;
  totalPolicyBadges?: number;
  showShare?: boolean;
  onClose: () => void;
  onOpenBadgeCollection?: () => void;
  onShowToast?: (msg: string) => void;
}

function getTierMeta(tier: EvaluatedBadge['tier']) {
  switch (tier) {
    case 'legend':
      return {
        label: '마스터 뱃지',
        crestBg: 'from-[#ede9fe] via-[#ddd6fe] to-[#c4b5fd]',
        crestBorder: 'border-[#7c3aed]',
        glowBg: 'bg-[#7c3aed]/15',
        accentText: 'text-[#6d28d9]',
      };
    case 'gold':
      return {
        label: '금 뱃지',
        crestBg: 'from-[#fef3c7] via-[#fde68a] to-[#fcd34d]',
        crestBorder: 'border-[#d97706]',
        glowBg: 'bg-[#f59e0b]/20',
        accentText: 'text-[#b45309]',
      };
    case 'silver':
      return {
        label: '은 뱃지',
        crestBg: 'from-[#f8fafc] via-[#e2e8f0] to-[#cbd5e1]',
        crestBorder: 'border-[#64748b]',
        glowBg: 'bg-[#94a3b8]/20',
        accentText: 'text-[#475569]',
      };
    default:
      return {
        label: '동 뱃지',
        crestBg: 'from-[#f4fbdd] via-[#e6f7a8] to-[#c4eb43]',
        crestBorder: 'border-[#6d8911]',
        glowBg: 'bg-[#c4eb43]/30',
        accentText: 'text-[#4e660c]',
      };
  }
}

export const BadgeUnlockModal: React.FC<BadgeUnlockModalProps> = ({
  badge,
  queueCount = 1,
  currentIndex = 1,
  unlockedTotal,
  totalPolicyBadges,
  showShare = true,
  onClose,
  onOpenBadgeCollection,
  onShowToast,
}) => {
  useEffect(() => {
    if (!badge) return;
    sounds.playChime();
    try {
      confetti({
        particleCount: badge.tier === 'legend' || badge.tier === 'gold' ? 75 : 48,
        spread: 72,
        origin: { y: 0.52 },
      });
    } catch {}
  }, [badge?.id]);

  if (!badge) return null;

  const tier = getTierMeta(badge.tier);

  const handleShare = async () => {
    const text = `[Moalog] '${badge.title}' 뱃지를 획득했어요! (+${badge.xpReward} XP)`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: badge.title, text });
        onShowToast?.('뱃지 카드를 공유했어요.');
        return;
      } catch {}
    }
    try {
      await navigator.clipboard?.writeText(text);
      onShowToast?.('뱃지 획득 문구를 복사했어요.');
    } catch {
      onShowToast?.('공유 준비가 완료되었어요.');
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[140] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 select-none"
        onClick={onClose}
      >
        <motion.div
          key={badge.id}
          initial={{ y: 40, scale: 0.94, opacity: 0 }}
          animate={{ y: 0, scale: 1, opacity: 1 }}
          exit={{ y: 40, scale: 0.94, opacity: 0 }}
          transition={{ type: 'spring', damping: 24, stiffness: 320 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[360px] bg-white rounded-t-[28px] sm:rounded-[28px] px-6 pt-3.5 pb-6 text-center shadow-2xl border border-[#e6e9e5] space-y-5 overflow-hidden"
        >
          {/* Mobile Drag Handle */}
          <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto sm:hidden" />

          {/* Top Bar: Queue counter / Close */}
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6d8911] tabular-nums">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>
                NEW BADGE{queueCount > 1 ? ` · ${currentIndex}/${queueCount}` : ''}
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 -mr-1.5 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Animated Crest Stage */}
          <div className="relative py-2 flex items-center justify-center">
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1.15, opacity: 1 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className={`absolute w-32 h-32 rounded-full blur-xl ${tier.glowBg}`}
              aria-hidden="true"
            />
            <motion.div
              initial={{ scale: 0.55, rotate: -10, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', damping: 16, stiffness: 260, delay: 0.05 }}
              className={`relative w-24 h-24 rounded-[26px] rounded-b-[40px] bg-gradient-to-b ${tier.crestBg} border-[3px] ${tier.crestBorder} shadow-lg flex items-center justify-center text-5xl`}
            >
              <span>{badge.icon}</span>
            </motion.div>
          </div>

          {/* Kicker + Title + Description */}
          <div className="space-y-2">
            <p className={`text-[12px] font-bold tabular-nums ${tier.accentText}`}>
              {tier.label} · {badge.category} · +{badge.xpReward} XP
            </p>
            <h3 className="text-[22px] font-bold text-[#202320] tracking-tight break-keep">
              {badge.title}
            </h3>
            <p className="text-[13px] text-[#626961] font-medium break-keep">
              {badge.desc}
            </p>
          </div>

          {/* Collection Progress Strip */}
          {typeof unlockedTotal === 'number' && typeof totalPolicyBadges === 'number' && (
            <div className="bg-[#f4f5f4] rounded-2xl px-4 py-3 flex items-center justify-between text-[12px] tabular-nums">
              <span className="font-semibold text-[#626961]">보유 탐사 뱃지</span>
              <span className="font-bold text-[#202320]">
                {unlockedTotal} / {totalPolicyBadges}개 달성
              </span>
            </div>
          )}

          {/* Bottom Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full h-13 rounded-2xl bg-black hover:bg-[#202320] text-white text-[15px] font-bold transition-colors cursor-pointer"
            >
              {queueCount > 1 && currentIndex < queueCount ? '다음 뱃지 보기' : '멋져요!'}
            </button>

            <div className="flex items-center gap-2">
              {onOpenBadgeCollection && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBadgeCollection();
                  }}
                  className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  내 뱃지함 보기
                </button>
              )}
              {showShare && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#202320] text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#6d8911] shrink-0" />
                  <span>자랑하기</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  RotateCcw,
  Gift,
  Play,
  Pause,
  GraduationCap,
  Infinity as InfinityIcon,
  Layers,
  LockOpen,
  Crown,
  FolderHeart,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { Specimen, UserStats, UserAccount } from '../types';
import { getFreeSlotSummary } from '../utils/referralEvent';
import { getAppFeatureFlags } from '../utils/launchPolicy';
import { HexGradeBadge } from './detail/ScoreRubricModal';

export type ProUpsellContext =
  | 'general'
  | 'slot_limit'
  | 'live_photo'
  | 'capture_album'
  | 'chatbot_limit';

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  userStats: UserStats;
  userAccount?: UserAccount;
  collectedCount?: number;
  collectedSpecimens?: Specimen[];
  pendingSpecimen?: Specimen | null;
  initialContext?: ProUpsellContext;
  onOpenInviteEvent?: () => void;
  onSubscribe: (planType: 'monthly' | 'yearly' | 'lifetime' | 'free') => void;
  onShowToast: (msg: string) => void;
}

type PillarId = 'slot' | 'live' | 'album' | 'chat';

const PILLAR_TABS: Array<{ id: PillarId; label: string }> = [
  { id: 'slot', label: '무제한 도감' },
  { id: 'live', label: 'Live 3초' },
  { id: 'album', label: '촬영 앨범' },
  { id: 'chat', label: '척척박사' },
];

const PRO_BENEFITS = [
  '도감 칸 무제한 확장',
  'Live 3초 모션·영상 편집',
  '등록 전 촬영 앨범 (30일)',
  '관찰 사진 원본 고화질 소장',
  'AI 척척박사 무제한 질문',
  '1:1 대표이미지 자유 지정',
];

function contextToPillar(ctx: ProUpsellContext): PillarId {
  if (ctx === 'live_photo') return 'live';
  if (ctx === 'capture_album') return 'album';
  if (ctx === 'chatbot_limit') return 'chat';
  return 'slot';
}

export const SubscriptionModal = ({
  isOpen,
  onClose,
  userStats,
  userAccount,
  collectedCount,
  collectedSpecimens = [],
  pendingSpecimen,
  initialContext = 'general',
  onOpenInviteEvent,
  onSubscribe,
  onShowToast,
}: SubscriptionModalProps) => {
  const isSubscribed = Boolean(userStats.isProUser);
  const [currentStep, setCurrentStep] = useState<'compare' | 'select' | 'success' | 'manage'>(() =>
    isSubscribed ? 'manage' : 'select'
  );

  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'monthly' | 'lifetime'>('yearly');
  const [activePillar, setActivePillar] = useState<PillarId>(() =>
    contextToPillar(initialContext)
  );
  const [isLivePreviewPlaying, setIsLivePreviewPlaying] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCurrentStep(isSubscribed ? 'manage' : 'select');
      setActivePillar(contextToPillar(initialContext));
      setIsLivePreviewPlaying(true);
      setIsCancelModalOpen(false);
      setIsProcessing(false);
    }
  }, [isOpen, isSubscribed, initialContext]);

  if (!isOpen) return null;

  const { under14: isUnder14, friendInviteActive } = getAppFeatureFlags(userAccount);
  const slotSummary = getFreeSlotSummary(
    userStats,
    typeof collectedCount === 'number'
      ? Math.max(0, collectedCount)
      : Math.max(0, 10 - (userStats.freeScans ?? 10))
  );
  const collectedFreeCount = slotSummary.usedSlots;

  const previewCards = (() => {
    const base = [...collectedSpecimens.filter((s) => s.isCollected && !s.isPending)];
    if (pendingSpecimen && !base.some((b) => b.id === pendingSpecimen.id)) {
      base.unshift(pendingSpecimen);
    }
    return base.slice(0, 3);
  })();

  const heroSpecimen = pendingSpecimen || previewCards[0] || null;
  const heroPhotoUrl =
    heroSpecimen?.observations?.[0]?.photoUrl || heroSpecimen?.stickerImage || '';

  const headlineContent = (() => {
    if (initialContext === 'live_photo') {
      return {
        kicker: 'PRO 전용 · Live 3초 모션 & 영상 편집',
        line1: '움직이는 생명의 순간,',
        highlight: '3초 Live',
        line2: '로 남겨요',
        sub: '3초 모션·동영상 촬영 후 구간 자르기와 1:1 대표이미지 지정까지 자유롭게',
      };
    }
    if (initialContext === 'capture_album') {
      return {
        kicker: 'PRO 전용 · 등록 전 촬영 앨범',
        line1: '찍어둔 생물 사진,',
        highlight: '30일간 앨범',
        line2: '에 모아두세요',
        sub: '여러 장을 한꺼번에 담고, 여유 있을 때 천천히 식별해 도감에 등록해요',
      };
    }
    if (initialContext === 'chatbot_limit') {
      return {
        kicker: '이용권 전용 척척박사',
        line1: '궁금한 자연의 비밀,',
        highlight: '횟수 제한 없이',
        line2: '물어보세요',
        sub: '동정 포인트와 생태 이야기를 언제든 마음껏 질문할 수 있어요',
      };
    }
    if (initialContext === 'slot_limit') {
      return {
        kicker: `${slotSummary.totalFreeSlots}칸 달성 · 무제한 열기`,
        line1: pendingSpecimen ? `${pendingSpecimen.koreanName}부터` : `${slotSummary.totalFreeSlots}칸을 넘어,`,
        highlight: '끝까지',
        line2: '모아 보세요',
        sub: `무료 ${collectedFreeCount}/${slotSummary.totalFreeSlots}칸 사용 중 · 제한 없이 도감을 이어가요`,
      };
    }
    return {
      kicker: 'MOALOG PRO PASS',
      line1: `${slotSummary.totalFreeSlots}칸을 넘어,`,
      highlight: '끝까지',
      line2: '모아 보세요',
      sub: `무료 ${collectedFreeCount}/${slotSummary.totalFreeSlots}칸 · Live 3초, 촬영 앨범, 척척박사를 자유롭게`,
    };
  })();

  const ctaLabel = (() => {
    if (isProcessing) return '처리 중...';
    if (selectedPlan === 'lifetime') return '영구 이용권 시작하기 · 58,000원';
    if (selectedPlan === 'monthly') return '월 구독 시작하기 · 월 3,300원';
    return '연간 구독 시작하기 · 월 2,417원';
  })();

  const handleCheckout = () => {
    setIsProcessing(true);

    setTimeout(() => {
      setIsProcessing(false);
      setCurrentStep('success');
      onSubscribe(selectedPlan);

      confetti({
        particleCount: 80,
        spread: 90,
        origin: { y: 0.6 },
      });

      onShowToast(
        selectedPlan === 'yearly'
          ? '연간 정기 구독(29,000원)이 활성화되었어요!'
          : selectedPlan === 'lifetime'
          ? '영구 이용권(58,000원)이 적용되었어요!'
          : '월간 정기 구독(3,300원)이 활성화되었어요!'
      );
    }, 600);
  };

  return (
    <div
      id="subscription-paywall-modal"
      className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-xs flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 select-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-[#f8f9f7] rounded-t-[28px] sm:rounded-[28px] max-w-md w-full max-h-[93vh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden relative border border-[#e4e7e2]"
      >
        {/* Mobile sheet handle */}
        <div className="w-9 h-1 rounded-full bg-[#cfd5cc] mx-auto mt-3 mb-1 sm:hidden shrink-0" />

        {/* ==============================================================
            이용권 관리 (ACTIVE PRO MEMBER — Obsidian Collector Pass)
            ============================================================== */}
        {currentStep === 'manage' && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            <div className="px-4 pt-3 pb-2.5 flex items-center justify-between shrink-0 border-b border-[#e4e7e2]/80 bg-white">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-[#f2f4f0] hover:bg-[#e4e7e2] text-[#181a18] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h3 className="text-[16px] font-bold text-[#181a18]">이용권 관리</h3>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-[#f2f4f0] hover:bg-[#e4e7e2] text-[#181a18] flex items-center justify-center cursor-pointer transition-colors"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-4 space-y-4 flex-1 overflow-y-auto scrollbar-none">
              {/* Collector Pass Membership Card */}
              <div
                className={`rounded-[24px] p-5 relative overflow-hidden space-y-4 ${
                  isSubscribed
                    ? 'bg-[#181a18] text-white shadow-[0_12px_30px_rgba(24,26,24,0.18)]'
                    : 'bg-white text-[#181a18] border border-[#e4e7e2]'
                }`}
              >
                {isSubscribed && (
                  <div className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-[#c4eb43]/15 blur-2xl" />
                )}

                <div className="relative flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide whitespace-nowrap ${
                      isSubscribed ? 'text-[#c4eb43]' : 'text-[#535952]'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span translate="no" className="notranslate">
                      {isSubscribed ? 'MOALOG PRO PASS' : 'FREE TIER'}
                    </span>
                  </span>
                  <span
                    className={`text-[12px] tabular-nums font-medium ${
                      isSubscribed ? 'text-white/70' : 'text-[#535952]'
                    }`}
                  >
                    {isSubscribed
                      ? userStats.planType === 'lifetime'
                        ? '평생 무제한 이용'
                        : userStats.planType === 'monthly'
                        ? '다음 결제일 2026.11.27'
                        : '다음 결제일 2027.10.25'
                      : '기본 도감 이용'}
                  </span>
                </div>

                <div className="relative">
                  <h4 className="text-[22px] font-bold tracking-tight">
                    {isSubscribed
                      ? userStats.planType === 'lifetime'
                        ? '영구 이용권 (평생 소장)'
                        : userStats.planType === 'monthly'
                        ? '월간 구독'
                        : '연간 구독'
                      : '무료 도감 이용 중'}
                  </h4>
                  <p
                    className={`text-[13px] mt-1 tabular-nums ${
                      isSubscribed ? 'text-white/75' : 'text-[#535952]'
                    }`}
                  >
                    {isSubscribed
                      ? userStats.planType === 'lifetime'
                        ? '58,000원 · 1회 결제로 평생 무제한'
                        : userStats.planType === 'monthly'
                        ? '3,300원 / 월 · 자동 갱신'
                        : '29,000원 / 년 (월 2,417원꼴)'
                      : `기본 기능 이용 가능 (${slotSummary.totalFreeSlots}칸 제한)`}
                  </p>
                </div>

                <div
                  className={`relative pt-3.5 border-t flex items-center justify-between text-[13px] ${
                    isSubscribed ? 'border-white/12' : 'border-[#e4e7e2]'
                  }`}
                >
                  <span className={isSubscribed ? 'text-white/70' : 'text-[#535952]'}>
                    내 도감 용량
                  </span>
                  <span
                    className={`font-bold tabular-nums flex items-center gap-1.5 ${
                      isSubscribed ? 'text-[#c4eb43]' : 'text-[#526b07]'
                    }`}
                  >
                    {isSubscribed ? (
                      <>
                        <InfinityIcon className="w-4 h-4" />
                        <span>무제한 활성화됨</span>
                      </>
                    ) : (
                      `${slotSummary.usedSlots} / ${slotSummary.totalFreeSlots}칸`
                    )}
                  </span>
                </div>
              </div>

              {/* Included Benefits */}
              <div className="bg-white rounded-[20px] p-4 border border-[#e4e7e2] divide-y divide-[#f2f4f0]">
                <div className="pb-2.5">
                  <h4 className="text-[13px] font-bold text-[#535952]">적용 중인 혜택</h4>
                </div>
                {[
                  '도감 칸 무제한 확장',
                  '원본 사진 및 Live 3초 모션·영상 편집',
                  '등록 전 촬영 앨범 30일 보관',
                  'AI 척척박사 횟수 제한 없이 이용',
                  '모은 도감 기록 평생 안전 유지',
                ].map((benefit) => (
                  <div key={benefit} className="py-2.5 flex items-center gap-2.5 text-[13.5px]">
                    <span className="w-5 h-5 rounded-full bg-[#f4fbdd] text-[#526b07] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                    <span className="font-semibold text-[#181a18]">{benefit}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                {userStats.planType !== 'lifetime' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan('lifetime');
                      setCurrentStep('select');
                    }}
                    className="w-full p-4 rounded-[18px] bg-white border border-[#e4e7e2] flex items-center justify-between text-left hover:bg-[#f2f4f0] transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="text-[14px] font-bold text-[#181a18] block">
                        영구 이용권으로 바꾸기
                      </span>
                      <span className="text-[12px] text-[#7f877d] mt-0.5 block tabular-nums">
                        58,000원 · 한 번 결제로 평생 이용
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#7f877d] shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onShowToast('구매 내역을 확인하고 복원했습니다.')}
                  className="w-full p-4 rounded-[18px] bg-white border border-[#e4e7e2] text-left text-[13.5px] font-bold text-[#181a18] hover:bg-[#f2f4f0] transition-colors cursor-pointer flex items-center justify-between"
                >
                  <span>구매 복원</span>
                  <RotateCcw className="w-4 h-4 text-[#7f877d]" />
                </button>

                {userStats.planType !== 'lifetime' && (
                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(true)}
                    className="w-full py-3 text-center text-[12px] text-[#7f877d] hover:text-[#ff5100] font-semibold transition-colors cursor-pointer"
                  >
                    구독 해지
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==============================================================
            PRO UPSELL PAYWALL (Clean Collector Pass Showcase)
            ============================================================== */}
        {(currentStep === 'select' || currentStep === 'compare') && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            {/* Top Bar */}
            <div className="px-4 pt-3 pb-2 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-white border border-[#e4e7e2] text-[#181a18] flex items-center justify-center cursor-pointer hover:bg-[#f2f4f0] transition-colors"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
              <span
                translate="no"
                className="notranslate text-[14px] font-bold tracking-tight text-[#181a18]"
              >
                MOALOG PRO
              </span>
              <span className="min-w-[44px] text-right text-[12px] font-bold text-[#526b07] tabular-nums whitespace-nowrap">
                {collectedFreeCount}/{slotSummary.totalFreeSlots}칸
              </span>
            </div>

            <div className="px-4 pt-1 pb-5 space-y-4 flex-1 overflow-y-auto scrollbar-none">
              {/* Editorial Headline directly on canvas (no nested box trap) */}
              <div className="space-y-1.5 pt-0.5">
                <p className="text-[11.5px] font-bold text-[#526b07] tracking-tight">
                  {headlineContent.kicker}
                </p>
                <h2 className="text-[25px] font-bold text-[#181a18] leading-[1.24] tracking-tight text-balance">
                  {headlineContent.line1}
                  <br />
                  <span className="inline-block px-1.5 py-0.5 rounded-lg bg-[#c4eb43] text-[#181a18] mr-0.5">
                    {headlineContent.highlight}
                  </span>
                  {headlineContent.line2}
                </h2>
                <p className="text-[13px] text-[#535952] leading-snug break-keep">
                  {headlineContent.sub}
                </p>
              </div>

              {/* Feature Tabs + Single Flat Preview Surface */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#eaede7]">
                  {PILLAR_TABS.map((tab) => {
                    const active = activePillar === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActivePillar(tab.id)}
                        className={`min-h-[36px] px-1 rounded-lg text-[11.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#181a18] shadow-[0_1px_4px_rgba(24,26,24,0.08)]'
                            : 'text-[#535952] hover:text-[#181a18]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-[20px] bg-white border border-[#e4e7e2] p-4 shadow-[0_2px_10px_rgba(24,26,24,0.03)] overflow-hidden">
                  <AnimatePresence mode="wait">
                    {activePillar === 'slot' && (
                      <motion.div
                        key="pillar-slot"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.16 }}
                        className="space-y-3"
                      >
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-[#7f877d]">
                            무료 기본 {slotSummary.totalFreeSlots}칸
                          </span>
                          <span className="text-[#526b07] font-bold flex items-center gap-1">
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>PRO · 제한 없이 무제한</span>
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-1">
                          <div className="flex items-center -space-x-2.5 shrink-0">
                            {(previewCards.length > 0 ? previewCards : [null, null])
                              .slice(0, 3)
                              .map((item, idx) => {
                                const thumb =
                                  item?.observations?.[0]?.photoUrl || item?.stickerImage || '';
                                return (
                                  <div
                                    key={item?.id || idx}
                                    style={{
                                      transform: `rotate(${idx === 0 ? -5 : idx === 1 ? 0 : 5}deg)`,
                                    }}
                                    className="w-12 h-14 rounded-xl bg-[#f4f6f2] border border-[#e4e7e2] shadow-2xs overflow-hidden flex items-center justify-center p-0.5"
                                  >
                                    {thumb ? (
                                      <img
                                        src={thumb}
                                        alt={item?.koreanName || '도감 카드'}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover rounded-[10px]"
                                      />
                                    ) : (
                                      <Layers className="w-4 h-4 text-[#526b07]" />
                                    )}
                                  </div>
                                );
                              })}
                          </div>

                          <div className="flex-1 min-w-0 bg-[#f6fce6] border border-[#c4eb43] rounded-xl px-3 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[10.5px] font-bold text-[#526b07] tabular-nums block">
                                NO.
                                {String(
                                  Math.max(slotSummary.totalFreeSlots + 1, collectedFreeCount + 1)
                                ).padStart(3, '0')}
                              </span>
                              <span className="text-[13px] font-bold text-[#181a18] truncate block">
                                {pendingSpecimen
                                  ? `${pendingSpecimen.koreanName} 바로 담기`
                                  : '새 생물 계속 수집'}
                              </span>
                            </div>
                            <HexGradeBadge grade="S" size={26} />
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activePillar === 'live' && (
                      <motion.div
                        key="pillar-live"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.16 }}
                        className="flex items-center gap-3.5"
                      >
                        <button
                          type="button"
                          onClick={() => setIsLivePreviewPlaying((p) => !p)}
                          className="relative w-20 h-20 rounded-2xl bg-[#f2f4f0] border border-[#e4e7e2] overflow-hidden shrink-0 cursor-pointer"
                          aria-label="Live 모션 미리보기 재생 전환"
                        >
                          {heroPhotoUrl ? (
                            <motion.img
                              src={heroPhotoUrl}
                              alt={heroSpecimen?.koreanName || 'Live 미리보기'}
                              referrerPolicy="no-referrer"
                              animate={
                                isLivePreviewPlaying ? { scale: [1, 1.09, 1.03, 1] } : { scale: 1 }
                              }
                              transition={
                                isLivePreviewPlaying
                                  ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                                  : { duration: 0.2 }
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#f4fbdd]">
                              <Play className="w-6 h-6 text-[#526b07]" />
                            </div>
                          )}
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-white/95 text-[#181a18] text-[9.5px] font-bold flex items-center gap-1 shadow-2xs">
                            <span>Live</span>
                            {isLivePreviewPlaying ? (
                              <Pause className="w-2.5 h-2.5 text-[#526b07]" />
                            ) : (
                              <Play className="w-2.5 h-2.5 fill-[#526b07] text-[#526b07]" />
                            )}
                          </span>
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="text-[11px] font-bold text-[#526b07] block">
                            3초 모션 저장 & 구간·대표이미지 편집
                          </span>
                          <p className="text-[14px] font-bold text-[#181a18] break-keep">
                            날갯짓·꽃잎 흔들림까지 3초로 생생하게
                          </p>
                          <p className="text-[12px] text-[#535952] leading-snug break-keep">
                            원하는 구간만 자르고 1:1 대표이미지를 직접 골라 도감에 저장해요.
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {activePillar === 'album' && (
                      <motion.div
                        key="pillar-album"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.16 }}
                        className="flex items-center gap-3.5"
                      >
                        <div className="w-16 h-16 rounded-2xl bg-[#f4fbdd] border border-[#c4eb43]/90 flex flex-col items-center justify-center shrink-0 relative">
                          <FolderHeart className="w-6 h-6 text-[#181a18]" />
                          <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#181a18] text-[#c4eb43] text-[9px] font-extrabold tabular-nums">
                            30일 보관
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                            <span className="text-[#7f877d]">무료 미제공</span>
                            <span className="text-[#526b07]">PRO 전용 · 등록 전 촬영 앨범</span>
                          </div>
                          <p className="text-[14px] font-bold text-[#181a18] break-keep">
                            여러 장을 미리 담고 천천히 등록해요
                          </p>
                          <p className="text-[12px] text-[#535952] leading-snug break-keep">
                            야외에서 찍은 사진이나 오프라인 미확인 컷을 30일간 모아둘 수 있어요.
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {activePillar === 'chat' && (
                      <motion.div
                        key="pillar-chat"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -5 }}
                        transition={{ duration: 0.16 }}
                        className="flex items-center gap-3.5"
                      >
                        <div className="w-12 h-12 rounded-2xl bg-[#f4fbdd] border border-[#c4eb43]/80 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-6 h-6 text-[#181a18]" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold">
                            <span className="text-[#7f877d]">무료 미제공</span>
                            <span className="text-[#526b07]">PRO · 무제한 질문</span>
                          </div>
                          <div className="h-2 rounded-full bg-[#edf0ea] overflow-hidden flex">
                            <div className="flex-1 bg-[#c4eb43]" />
                          </div>
                          <p className="text-[12.5px] text-[#181a18] font-semibold break-keep">
                            비슷한 종 구분·서식 습성을 횟수 제한 없이 물어보세요
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Concise 4-benefit matrix */}
              <div className="grid grid-cols-2 gap-x-3 gap-y-2 px-1 py-0.5">
                {PRO_BENEFITS.map((benefit) => (
                  <div key={benefit} className="flex items-center gap-2 text-[12px] text-[#535952]">
                    <Check className="w-3.5 h-3.5 text-[#526b07] stroke-[2.6] shrink-0" />
                    <span className="font-semibold truncate">{benefit}</span>
                  </div>
                ))}
              </div>

              {/* 3 Pricing Plan Cards */}
              <div className="space-y-2.5">
                {/* 1. Yearly (Recommended) */}
                <button
                  type="button"
                  onClick={() => setSelectedPlan('yearly')}
                  className={`w-full p-4 rounded-[18px] text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    selectedPlan === 'yearly'
                      ? 'bg-[#fcfff3] border-2 border-[#181a18] shadow-[0_4px_14px_rgba(24,26,24,0.06)]'
                      : 'bg-white border border-[#e4e7e2] hover:border-[#cfd5cc]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        selectedPlan === 'yearly'
                          ? 'bg-[#181a18] text-[#c4eb43]'
                          : 'border-2 border-[#cfd5cc] bg-white'
                      }`}
                    >
                      {selectedPlan === 'yearly' && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[15px] font-bold text-[#181a18] whitespace-nowrap">
                          연간 구독
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#c4eb43] text-[#181a18] text-[10.5px] font-bold whitespace-nowrap">
                          27% 할인 · 인기
                        </span>
                      </div>
                      <p className="text-[12px] text-[#535952] mt-0.5 tabular-nums">
                        월 2,417원꼴 · 모든 PRO 혜택
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[15px] font-bold text-[#181a18] whitespace-nowrap tabular-nums block">
                      29,000원 / 년
                    </span>
                    <span className="text-[11px] text-[#7f877d] line-through tabular-nums block">
                      39,600원
                    </span>
                  </div>
                </button>

                {/* 2. Lifetime */}
                <button
                  type="button"
                  onClick={() => setSelectedPlan('lifetime')}
                  className={`w-full p-4 rounded-[18px] text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    selectedPlan === 'lifetime'
                      ? 'bg-[#fcfff3] border-2 border-[#181a18] shadow-[0_4px_14px_rgba(24,26,24,0.06)]'
                      : 'bg-white border border-[#e4e7e2] hover:border-[#cfd5cc]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        selectedPlan === 'lifetime'
                          ? 'bg-[#181a18] text-[#c4eb43]'
                          : 'border-2 border-[#cfd5cc] bg-white'
                      }`}
                    >
                      {selectedPlan === 'lifetime' && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[15px] font-bold text-[#181a18] whitespace-nowrap">
                          영구 이용권
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#eef5d8] text-[#526b07] text-[10.5px] font-bold whitespace-nowrap">
                          평생 소장
                        </span>
                      </div>
                      <p className="text-[12px] text-[#7f877d] mt-0.5 break-keep">
                        한 번 결제로 추가 비용 없이 평생
                      </p>
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-[#181a18] whitespace-nowrap tabular-nums shrink-0">
                    58,000원
                  </span>
                </button>

                {/* 3. Monthly */}
                <button
                  type="button"
                  onClick={() => setSelectedPlan('monthly')}
                  className={`w-full p-4 rounded-[18px] text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                    selectedPlan === 'monthly'
                      ? 'bg-[#fcfff3] border-2 border-[#181a18] shadow-[0_4px_14px_rgba(24,26,24,0.06)]'
                      : 'bg-white border border-[#e4e7e2] hover:border-[#cfd5cc]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        selectedPlan === 'monthly'
                          ? 'bg-[#181a18] text-[#c4eb43]'
                          : 'border-2 border-[#cfd5cc] bg-white'
                      }`}
                    >
                      {selectedPlan === 'monthly' && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[15px] font-bold text-[#181a18] block whitespace-nowrap">
                        월 구독
                      </span>
                      <p className="text-[12px] text-[#7f877d] mt-0.5 break-keep">
                        부담 없이 시작 · 언제든 해지 가능
                      </p>
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-[#181a18] whitespace-nowrap tabular-nums shrink-0">
                    3,300원 / 월
                  </span>
                </button>
              </div>

              {/* Friend Invite Alternative */}
              {!isSubscribed && !isUnder14 && slotSummary.canEarnMoreInvites && onOpenInviteEvent && (
                <button
                  type="button"
                  onClick={onOpenInviteEvent}
                  className="w-full p-3.5 rounded-[18px] bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#c4eb43] text-[#526b07] flex items-center justify-center shrink-0">
                      <Gift className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-[13px] font-bold text-[#181a18] break-keep">
                          친구 초대하고 무료 +1칸 받기
                        </p>
                        {!friendInviteActive && (
                          <span className="text-[11px] font-bold text-[#526b07] whitespace-nowrap">
                            · 곧 열려요
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#535952] mt-0.5 tabular-nums break-keep">
                        {friendInviteActive
                          ? `나도 친구도 +1칸 · 남은 초대 ${slotSummary.remainingInvites}명`
                          : '2단계 업데이트에서 친구 초대 혜택이 열려요'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#526b07] shrink-0" />
                </button>
              )}
            </div>

            {/* Bottom Fixed White CTA + Trust Caption */}
            <div className="px-4 pt-3 pb-5 bg-white border-t border-[#e4e7e2] space-y-2.5 shrink-0">
              <button
                type="button"
                id="btn-sub-checkout"
                disabled={isProcessing}
                onClick={handleCheckout}
                className="w-full h-14 bg-[#181a18] hover:bg-black active:scale-[0.99] disabled:bg-[#e8eae6] disabled:text-[#a5aca4] text-white rounded-2xl text-[15px] font-bold transition-all cursor-pointer flex items-center justify-center shadow-sm"
              >
                {ctaLabel}
              </button>

              <p className="text-[11px] text-[#7f877d] leading-relaxed text-center">
                {isUnder14 ? '보호자 승인 후 결제돼요 · ' : ''}언제든 해지 가능 · 모은 도감은 해지 후에도 안전 보관 ·{' '}
                <button
                  type="button"
                  onClick={() => onShowToast('구매 내역을 확인했습니다.')}
                  className="underline hover:text-[#181a18] cursor-pointer"
                >
                  구매 복원
                </button>
              </p>
            </div>
          </div>
        )}

        {/* ==============================================================
            결제 완료 (PAYMENT COMPLETE)
            ============================================================== */}
        {currentStep === 'success' && (
          <div className="flex-1 flex flex-col justify-between p-5 text-center overflow-y-auto bg-white">
            <div className="pt-2 shrink-0" />

            <div className="my-auto py-4 space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-[#181a18] text-[#c4eb43] flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-1.5 px-2">
                <span className="inline-block text-[11.5px] font-bold text-[#526b07] tracking-wide">
                  {selectedPlan === 'lifetime'
                    ? '영구 이용권 적용 완료'
                    : selectedPlan === 'monthly'
                    ? '월간 구독 활성화'
                    : '연간 구독 활성화'}
                </span>
                <h3 className="text-[22px] font-bold text-[#181a18] tracking-tight">
                  무제한 도감이 열렸어요!
                </h3>
                <p className="text-[13px] text-[#535952] leading-relaxed">
                  원본 사진과 Live 3초 모션이 자동 저장되고, 등록 전 촬영 앨범과 척척박사도 바로 이용할 수 있어요.
                </p>
              </div>
            </div>

            <div className="pt-3 pb-2 shrink-0">
              <button
                type="button"
                id="btn-sub-done-close"
                onClick={onClose}
                className="w-full h-14 bg-[#181a18] hover:bg-black text-white rounded-2xl text-[15px] font-bold transition-colors cursor-pointer"
              >
                도감 보러 가기
              </button>
            </div>
          </div>
        )}

        {/* Cancel Confirmation Modal */}
        {isCancelModalOpen && (
          <div className="absolute inset-0 z-70 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-[24px] p-6 max-w-xs w-full text-center space-y-4 border border-[#e4e7e2] shadow-2xl">
              <h4 className="text-[16px] font-bold text-[#181a18]">구독을 해지하시겠어요?</h4>
              <p className="text-[13px] text-[#535952] leading-relaxed tabular-nums">
                무료({slotSummary.totalFreeSlots}칸)로 전환되며, 이미 모은 도감은 평생 안전하게 보관돼요.
              </p>
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsCancelModalOpen(false);
                    onSubscribe('free');
                    onClose();
                    onShowToast('구독이 해지되었습니다. 무료 플랜으로 전환되었습니다.');
                  }}
                  className="w-full h-12 bg-[#ff5100] text-white font-bold text-[14px] rounded-xl cursor-pointer"
                >
                  구독 해지하기
                </button>
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="w-full h-12 bg-[#f2f4f0] text-[#181a18] font-bold text-[14px] rounded-xl cursor-pointer"
                >
                  계속 이용하기
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};

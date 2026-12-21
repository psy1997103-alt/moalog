import React from 'react';
import { motion } from 'motion/react';
import { Check, Sparkles, X } from 'lucide-react';

interface AttendanceRetentionModalProps {
  isOpen: boolean;
  onClose: () => void;
  streakDays?: number;
  onOpenLens?: () => void;
}

export const AttendanceRetentionModal: React.FC<AttendanceRetentionModalProps> = ({
  isOpen,
  onClose,
  streakDays = 1,
}) => {
  if (!isOpen) return null;

  const safeStreak = Math.max(1, streakDays || 1);
  const cycleDay = ((safeStreak - 1) % 7) + 1;
  const isMilestone = safeStreak === 7 || safeStreak === 14 || safeStreak === 30;

  const days = Array.from({ length: 7 }, (_, idx) => {
    const dayNum = idx + 1;
    const isToday = dayNum === cycleDay;
    const isDone = dayNum <= cycleDay;
    return {
      dayNum,
      label: isToday ? '오늘' : `${dayNum}일`,
      isToday,
      isDone,
    };
  });

  return (
    <div
      id="attendance-retention-modal"
      className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-[28px] sm:rounded-[28px] max-w-sm w-full px-6 pt-3 pb-7 shadow-xl space-y-5 text-center relative border border-[#e6e9e5]"
      >
        <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto mb-1 sm:hidden" />

        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 w-11 h-11 rounded-full bg-[#f4f5f4] flex items-center justify-center text-[#626961] hover:text-[#202320] transition-colors cursor-pointer"
          aria-label="닫기"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Badge / Step indicator */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f4fbdd] text-[#202320] text-xs font-bold border border-[#c4eb43]">
          <Sparkles className="w-3.5 h-3.5 text-[#6d8911]" />
          <span>
            {isMilestone
              ? `연속 ${safeStreak}일 마일스톤 달성!`
              : `DAY ${safeStreak} · 연속 출석 기록`}
          </span>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <h3 className="text-[20px] font-bold text-[#202320] tracking-tight leading-snug">
            {isMilestone
              ? `연속 ${safeStreak}일 출석 완료!`
              : '오늘도 출석 도장을 찍었어요'}
          </h3>
          <p className="text-[13px] text-[#626961] leading-relaxed">
            매일 앱을 열면 자동 출석돼요 · 연속 7일·14일·30일 뱃지 도전
          </p>
        </div>

        {/* 7-Day Streak Tracker (starts from streak day 1, not fixed weekday) */}
        <div className="flex items-center justify-between px-3 py-3.5 bg-[#f4f5f4] rounded-2xl border border-[#e6e9e5]">
          {days.map((d) => (
            <div key={d.dayNum} className="flex flex-col items-center gap-1.5">
              <span
                className={`text-[11px] font-semibold tabular-nums ${
                  d.isToday ? 'text-[#6d8911] font-bold' : 'text-[#8c948a]'
                }`}
              >
                {d.label}
              </span>
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold tabular-nums transition-all ${
                  d.isDone
                    ? d.isToday
                      ? 'bg-[#c4eb43] text-[#202320] ring-2 ring-[#6d8911]/35'
                      : 'bg-[#c4eb43] text-[#202320]'
                    : 'bg-white border border-[#e6e9e5] text-[#8c948a]'
                }`}
              >
                {d.isDone ? <Check className="w-4 h-4 stroke-[2.75]" /> : d.dayNum}
              </div>
            </div>
          ))}
        </div>

        {/* Single Close CTA Button (§4: 촬영은 하단 카메라) */}
        <button
          type="button"
          onClick={onClose}
          className="w-full h-14 bg-black hover:bg-[#202320] text-white rounded-xl text-[15px] font-bold transition-all active:scale-[0.99] flex items-center justify-center cursor-pointer"
        >
          닫기
        </button>
      </motion.div>
    </div>
  );
};

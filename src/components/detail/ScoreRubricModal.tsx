import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { PhotoGrade } from '../../utils/artScore';

interface HexGradeBadgeProps {
  grade: PhotoGrade | '-';
  size?: 'sm' | 'md' | 'lg';
  uid?: string;
}

const GRADE_STYLE: Record<
  PhotoGrade | '-',
  { top: string; mid: string; bottom: string; border: string; textColor: string }
> = {
  S: {
    top: '#67e8f9',
    mid: '#38bdf8',
    bottom: '#0ea5e9',
    border: '#bae6fd',
    textColor: '#ffffff',
  },
  A: {
    top: '#fef08a',
    mid: '#facc15',
    bottom: '#ca8a04',
    border: '#fef9c3',
    textColor: '#422006',
  },
  B: {
    top: '#f8fafc',
    mid: '#e2e8f0',
    bottom: '#94a3b8',
    border: '#ffffff',
    textColor: '#334155',
  },
  C: {
    top: '#fed7aa',
    mid: '#e5a066',
    bottom: '#b45309',
    border: '#ffedd5',
    textColor: '#ffffff',
  },
  D: {
    top: '#4b5563',
    mid: '#26292e',
    bottom: '#111315',
    border: '#9ca3af',
    textColor: '#ffffff',
  },
  F: {
    top: '#cbd5e1',
    mid: '#94a3b8',
    bottom: '#64748b',
    border: '#e2e8f0',
    textColor: '#ffffff',
  },
  '-': {
    top: '#eef0ec',
    mid: '#e2e6e0',
    bottom: '#cfd5cd',
    border: '#ffffff',
    textColor: '#6d746b',
  },
};

export const HexGradeBadge: React.FC<HexGradeBadgeProps> = ({
  grade,
  size = 'md',
  uid = 'default',
}) => {
  const palette = GRADE_STYLE[grade] || GRADE_STYLE['-'];
  const gradId = `hex-grade-${grade}-${uid}`;
  const dim = size === 'lg' ? 'w-11 h-11 text-[16px]' : size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-9 h-9 text-[14px]';

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 select-none ${dim}`}>
      <svg viewBox="0 0 40 44" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.12)]">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.top} />
            <stop offset="50%" stopColor={palette.mid} />
            <stop offset="100%" stopColor={palette.bottom} />
          </linearGradient>
        </defs>
        <path
          d="M20 2.5 L35.5 11.5 L35.5 32.5 L20 41.5 L4.5 32.5 L4.5 11.5 Z"
          fill={`url(#${gradId})`}
          stroke={palette.border}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-extrabold tracking-tight"
        style={{ color: palette.textColor }}
      >
        {grade}
      </span>
    </div>
  );
};

interface ScoreRubricModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const RUBRIC_ROWS = [
  {
    title: '배율',
    maxScore: '100점',
    desc: '35~75% 크기로 가까이, 핵심 부위가 안 잘리게',
  },
  {
    title: '시선',
    maxScore: '100점',
    desc: '눈 · 꽃술 같은 핵심이 정면 · 눈높이로 보이게',
  },
  {
    title: '배경',
    maxScore: '100점',
    desc: '서식지는 보이되 피사체와 또렷이 분리되게',
  },
  {
    title: '선명도',
    maxScore: '100점',
    desc: '눈 · 깃털 · 잎맥에 초점, 흔들림 없이 자연광에서',
  },
];

const GRADE_RANGES: Array<{ grade: PhotoGrade; range: string }> = [
  { grade: 'S', range: '90~100' },
  { grade: 'A', range: '80~89' },
  { grade: 'B', range: '68~79' },
  { grade: 'C', range: '52~67' },
  { grade: 'D', range: '38~51' },
  { grade: 'F', range: '0~37' },
];

export const ScoreRubricModal: React.FC<ScoreRubricModalProps> = ({ isOpen, onClose }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-[#202320] rounded-t-[30px] sm:rounded-[30px] max-w-md w-full px-5 pt-3 pb-7 shadow-2xl overflow-hidden"
          >
            {/* Drag Handle */}
            <div className="w-10 h-1 bg-[#d9ded7] rounded-full mx-auto mb-5" />

            <h3 className="text-[21px] font-extrabold text-[#202320] tracking-tight leading-snug">
              AI 점수는 이렇게 매겨요
            </h3>
            <p className="text-[14px] text-[#6d746b] leading-[1.55] mt-2 break-keep">
              AI가 사진을 4가지 기준으로 보고 매겨요. 항목마다 100점, 총점은 네 항목의 평균이에요.
            </p>

            {/* 4 Criteria Grouped List */}
            <div className="mt-5 bg-[#f5f6f5] rounded-[20px] divide-y divide-[#eaede9] overflow-hidden">
              {RUBRIC_ROWS.map((row) => (
                <div key={row.title} className="px-4 py-3.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[15px] font-bold text-[#202320]">
                      {row.title}
                    </span>
                    <span className="text-[13px] font-medium text-[#8c948a] tabular-nums">
                      {row.maxScore}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#4c544b] mt-1 leading-snug break-keep">
                    {row.desc}
                  </p>
                </div>
              ))}
            </div>

            {/* Grade Breakdown Grid */}
            <div className="mt-6">
              <h4 className="text-[16px] font-extrabold text-[#202320] tracking-tight">
                평균 점수로 등급이 정해져요
              </h4>
              <div className="grid grid-cols-6 gap-1.5 mt-4">
                {GRADE_RANGES.map((item) => (
                  <div key={item.grade} className="flex flex-col items-center gap-1.5">
                    <HexGradeBadge grade={item.grade} size="md" uid={`rubric-${item.grade}`} />
                    <span className="text-[11px] font-medium text-[#6d746b] tabular-nums whitespace-nowrap">
                      {item.range}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[13px] text-[#6d746b] mt-5">
              다른 생물로 보이면 점수가 크게 낮아져요.
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

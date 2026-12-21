import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { NaturalistPersona } from '../types';

export const ONBOARDING_SKIN_TONES = [
  '#F8C957',
  '#FAD1B0',
  '#F5AC78',
  '#C88D74',
  '#9B6C58',
  '#6E4A42',
] as const;

export const ONBOARDING_CHARACTER_IDS = Array.from({ length: 18 }, (_, i) => i);

interface CharacterAvatarProps {
  characterId: number;
  skinTone: string;
  sizeClass?: string;
}

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  characterId,
  skinTone,
  sizeClass = 'w-14 h-14',
}) => {
  const id = ((characterId % 18) + 18) % 18;
  const hairColors = [
    '#F59E0B', // warm amber (matches default A-04!)
    '#EA580C', // copper orange
    '#E67E22', // carrot hair
    '#D97706', // honey brown
    '#B45309', // chestnut
    '#FCD34D', // soft blonde
    '#F59E0B', // baby gold
    '#D97706', // auburn
    '#E59846', // warm gold mustache
    '#F59E0B', // glasses bun
    '#EA580C', // glasses boy
    '#D97706', // bearded
    '#FDE047', // pale blonde
    '#FDE047', // blonde ponytail
    '#D97706', // long beard
    '#F59E0B', // crown girl
    '#EAB308', // crown boy
    '#3B82F6', // cap explorer
  ];
  const hairColor = hairColors[id] || '#F59E0B';
  const isLightHair = id === 5 || id === 12 || id === 13;

  return (
    <div
      className={`${sizeClass} rounded-full bg-[#f4f5f4] flex items-center justify-center overflow-hidden shrink-0`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        {/* Back hair / pigtails / long hair */}
        {(id === 2 || id === 14 || id === 15) && (
          <path
            d="M17 30C17 18 23 13 32 13C41 13 47 18 47 30V45C47 47 44 48 42 46H22C20 48 17 47 17 45V30Z"
            fill={hairColor}
          />
        )}
        {id === 4 && (
          <>
            <circle cx="16" cy="36" r="6" fill={hairColor} />
            <circle cx="48" cy="36" r="6" fill={hairColor} />
          </>
        )}
        {id === 13 && (
          <path d="M44 24C51 24 54 31 51 39C49 42 46 41 44 37Z" fill={hairColor} />
        )}

        {/* Base Face */}
        <circle cx="32" cy="34" r="15" fill={skinTone} />

        {/* Explorer vest/shoulders for ID 17 */}
        {id === 17 && (
          <path d="M16 58C18 49 24 46 32 46C40 46 46 49 48 58H16Z" fill="#2563EB" />
        )}

        {/* Top hair bangs */}
        {id === 6 ? (
          <path d="M29 19C30 15 35 15 35 19" stroke={hairColor} strokeWidth="2.8" strokeLinecap="round" />
        ) : id === 8 ? (
          <path d="M18 30C19 20 26 17 32 17C38 17 45 20 46 30C42 25 22 25 18 30Z" fill={hairColor} opacity="0.35" />
        ) : id === 17 ? (
          <path d="M17 28C17 18 24 14 32 14C40 14 47 18 47 28H17Z" fill="#F59E0B" />
        ) : (
          <path
            d={
              id === 0 || id === 9 || id === 15
                ? 'M16 32C16 20 23 15 32 15C41 15 48 20 48 32C44 26 39 23 32 23C25 23 20 26 16 32Z'
                : id === 1 || id === 3 || id === 7 || id === 10
                ? 'M17 31C17 19 23 15 32 15C41 15 47 19 47 31C42 23 36 22 31 24C25 26 20 24 17 31Z'
                : 'M17 31C17 19 24 15 32 15C40 15 47 19 47 31C42 24 35 21 32 23C29 21 22 24 17 31Z'
            }
            fill={hairColor}
          />
        )}

        {/* Helmet brim for ID 17 */}
        {id === 17 && <rect x="15" y="26" width="34" height="4" rx="2" fill="#D97706" />}

        {/* Bun for ID 9 */}
        {id === 9 && (
          <>
            <circle cx="16" cy="27" r="4.5" fill={hairColor} />
            <circle cx="48" cy="27" r="4.5" fill={hairColor} />
          </>
        )}

        {/* Crowns for 15 & 16 */}
        {(id === 15 || id === 16) && (
          <path
            d="M23 18L26 11L32 15L38 11L41 18H23Z"
            fill={id === 15 ? '#FBBF24' : '#F59E0B'}
            stroke="#D97706"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        )}

        {/* Facial Features */}
        <circle cx="26.5" cy="34.5" r="1.6" fill="#202320" />
        <circle cx="37.5" cy="34.5" r="1.6" fill="#202320" />
        <circle cx="23.5" cy="38" r="2" fill="#F29F8F" opacity="0.55" />
        <circle cx="40.5" cy="38" r="2" fill="#F29F8F" opacity="0.55" />

        {/* Glasses for 9 & 10 */}
        {(id === 9 || id === 10) && (
          <g stroke="#5C4033" strokeWidth="1.6" fill="none">
            <circle cx="26.5" cy="34.5" r="4.3" />
            <circle cx="37.5" cy="34.5" r="4.3" />
            <path d="M30.8 34.5H33.2" />
          </g>
        )}

        {/* Mouth / Mustache / Beard */}
        {id === 8 || id === 11 || id === 14 ? (
          <>
            <path
              d="M23 41C25 47 39 47 41 41C38 40 35 41 32 41C29 41 26 40 23 41Z"
              fill={isLightHair ? '#D97706' : hairColor}
            />
            <path d="M29.5 40.5C31 41.8 33 41.8 34.5 40.5" stroke="#202320" strokeWidth="1.4" strokeLinecap="round" />
          </>
        ) : (
          <path
            d="M29.5 41.5C30.8 42.8 33.2 42.8 34.5 41.5"
            stroke="#202320"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
};

interface CharacterPickerSheetProps {
  isOpen: boolean;
  initialCharacterId: number;
  initialSkinTone: string;
  onClose: () => void;
  onConfirm: (characterId: number, skinTone: string) => void;
}

export const CharacterPickerSheet: React.FC<CharacterPickerSheetProps> = ({
  isOpen,
  initialCharacterId,
  initialSkinTone,
  onClose,
  onConfirm,
}) => {
  const [draftId, setDraftId] = useState(initialCharacterId);
  const [draftSkin, setDraftSkin] = useState(initialSkinTone);

  useEffect(() => {
    if (isOpen) {
      setDraftId(initialCharacterId);
      setDraftSkin(initialSkinTone);
    }
  }, [isOpen, initialCharacterId, initialSkinTone]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-80 bg-black/45 backdrop-blur-xs flex items-end justify-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-[28px] max-w-md w-full p-5 pb-7 shadow-2xl space-y-5 max-h-[86vh] overflow-y-auto"
          >
            <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto -mt-1" />

            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#f7f8f6] border border-[#eceeec]">
              <CharacterAvatar
                characterId={draftId}
                skinTone={draftSkin}
                sizeClass="w-16 h-16 ring-2 ring-white shadow-xs"
              />
              <div className="min-w-0">
                <h3 className="text-[19px] font-bold text-[#202320] tracking-[-0.02em]">
                  캐릭터 고르기
                </h3>
                <p className="text-[12.5px] text-[#626961] mt-0.5">
                  나중에 프로필에서 언제든 바꿀 수 있어요
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[13.5px] font-bold text-[#202320]">캐릭터 ({draftId + 1}/18)</p>
              <div className="grid grid-cols-6 gap-2.5 justify-items-center">
                {ONBOARDING_CHARACTER_IDS.map((id) => {
                  const isSelected = draftId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDraftId(id)}
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-black ring-offset-1 scale-105'
                          : 'hover:ring-1 hover:ring-[#c7cdc5]'
                      }`}
                      aria-label={`캐릭터 ${id + 1}`}
                    >
                      <CharacterAvatar
                        characterId={id}
                        skinTone={draftSkin}
                        sizeClass="w-11 h-11"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[14px] font-bold text-[#202320]">피부색</p>
              <div className="flex flex-wrap gap-3">
                {ONBOARDING_SKIN_TONES.map((tone) => {
                  const isSelected = draftSkin === tone;
                  return (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setDraftSkin(tone)}
                      style={{ backgroundColor: tone }}
                      className={`w-11 h-11 rounded-full transition-all cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-black ring-offset-2'
                          : 'ring-1 ring-black/10 hover:scale-105'
                      }`}
                      aria-label={`피부색 ${tone}`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-13 rounded-xl bg-[#f4f5f4] hover:bg-[#e8eae7] text-[#202320] text-[15px] font-bold transition-colors cursor-pointer"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => onConfirm(draftId, draftSkin)}
                className="h-13 rounded-xl bg-black hover:bg-[#202320] text-white text-[15px] font-bold transition-colors cursor-pointer"
              >
                이 캐릭터로 할게요
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// ---------------- Quiz 1/3, 2/3, 3/3 (A-18 ~ A-21) ----------------

export interface QuizOptionItem {
  id: string;
  title: string;
  subtitle: string;
  icon:
    | 'forest'
    | 'meadow'
    | 'mountain'
    | 'river'
    | 'ocean'
    | 'park'
    | 'sound'
    | 'colors'
    | 'motion'
    | 'leaves'
    | 'water'
    | 'world'
    | 'puddle'
    | 'eyes'
    | 'flashlight'
    | 'drop'
    | 'leafdrop'
    | 'rainbow';
  locationTag?: string;
  scores: Partial<Record<NaturalistPersona, number>>;
}

export const QUIZ_PLACE_OPTIONS: QuizOptionItem[] = [
  {
    id: 'forest',
    title: '울창한 숲길',
    subtitle: '나무 그늘과 촉촉한 흙냄새',
    icon: 'forest',
    locationTag: '산·숲',
    scores: { botanist: 2, mycologist: 2, mammalogist: 1 },
  },
  {
    id: 'meadow',
    title: '꽃이 핀 들판',
    subtitle: '햇살 아래 꽃 사이를 걷기',
    icon: 'meadow',
    locationTag: '공원',
    scores: { botanist: 3, entomologist: 2 },
  },
  {
    id: 'mountain',
    title: '높은 산',
    subtitle: '정상까지 오르는 모험',
    icon: 'mountain',
    locationTag: '산·숲',
    scores: { mammalogist: 2, birder: 2, botanist: 1 },
  },
  {
    id: 'river',
    title: '강 · 호수 · 습지',
    subtitle: '물가를 따라 천천히 걷기',
    icon: 'river',
    locationTag: '강·하천',
    scores: { ichthyologist: 3, birder: 2, herpetologist: 1 },
  },
  {
    id: 'ocean',
    title: '바닷가 · 갯벌',
    subtitle: '파도 소리와 반짝이는 모래',
    icon: 'ocean',
    locationTag: '바다·갯벌',
    scores: { invertebrates: 3, ichthyologist: 2, birder: 1 },
  },
  {
    id: 'park',
    title: '우리 동네 공원',
    subtitle: '가까운 곳부터 구석구석',
    icon: 'park',
    locationTag: '공원',
    scores: { general: 3, birder: 1, botanist: 1 },
  },
];

export const QUIZ_MOMENT_OPTIONS: QuizOptionItem[] = [
  {
    id: 'sound',
    title: '어디선가 들려오는 소리',
    subtitle: '어디서 나는 소리일까?',
    icon: 'sound',
    scores: { birder: 4 },
  },
  {
    id: 'colors',
    title: '처음 보는 알록달록한 색깔',
    subtitle: '무슨 모양인지 가까이 보고 싶어요',
    icon: 'colors',
    scores: { botanist: 3, entomologist: 2 },
  },
  {
    id: 'motion',
    title: '눈앞에서 꼼지락, 휙!',
    subtitle: '작은 움직임이 눈에 띄었어요',
    icon: 'motion',
    scores: { entomologist: 3, herpetologist: 2 },
  },
  {
    id: 'leaves',
    title: '바스락, 낙엽 더미 쪽 소리',
    subtitle: '누가 숨어 있는 것 같아요',
    icon: 'leaves',
    scores: { mammalogist: 3, mycologist: 2 },
  },
  {
    id: 'water',
    title: '반짝이는 물빛',
    subtitle: '물 위에서 뭔가 움직였어요',
    icon: 'water',
    scores: { ichthyologist: 3, herpetologist: 1 },
  },
  {
    id: 'world',
    title: '모든 게 다 새로워서',
    subtitle: '어디부터 볼지 고를 수가 없어요',
    icon: 'world',
    scores: { general: 4 },
  },
];

export const QUIZ_RAIN_OPTIONS: QuizOptionItem[] = [
  {
    id: 'puddle',
    title: '첨벙첨벙 웅덩이 밟기',
    subtitle: '물이 고인 곳엔 누가 있을까?',
    icon: 'puddle',
    scores: { herpetologist: 4, ichthyologist: 1 },
  },
  {
    id: 'eyes',
    title: '발밑을 살피며 느릿느릿',
    subtitle: '눈에 잘 안 띄는 걸 찾고 싶어요',
    icon: 'eyes',
    scores: { mycologist: 3, invertebrates: 3 },
  },
  {
    id: 'flashlight',
    title: '어둑한 숲 오솔길 걷기',
    subtitle: '누군가 지나간 흔적이 있어요',
    icon: 'flashlight',
    scores: { mammalogist: 3, mycologist: 2 },
  },
  {
    id: 'drop',
    title: '졸졸 물소리 따라가기',
    subtitle: '어디로 흘러가는지 궁금해요',
    icon: 'drop',
    scores: { ichthyologist: 3, birder: 2 },
  },
  {
    id: 'leafdrop',
    title: '빗방울 맺힌 잎사귀 들여다보기',
    subtitle: '잎 위에 작은 손님이 있을까?',
    icon: 'leafdrop',
    scores: { entomologist: 3, botanist: 3 },
  },
  {
    id: 'rainbow',
    title: '하늘부터 땅까지 둘러보기',
    subtitle: '전부 다 궁금해요',
    icon: 'rainbow',
    scores: { general: 4 },
  },
];

export function renderQuizOptionIcon(icon: QuizOptionItem['icon']) {
  switch (icon) {
    case 'forest':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <rect x="16.5" y="25" width="3" height="5" rx="1" fill="#8B5A2B" />
          <path d="M18 6L26 16H10L18 6Z" fill="#34D399" />
          <path d="M18 12L28 25H8L18 12Z" fill="#10B981" />
        </svg>
      );
    case 'meadow':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="18"
              cy="10.5"
              rx="2.6"
              ry="5"
              fill="#FACC15"
              transform={`rotate(${deg} 18 18)`}
            />
          ))}
          <circle cx="18" cy="18" r="4" fill="#EA580C" />
        </svg>
      );
    case 'mountain':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M6 27L15 11L24 27H6Z" fill="#34D399" />
          <path d="M15 27L22 15L30 27H15Z" fill="#10B981" />
        </svg>
      );
    case 'river':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <rect x="6" y="8" width="24" height="20" rx="5" fill="#BAE6FD" />
          <path d="M8 22L14 14L20 22H8Z" fill="#4ADE80" />
          <path d="M16 22L22 12L28 22H16Z" fill="#22C55E" />
          <path d="M9 26C14 23 21 26 27 23" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'ocean':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M7 26C9 20 13 11 20 11C24 11 25 14 23 16.5C21 18.5 23 23 29 26H7Z" fill="#2563EB" />
          <path d="M17 11.5C20 11 22.5 12.2 23.2 14" stroke="#E0F2FE" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'park':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M8 17L16.5 9.5L25 17V27H8V17Z" fill="#E5E7EB" />
          <path d="M7 17.5L16.5 9.5L26 17.5" stroke="#EF4444" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="14.5" y="20.5" width="4" height="6.5" rx="1" fill="#9CA3AF" />
          <circle cx="25.5" cy="21" r="4.5" fill="#22C55E" />
          <rect x="24.5" y="24" width="2" height="3.5" fill="#78350F" />
        </svg>
      );
    case 'sound':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M13 24V11L25 9V22" stroke="#202320" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="10.5" cy="24.5" r="3" fill="#202320" />
          <circle cx="22.5" cy="22.5" r="3" fill="#202320" />
        </svg>
      );
    case 'colors':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M18 7C11.4 7 6 11.8 6 18C6 24.2 11.4 28 16.5 28C18.3 28 19.2 26.8 19.2 25.5C19.2 24.7 18.9 24.1 18.9 23.5C18.9 22.4 19.8 21.5 21 21.5H23.8C27.2 21.5 30 19 30 15.6C30 10.6 24.6 7 18 7Z" fill="#FBBF24" />
          <circle cx="13" cy="14" r="2" fill="#EF4444" />
          <circle cx="19" cy="12" r="2" fill="#3B82F6" />
          <circle cx="24" cy="15.5" r="2" fill="#10B981" />
        </svg>
      );
    case 'motion':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <circle cx="21.5" cy="18" r="6.5" fill="#E5E7EB" />
          <path d="M8 14H15M6 18H13M9 22H15" stroke="#D1D5DB" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'leaves':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M12 19C16 14 23 14 27 18C23 23 16 23 12 19Z" fill="#B45309" />
          <path d="M10 12C14 10 19 11 22 15C18 17 13 16 10 12Z" fill="#D97706" />
        </svg>
      );
    case 'water':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M18 7L20.5 13.5L27 16L20.5 18.5L18 25L15.5 18.5L9 16L15.5 13.5L18 7Z" fill="#FACC15" />
          <path d="M26 20L27.5 23.5L31 25L27.5 26.5L26 30L24.5 26.5L21 25L24.5 23.5L26 20Z" fill="#FDE047" />
        </svg>
      );
    case 'world':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <rect x="6" y="9" width="24" height="18" rx="3" fill="#DCFCE7" />
          <path d="M9 13H15L17 17L12 22H9V13Z" fill="#10B981" />
          <path d="M19 12H26V18L22 23H19V12Z" fill="#22C55E" />
        </svg>
      );
    case 'puddle':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M8 18C8 12.5 12.5 9 18 9C23.5 9 28 12.5 28 18H8Z" fill="#3B82F6" />
          <path d="M18 18V25C18 26.5 19 27.5 20.5 27.5" stroke="#4B5563" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="11" cy="7.5" r="1.2" fill="#93C5FD" />
          <circle cx="25" cy="7.5" r="1.2" fill="#93C5FD" />
        </svg>
      );
    case 'eyes':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <ellipse cx="13.5" cy="18" rx="4.5" ry="6" fill="white" stroke="#E5E7EB" strokeWidth="1.2" />
          <ellipse cx="22.5" cy="18" rx="4.5" ry="6" fill="white" stroke="#E5E7EB" strokeWidth="1.2" />
          <circle cx="14.5" cy="18" r="2" fill="#1F2937" />
          <circle cx="23.5" cy="18" r="2" fill="#1F2937" />
        </svg>
      );
    case 'flashlight':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M10 24L18 16L22 20L14 28L10 24Z" fill="#4B5563" />
          <path d="M17 15L22 10L27 15L22 20L17 15Z" fill="#9CA3AF" />
          <path d="M24 9L28 7M26 12L30 12M23 7L24 4" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'drop':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M18 7C18 7 10 16.5 10 22C10 26.4 13.6 29.5 18 29.5C22.4 29.5 26 26.4 26 22C26 16.5 18 7 18 7Z" fill="#60A5FA" />
        </svg>
      );
    case 'leafdrop':
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M9 19C9 13 15 9 23 11C21 18 15 22 9 19Z" fill="#22C55E" />
          <path d="M14 24C16 19 22 17 28 20C25 26 19 27 14 24Z" fill="#16A34A" />
        </svg>
      );
    case 'rainbow':
    default:
      return (
        <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
          <path d="M7 26C7 17.5 13 11 21.5 11H29" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
          <path d="M10.5 26C10.5 19.5 15 14.5 21.5 14.5H29" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
          <path d="M14 26C14 21.5 17 18 21.5 18H29" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" />
          <path d="M17.5 26C17.5 23.5 19.5 21.5 21.5 21.5H29" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
  }
}

const QUIZ_REASON_BY_PERSONA: Record<NaturalistPersona, string> = {
  birder: '들려오는 소리에 먼저 고개를 드는 편이네요',
  botanist: '계절마다 피어나는 색과 잎을 세심히 살피는 편이네요',
  entomologist: '작고 빠른 움직임도 놓치지 않는 눈썰미가 있어요',
  mammalogist: '숲속에 남긴 작은 흔적까지 상상하며 걷는 편이네요',
  mycologist: '발밑에 숨은 고요한 생태까지 들여다보는 편이네요',
  herpetologist: '물가와 풀숲 사이 숨은 이웃에게 마음이 가는 편이네요',
  ichthyologist: '흐르는 물결과 물속 풍경에 금세 끌리는 편이네요',
  invertebrates: '작고 독특한 생명의 디테일을 발견하는 재미를 알아요',
  general: '마주치는 모든 자연에 호기심이 열리는 편이네요',
};

export function computeQuizPersonaResult(
  placeId: string,
  momentId: string,
  rainId: string
): { persona: NaturalistPersona; reason: string } {
  const totals: Partial<Record<NaturalistPersona, number>> = {};
  const addScores = (opt?: QuizOptionItem) => {
    if (!opt) return;
    Object.entries(opt.scores).forEach(([k, v]) => {
      const p = k as NaturalistPersona;
      totals[p] = (totals[p] || 0) + (v || 0);
    });
  };

  addScores(QUIZ_PLACE_OPTIONS.find((x) => x.id === placeId));
  addScores(QUIZ_MOMENT_OPTIONS.find((x) => x.id === momentId));
  addScores(QUIZ_RAIN_OPTIONS.find((x) => x.id === rainId));

  let best: NaturalistPersona = 'general';
  let bestScore = -1;
  (Object.entries(totals) as [NaturalistPersona, number][]).forEach(([p, score]) => {
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  });

  return {
    persona: best,
    reason: QUIZ_REASON_BY_PERSONA[best],
  };
}

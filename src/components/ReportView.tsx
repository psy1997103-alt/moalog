import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Check,
  X,
  Camera,
  Search,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Specimen, UserStats, NaturalistPersona, UserAccount } from '../types';
import { NATURALIST_PERSONAS, SPECIES_ECOLOGY_ENCYCLOPEDIA } from '../data/hotspots';
import {
  evaluateExplorerBadges,
  EvaluatedBadge,
} from '../data/badges';
import { getAppFeatureFlags } from '../utils/launchPolicy';
import {
  getTodaysQuests,
  recordDailyQuestProgress,
} from '../utils/dailyQuests';
import { getFreeSlotSummary } from '../utils/referralEvent';
import { ProUpsellContext } from './SubscriptionModal';
import { PersonaBadgeIcon } from './PersonaBadgeIcon';
import {
  getLevelFromXp,
  getRequiredXpForLevel,
  getTitleAdjectiveForLevel,
  NEW_SPECIES_XP_REWARD,
} from '../utils/levelPolicy';
import { getExplorerTitleInfo } from '../utils/explorerTitles';
import {
  getSpeciesEnglishName,
  getSpeciesPrimaryName,
  getSpeciesTaxonomyCategoryLabel,
} from '../utils/speciesNameHelper';
import { computePhotoGrade } from '../utils/artScore';

const PERSONA_CHART_COLORS: Record<string, string> = {
  general: '#6d8911',
  plants: '#6B9F0A',
  botanist: '#6B9F0A',
  insects: '#d4941c',
  entomologist: '#d4941c',
  birds: '#4a88c7',
  birder: '#4a88c7',
  mammals: '#b8622a',
  mammalogist: '#b8622a',
  herptiles: '#00a388',
  herpetologist: '#00a388',
  fishes: '#1e6ef4',
  ichthyologist: '#1e6ef4',
  invertebrates: '#e8896a',
  fungi: '#7a5646',
  mycologist: '#7a5646',
};

interface ReportViewProps {
  specimens: Specimen[];
  userStats: UserStats;
  userAccount?: UserAccount;
  searchQuery?: string;
  openSearchNonce?: number;
  onClearSearch?: () => void;
  onSwitchToCollection?: () => void;
  onUpdatePersona: (persona: NaturalistPersona) => void;
  onSelectSpecimen: (sp: Specimen) => void;
  onOpenLens: () => void;
  onOpenQuestModal: () => void;
  onOpenAttendance?: () => void;
  onOpenSubscriptionModal?: (context?: ProUpsellContext) => void;
}

interface DonutSlice {
  id: string;
  name: string;
  count: number;
  color: string;
}

const CategoryDonutChart: React.FC<{
  slices: DonutSlice[];
  centerValue: string;
  centerLabel: string;
}> = ({ slices, centerValue, centerLabel }) => {
  const total = slices.reduce((sum, s) => sum + s.count, 0);
  const size = 136;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="relative w-[136px] h-[136px] shrink-0 flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f4f5f4"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          slices
            .filter((s) => s.count > 0)
            .map((slice) => {
              const frac = slice.count / total;
              const dashLen = Math.max(0, frac * circumference - 2);
              const dashOffset = -cumulative * circumference;
              cumulative += frac;
              return (
                <circle
                  key={slice.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLen} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                />
              );
            })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[20px] font-bold text-[#202320] leading-none tabular-nums">
          {centerValue}
        </span>
        <span className="text-[11px] font-medium text-[#8c948a] mt-1">{centerLabel}</span>
      </div>
    </div>
  );
};

function getSpecimenScore(sp: Specimen): number {
  const firstObs = sp.observations?.[0];
  if (typeof firstObs?.photoScore === 'number' && firstObs.photoScore > 0) {
    return Math.round(firstObs.photoScore);
  }
  const obsMeta = firstObs?.analysisMetadata;
  if (obsMeta?.imageClarityScore) return Math.round(obsMeta.imageClarityScore);
  if (typeof sp.confidence === 'number' && sp.confidence > 0) return Math.round(sp.confidence);
  return 85;
}

function getScoreGrade(score: number) {
  return computePhotoGrade(score);
}

function getTierBadgeLabel(tier: EvaluatedBadge['tier']): string {
  switch (tier) {
    case 'bronze':
      return '동 뱃지';
    case 'silver':
      return '은 뱃지';
    case 'gold':
      return '금 뱃지';
    case 'legend':
      return '마스터 뱃지';
  }
}

export const ReportView: React.FC<ReportViewProps> = ({
  specimens,
  userStats,
  userAccount,
  searchQuery = '',
  openSearchNonce = 0,
  onClearSearch,
  onSwitchToCollection,
  onUpdatePersona,
  onSelectSpecimen,
  onOpenLens,
  onOpenQuestModal,
  onOpenAttendance,
  onOpenSubscriptionModal,
}) => {
  const [isPersonaModalOpen, setIsPersonaModalOpen] = useState(false);
  const [selectedBadgeModal, setSelectedBadgeModal] = useState<EvaluatedBadge | null>(null);
  const [shareBadgeModal, setShareBadgeModal] = useState<EvaluatedBadge | null>(null);
  const [selectedMonthSlot, setSelectedMonthSlot] = useState<{ ymKey: string; y: number; m: number } | null>(null);
  const [selectedKeywordTag, setSelectedKeywordTag] = useState<string | null>(null);
  const [isReportSearchOpen, setIsReportSearchOpen] = useState(false);
  const [reportSearchText, setReportSearchText] = useState('');
  const [isDailyQuestsExpanded, setIsDailyQuestsExpanded] = useState(true);
  const [questRevision, setQuestRevision] = useState(0);
  const [localToast, setLocalToast] = useState<string | null>(null);

  useEffect(() => {
    if (openSearchNonce > 0) {
      setSelectedMonthSlot(null);
      setSelectedKeywordTag(null);
      setIsReportSearchOpen(true);
    }
  }, [openSearchNonce]);

  useEffect(() => {
    const onQuestsUpdated = () => setQuestRevision((n) => n + 1);
    window.addEventListener('moalog_quests_updated', onQuestsUpdated);
    return () => window.removeEventListener('moalog_quests_updated', onQuestsUpdated);
  }, []);

  const triggerToast = (msg: string) => {
    setLocalToast(msg);
    setTimeout(() => setLocalToast(null), 2400);
  };

  const safeSpecimens = specimens || [];
  const collectedList = useMemo(
    () => safeSpecimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted),
    [safeSpecimens]
  );

  // Compute real 8-category slices for a list of specimens
  const buildCategorySlices = (list: Specimen[]): DonutSlice[] => {
    const plantCount = list.filter((s) => s.category === 'plants').length;
    const birdCount = list.filter((s) => s.category === 'birds').length;
    const insectCount = list.filter((s) => s.category === 'insects').length;
    const mammalCount = list.filter((s) => s.category === 'mammals').length;
    const herpCount = list.filter((s) => s.category === 'amphibians' || s.category === 'reptiles').length;
    const fishCount = list.filter((s) => s.category === 'fishes').length;
    const invertCount = list.filter(
      (s) => s.category === 'arachnids' || s.category === 'mollusks' || s.category === 'crustaceans'
    ).length;
    const fungiCount = list.filter((s) => s.category === 'fungi').length;

    return [
      { id: 'plants', name: '식물', count: plantCount, color: '#6B9F0A' },
      { id: 'birds', name: '조류', count: birdCount, color: '#6b9be0' },
      { id: 'insects', name: '곤충', count: insectCount, color: '#f5b800' },
      { id: 'mammals', name: '포유류', count: mammalCount, color: '#c4631c' },
      { id: 'herptiles', name: '양서·파충류', count: herpCount, color: '#00a388' },
      { id: 'fishes', name: '어류', count: fishCount, color: '#1e6ef4' },
      { id: 'invertebrates', name: '무척추동물', count: invertCount, color: '#e8896a' },
      { id: 'fungi', name: '균류', count: fungiCount, color: '#7a5646' },
    ];
  };

  const biodiversitySlices = useMemo(() => buildCategorySlices(collectedList), [collectedList]);
  const activeCategoryCount = biodiversitySlices.filter((s) => s.count > 0).length;

  const streakDays = userStats.streakDays || 0;
  const ALL_BADGES = useMemo(
    () => evaluateExplorerBadges(specimens, userStats, userAccount),
    [specimens, userStats, userAccount]
  );
  const { showShare, totalBadgesCount: totalPolicyBadges } = getAppFeatureFlags(userAccount);
  const unlockedBadgesList = ALL_BADGES.filter((b) => b.isUnlocked);
  const unlockedBadgesCount = unlockedBadgesList.length;

  const titleInfo = useMemo(
    () => getExplorerTitleInfo(specimens, userStats, userAccount),
    [specimens, userStats, userAccount]
  );

  const collectedCount = collectedList.length;
  const totalObservationLogsCount = useMemo(
    () => collectedList.reduce((acc, sp) => acc + (sp.observations?.length || 1), 0),
    [collectedList]
  );

  const exp = Math.max(userStats.exp || 0, collectedCount * NEW_SPECIES_XP_REWARD);
  const currentLevel = getLevelFromXp(exp);
  const nextTierLevel =
    currentLevel < 5 ? 5 : currentLevel < 10 ? 10 : currentLevel < 20 ? 20 : currentLevel < 30 ? 30 : null;
  const currentTierBaseXp = getRequiredXpForLevel(
    currentLevel >= 30 ? 30 : currentLevel >= 20 ? 20 : currentLevel >= 10 ? 10 : currentLevel >= 5 ? 5 : 1
  );
  const nextTierXp = nextTierLevel ? getRequiredXpForLevel(nextTierLevel) : exp;
  const levelBarPct = nextTierLevel
    ? exp > 0
      ? Math.min(100, Math.max(4, ((exp - currentTierBaseXp) / Math.max(1, nextTierXp - currentTierBaseXp)) * 100))
      : 0
    : 100;
  const nextTierTitle = nextTierLevel ? getTitleAdjectiveForLevel(nextTierLevel) : null;

  const slotSummary = getFreeSlotSummary(userStats, collectedCount);
  useEffect(() => {
    const res = recordDailyQuestProgress('report_check', 1, userStats, userAccount, slotSummary.isFull);
    if (res.xpGained > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('moalog_xp_earned', { detail: { xp: res.xpGained } }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dailyQuests = useMemo(() => {
    void questRevision;
    return getTodaysQuests(userStats, userAccount, slotSummary.isFull);
  }, [questRevision, userStats, userAccount, slotSummary.isFull]);
  const dailyDoneCount = dailyQuests.filter((q) => q.completed).length;

  const activePersonaKey = userStats.persona || 'general';
  const personaAccentColor = PERSONA_CHART_COLORS[activePersonaKey] || '#6d8911';

  // Recent 6-Month Real Observation Counts
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const recent6MonthsSlots = useMemo(
    () =>
      Array.from({ length: 6 }, (_, idx) => {
        const offsetMonths = 5 - idx;
        const slotDate = new Date(currentYear, currentMonth - 1 - offsetMonths, 1);
        const y = slotDate.getFullYear();
        const m = slotDate.getMonth() + 1;
        const ymKey = `${y}.${String(m).padStart(2, '0')}`;
        return {
          ymKey,
          y,
          m,
          monthLabel: `${m}월`,
          isCurrent: offsetMonths === 0,
        };
      }),
    [currentYear, currentMonth]
  );

  const monthObsCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    recent6MonthsSlots.forEach((s) => {
      counts[s.ymKey] = 0;
    });
    collectedList.forEach((sp) => {
      (sp.observations || []).forEach((obs) => {
        if (!obs.date) return;
        const match = obs.date.replace(/-/g, '.').match(/(\d{4})\.(\d{1,2})/);
        if (match) {
          const ym = `${match[1]}.${match[2].padStart(2, '0')}`;
          if (counts[ym] !== undefined) {
            counts[ym] += 1;
          }
        }
      });
    });
    return counts;
  }, [collectedList, recent6MonthsSlots]);

  const recent6MonthsData = useMemo(
    () =>
      recent6MonthsSlots.map((s) => ({
        ...s,
        count: monthObsCounts[s.ymKey] || 0,
      })),
    [recent6MonthsSlots, monthObsCounts]
  );

  const maxMonthCount = Math.max(...recent6MonthsData.map((d) => d.count), 1);
  const currentMonthCount = recent6MonthsData[recent6MonthsData.length - 1]?.count || 0;
  const prevMonthCount = recent6MonthsData[recent6MonthsData.length - 2]?.count || 0;
  const monthDiff = currentMonthCount - prevMonthCount;
  const monthDiffText =
    monthDiff > 0 ? `+${monthDiff}` : monthDiff < 0 ? `${monthDiff}` : '변동 없음';

  // Dynamic Aggregation of Top Captured Keywords
  const capturedTagStats = useMemo(() => {
    const tagCountMap: Record<
      string,
      {
        tag: string;
        count: number;
        categoryType: 'trait' | 'habitat' | 'conservation' | 'behavior';
        specimens: Specimen[];
      }
    > = {};

    collectedList.forEach((sp) => {
      const eco = SPECIES_ECOLOGY_ENCYCLOPEDIA.find(
        (e) => e.koreanName === sp.koreanName || e.scientificName === sp.scientificName
      );
      const rawCandidates = [...(sp.traitChips || []), ...(eco?.tags || [])];
      if (sp.habitatType) {
        const hClean = sp.habitatType.split(/[/,]/)[0].trim();
        if (hClean.length >= 2) rawCandidates.push(hClean);
      }

      const uniqueInThisSpecimen = new Set<string>();
      const obsMultiplier = Math.max(1, sp.observations?.length || 1);

      rawCandidates.forEach((raw) => {
        if (!raw || typeof raw !== 'string') return;
        const cleaned = raw.trim().replace(/^#/, '');
        if (cleaned.length < 2 || cleaned.length > 15) return;
        if (/^\d+$/.test(cleaned)) return;
        if (['자생종', '생물', '야생', '관찰', '식물계', '동물계', '종'].includes(cleaned)) return;

        const key = cleaned.replace(/\s+/g, '');
        if (uniqueInThisSpecimen.has(key)) return;
        uniqueInThisSpecimen.add(key);

        if (!tagCountMap[key]) {
          let catType: 'trait' | 'habitat' | 'conservation' | 'behavior' = 'trait';
          if (/하천|공원|숲|산림|습지|사구|수변|정원|화단|연못|골목길|도심/.test(key)) {
            catType = 'habitat';
          } else if (/천연기념물|보호|멸종위기|1급수지표|지표종|특산|취약/.test(key)) {
            catType = 'conservation';
          } else if (/야행성|비행|사냥|포식|수분|동면|명음|울음|흡밀|잠수|호버링|텃새/.test(key)) {
            catType = 'behavior';
          }

          tagCountMap[key] = {
            tag: cleaned,
            count: 0,
            categoryType: catType,
            specimens: [],
          };
        }

        tagCountMap[key].count += obsMultiplier;
        if (!tagCountMap[key].specimens.some((s) => s.id === sp.id)) {
          tagCountMap[key].specimens.push(sp);
        }
      });
    });

    return Object.values(tagCountMap).sort((a, b) => b.count - a.count);
  }, [collectedList]);

  const trimmedReportQuery = (searchQuery || reportSearchText || '').trim();
  const reportSearchResults = useMemo(() => {
    const q = trimmedReportQuery.toLowerCase();
    if (!q) {
      return {
        matchedSpecimens: [] as Specimen[],
        matchedKeywords: [] as typeof capturedTagStats,
        matchedBadges: [] as EvaluatedBadge[],
      };
    }

    const matchedSpecimens = collectedList.filter((sp) => {
      const eng = getSpeciesEnglishName(sp).toLowerCase();
      const localized = getSpeciesPrimaryName(sp, userStats?.language).toLowerCase();
      const obsMatch = (sp.observations || []).some(
        (obs) =>
          (obs.location || '').toLowerCase().includes(q) ||
          (obs.memo || '').toLowerCase().includes(q)
      );
      return (
        (sp.koreanName || '').toLowerCase().includes(q) ||
        localized.includes(q) ||
        eng.includes(q) ||
        (sp.scientificName || '').toLowerCase().includes(q) ||
        (sp.family || '').toLowerCase().includes(q) ||
        (sp.habitatType || '').toLowerCase().includes(q) ||
        Boolean(sp.traitChips && sp.traitChips.some((t) => (t || '').toLowerCase().includes(q))) ||
        obsMatch
      );
    });

    const matchedKeywords = capturedTagStats.filter((item) =>
      (item.tag || '').toLowerCase().includes(q)
    );

    const matchedBadges = ALL_BADGES.filter(
      (b) =>
        (b.title || '').toLowerCase().includes(q) ||
        (b.desc || '').toLowerCase().includes(q) ||
        (b.category || '').toLowerCase().includes(q)
    );

    return { matchedSpecimens, matchedKeywords, matchedBadges };
  }, [trimmedReportQuery, collectedList, capturedTagStats, ALL_BADGES, userStats?.language]);

  const safeNickname = userAccount?.isLoggedIn
    ? `@${userAccount.nickname || (userAccount.email ? userAccount.email.split('@')[0] : userAccount.name) || 'explorer'}`
    : '@moalog_explorer';

  /* ============================================================================
     SUB-VIEW: D-05 월간 리포트 상세
     ============================================================================ */
  if (selectedMonthSlot) {
    const monthObservations: { specimen: Specimen; date: string; score: number }[] = [];
    const monthSpeciesSet = new Map<string, { specimen: Specimen; count: number; maxScore: number }>();

    collectedList.forEach((sp) => {
      (sp.observations || []).forEach((obs) => {
        const m = (obs.date || '').replace(/-/g, '.').match(/(\d{4})\.(\d{1,2})/);
        if (m) {
          const ym = `${m[1]}.${m[2].padStart(2, '0')}`;
          if (ym === selectedMonthSlot.ymKey) {
            const score = obs.analysisMetadata?.imageClarityScore
              ? Math.round(obs.analysisMetadata.imageClarityScore)
              : getSpecimenScore(sp);
            monthObservations.push({ specimen: sp, date: obs.date, score });
            const existing = monthSpeciesSet.get(sp.id);
            if (existing) {
              existing.count += 1;
              existing.maxScore = Math.max(existing.maxScore, score);
            } else {
              monthSpeciesSet.set(sp.id, { specimen: sp, count: 1, maxScore: score });
            }
          }
        }
      });
    });

    const monthSpeciesList = Array.from(monthSpeciesSet.values()).map((v) => v.specimen);
    const monthSlices = buildCategorySlices(monthSpeciesList);
    const monthActiveCats = monthSlices.filter((s) => s.count > 0).length;
    const bestEntry = [...monthObservations].sort((a, b) => b.score - a.score)[0] || null;
    const mostFrequentEntry = Array.from(monthSpeciesSet.values()).sort((a, b) => b.count - a.count)[0] || null;

    return (
      <div className="space-y-6 pb-20 select-none bg-[#fbfbfb]">
        {/* Header */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setSelectedMonthSlot(null)}
            className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
            aria-label="리포트로 돌아가기"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h2 className="text-[17px] font-bold text-[#202320] tabular-nums">
            {selectedMonthSlot.y}년 {selectedMonthSlot.m}월
          </h2>
          <div className="w-10" />
        </div>

        {/* 3-Stat Summary */}
        <div className="bg-[#f4f5f4] rounded-[20px] grid grid-cols-3 divide-x divide-[#e6e9e5] py-4 text-center">
          <div>
            <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
              {monthObservations.length}회
            </span>
            <span className="text-[11px] font-medium text-[#8c948a]">기록</span>
          </div>
          <div>
            <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
              {monthSpeciesList.length}종
            </span>
            <span className="text-[11px] font-medium text-[#8c948a]">만난 생물</span>
          </div>
          <div>
            <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
              {bestEntry ? `${bestEntry.score}점` : '-'}
            </span>
            <span className="text-[11px] font-medium text-[#8c948a]">최고 점수</span>
          </div>
        </div>

        {/* 이달의 분류 비중 */}
        <section className="space-y-3">
          <div>
            <h3 className="text-[18px] font-bold text-[#202320]">이달의 분류 비중</h3>
            <p className="text-xs text-[#626961] mt-0.5 tabular-nums">
              {monthActiveCats > 0 ? `${monthActiveCats}개 분류를 만났어요` : '이달에 기록된 분류가 아직 없어요'}
            </p>
          </div>
          <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-5 flex items-center gap-5">
            <CategoryDonutChart
              slices={monthSlices}
              centerValue={`${monthSpeciesList.length}종`}
              centerLabel="이달"
            />
            <div className="flex-1 space-y-1.5 min-w-0">
              {monthSlices.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-2 text-[#202320] font-medium truncate">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="font-semibold text-[#626961] tabular-nums shrink-0 ml-2">{cat.count}종</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 이달의 베스트 포착 */}
        {bestEntry && (
          <section className="space-y-2.5">
            <h3 className="text-[18px] font-bold text-[#202320]">이달의 베스트 포착</h3>
            <button
              type="button"
              onClick={() => onSelectSpecimen(bestEntry.specimen)}
              className="w-full bg-white rounded-[20px] border border-[#e6e9e5] p-3.5 flex items-center justify-between gap-3 text-left hover:border-[#d2d7d1] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-2xl bg-[#f4f5f4] overflow-hidden shrink-0">
                  {(bestEntry.specimen.originalImage || bestEntry.specimen.stickerImage) ? (
                    <img
                      src={bestEntry.specimen.originalImage || bestEntry.specimen.stickerImage}
                      alt={bestEntry.specimen.koreanName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Camera className="w-5 h-5 text-[#8c948a]" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-[15px] font-bold text-[#202320] truncate">
                    {bestEntry.specimen.koreanName}
                  </h4>
                  <p className="text-xs text-[#8c948a] mt-0.5 tabular-nums">
                    {bestEntry.date} · {bestEntry.score}점 · {getScoreGrade(bestEntry.score)}등급
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
            </button>
          </section>
        )}

        {/* 가장 자주 만난 생물 */}
        {mostFrequentEntry && (
          <section className="space-y-2.5">
            <h3 className="text-[18px] font-bold text-[#202320]">가장 자주 만난 생물</h3>
            <button
              type="button"
              onClick={() => onSelectSpecimen(mostFrequentEntry.specimen)}
              className="w-full bg-white rounded-[20px] border border-[#e6e9e5] p-3.5 flex items-center justify-between gap-3 text-left hover:border-[#d2d7d1] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] overflow-hidden shrink-0">
                  {(mostFrequentEntry.specimen.originalImage || mostFrequentEntry.specimen.stickerImage) ? (
                    <img
                      src={mostFrequentEntry.specimen.originalImage || mostFrequentEntry.specimen.stickerImage}
                      alt={mostFrequentEntry.specimen.koreanName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Camera className="w-4 h-4 text-[#8c948a]" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-[15px] font-bold text-[#202320] truncate">
                    {mostFrequentEntry.specimen.koreanName}
                  </h4>
                  <p className="text-xs text-[#8c948a] mt-0.5 tabular-nums">
                    {getSpeciesTaxonomyCategoryLabel(mostFrequentEntry.specimen.category)} · 포착 {mostFrequentEntry.count}회 · {getScoreGrade(mostFrequentEntry.maxScore)}등급
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
            </button>
          </section>
        )}

        {monthObservations.length === 0 && (
          <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-8 text-center text-xs text-[#8c948a]">
            {selectedMonthSlot.y}년 {selectedMonthSlot.m}월에는 아직 관찰 기록이 없어요.
          </div>
        )}
      </div>
    );
  }

  /* ============================================================================
     SUB-VIEW: D-07 키워드 상세
     ============================================================================ */
  if (selectedKeywordTag) {
    const keywordEntry = capturedTagStats.find((t) => t.tag === selectedKeywordTag);
    if (keywordEntry) {
      const matchingObsCount = keywordEntry.specimens.reduce(
        (sum, sp) => sum + Math.max(1, sp.observations?.length || 1),
        0
      );
      const locationFreq: Record<string, number> = {};
      keywordEntry.specimens.forEach((sp) => {
        const loc =
          sp.observations?.[0]?.location ||
          sp.locationCoord?.name ||
          sp.locationCoord?.city ||
          '자연 서식지';
        locationFreq[loc] = (locationFreq[loc] || 0) + 1;
      });
      const topPlace =
        Object.entries(locationFreq).sort((a, b) => b[1] - a[1])[0]?.[0] || '주변 서식지';

      const keywordDesc =
        keywordEntry.categoryType === 'habitat'
          ? '같은 서식지 환경에서 함께 살아가는 다양한 생물들을 모아봤어요.'
          : keywordEntry.categoryType === 'behavior'
          ? '비슷한 생태 습성과 행동 특징을 지닌 생물들이 기록되었어요.'
          : keywordEntry.categoryType === 'conservation'
          ? '생태적 보전 가치가 높거나 지역 지표를 나타내는 소중한 생물들이에요.'
          : '비슷한 외형과 분류 특성을 공유하는 생물들을 모아봤어요.';

      return (
        <div className="space-y-6 pb-20 select-none bg-[#fbfbfb]">
          {/* Header */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setSelectedKeywordTag(null)}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-[17px] font-bold text-[#202320]">#{keywordEntry.tag}</h2>
            <div className="w-10" />
          </div>

          {/* Headline */}
          <div className="space-y-1.5">
            <h3 className="text-[22px] font-bold tracking-tight text-[#202320]">
              {keywordEntry.tag}를 {keywordEntry.count}번 만났어요
            </h3>
            <p className="text-[13px] text-[#626961] leading-relaxed">{keywordDesc}</p>
          </div>

          {/* 3-Stat Bar */}
          <div className="bg-[#f4f5f4] rounded-[20px] grid grid-cols-3 divide-x divide-[#e6e9e5] py-4 text-center px-2">
            <div>
              <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                {matchingObsCount}회
              </span>
              <span className="text-[11px] font-medium text-[#8c948a]">기록</span>
            </div>
            <div>
              <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                {keywordEntry.specimens.length}종
              </span>
              <span className="text-[11px] font-medium text-[#8c948a]">생물</span>
            </div>
            <div className="min-w-0 px-1">
              <span className="text-[16px] font-bold text-[#202320] truncate block">
                {topPlace}
              </span>
              <span className="text-[11px] font-medium text-[#8c948a]">자주 본 곳</span>
            </div>
          </div>

          {/* Species List */}
          <section className="space-y-3">
            <h4 className="text-[17px] font-bold text-[#202320]">이 키워드의 생물</h4>
            <div className="space-y-2.5">
              {keywordEntry.specimens.map((sp) => {
                const score = getSpecimenScore(sp);
                const grade = getScoreGrade(score);
                const thumb = sp.originalImage || sp.stickerImage || sp.observations?.[0]?.photoUrl;
                const obsCount = Math.max(1, sp.observations?.length || 1);
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => onSelectSpecimen(sp)}
                    className="w-full bg-white rounded-[20px] border border-[#e6e9e5] p-3 flex items-center justify-between gap-3 text-left hover:border-[#d2d7d1] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] overflow-hidden shrink-0">
                        {thumb ? (
                          <img src={thumb} alt={sp.koreanName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Camera className="w-4 h-4 text-[#8c948a]" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h5 className="text-[15px] font-bold text-[#202320] truncate">{sp.koreanName}</h5>
                        <p className="text-xs text-[#8c948a] mt-0.5 tabular-nums">
                          {getSpeciesTaxonomyCategoryLabel(sp.category)} · 포착 {obsCount}회 · {grade}등급
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      );
    }
  }

  const totalReportSearchHits =
    reportSearchResults.matchedSpecimens.length +
    reportSearchResults.matchedKeywords.length +
    reportSearchResults.matchedBadges.length;

  return (
    <div className="space-y-7 pb-20 select-none bg-[#fbfbfb]" id="report-view-container">
      {localToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[260] px-4 py-2 rounded-full bg-black text-white text-xs font-semibold shadow-lg">
          {localToast}
        </div>
      )}

      {/* ========================================================
          0. INLINE REPORT SEARCH RESULTS (D-08 / D-08b)
          ======================================================== */}
      {trimmedReportQuery.length > 0 && (
        <section className="bg-white rounded-[20px] p-4 space-y-4">
          {totalReportSearchHits === 0 ? (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-[#626961] font-medium truncate">
                &lsquo;{trimmedReportQuery}&rsquo;와 일치하는 기록이 없어요
              </p>
              <button
                type="button"
                onClick={() => {
                  setReportSearchText('');
                  onClearSearch?.();
                }}
                className="min-h-[36px] px-3 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[12px] font-bold text-[#202320] shrink-0 cursor-pointer"
              >
                검색어 지우기
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-[#202320] tabular-nums">
                  검색 결과 {totalReportSearchHits}건
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setReportSearchText('');
                    onClearSearch?.();
                  }}
                  className="text-[12px] font-semibold text-[#8c948a] hover:text-[#202320] cursor-pointer"
                >
                  검색어 지우기
                </button>
              </div>

              {reportSearchResults.matchedSpecimens.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#8c948a] tabular-nums">
                    포착한 생물 · {reportSearchResults.matchedSpecimens.length}종
                  </p>
                  <div className="space-y-1.5">
                    {reportSearchResults.matchedSpecimens.slice(0, 4).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onSelectSpecimen(sp)}
                        className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="text-[13px] font-bold text-[#202320] truncate">
                          {getSpeciesPrimaryName(sp, userStats?.language)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {reportSearchResults.matchedKeywords.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#8c948a] tabular-nums">
                    관련 탐험 키워드 · {reportSearchResults.matchedKeywords.length}개
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {reportSearchResults.matchedKeywords.slice(0, 6).map((kw) => (
                      <button
                        key={kw.tag}
                        type="button"
                        onClick={() => setSelectedKeywordTag(kw.tag)}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[12px] font-bold text-[#202320] cursor-pointer"
                      >
                        #{kw.tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {reportSearchResults.matchedBadges.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#8c948a] tabular-nums">
                    관련 뱃지 · {reportSearchResults.matchedBadges.length}개
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {reportSearchResults.matchedBadges.slice(0, 4).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBadgeModal(b)}
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[12px] font-bold text-[#202320] cursor-pointer flex items-center gap-1.5"
                      >
                        <span className={b.isUnlocked ? '' : 'grayscale opacity-40'}>{b.icon}</span>
                        <span>{b.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ========================================================
          1. EXPLORER LEVEL & ECOLOGICAL KPI SUMMARY (D-01)
          ======================================================== */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[22px] font-bold tracking-tight text-[#202320] truncate">
              {titleInfo.activeTitle}
            </h2>
            {onOpenSubscriptionModal && (
              <button
                type="button"
                onClick={() => onOpenSubscriptionModal('general')}
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer ${
                  userStats.isProUser
                    ? 'bg-[#c4eb43] text-[#202320]'
                    : 'bg-[#f4f5f4] text-[#626961] hover:text-[#202320]'
                }`}
              >
                {userStats.isProUser ? 'Pro' : 'Upgrade'}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsPersonaModalOpen(true)}
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#626961] hover:text-[#202320] bg-[#f4f5f4] hover:bg-[#e6e9e5] px-3 py-2 rounded-lg transition-colors cursor-pointer shrink-0 min-h-[44px] whitespace-nowrap"
          >
            <span>유형 변경</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#8c948a]" />
          </button>
        </div>

        {/* Focused Level & XP Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={onOpenQuestModal}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onOpenQuestModal();
          }}
          className="w-full text-left bg-white rounded-[20px] p-4 space-y-2.5 cursor-pointer hover:bg-[#fcfdfc] transition-colors"
          title="클릭하여 레벨 및 전체 뱃지 보기"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[18px] font-bold text-[#202320] tabular-nums">
              Lv.{currentLevel}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAttendance?.();
              }}
              className="min-h-[36px] px-2.5 py-1 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] text-xs font-semibold text-[#202320] tabular-nums inline-flex items-center gap-1 cursor-pointer"
            >
              <span>🔥 연속 출석 {streakDays}일째</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#8c948a]" />
            </button>
          </div>

          <div
            role="progressbar"
            aria-label="탐험 경험치 진행률"
            aria-valuenow={Math.round(levelBarPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2.5 bg-[#f4f5f4] rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-[#c4eb43] rounded-full transition-all duration-500"
              style={{ width: `${levelBarPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs gap-2">
            <span className="font-bold text-[#202320] tabular-nums shrink-0 whitespace-nowrap">
              {exp.toLocaleString()}{' '}
              <span className="font-semibold text-[#8c948a]">/ {nextTierXp.toLocaleString()} XP</span>
            </span>
            <span className="font-semibold text-[#626961] tabular-nums truncate min-w-0">
              {nextTierTitle ? `다음 단계 ${nextTierTitle} · Lv.${nextTierLevel}` : '최고 단계 · 에코마스터'}
            </span>
          </div>
        </div>

        {/* Core Ecological Summary Metrics Strip */}
        <div className="bg-white rounded-[20px] border border-[#e6e9e5] grid grid-cols-3 divide-x divide-[#e6e9e5] py-3 text-center">
          <button
            type="button"
            onClick={onSwitchToCollection}
            className="min-h-[44px] min-w-0 px-2 py-0.5 hover:bg-[#fafbfa] transition-colors cursor-pointer flex flex-col items-center justify-center"
          >
            <span className="text-[17px] font-bold text-[#202320] tabular-nums block whitespace-nowrap">
              {totalObservationLogsCount}회
            </span>
            <span className="text-[11px] font-medium text-[#8c948a] whitespace-nowrap">총 관찰 기록</span>
          </button>
          <button
            type="button"
            onClick={onSwitchToCollection}
            className="min-h-[44px] min-w-0 px-2 py-0.5 hover:bg-[#fafbfa] transition-colors cursor-pointer flex flex-col items-center justify-center"
          >
            <span className="text-[17px] font-bold text-[#202320] tabular-nums block whitespace-nowrap">
              {activeCategoryCount} / 8개
            </span>
            <span className="text-[11px] font-medium text-[#8c948a] whitespace-nowrap">만난 분류군</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuestModal}
            className="min-h-[44px] min-w-0 px-2 py-0.5 hover:bg-[#fafbfa] transition-colors cursor-pointer flex flex-col items-center justify-center"
          >
            <span className="text-[17px] font-bold text-[#202320] tabular-nums block whitespace-nowrap">
              {unlockedBadgesCount} / {totalPolicyBadges}개
            </span>
            <span className="text-[11px] font-medium text-[#8c948a] whitespace-nowrap">획득 뱃지</span>
          </button>
        </div>
      </section>

      {/* ========================================================
          2. CORE ECOLOGICAL CHARTS (Monthly Trend & Biodiversity)
          ======================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Monthly Records Bar Chart */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[18px] font-bold text-[#202320]">월별 기록</h3>
              <p className="text-xs text-[#626961] mt-0.5 tabular-nums">
                {currentMonth}월 {currentMonthCount}회 · 지난달 대비 {monthDiffText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const cur = recent6MonthsSlots[recent6MonthsSlots.length - 1];
                if (cur) setSelectedMonthSlot({ ymKey: cur.ymKey, y: cur.y, m: cur.m });
              }}
              className="min-h-[44px] text-xs font-semibold text-[#626961] hover:text-[#202320] flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
            >
              <span>월간 리포트</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-white rounded-[20px] px-4 pt-5 pb-4">
            <div className="h-36 flex items-end justify-between gap-2.5">
              {recent6MonthsData.map((item) => {
                const heightPct = item.count > 0 ? Math.max(14, Math.round((item.count / maxMonthCount) * 100)) : 6;
                return (
                  <button
                    key={item.ymKey}
                    type="button"
                    onClick={() => setSelectedMonthSlot({ ymKey: item.ymKey, y: item.y, m: item.m })}
                    className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                    title={`${item.y}년 ${item.m}월 기록 상세 보기`}
                  >
                    <span
                      className={`text-[11px] mb-1.5 tabular-nums ${
                        item.isCurrent ? 'font-bold text-[#202320]' : 'font-medium text-[#8c948a]'
                      }`}
                    >
                      {item.count}
                    </span>
                    <div className="w-full max-w-[38px] flex-1 flex items-end">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${heightPct}%` }}
                        transition={{ duration: 0.45, ease: 'easeOut' }}
                        style={{
                          backgroundColor:
                            item.count === 0
                              ? '#f4f5f4'
                              : item.isCurrent
                              ? personaAccentColor
                              : `${personaAccentColor}4D`,
                        }}
                        className="w-full rounded-t-xl transition-opacity group-hover:opacity-85"
                      />
                    </div>
                    <span
                      className={`text-[11px] mt-2 tabular-nums ${
                        item.isCurrent ? 'font-bold text-[#202320]' : 'font-medium text-[#8c948a]'
                      }`}
                    >
                      {item.monthLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Biodiversity Donut + Clean Active Legend (Hidden when 0 collected, D-03) */}
        {collectedList.length > 0 && (
          <section className="space-y-3">
            <div>
              <h3 className="text-[18px] font-bold text-[#202320]">분류 비중</h3>
              <p className="text-xs text-[#626961] mt-0.5 tabular-nums">
                {activeCategoryCount}개 분류 · 총 {collectedList.length}종
              </p>
            </div>

            <div className="bg-white rounded-[20px] p-5 space-y-3.5">
              <div className="flex items-center gap-5">
                <CategoryDonutChart
                  slices={biodiversitySlices}
                  centerValue={`${collectedList.length}종`}
                  centerLabel="관찰 종"
                />

                <div className="flex-1 space-y-2 min-w-0">
                  {(() => {
                    const activeSlices = [...biodiversitySlices]
                      .filter((s) => s.count > 0)
                      .sort((a, b) => b.count - a.count);
                    const displayList = activeSlices.length > 0 ? activeSlices : biodiversitySlices.slice(0, 4);
                    return displayList.map((cat) => {
                      const pct =
                        collectedList.length > 0
                          ? Math.round((cat.count / collectedList.length) * 100)
                          : 0;
                      return (
                        <div key={cat.id} className="flex items-center justify-between text-[12px]">
                          <span className="flex items-center gap-2 text-[#202320] font-medium truncate">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          <span className="font-semibold text-[#626961] tabular-nums shrink-0 ml-2">
                            {cat.count}종{pct > 0 ? ` · ${pct}%` : ''}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {(() => {
                const missingCats = biodiversitySlices.filter((s) => s.count === 0).map((s) => s.name);
                if (missingCats.length === 0 || activeCategoryCount === 0) return null;
                return (
                  <p className="text-[11px] text-[#8c948a] pt-2.5 border-t border-[#f0f1f0] truncate">
                    아직 만나지 않은 분류: {missingCats.join(' · ')}
                  </p>
                );
              })()}
            </div>
          </section>
        )}
      </div>

      {/* ========================================================
          3. TOP 5 EXPLORATION KEYWORDS (Habitat & Trait Analysis)
          ======================================================== */}
      {capturedTagStats.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-[18px] font-bold text-[#202320]">자주 만난 특징 TOP5</h3>
            <p className="text-xs text-[#626961] mt-0.5">
              태그를 눌러 관련 도감을 모아 보세요
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {capturedTagStats.slice(0, 5).map((item) => (
              <button
                key={item.tag}
                type="button"
                onClick={() => setSelectedKeywordTag(item.tag)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#e6e9e5] hover:border-[#202320] text-[13px] font-bold text-[#202320] transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>#{item.tag}</span>
                <span className="font-medium text-[#8c948a] tabular-nums">{item.count}회</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ========================================================
          4. RECENT UNLOCKED BADGES (Hidden when 0 collected, binary status) + TODAY'S QUESTS
          ======================================================== */}
      {collectedList.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[18px] font-bold text-[#202320]">최근 얻은 뱃지</h3>
              <p className="text-xs text-[#626961] mt-0.5 tabular-nums">
                {unlockedBadgesCount} / {totalPolicyBadges}개 획득
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenQuestModal}
              className="min-h-[44px] text-xs font-semibold text-[#626961] hover:text-[#202320] flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
            >
              <span>전체 보기</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {(() => {
              const lockedBadges = ALL_BADGES.filter((b) => !b.isUnlocked);
              const previewList = [
                ...unlockedBadgesList.slice(0, 2),
                ...lockedBadges,
                ...unlockedBadgesList.slice(2),
              ].slice(0, 3);
              return previewList.map((badge) => (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setSelectedBadgeModal(badge)}
                  className="min-w-0 bg-white rounded-[20px] p-3 flex flex-col items-center text-center gap-1.5 hover:bg-[#fcfdfc] transition-colors cursor-pointer"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 ${
                      badge.isUnlocked
                        ? 'bg-[#f4fbdd]'
                        : 'bg-[#f4f5f4]'
                    }`}
                  >
                    <span className={badge.isUnlocked ? '' : 'grayscale opacity-40'}>{badge.icon}</span>
                  </div>
                  <span className="text-xs font-bold text-[#202320] truncate w-full mt-0.5">
                    {badge.title}
                  </span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                      badge.isUnlocked ? 'text-[#6d8911]' : 'text-[#8c948a]'
                    }`}
                  >
                    {badge.isUnlocked ? getTierBadgeLabel(badge.tier) : '미획득'}
                  </span>
                </button>
              ));
            })()}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h3 className="text-[18px] font-bold text-[#202320]">오늘의 퀘스트</h3>
            <span className="text-xs font-medium text-[#626961] tabular-nums">
              {dailyDoneCount} / {dailyQuests.length} 달성
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsDailyQuestsExpanded((v) => !v)}
            className="min-h-[44px] px-2 text-xs font-semibold text-[#626961] hover:text-[#202320] cursor-pointer"
          >
            {isDailyQuestsExpanded ? '접기' : '펼치기'}
          </button>
        </div>

        {isDailyQuestsExpanded && (
          <div className="bg-white rounded-[20px] divide-y divide-[#f0f1f0] overflow-hidden">
            {dailyQuests.map((q) => (
              <div
                key={q.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {q.completed ? (
                    <span className="w-6 h-6 rounded-full bg-[#202320] text-[#c4eb43] flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                    </span>
                  ) : (
                    <span className="w-6 h-6 rounded-full border-2 border-dashed border-[#d2d7d1] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <span
                      className={`text-[14px] block truncate ${
                        q.completed ? 'font-semibold text-[#8c948a]' : 'font-bold text-[#202320]'
                      }`}
                    >
                      {q.title}
                    </span>
                    <span className="text-[11px] text-[#8c948a] block truncate tabular-nums">
                      {q.desc}
                    </span>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold shrink-0 tabular-nums whitespace-nowrap ${
                    q.completed ? 'text-[#6d8911]' : 'text-[#202320]'
                  }`}
                >
                  {q.completed ? '완료' : `+${q.xpReward} XP`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ================= BADGE DETAIL MODAL (47) ================= */}
      <AnimatePresence>
        {selectedBadgeModal && (
          <div
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/50 backdrop-blur-xs"
            onClick={() => setSelectedBadgeModal(null)}
          >
            <motion.div
              initial={{ y: 30, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 30, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[360px] bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-6 shadow-2xl border border-[#e6e9e5] select-none space-y-4"
            >
              <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto sm:hidden" />

              <div>
                <h3 className="text-[20px] font-bold text-[#202320]">{selectedBadgeModal.title}</h3>
                <p className="text-xs text-[#8c948a] mt-0.5">
                  {selectedBadgeModal.category} 뱃지 ·{' '}
                  {selectedBadgeModal.isUnlocked
                    ? `${selectedBadgeModal.unlockedAt || '최근'} 획득`
                    : '미획득'}
                </p>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-24 h-24 rounded-[22px] shrink-0 flex items-center justify-center text-4xl border bg-[#f4f5f4] border-[#e6e9e5]">
                  <span className={selectedBadgeModal.isUnlocked ? '' : 'grayscale opacity-40'}>
                    {selectedBadgeModal.icon}
                  </span>
                </div>

                <div className="flex-1 min-w-0 space-y-2 pt-0.5">
                  <p className="text-xs font-semibold text-[#626961] tabular-nums">
                    {getTierBadgeLabel(selectedBadgeModal.tier)} · +{selectedBadgeModal.xpReward} XP ·{' '}
                    {selectedBadgeModal.isUnlocked ? '획득' : '미획득'}
                  </p>
                  <p className="text-[13px] text-[#202320] font-medium leading-snug">
                    {selectedBadgeModal.desc}
                  </p>
                </div>
              </div>

              <div className="bg-[#f4f5f4] rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-bold text-[#8c948a] block uppercase tracking-wide">TIP</span>
                <p className="text-[13px] text-[#202320] leading-relaxed">
                  {selectedBadgeModal.isUnlocked
                    ? '획득한 뱃지는 리포트와 뱃지함에서 언제든 자랑할 수 있어요.'
                    : selectedBadgeModal.tip}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                {selectedBadgeModal.isUnlocked && showShare && (
                  <button
                    type="button"
                    onClick={() => {
                      const b = selectedBadgeModal;
                      setSelectedBadgeModal(null);
                      setShareBadgeModal(b);
                    }}
                    className="w-full h-13 bg-white hover:bg-[#f4f5f4] border border-[#e6e9e5] text-[#202320] font-bold text-[15px] rounded-2xl transition-colors cursor-pointer"
                  >
                    뱃지 자랑하기
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedBadgeModal(null)}
                  className="w-full h-13 bg-black hover:bg-[#202320] text-white font-bold text-[15px] rounded-2xl transition-colors cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= BADGE SHARE SHEET (F-13) ================= */}
      <AnimatePresence>
        {shareBadgeModal && (
          <div
            className="fixed inset-0 z-[210] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs"
            onClick={() => setShareBadgeModal(null)}
          >
            <motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-6 shadow-2xl border border-[#e6e9e5] space-y-4"
            >
              <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto sm:hidden" />

              <div className="flex items-center justify-between">
                <h3 className="text-[20px] font-bold text-[#202320]">공유하기</h3>
                <button
                  type="button"
                  onClick={() => setShareBadgeModal(null)}
                  className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-[#f4f5f4] rounded-[24px] p-6 flex items-center justify-center">
                <div className="w-[230px] rounded-[22px] bg-gradient-to-b from-[#fafafa] via-[#f0f1ef] to-[#e4e6e3] border border-[#d9dcd7] shadow-lg p-4 text-center space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-[#626961]">
                    <span className="font-bold text-[#202320]">Moalog</span>
                    <span className="tabular-nums">{shareBadgeModal.unlockedAt || '2026.11'}</span>
                  </div>

                  <div className="w-24 h-24 mx-auto rounded-full bg-white border-4 border-[#d9b85f] shadow-md flex items-center justify-center text-5xl">
                    {shareBadgeModal.icon}
                  </div>

                  <div className="space-y-1">
                    <h4 className="text-[16px] font-bold text-[#202320]">{shareBadgeModal.title}</h4>
                    <p className="text-[11px] text-[#626961] leading-snug">{shareBadgeModal.desc}</p>
                  </div>

                  <span className="inline-block px-3 py-1 rounded-full bg-[#e6e9e5] text-[11px] font-semibold text-[#555c54]">
                    {safeNickname}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShareBadgeModal(null);
                    triggerToast('뱃지 카드를 기기에 저장했어요');
                  }}
                  className="h-13 rounded-2xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-[15px] font-bold cursor-pointer"
                >
                  저장
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const text = `모아로그에서 '${shareBadgeModal.title}' 뱃지를 얻었어요!`;
                    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                      try {
                        await navigator.share({ title: shareBadgeModal.title, text });
                      } catch {}
                    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      try {
                        await navigator.clipboard.writeText(text);
                      } catch {}
                    }
                    setShareBadgeModal(null);
                    triggerToast('뱃지 자랑하기 카드가 공유되었어요');
                  }}
                  className="h-13 rounded-2xl bg-black hover:bg-[#202320] text-white text-[15px] font-bold cursor-pointer"
                >
                  공유하기
                </button>
              </div>

              <p className="text-center text-[11px] text-[#8c948a]">
                공유 이미지에는 닉네임과 뱃지만 담겨요
              </p>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ================= PERSONA OVERRIDE MODAL ================= */}
      <AnimatePresence>
        {isPersonaModalOpen && (
          <div
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsPersonaModalOpen(false)}
          >
            <motion.div
              initial={{ y: '100%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-6 shadow-xl max-h-[85vh] flex flex-col border border-[#e6e9e5] select-none overflow-hidden"
            >
              <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto mb-3 sm:hidden shrink-0" />
              <div className="flex items-center justify-between pb-3 border-b border-[#e6e9e5] shrink-0">
                <div>
                  <h3 className="text-[18px] font-bold text-[#202320]">탐험가 유형 선택</h3>
                  <p className="text-xs text-[#626961] mt-0.5">내 대표 칭호와 추천 도감이 맞춤 변경돼요</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPersonaModalOpen(false)}
                  className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] hover:text-[#202320] cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 py-4 overflow-y-auto flex-1 scrollbar-none">
                {Object.entries(NATURALIST_PERSONAS).map(([key, p]) => {
                  const isSelected = activePersonaKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onUpdatePersona(key as NaturalistPersona);
                        setIsPersonaModalOpen(false);
                      }}
                      className={`w-full p-4 rounded-[20px] text-left transition-all flex items-center gap-3.5 cursor-pointer ${
                        isSelected
                          ? 'bg-white border-2 border-black'
                          : 'bg-white border border-[#e6e9e5] hover:border-[#d2d7d1]'
                      }`}
                    >
                      <PersonaBadgeIcon persona={key as NaturalistPersona} size="md" />

                      <div className="flex-1 min-w-0">
                        <h4 className="text-[15px] font-bold text-[#202320] truncate">{p.title}</h4>
                        <p className="text-xs text-[#626961] mt-0.5 leading-relaxed">{p.description}</p>
                      </div>

                      {isSelected && (
                        <div className="w-6 h-6 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}

        {/* Dedicated Report Search Modal */}
        {isReportSearchOpen && (
          <div
            className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] sm:p-4"
            onClick={() => setIsReportSearchOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-t-[24px] sm:rounded-[24px] border border-[#e6e9e5] shadow-2xl flex flex-col max-h-[86vh] overflow-hidden"
            >
              {/* Modal Header + Sticky Search Input */}
              <div className="p-4 border-b border-[#efefef] space-y-3 bg-white shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[17px] font-bold text-[#202320]">리포트 검색</h3>
                    <p className="text-xs text-[#8c948a]">
                      관찰 생물, 탐험 키워드, 획득 뱃지를 한 번에 찾아요
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsReportSearchOpen(false)}
                    className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] cursor-pointer shrink-0"
                    aria-label="리포트 검색 닫기"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-[#8c948a] absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    value={reportSearchText}
                    onChange={(e) => setReportSearchText(e.target.value)}
                    placeholder="생물 이름, 서식지, 키워드, 뱃지 검색..."
                    className="w-full h-11 pl-10 pr-10 rounded-2xl bg-[#f4f5f4] border border-transparent focus:border-[#cfd4ce] focus:bg-white text-[14px] font-medium text-[#202320] placeholder-[#8c948a] outline-none transition-colors"
                  />
                  {reportSearchText && (
                    <button
                      type="button"
                      onClick={() => {
                        setReportSearchText('');
                        onClearSearch?.();
                      }}
                      className="w-8 h-8 rounded-full hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] absolute right-1.5 cursor-pointer"
                      aria-label="검색어 지우기"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Search Body */}
              <div className="p-4 overflow-y-auto space-y-5 flex-1">
                {!trimmedReportQuery ? (
                  <div className="space-y-5">
                    {/* Quick Keyword Suggestions */}
                    {capturedTagStats.length > 0 && (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-[#626961]">추천 탐험 키워드</p>
                        <div className="flex flex-wrap gap-2">
                          {capturedTagStats.slice(0, 8).map((kw) => (
                            <button
                              key={kw.tag}
                              type="button"
                              onClick={() => setReportSearchText(kw.tag)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-xs font-semibold text-[#202320] cursor-pointer tabular-nums"
                            >
                              {kw.tag} · {kw.count}회
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quick Recent Species */}
                    {collectedList.length > 0 ? (
                      <div className="space-y-2.5">
                        <p className="text-xs font-semibold text-[#626961] tabular-nums">
                          최근 관찰 생물 · {collectedList.length}종
                        </p>
                        <div className="space-y-2">
                          {collectedList.slice(0, 4).map((sp) => {
                            const thumb = sp.originalImage || sp.stickerImage || sp.observations?.[0]?.photoUrl;
                            const obsCount = Math.max(1, sp.observations?.length || 1);
                            const score = getSpecimenScore(sp);
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                onClick={() => {
                                  setIsReportSearchOpen(false);
                                  onSelectSpecimen(sp);
                                }}
                                className="w-full rounded-2xl bg-[#fbfbfb] border border-[#e6e9e5] hover:border-[#cfd4ce] p-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-11 h-11 rounded-xl bg-[#f4f5f4] overflow-hidden shrink-0 flex items-center justify-center">
                                    {thumb ? (
                                      <img
                                        src={thumb}
                                        alt={sp.koreanName}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <Camera className="w-4 h-4 text-[#8c948a]" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <span className="text-[14px] font-bold text-[#202320] block truncate">
                                      {getSpeciesPrimaryName(sp, userStats?.language)}
                                    </span>
                                    <span className="text-xs text-[#8c948a] block truncate tabular-nums">
                                      {getSpeciesTaxonomyCategoryLabel(sp.category)} · 포착 {obsCount}회 · {getScoreGrade(score)}등급
                                    </span>
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="py-6 text-center space-y-2 bg-[#fbfbfb] rounded-2xl border border-[#efefef]">
                        <p className="text-xs text-[#626961]">
                          아직 수집된 생물이 없어요.
                        </p>
                        <p className="text-xs text-[#8c948a] font-medium">
                          하단 가운데 렌즈 버튼을 눌러 첫 야생 생물을 포착해 보세요.
                        </p>
                      </div>
                    )}
                  </div>
                ) : totalReportSearchHits === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className="text-[14px] font-bold text-[#202320]">
                      '{trimmedReportQuery}'에 맞는 리포트 기록이 없어요
                    </p>
                    <p className="text-xs text-[#8c948a]">
                      다른 생물 이름, 서식지, 키워드 또는 뱃지 이름으로 검색해 보세요.
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReportSearchText('');
                          onClearSearch?.();
                        }}
                        className="h-10 px-4 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                      >
                        검색어 지우기
                      </button>
                      {onSwitchToCollection && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsReportSearchOpen(false);
                            onSwitchToCollection();
                          }}
                          className="h-10 px-4 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-xs font-bold cursor-pointer"
                        >
                          나의 도감으로 이동
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <p className="text-xs font-semibold text-[#626961] tabular-nums">
                      총 {totalReportSearchHits}건의 기록을 찾았어요
                    </p>

                    {reportSearchResults.matchedSpecimens.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#626961] tabular-nums">
                          관찰 생물 · {reportSearchResults.matchedSpecimens.length}종
                        </p>
                        <div className="space-y-2">
                          {reportSearchResults.matchedSpecimens.map((sp) => {
                            const thumb = sp.originalImage || sp.stickerImage || sp.observations?.[0]?.photoUrl;
                            const obsCount = Math.max(1, sp.observations?.length || 1);
                            const score = getSpecimenScore(sp);
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                onClick={() => {
                                  setIsReportSearchOpen(false);
                                  onSelectSpecimen(sp);
                                }}
                                className="w-full rounded-2xl bg-[#fbfbfb] border border-[#e6e9e5] hover:border-[#cfd4ce] p-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-11 h-11 rounded-xl bg-[#f4f5f4] overflow-hidden shrink-0 flex items-center justify-center">
                                    {thumb ? (
                                      <img
                                        src={thumb}
                                        alt={sp.koreanName}
                                        referrerPolicy="no-referrer"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <Camera className="w-4 h-4 text-[#8c948a]" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <span className="text-[14px] font-bold text-[#202320] block truncate">
                                      {getSpeciesPrimaryName(sp, userStats?.language)}
                                    </span>
                                    <span className="text-xs text-[#8c948a] block truncate tabular-nums">
                                      {getSpeciesTaxonomyCategoryLabel(sp.category)} · 포착 {obsCount}회 · {getScoreGrade(score)}등급
                                    </span>
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {reportSearchResults.matchedKeywords.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#626961] tabular-nums">
                          탐험 키워드 · {reportSearchResults.matchedKeywords.length}개
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {reportSearchResults.matchedKeywords.map((kw) => (
                            <button
                              key={kw.tag}
                              type="button"
                              onClick={() => {
                                setIsReportSearchOpen(false);
                                setSelectedKeywordTag(kw.tag);
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-xs font-bold text-[#202320] cursor-pointer tabular-nums"
                            >
                              {kw.tag} · {kw.count}회
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {reportSearchResults.matchedBadges.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#626961] tabular-nums">
                          관련 뱃지 · {reportSearchResults.matchedBadges.length}개
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {reportSearchResults.matchedBadges.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setIsReportSearchOpen(false);
                                setSelectedBadgeModal(b);
                              }}
                              className="p-2.5 rounded-xl bg-[#fbfbfb] border border-[#e6e9e5] hover:border-[#cfd4ce] flex items-center gap-2.5 text-left cursor-pointer"
                            >
                              <span className={`text-lg shrink-0 ${b.isUnlocked ? '' : 'grayscale opacity-45'}`}>
                                {b.icon}
                              </span>
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-[#202320] block truncate">
                                  {b.title}
                                </span>
                                <span className="text-[11px] text-[#8c948a] block truncate">
                                  {b.isUnlocked ? '획득 완료' : '미획득'}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

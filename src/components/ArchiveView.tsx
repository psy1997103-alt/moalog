import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowUpDown,
  ChevronDown,
  Check,
  Sticker,
  ImageIcon,
  ChevronRight,
  HelpCircle,
  Camera,
  Flame,
  MapPin,
  Volume2,
  X,
  Download,
  ChevronLeft,
  Clock,
  Share2,
  Trash2,
  Compass,
  Feather,
  Leaf,
  Cat,
  Bug,
  BarChart3,
  Sun,
  Droplets,
  Fish,
  Sparkles,
  Search,
  Lock,
  LockOpen,
  Settings,
  Gift,
  BookOpen,
} from 'lucide-react';
import { Specimen, UserStats, SpecimenCategory, NaturalistPersona, UserAccount } from '../types';
import { NATURALIST_PERSONAS } from '../data/personas';
import type { ProUpsellContext } from './SubscriptionModal';

const ReportView = React.lazy(() =>
  import('./ReportView').then((m) => ({ default: m.ReportView }))
);
import {
  GestureArchiveCollection,
  getCategoryDisplayLabel,
  resolveSpecimenOrder,
} from './GestureArchiveCollection';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import {
  DOMESTIC_CORE_DEX_TOTAL,
  classifySpecimenCatalogScope,
  formatSpeciesDisplayName,
  getSpeciesEnglishName,
  getSpeciesPrimaryName,
} from '../utils/speciesNameHelper';
import { formatSpecimenNoUpper } from '../utils/specimenNumber';
import { BASE_FREE_SLOTS, getFreeSlotSummary } from '../utils/referralEvent';
import { getUnder14DesignFlags } from '../utils/levelPolicy';
import { getAppFeatureFlags } from '../utils/launchPolicy';
import { getLocalDateKey, getTodaysQuests } from '../utils/dailyQuests';

const personaToCategory: Record<string, string> = {
  botanist: 'plants',
  plants: 'plants',
  birder: 'birds',
  birds: 'birds',
  entomologist: 'insects',
  insects: 'insects',
  mammalogist: 'mammals',
  mammals: 'mammals',
  herpetologist: 'herptiles',
  reptiles: 'herptiles',
  amphibians: 'herptiles',
  ichthyologist: 'fishes',
  fishes: 'fishes',
  mycologist: 'fungi',
  fungi: 'fungi',
  invertebrates: 'invertebrates',
};

function matchesArchiveCategory(
  category: string | undefined,
  targetCat: SpecimenCategory | 'invertebrates' | 'herptiles',
): boolean {
  if (targetCat === 'all') return true;
  if (targetCat === 'invertebrates') {
    return category === 'arachnids' || category === 'mollusks' || category === 'crustaceans';
  }
  if (targetCat === 'herptiles') {
    return category === 'amphibians' || category === 'reptiles';
  }
  return category === targetCat;
}

function parseObsDateTime(dateStr?: string, timeStr?: string): number {
  if (!dateStr) return 0;
  const dateMatch = dateStr.replace(/-/g, '.').match(/(\d{4})\.(\d{1,2})\.(\d{1,2})/);
  if (!dateMatch) {
    const fallback = Date.parse(dateStr);
    return Number.isFinite(fallback) ? fallback : 0;
  }
  const year = parseInt(dateMatch[1], 10);
  const month = parseInt(dateMatch[2], 10) - 1;
  const day = parseInt(dateMatch[3], 10);
  let hour = 0;
  let minute = 0;
  if (timeStr) {
    const isPm = timeStr.includes('오후');
    const isAm = timeStr.includes('오전');
    const timeMatch = timeStr.match(/(\d{1,2}):(\d{1,2})/);
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      minute = parseInt(timeMatch[2], 10);
      if (isPm && hour < 12) hour += 12;
      if (isAm && hour === 12) hour = 0;
    }
  }
  return new Date(year, month, day, hour, minute).getTime();
}

function getSpecimenLatestTimestamp(sp: Specimen): number {
  const obsList = sp.observations || [];
  if (obsList.length === 0) return 0;
  return obsList.reduce((max, obs) => Math.max(max, parseObsDateTime(obs.date, obs.time)), 0);
}

function getSpecimenFirstTimestamp(sp: Specimen): number {
  const obsList = sp.observations || [];
  if (obsList.length === 0) return 0;
  return obsList.reduce((min, obs) => {
    const t = parseObsDateTime(obs.date, obs.time);
    if (t <= 0) return min;
    return min === 0 ? t : Math.min(min, t);
  }, 0);
}

function getSpecimenBestScore(sp: Specimen): number {
  const obsList = sp.observations || [];
  let best = 0;
  obsList.forEach((o) => {
    const s =
      typeof o.photoScore === 'number' && o.photoScore > 0
        ? o.photoScore
        : o.analysisMetadata?.imageClarityScore || 0;
    if (s > best) best = s;
  });
  return best > 0 ? best : sp.confidence || 0;
}

interface ArchiveViewProps {
  specimens: Specimen[];
  pendingSpecimens: Specimen[];
  searchQuery: string;
  onSearchChange?: (q: string) => void;
  onSelectSpecimen: (sp: Specimen) => void;
  onDeleteMultipleSpecimens?: (ids: string[]) => void;
  onOpenLens: () => void;
  filterTaxonomy: string | null;
  onClearTaxonomyFilter: () => void;
  userStats: UserStats;
  onOpenMyPage: () => void;
  onUpdatePersona?: (persona: NaturalistPersona) => void;
  onOpenQuestModal: () => void;
  onOpenAttendance?: () => void;
  onOpenSubscriptionModal?: (context?: ProUpsellContext) => void;
  onOpenInviteEvent?: () => void;
  userAccount?: UserAccount;
  onOpenLoginModal?: () => void;
  onDetailCategoryChange?: (isOpen: boolean) => void;
  onSubTabChange?: (tab: 'collection' | 'report') => void;
  openReportSearchNonce?: number;
  onLoadExampleSpecimens?: () => void;
  availableExampleCount?: number;
}

export function ArchiveView({
  specimens,
  pendingSpecimens,
  searchQuery,
  onSearchChange,
  onSelectSpecimen,
  onDeleteMultipleSpecimens,
  onOpenLens,
  filterTaxonomy,
  onClearTaxonomyFilter,
  userStats,
  onOpenMyPage,
  onUpdatePersona,
  onOpenQuestModal,
  onOpenAttendance,
  onOpenSubscriptionModal,
  onOpenInviteEvent,
  userAccount,
  onOpenLoginModal,
  onDetailCategoryChange,
  onSubTabChange,
  openReportSearchNonce = 0,
  onLoadExampleSpecimens,
  availableExampleCount = 0,
}: ArchiveViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<'collection' | 'report'>('collection');
  const [selectedCategory, setSelectedCategory] = useState<SpecimenCategory>(() => {
    const currentPersonaId = userStats?.persona || 'general';
    const primary = personaToCategory[currentPersonaId] as SpecimenCategory | undefined;
    if (!primary) return 'all';
    const collected = (specimens || []).filter((s) => s.isCollected && !s.isPending);
    if (!collected.some((s) => matchesArchiveCategory(s.category, primary))) {
      return 'all';
    }
    return primary;
  });

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('moalog_archive_scroll');
      if (saved) {
        window.scrollTo(0, parseInt(saved, 10));
      }
    } catch {}

    const handleScroll = () => {
      try {
        sessionStorage.setItem('moalog_archive_scroll', String(window.scrollY));
      } catch {}
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const currentPersonaId = userStats?.persona || 'general';
    const primary = personaToCategory[currentPersonaId] as SpecimenCategory | undefined;
    if (!primary) {
      setSelectedCategory('all');
      return;
    }
    const collected = (specimens || []).filter((s) => s.isCollected && !s.isPending);
    if (!collected.some((s) => matchesArchiveCategory(s.category, primary))) {
      setSelectedCategory('all');
    } else {
      setSelectedCategory(primary);
    }
  }, [userStats?.persona]);
  const [sortMode, setSortMode] = useState<'latest' | 'dex_number' | 'most_observed' | 'grade_desc' | 'korean_alpha'>('latest');
  const [catalogScope, setCatalogScope] = useState<'all' | 'domestic' | 'global_special'>('all');
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [displayMode, setDisplayMode] = useState<'gallery' | 'sticker'>('gallery');
  const [detailCategory, setDetailCategory] = useState<SpecimenCategory | null>(null);
  const [detailOrderTab, setDetailOrderTab] = useState<string>('all');
  const [isDetailSearchOpen, setIsDetailSearchOpen] = useState(false);
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isMultiDeleteConfirmOpen, setIsMultiDeleteConfirmOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [currentShareCardIndex, setCurrentShareCardIndex] = useState(0);
  const [shareCopyToast, setShareCopyToast] = useState<string | null>(null);
  const [expandedSpeciesId, setExpandedSpeciesId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [questRevision, setQuestRevision] = useState(0);
  const [questCardIdx, setQuestCardIdx] = useState(0);
  const [isQuestBarCollapsed, setIsQuestBarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('moalog_quest_bar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [questDoneDismissedDate, setQuestDoneDismissedDate] = useState(() => {
    try {
      return localStorage.getItem('moalog_quest_bar_done_dismissed') || '';
    } catch {
      return '';
    }
  });
  const [isExpiredNoticeOpen, setIsExpiredNoticeOpen] = useState(false);

  useEffect(() => {
    onDetailCategoryChange?.(detailCategory !== null);
  }, [detailCategory, onDetailCategoryChange]);

  useEffect(() => {
    if (activeSubTab !== 'collection' && detailCategory !== null) {
      setDetailCategory(null);
    }
  }, [activeSubTab, detailCategory]);

  useEffect(() => {
    onSubTabChange?.(activeSubTab);
    return () => {
      onSubTabChange?.('collection');
    };
  }, [activeSubTab, onSubTabChange]);

  const longPressTimeout = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'plants':
        return '🌿';
      case 'insects':
        return '🐞';
      case 'birds':
        return '🕊️';
      case 'invertebrates':
      case 'arachnids':
        return '🕷️';
      case 'mollusks':
        return '🐚';
      case 'crustaceans':
        return '🦀';
      case 'mammals':
        return '🐿️';
      case 'herptiles':
      case 'amphibians':
        return '🐸';
      case 'reptiles':
        return '🦎';
      case 'fishes':
        return '🐟';
      case 'fungi':
        return '🍄';
      default:
        return '🌿';
    }
  };



  const currentPersonaId = userStats?.persona || 'general';
  const primaryCatId = personaToCategory[currentPersonaId] || null;

  const baseCategories = [
    { id: 'plants', label: '식물', icon: Leaf },
    { id: 'insects', label: '곤충', icon: Bug },
    { id: 'birds', label: '조류', icon: Feather },
    { id: 'invertebrates', label: '거미&연체', icon: Sparkles },
    { id: 'mammals', label: '포유류', icon: Cat },
    { id: 'herptiles', label: '양서&파충류', icon: Droplets },
    { id: 'fishes', label: '어류', icon: Fish },
    { id: 'fungi', label: '균류', icon: Sparkles },
  ];

  let orderedCats = [...baseCategories];
  if (primaryCatId) {
    const idx = orderedCats.findIndex(c => c.id === primaryCatId);
    if (idx > -1) {
      const [matched] = orderedCats.splice(idx, 1);
      orderedCats.unshift(matched);
    }
  }

  const safeSpecimens = specimens || [];
  const safePendingSpecimens = pendingSpecimens || [];
  const userCollectedList = safeSpecimens.filter((s) => s.isCollected && !s.isPending);
  const domesticCollectedList = userCollectedList.filter(
    (s) => classifySpecimenCatalogScope(s) === 'domestic'
  );
  const globalSpecialCollectedList = userCollectedList.filter(
    (s) => classifySpecimenCatalogScope(s) === 'global_special'
  );
  const domesticCompletionPct = ((domesticCollectedList.length / DOMESTIC_CORE_DEX_TOTAL) * 100).toFixed(2);
  const slotSummary = getFreeSlotSummary(userStats, userCollectedList.length);
  const { under14: isUnder14 } = getUnder14DesignFlags(userAccount);
  const { friendInviteActive } = getAppFeatureFlags(userAccount);

  useEffect(() => {
    const onQuestsUpdated = () => setQuestRevision((n) => n + 1);
    window.addEventListener('moalog_quests_updated', onQuestsUpdated);
    return () => window.removeEventListener('moalog_quests_updated', onQuestsUpdated);
  }, []);

  useEffect(() => {
    if (userStats.isProUser) return;
    try {
      const wasPro = localStorage.getItem('moalog_was_pro_user') === 'true';
      const seenExpired = localStorage.getItem('moalog_expired_notice_seen') === 'true';
      if ((slotSummary.isOverLimit || wasPro) && !seenExpired) {
        setIsExpiredNoticeOpen(true);
      }
    } catch {}
  }, [userStats.isProUser, slotSummary.isOverLimit]);

  const todayQuestKey = getLocalDateKey(new Date());
  const todaysQuests = React.useMemo(() => {
    void questRevision;
    return getTodaysQuests(userStats, userAccount, slotSummary.isFull);
  }, [questRevision, userStats, userAccount, slotSummary.isFull]);

  const orderedDailyQuests = React.useMemo(() => {
    const pending = todaysQuests.filter((q) => !q.completed);
    const done = todaysQuests.filter((q) => q.completed);
    return [...pending, ...done];
  }, [todaysQuests]);

  const dailyDoneCount = todaysQuests.filter((q) => q.completed).length;
  const allQuestsDoneToday = todaysQuests.length > 0 && dailyDoneCount === todaysQuests.length;
  const showQuestBar =
    orderedDailyQuests.length > 0 &&
    (!allQuestsDoneToday || questDoneDismissedDate !== todayQuestKey);

  useEffect(() => {
    if (questCardIdx >= orderedDailyQuests.length && orderedDailyQuests.length > 0) {
      setQuestCardIdx(0);
    }
  }, [questCardIdx, orderedDailyQuests.length]);

  const capturedCategories = orderedCats.filter((cat) =>
    userCollectedList.some((sp) => matchesArchiveCategory(sp.category, cat.id as SpecimenCategory))
  );

  useEffect(() => {
    if (
      selectedCategory !== 'all' &&
      !capturedCategories.some((cat) => cat.id === selectedCategory)
    ) {
      setSelectedCategory('all');
    }
  }, [selectedCategory, capturedCategories]);

  const availableCategories = [
    { id: 'all', label: '전체', icon: Compass },
    ...(primaryCatId ? capturedCategories.filter(c => c.id === primaryCatId) : []),
    ...capturedCategories.filter(c => c.id !== primaryCatId),
  ];

  const tabsRef = useRef<HTMLDivElement>(null);
  const isMouseDownTabs = useRef(false);
  const startX = useRef(0);
  const scrollLeftPos = useRef(0);
  const hasDraggedTabs = useRef(false);

  const handleTabsMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    isMouseDownTabs.current = true;
    hasDraggedTabs.current = false;
    startX.current = e.pageX - (tabsRef.current?.offsetLeft || 0);
    scrollLeftPos.current = tabsRef.current?.scrollLeft || 0;
  };

  const handleTabsMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMouseDownTabs.current || !tabsRef.current) return;
    const x = e.pageX - (tabsRef.current.offsetLeft || 0);
    const walk = (x - startX.current) * 1.5;
    if (Math.abs(walk) > 5) {
      hasDraggedTabs.current = true;
    }
    tabsRef.current.scrollLeft = scrollLeftPos.current - walk;
  };

  const handleTabsMouseUpOrLeave = () => {
    isMouseDownTabs.current = false;
  };

  const handlePointerDown = (id: string) => {
    longPressTimeout.current = setTimeout(() => {
      setIsMultiSelectMode(true);
      setSelectedIds([id]);
    }, 700);
  };

  const handlePointerUp = () => {
    if (longPressTimeout.current) {
      clearTimeout(longPressTimeout.current);
    }
  };

  const handleSpecimenClick = (sp: Specimen) => {
    if (isMultiSelectMode) {
      setSelectedIds((prev) =>
        prev.includes(sp.id) ? prev.filter((id) => id !== sp.id) : [...prev, sp.id]
      );
    } else {
      onSelectSpecimen(sp);
    }
  };

  const handleSimulateBirdAudio = (id: string, description: string) => {
    if (playingAudioId === id) {
      if (oscillatorRef.current) {
        try {
          oscillatorRef.current.stop();
        } catch {}
        oscillatorRef.current = null;
      }
      setPlayingAudioId(null);
      return;
    }

    if (oscillatorRef.current) {
      try {
        oscillatorRef.current.stop();
      } catch {}
    }

    setPlayingAudioId(id);

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio not supported');
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillatorRef.current = osc;

      if ((description || '').includes('짹')) {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2500, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.15);
        gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        
        osc.start();
        setTimeout(() => {
          setPlayingAudioId(null);
        }, 1200);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1200, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1800, ctx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.08, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        
        osc.start();
        setTimeout(() => {
          setPlayingAudioId(null);
        }, 1500);
      }
    } catch {
      if (typeof window !== 'undefined' && 'SpeechSynthesisUtterance' in window && window.speechSynthesis) {
        try {
          const UtteranceClass = (window as any).SpeechSynthesisUtterance;
          if (UtteranceClass) {
            const utterance = new UtteranceClass(description);
            utterance.lang = 'ko-KR';
            utterance.rate = 1.2;
            utterance.onend = () => setPlayingAudioId(null);
            window.speechSynthesis.speak(utterance);
          }
        } catch {
          setPlayingAudioId(null);
        }
      } else {
        setPlayingAudioId(null);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (oscillatorRef.current) {
        try {
          oscillatorRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const activeCategoryScope = detailCategory ?? selectedCategory;

  const matchesSearchTerm = (sp: Specimen, rawQuery: string): boolean => {
    const q = rawQuery.toLowerCase().trim();
    if (!q) return true;
    const eng = getSpeciesEnglishName(sp).toLowerCase();
    const localized = getSpeciesPrimaryName(sp, userStats?.language).toLowerCase();
    return (
      (sp.koreanName || '').toLowerCase().includes(q) ||
      localized.includes(q) ||
      eng.includes(q) ||
      (sp.scientificName || '').toLowerCase().includes(q) ||
      (sp.family || '').toLowerCase().includes(q) ||
      (sp.habitatType || '').toLowerCase().includes(q) ||
      Boolean(sp.traitChips && sp.traitChips.some((t) => (t || '').toLowerCase().includes(q)))
    );
  };

  const filteredCollectedList = safeSpecimens.filter((sp) => {
    if (!sp.isCollected || sp.isPending) return false;

    if (filterTaxonomy && !sp.taxonomyPath?.includes(filterTaxonomy) && sp.family !== filterTaxonomy) {
      return false;
    }

    if (!matchesArchiveCategory(sp.category, activeCategoryScope)) {
      return false;
    }

    if (catalogScope !== 'all' && classifySpecimenCatalogScope(sp) !== catalogScope) {
      return false;
    }

    return matchesSearchTerm(sp, searchQuery);
  });

  const allCategorySearchMatchCount =
    searchQuery.trim() && activeCategoryScope !== 'all'
      ? userCollectedList.filter((sp) => matchesSearchTerm(sp, searchQuery)).length
      : 0;

  const detailOrderTabs = detailCategory
    ? Array.from(
        new Set(
          filteredCollectedList.map((sp) => resolveSpecimenOrder(sp).orderName)
        )
      )
    : [];

  const currentPersona = NATURALIST_PERSONAS[userStats?.persona || 'general'] || NATURALIST_PERSONAS.general;
  const personaRecommendedCats = currentPersona?.recommendedCategories || [];

  const sortedList = [...filteredCollectedList];
  if (sortMode === 'dex_number') {
    sortedList.sort((a, b) => {
      const timeA = getSpecimenFirstTimestamp(a);
      const timeB = getSpecimenFirstTimestamp(b);
      if (timeA !== timeB && (timeA > 0 || timeB > 0)) {
        if (timeA === 0) return 1;
        if (timeB === 0) return -1;
        return timeA - timeB;
      }
      const numA = parseInt((a.number || '').replace(/\D/g, ''), 10) || 0;
      const numB = parseInt((b.number || '').replace(/\D/g, ''), 10) || 0;
      if (numA !== numB) return numA - numB;
      return a.koreanName.localeCompare(b.koreanName, 'ko-KR');
    });
  } else if (sortMode === 'latest') {
    sortedList.sort((a, b) => {
      const timeDiff = getSpecimenLatestTimestamp(b) - getSpecimenLatestTimestamp(a);
      if (timeDiff !== 0) return timeDiff;
      const numA = parseInt((a.number || '').replace(/\D/g, ''), 10) || 0;
      const numB = parseInt((b.number || '').replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  } else if (sortMode === 'most_observed') {
    sortedList.sort((a, b) => {
      const countDiff = (b.observations?.length || 1) - (a.observations?.length || 1);
      if (countDiff !== 0) return countDiff;
      return getSpecimenLatestTimestamp(b) - getSpecimenLatestTimestamp(a);
    });
  } else if (sortMode === 'grade_desc') {
    sortedList.sort((a, b) => {
      const scoreDiff = getSpecimenBestScore(b) - getSpecimenBestScore(a);
      if (scoreDiff !== 0) return scoreDiff;
      return getSpecimenLatestTimestamp(b) - getSpecimenLatestTimestamp(a);
    });
  } else if (sortMode === 'korean_alpha') {
    sortedList.sort((a, b) => a.koreanName.localeCompare(b.koreanName, 'ko-KR'));
  }

  const selectedForShareSpecimens = safeSpecimens.filter((s) => (selectedIds || []).includes(s.id));
  const showCategoryTabs =
    activeSubTab === 'collection' && !filterTaxonomy && capturedCategories.length > 0;

  return (
    <div className="bg-[#fbfbfb] pb-24" id="archive-view-container">
      {detailCategory ? (
        /* ================= [DETAIL SUB-VIEW] 자세히 > 카테고리 세부 분류 화면 ================= */
        <div className="max-w-4xl mx-auto">
          {/* Top Header: <  |  카테고리명  |  Search + Settings */}
          <header className="sticky top-0 z-30 bg-[#fbfbfb]/95 backdrop-blur-xs px-4 pt-3 pb-2">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDetailCategory(null);
                  setDetailOrderTab('all');
                  setIsDetailSearchOpen(false);
                }}
                className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] text-[#202320] flex items-center justify-center hover:bg-[#f4f5f4] transition-colors cursor-pointer shrink-0 shadow-2xs"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <h2 className="text-[17px] font-bold text-[#202320] truncate">
                {getCategoryDisplayLabel(detailCategory)}
              </h2>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (isDetailSearchOpen && searchQuery) onSearchChange?.('');
                    setIsDetailSearchOpen((v) => !v);
                  }}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    isDetailSearchOpen || searchQuery
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-[#202320] border-[#e6e9e5] hover:bg-[#f4f5f4]'
                  }`}
                  aria-label="카테고리 내 검색"
                >
                  {isDetailSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onOpenMyPage}
                  className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] text-[#202320] flex items-center justify-center hover:bg-[#f4f5f4] transition-colors cursor-pointer"
                  aria-label="설정"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isDetailSearchOpen && (
              <div className="mt-2.5">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8c948a]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => onSearchChange?.(e.target.value)}
                    placeholder={`${getCategoryDisplayLabel(detailCategory)} 내 생물 검색...`}
                    className="w-full h-11 pl-10 pr-11 text-[13px] bg-white rounded-xl focus:outline-none text-[#202320] placeholder:text-[#8c948a] border border-[#e6e9e5] focus:border-black transition-colors"
                    autoFocus
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange?.('')}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#8c948a] hover:text-[#202320] hover:bg-[#f4f5f4] transition-colors cursor-pointer"
                      aria-label="검색어 지우기"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </header>

          {/* Sub-Order Text Tabs: 전체 | 우제목 | 식육목 | 설치목 ... */}
          <HorizontalScrollStrip className="px-4 pt-2 pb-1 flex items-center gap-5">
            <button
              type="button"
              onClick={() => setDetailOrderTab('all')}
              className={`text-[15px] whitespace-nowrap transition-colors cursor-pointer min-h-[40px] py-2 flex items-center ${
                detailOrderTab === 'all'
                  ? 'text-[#202320] font-bold'
                  : 'text-[#8c948a] font-semibold hover:text-[#555c54]'
              }`}
            >
              전체
            </button>
            {detailOrderTabs.map((orderName) => {
              const isActive = detailOrderTab === orderName;
              return (
                <button
                  key={orderName}
                  type="button"
                  onClick={() => setDetailOrderTab(orderName)}
                  className={`text-[15px] whitespace-nowrap transition-colors cursor-pointer min-h-[40px] py-2 flex items-center ${
                    isActive
                      ? 'text-[#202320] font-bold'
                      : 'text-[#8c948a] font-semibold hover:text-[#555c54]'
                  }`}
                >
                  {orderName}
                </button>
              );
            })}
          </HorizontalScrollStrip>

          <div className="px-4 pt-2.5 space-y-4">
            {/* Sort Dropdown Left + 카드 | 스티커 Toggle Right */}
            <div className="flex items-center justify-between relative">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
                  className="flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[13px] font-semibold text-[#202320] transition-colors cursor-pointer"
                >
                  <span>
                    {sortMode === 'latest' && '최근 포착한 순'}
                    {sortMode === 'dex_number' && '처음 만난 순'}
                    {sortMode === 'most_observed' && '포착 횟수 많은 순'}
                    {sortMode === 'grade_desc' && '등급 높은 순'}
                    {sortMode === 'korean_alpha' && '이름순(가나다)'}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#626961] transition-transform ${
                      isSortMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isSortMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setIsSortMenuOpen(false)} />
                    <div className="absolute left-0 top-full mt-1.5 w-56 bg-white rounded-2xl shadow-lg py-1.5 z-40 border border-[#e6e9e5]">
                      <div className="px-3 py-1.5 border-b border-[#e6e9e5] text-[11px] text-[#8c948a] font-semibold">
                        도감 정렬 순서
                      </div>
                      {[
                        { id: 'latest', label: '최근 포착한 순', desc: '가장 최근에 기록한 순서' },
                        { id: 'dex_number', label: '처음 만난 순', desc: '도감에 처음 등록한 순서' },
                        { id: 'most_observed', label: '포착 횟수 많은 순', desc: '누적 포착 횟수순' },
                        { id: 'grade_desc', label: '등급 높은 순', desc: 'AI 점수가 높은 순서' },
                        { id: 'korean_alpha', label: '이름순(가나다)', desc: '국문명 오름차순' },
                      ].map((item) => {
                        const isSelected = sortMode === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setSortMode(item.id as any);
                              setIsSortMenuOpen(false);
                            }}
                            className={`w-full min-h-[44px] px-3 py-2 text-left flex items-center justify-between text-xs hover:bg-[#f4f5f4] cursor-pointer ${
                              isSelected ? 'text-[#202320] font-bold' : 'text-[#626961]'
                            }`}
                          >
                            <div>
                              <p className="leading-tight">{item.label}</p>
                              <p className="text-[10px] text-[#8c948a] mt-0.5">{item.desc}</p>
                            </div>
                            {isSelected && <Check className="w-3.5 h-3.5 text-[#202320] shrink-0 ml-1" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="inline-flex bg-[#f4f5f4] p-1 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setDisplayMode('gallery')}
                  className={`px-3 py-1.5 min-h-[32px] rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    displayMode === 'gallery'
                      ? 'bg-white text-[#202320] font-bold shadow-2xs'
                      : 'text-[#8c948a] font-semibold'
                  }`}
                >
                  카드
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('sticker')}
                  className={`px-3 py-1.5 min-h-[32px] rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    displayMode === 'sticker'
                      ? 'bg-white text-[#202320] font-bold shadow-2xs'
                      : 'text-[#8c948a] font-semibold'
                  }`}
                >
                  스티커
                </button>
              </div>
            </div>

            <GestureArchiveCollection
              specimens={sortedList}
              onSelectSpecimen={onSelectSpecimen}
              userStats={userStats}
              selectedCategory={detailCategory}
              onOpenSubscriptionModal={onOpenSubscriptionModal}
              viewMode={displayMode}
              onViewModeChange={setDisplayMode}
              groupingMode="order"
              selectedOrderFilter={detailOrderTab}
            />
          </div>
        </div>
      ) : (
        <>
          {/* C-01 Underline Sub-tabs: 나의 도감 | 리포트 */}
          <div className="border-b border-[#e6e9e5] bg-white">
            <div className="max-w-4xl mx-auto flex px-4">
              <button
                type="button"
                onClick={() => setActiveSubTab('collection')}
                className={`flex-1 py-3 text-[15px] transition-colors relative cursor-pointer whitespace-nowrap ${
                  activeSubTab === 'collection'
                    ? 'text-[#202320] font-bold'
                    : 'text-[#8c948a] font-semibold hover:text-[#626961]'
                }`}
              >
                <span>나의 도감</span>
                {activeSubTab === 'collection' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#202320] rounded-full" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('report')}
                className={`flex-1 py-3 text-[15px] transition-colors relative cursor-pointer whitespace-nowrap ${
                  activeSubTab === 'report'
                    ? 'text-[#202320] font-bold'
                    : 'text-[#8c948a] font-semibold hover:text-[#626961]'
                }`}
              >
                <span>리포트</span>
                {activeSubTab === 'report' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#202320] rounded-full" />
                )}
              </button>
            </div>
          </div>

          <div className="max-w-4xl mx-auto px-4 pt-3.5">
        {activeSubTab === 'collection' ? (
          <div className="space-y-4">
            {/* Free Tier Slot Progress & Expired Subscription Banner (Hidden at 0~6 slots, visible from 7/10 upward or when expired/over-limit) */}
            {!userStats.isProUser && slotSummary.isOverLimit ? (
              <div className="bg-[#fff4ef] rounded-[20px] p-4 border border-[#ff5100]/25 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-[14px] font-bold text-[#202320] tabular-nums break-keep min-w-0 flex-1">
                    이용권 종료 · {slotSummary.usedSlots} / {slotSummary.totalFreeSlots}칸
                  </h4>
                  {onOpenSubscriptionModal && (
                    <button
                      type="button"
                      onClick={() => onOpenSubscriptionModal('slot_limit')}
                      className="min-h-[36px] px-3.5 bg-[#c4eb43] hover:bg-[#b5df32] text-[#202320] font-bold text-[12px] rounded-full transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      이용권 보기
                    </button>
                  )}
                </div>
                <p className="text-[12px] text-[#626961] leading-relaxed tabular-nums break-keep">
                  모은 {slotSummary.usedSlots}종은 그대로 안전 보관돼요. 새 종 등록만 이용권으로 다시 열 수 있어요.
                </p>
              </div>
            ) : !userStats.isProUser && slotSummary.usedSlots >= 7 ? (
              <div
                onClick={() => onOpenSubscriptionModal?.('slot_limit')}
                role="button"
                tabIndex={0}
                className={`rounded-[20px] p-4 border space-y-3 cursor-pointer ${
                  slotSummary.isFull || slotSummary.remainingSlots <= 2
                    ? 'bg-gradient-to-br from-[#f9feec] via-white to-white border-[#c4eb43]'
                    : 'bg-white border-[#e6e9e5]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                    <span className="text-[14px] font-bold text-[#202320] whitespace-nowrap shrink-0">
                      무료 도감
                    </span>
                    {slotSummary.totalBonusSlots > 0 && (
                      <span className="text-[11px] font-semibold text-[#6d8911] tabular-nums whitespace-nowrap">
                        · 이벤트 +{slotSummary.totalBonusSlots}칸
                      </span>
                    )}
                  </div>
                  <span className="text-[14px] font-bold text-[#6d8911] tabular-nums whitespace-nowrap shrink-0">
                    {slotSummary.usedSlots} / {slotSummary.totalFreeSlots}칸
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="무료 도감 사용 현황"
                  aria-valuenow={slotSummary.usedSlots}
                  aria-valuemin={0}
                  aria-valuemax={slotSummary.totalFreeSlots}
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${slotSummary.totalFreeSlots}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: slotSummary.totalFreeSlots }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-2 rounded-full transition-all ${
                        i < slotSummary.usedSlots ? 'bg-[#c4eb43]' : 'bg-[#f4f5f4]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px] text-[#8c948a] font-medium tabular-nums">
                  <span className="break-keep min-w-0">
                    {slotSummary.isFull
                      ? '모든 무료 칸을 채웠어요'
                      : `${slotSummary.remainingSlots}칸 남음`}
                    {slotSummary.inviteeBonusPending
                      ? ' · 첫 기록 시 +1칸 추가'
                      : ''}
                  </span>
                  {slotSummary.isFull && (
                    <span className="text-[#ff5100] font-bold whitespace-nowrap shrink-0">
                      새 종 등록 잠김
                    </span>
                  )}
                </div>

                {((!isUnder14 && slotSummary.canEarnMoreInvites && onOpenInviteEvent) || onOpenSubscriptionModal) && (
                  <div
                    className="flex items-center gap-2 pt-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!isUnder14 && slotSummary.canEarnMoreInvites && onOpenInviteEvent && (
                      <button
                        type="button"
                        onClick={onOpenInviteEvent}
                        className="flex-1 min-w-0 min-h-[44px] px-3 py-2 bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#202320] font-bold text-[12px] rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums"
                      >
                        <Gift className="w-3.5 h-3.5 text-[#6d8911] shrink-0" />
                        <span>
                          친구 초대 +1칸 ({slotSummary.completedInvitesCount}/{slotSummary.maxInvites})
                        </span>
                        {!friendInviteActive && (
                          <span className="px-1.5 py-0.5 rounded-full bg-white text-[#6d8911] text-[10px] font-bold border border-[#c4eb43]">
                            곧 열려요
                          </span>
                        )}
                      </button>
                    )}
                    {onOpenSubscriptionModal && (
                      <button
                        type="button"
                        id="btn-archive-banner-upgrade"
                        onClick={() => onOpenSubscriptionModal('slot_limit')}
                        className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 bg-[#c4eb43] hover:bg-[#b5df32] text-[#202320] font-bold text-[12px] rounded-xl transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap"
                      >
                        {slotSummary.isFull ? '무제한 칸 열기' : '이용권 보기'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            {userCollectedList.length === 0 && (!pendingSpecimens || pendingSpecimens.length === 0) ? (
              <div className="py-16 flex flex-col items-center justify-center text-center px-6 bg-white rounded-[20px] border border-[#e4e7e2]">
                <div className="w-14 h-14 rounded-2xl bg-[#f4fbdd] border border-[#c4eb43] text-[#526b07] flex items-center justify-center mb-4">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h3 className="text-[17px] font-bold text-[#181a18] mb-1.5">아직 도감이 비어 있어요</h3>
                <p className="text-[13px] text-[#535952] mb-6 leading-relaxed max-w-[240px]">
                  {!userAccount?.isLoggedIn
                    ? `로그인하면 무료 도감 ${BASE_FREE_SLOTS}칸이 바로 열려요`
                    : '첫 생물을 포착하고 나만의 자연 도감을 채워 보세요'}
                </p>
                {!userAccount?.isLoggedIn ? (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenLoginModal}
                      className="h-12 px-6 bg-black hover:bg-[#202320] text-white text-sm font-bold rounded-xl transition-all inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>로그인하고 {BASE_FREE_SLOTS}칸 받기</span>
                    </button>
                    {onLoadExampleSpecimens && availableExampleCount > 0 && (
                      <button
                        type="button"
                        onClick={onLoadExampleSpecimens}
                        className="h-12 px-5 bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-sm font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-[#6d8911]" />
                        <span>예시 도감 불러오기</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    {onLoadExampleSpecimens && availableExampleCount > 0 && (
                      <button
                        type="button"
                        onClick={onLoadExampleSpecimens}
                        className="h-11 px-5 bg-[#c4eb43] hover:bg-[#b5df32] text-[#202320] text-xs font-bold rounded-xl transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>예시 생물 불러오기</span>
                      </button>
                    )}
                    <p className="text-xs text-[#8c948a] font-medium flex items-center justify-center gap-1.5 pt-1">
                      <Camera className="w-3.5 h-3.5 text-[#6d8911]" />
                      <span>하단 가운데 렌즈 버튼을 눌러 첫 야생 생물을 포착해 보세요.</span>
                    </p>
                  </div>
                )}
              </div>
            ) : null}

            {filterTaxonomy ? (
              <div className="bg-white p-3.5 rounded-2xl flex items-center justify-between border border-[#e6e9e5]">
                <div className="flex items-center gap-1.5 text-xs text-[#626961]">
                  <span className="font-bold text-[#202320]">{filterTaxonomy}</span>
                  <span>필터링 중</span>
                </div>
                <button
                  onClick={onClearTaxonomyFilter}
                  className="text-xs text-[#202320] font-bold bg-[#f4f5f4] hover:bg-[#e6e9e5] px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  필터 해제
                </button>
              </div>
            ) : null}

            {/* Domestic Core (2,304 fixed denominator) vs Global / Pet / Special Scope Bar */}
            {userCollectedList.length > 0 && !filterTaxonomy && (
              <div className="bg-white rounded-[18px] border border-[#e6e9e5] p-2.5 flex flex-col gap-2">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCatalogScope('all')}
                    className={`rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      catalogScope === 'all'
                        ? 'bg-[#181a18] text-white'
                        : 'bg-[#f6f7f5] hover:bg-[#eef0ec] text-[#202320]'
                    }`}
                  >
                    <span className={`block text-[10.5px] font-semibold ${catalogScope === 'all' ? 'text-[#c4eb43]' : 'text-[#626961]'}`}>
                      전체 수집
                    </span>
                    <span className="block text-[13px] font-bold tabular-nums mt-0.5">
                      {userCollectedList.length}종
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogScope('domestic')}
                    className={`rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      catalogScope === 'domestic'
                        ? 'bg-[#181a18] text-white'
                        : 'bg-[#f6f7f5] hover:bg-[#eef0ec] text-[#202320]'
                    }`}
                  >
                    <span className={`block text-[10.5px] font-semibold truncate ${catalogScope === 'domestic' ? 'text-[#c4eb43]' : 'text-[#526b07]'}`}>
                      국내 기본 도감
                    </span>
                    <span className="block text-[12.5px] font-bold tabular-nums mt-0.5 truncate">
                      {domesticCollectedList.length}/{DOMESTIC_CORE_DEX_TOTAL.toLocaleString()} ({domesticCompletionPct}%)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatalogScope('global_special')}
                    className={`rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      catalogScope === 'global_special'
                        ? 'bg-[#181a18] text-white'
                        : 'bg-[#f6f7f5] hover:bg-[#eef0ec] text-[#202320]'
                    }`}
                  >
                    <span className={`block text-[10.5px] font-semibold truncate ${catalogScope === 'global_special' ? 'text-[#c4eb43]' : 'text-[#626961]'}`}>
                      해외·반려·스페셜
                    </span>
                    <span className="block text-[13px] font-bold tabular-nums mt-0.5">
                      +{globalSpecialCollectedList.length}종
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* C-01 Top Controls Row: Sort Dropdown Left + 카드|스티커 Toggle Right */}
            {(userCollectedList.length > 0 || isMultiSelectMode) && (isMultiSelectMode ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-black text-white rounded-2xl">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMultiSelectMode(false);
                      setSelectedIds([]);
                    }}
                    className="min-h-[36px] px-3 text-xs font-bold text-[#a5aca4] hover:text-white bg-white/10 rounded-xl cursor-pointer whitespace-nowrap shrink-0"
                  >
                    취소
                  </button>
                  <span className="text-xs font-bold tabular-nums whitespace-nowrap">{selectedIds.length}개 선택됨</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedIds.length === filteredCollectedList.length) {
                        setSelectedIds([]);
                      } else {
                        setSelectedIds(filteredCollectedList.map((s) => s.id));
                      }
                    }}
                    className="min-h-[36px] px-3 text-xs font-bold text-white bg-white/10 rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    {selectedIds.length === filteredCollectedList.length && filteredCollectedList.length > 0
                      ? '해제'
                      : '전체'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedIds.length > 0) setIsMultiDeleteConfirmOpen(true);
                    }}
                    disabled={selectedIds.length === 0}
                    className="w-10 h-10 rounded-xl text-white bg-[#ff5100] disabled:opacity-40 cursor-pointer flex items-center justify-center transition-opacity"
                    title="선택 기록 삭제"
                    aria-label="선택 기록 삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between relative">
                {/* Left: Sort Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsSortMenuOpen(!isSortMenuOpen)}
                    className="flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-lg bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[13px] font-semibold text-[#202320] transition-colors cursor-pointer"
                  >
                    <span>
                      {sortMode === 'latest' && '최근 포착한 순'}
                      {sortMode === 'dex_number' && '처음 만난 순'}
                      {sortMode === 'most_observed' && '포착 횟수 많은 순'}
                      {sortMode === 'grade_desc' && '등급 높은 순'}
                      {sortMode === 'korean_alpha' && '이름순(가나다)'}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-[#626961] transition-transform ${
                        isSortMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {isSortMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setIsSortMenuOpen(false)} />
                      <div className="absolute left-0 top-full mt-1.5 w-56 bg-white rounded-2xl shadow-lg py-1.5 z-40 border border-[#e6e9e5]">
                        <div className="px-3 py-1.5 border-b border-[#e6e9e5] text-[11px] text-[#8c948a] font-semibold">
                          도감 정렬 순서
                        </div>
                        {[
                          { id: 'latest', label: '최근 포착한 순', desc: '가장 최근에 기록한 순서' },
                          { id: 'dex_number', label: '처음 만난 순', desc: '도감에 처음 등록한 순서' },
                          { id: 'most_observed', label: '포착 횟수 많은 순', desc: '누적 포착 횟수순' },
                          { id: 'grade_desc', label: '등급 높은 순', desc: 'AI 점수가 높은 순서' },
                          { id: 'korean_alpha', label: '이름순(가나다)', desc: '국문명 오름차순' },
                        ].map((item) => {
                          const isSelected = sortMode === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setSortMode(item.id as any);
                                setIsSortMenuOpen(false);
                              }}
                              className={`w-full min-h-[44px] px-3 py-2 text-left flex items-center justify-between text-xs hover:bg-[#f4f5f4] cursor-pointer ${
                                isSelected ? 'text-[#202320] font-bold' : 'text-[#626961]'
                              }`}
                            >
                              <div>
                                <p className="leading-tight">{item.label}</p>
                                <p className="text-[10px] text-[#8c948a] mt-0.5">{item.desc}</p>
                              </div>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[#202320] shrink-0 ml-1" />}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* Right: 카드 | 스티커 Segmented Toggle */}
                <div className="inline-flex bg-[#f4f5f4] p-1 rounded-xl shrink-0">
                  <button
                    type="button"
                    onClick={() => setDisplayMode('gallery')}
                    className={`px-3 py-1.5 min-h-[32px] rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                      displayMode === 'gallery'
                        ? 'bg-white text-[#202320] font-bold shadow-2xs'
                        : 'text-[#8c948a] font-semibold'
                    }`}
                  >
                    카드
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayMode('sticker')}
                    className={`px-3 py-1.5 min-h-[32px] rounded-lg text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                      displayMode === 'sticker'
                        ? 'bg-white text-[#202320] font-bold shadow-2xs'
                        : 'text-[#8c948a] font-semibold'
                    }`}
                  >
                    스티커
                  </button>
                </div>
              </div>
            ))}

            {/* C-01 Category Filter Pills */}
            {userCollectedList.length > 0 && showCategoryTabs && (
              <div
                ref={tabsRef}
                onWheel={(e) => {
                  if (tabsRef.current && e.deltaY !== 0) {
                    tabsRef.current.scrollLeft += e.deltaY;
                  }
                }}
                onMouseDown={handleTabsMouseDown}
                onMouseMove={handleTabsMouseMove}
                onMouseUp={handleTabsMouseUpOrLeave}
                onMouseLeave={handleTabsMouseUpOrLeave}
                className="flex gap-2 overflow-x-auto scrollbar-none items-center touch-pan-x py-0.5 select-none -mx-4 px-4"
              >
                {availableCategories.map((cat) => {
                  const isActive = selectedCategory === cat.id;
                  const catCount =
                    cat.id === 'all'
                      ? userCollectedList.length
                      : userCollectedList.filter((sp) =>
                          matchesArchiveCategory(sp.category, cat.id as SpecimenCategory)
                        ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={(e) => {
                        if (hasDraggedTabs.current) {
                          e.preventDefault();
                          e.stopPropagation();
                          return;
                        }
                        setSelectedCategory(cat.id as SpecimenCategory);
                      }}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#181a18] text-white font-bold'
                          : 'bg-white text-[#181a18] font-semibold border border-[#e4e7e2] hover:border-[#cfd5cc]'
                      }`}
                    >
                      {cat.id !== 'all' && <span>{getCategoryIcon(cat.id)}</span>}
                      <span>{cat.label}</span>
                      <span
                        className={`text-[11px] tabular-nums font-bold ${
                          isActive ? 'text-[#c4eb43]' : 'text-[#7f877d]'
                        }`}
                      >
                        {catCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {pendingSpecimens && pendingSpecimens.length > 0 && (
              <div className="mb-3 bg-amber-50 rounded-2xl p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-xs font-bold text-amber-950">
                      분류 확정 대기 {pendingSpecimens.length}건
                    </span>
                  </div>
                  <span className="text-[10px] text-amber-800 font-medium">탭하여 도감에 등록</span>
                </div>

                <HorizontalScrollStrip className="flex items-center gap-2 pb-1">
                  {pendingSpecimens.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => onSelectSpecimen(sp)}
                      className="shrink-0 flex items-center gap-2 bg-white p-1.5 pr-3 rounded-xl text-left transition-all hover:scale-102"
                    >
                      <div className="w-8 h-8 rounded-lg bg-stone-100 overflow-hidden shrink-0 p-0.5 flex items-center justify-center">
                        {sp.stickerImage || sp.originalImage ? (
                          <img
                            src={sp.stickerImage || sp.originalImage}
                            alt={sp.koreanName}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Leaf className="w-4 h-4 text-[#8c948a]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs font-bold text-stone-900 truncate max-w-[90px]">
                          {sp.koreanName}
                        </span>
                        <span className="block text-[10px] text-amber-700 font-semibold">확인 필요 ›</span>
                      </div>
                    </button>
                  ))}
                </HorizontalScrollStrip>
              </div>
            )}

            {/* Specimen Grid / Gesture Collection (Always category-level grouping in dex_number mode; flat global sort for latest/most_observed/korean_alpha on All) */}
            {sortedList && sortedList.length > 0 ? (
              <>
                <GestureArchiveCollection
                  specimens={sortedList}
                  onSelectSpecimen={onSelectSpecimen}
                  userStats={userStats}
                  selectedCategory={selectedCategory}
                  onOpenSubscriptionModal={onOpenSubscriptionModal}
                  viewMode={displayMode}
                  onViewModeChange={setDisplayMode}
                  onSelectCategory={setSelectedCategory}
                  groupingMode="category"
                  flatSort={selectedCategory === 'all' && sortMode !== 'dex_number'}
                  onOpenCategoryDetail={(cat) => {
                    setDetailOrderTab('all');
                    setDetailCategory(cat);
                  }}
                />
                {onLoadExampleSpecimens &&
                  availableExampleCount > 0 &&
                  !filterTaxonomy &&
                  !searchQuery.trim() &&
                  (userStats.isProUser || !slotSummary.isFull) && (
                    <div className="mt-2 rounded-[20px] bg-white border border-[#e6e9e5] p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-[14px] font-bold text-[#202320] leading-tight">
                          도감 예시 더 살펴보기
                        </h4>
                        <p className="text-[12px] text-[#626961] mt-1 tabular-nums break-keep">
                          {userStats.isProUser
                            ? `미수집 예시 생물 ${availableExampleCount}종을 도감에 추가할 수 있어요.`
                            : `남은 무료 도감 ${Math.min(availableExampleCount, slotSummary.remainingSlots)}칸에 예시 생물을 채울 수 있어요.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onLoadExampleSpecimens}
                        className="min-h-[40px] px-4 rounded-xl bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#202320] text-[12px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5 text-[#6d8911]" />
                        <span>더 많은 예시 불러오기</span>
                      </button>
                    </div>
                  )}
              </>
            ) : (userCollectedList.length > 0 || Boolean(filterTaxonomy) || Boolean(searchQuery.trim())) ? (
              <div className="rounded-[20px] p-6 mt-4 text-center border border-[#e6e9e5] bg-white">
                <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] flex items-center justify-center mx-auto mb-3 text-[#626961]">
                  <Search className="w-5 h-5" />
                </div>
                <h4 className="text-[15px] font-bold text-[#202320] mb-1">
                  {searchQuery.trim()
                    ? `'${searchQuery.trim()}' 검색 결과가 없어요`
                    : '이 분류에 아직 등록된 생물이 없어요'}
                </h4>
                <p className="text-xs text-[#626961] mb-4 max-w-xs mx-auto leading-relaxed">
                  {allCategorySearchMatchCount > 0
                    ? `다른 분류의 내 도감에서 일치하는 기록 ${allCategorySearchMatchCount}건을 찾았어요.`
                    : searchQuery.trim()
                    ? '도감에 수집된 생물 이름이나 학명, 서식지로 다시 찾아보세요.'
                    : '다양한 생물을 탐사하고 렌즈로 포착해 도감을 채워 보세요.'}
                </p>

                {userCollectedList.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 mb-5 max-w-md mx-auto">
                    {userCollectedList.slice(0, 6).map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onSelectSpecimen(sp)}
                        className="text-xs font-semibold px-3 py-1 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] transition-colors cursor-pointer"
                      >
                        {sp.koreanName}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 flex-wrap">
                  {allCategorySearchMatchCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className="h-11 px-4 rounded-xl text-xs font-bold bg-black text-white hover:bg-[#202320] transition-colors cursor-pointer"
                    >
                      전체 도감에서 {allCategorySearchMatchCount}건 보기
                    </button>
                  ) : searchQuery.trim() && onSearchChange ? (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      className="h-11 px-4 rounded-xl text-xs font-bold bg-black text-white hover:bg-[#202320] transition-colors cursor-pointer"
                    >
                      검색어 지우기
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className="h-11 px-4 rounded-xl text-xs font-bold bg-black text-white hover:bg-[#202320] transition-colors cursor-pointer"
                    >
                      전체 도감 보기
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          /* ================= [TAB 2] REPORT VIEW ================= */
          <React.Suspense
            fallback={
              <div className="py-20 flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-[#202320] border-t-transparent rounded-full animate-spin" />
              </div>
            }
          >
            <ReportView
              specimens={specimens}
              userStats={userStats}
              userAccount={userAccount}
              searchQuery={searchQuery}
              openSearchNonce={openReportSearchNonce}
              onClearSearch={() => onSearchChange?.('')}
              onSwitchToCollection={() => setActiveSubTab('collection')}
              onUpdatePersona={onUpdatePersona || (() => {})}
              onSelectSpecimen={onSelectSpecimen}
              onOpenLens={onOpenLens}
              onOpenQuestModal={onOpenQuestModal}
              onOpenAttendance={onOpenAttendance}
              onOpenSubscriptionModal={onOpenSubscriptionModal}
            />
          </React.Suspense>
        )}
          </div>
        </>
      )}

      {/* Custom Multi-Delete Confirmation Modal */}
      <AnimatePresence>
        {isMultiDeleteConfirmOpen && (
          <div className="fixed inset-0 z-[110] bg-stone-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl max-w-xs w-full p-6 shadow-2xl space-y-5 text-center"
            >
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">{selectedIds.length}개의 기록을 삭제할까요?</h3>
                <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                  삭제된 관찰 기록과 사진은 바로 지워지며<br/>
                  삭제 후에는 다시 복구할 수 없어요.
                </p>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsMultiDeleteConfirmOpen(false)}
                  className="flex-1 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-2xl text-xs font-bold transition-colors"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onDeleteMultipleSpecimens) {
                      onDeleteMultipleSpecimens(selectedIds);
                    }
                    setIsMultiDeleteConfirmOpen(false);
                    setIsMultiSelectMode(false);
                    setSelectedIds([]);
                  }}
                  className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-2xl text-xs font-bold transition-colors shadow-md"
                >
                  삭제하기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Clean Bio Photocard Share Modal */}
      <AnimatePresence>
        {isShareModalOpen && (
          <div className="fixed inset-0 z-[120] bg-stone-950 text-stone-100 flex flex-col p-4 sm:p-6 select-none overflow-hidden">
            {/* Top Header Bar with Close Button Only */}
            <div className="max-w-md w-full mx-auto flex items-center justify-end py-2 px-1 border-b border-stone-800/80 shrink-0 mb-3">
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="p-2.5 rounded-full bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 hover:text-white transition-colors"
                title="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Toast alert */}
            {shareCopyToast && (
              <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 bg-[#181a18] border border-[#c4eb43] text-white text-xs font-bold px-4 py-2 rounded-full shadow-2xl animate-fadeIn">
                {shareCopyToast}
              </div>
            )}

            {/* Main Photocard View Container */}
            <div className="max-w-md w-full mx-auto flex-1 flex flex-col items-center justify-center overflow-y-auto scrollbar-none py-2">
              {selectedForShareSpecimens.length > 0 ? (
                (() => {
                  const sp = selectedForShareSpecimens[currentShareCardIndex] || selectedForShareSpecimens[0];
                  const stickerImg = sp.stickerImage || sp.originalImage;
                  
                  const extractedPalette = sp.colorPalette && sp.colorPalette.length >= 2
                    ? {
                        primary: sp.colorPalette[0],
                        secondary: sp.colorPalette[1],
                        gradientBorder: `linear-gradient(135deg, ${sp.colorPalette[0]}, ${sp.colorPalette[1]}, #27272a)`,
                      }
                    : null;

                  const typeTheme = sp.category === 'plants'
                    ? { bg: 'from-emerald-950/90 via-stone-950 to-stone-900', borderStyle: 'from-emerald-400 via-stone-700 to-teal-500', badge: '식물', badgeBg: 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40' }
                    : sp.category === 'birds'
                    ? { bg: 'from-slate-950/90 via-stone-950 to-indigo-950/80', borderStyle: 'from-sky-400 via-stone-700 to-indigo-500', badge: '조류', badgeBg: 'bg-sky-950/90 text-sky-300 border-sky-500/40' }
                    : sp.category === 'insects'
                    ? { bg: 'from-amber-950/90 via-stone-950 to-stone-900', borderStyle: 'from-amber-400 via-stone-700 to-yellow-600', badge: '곤충', badgeBg: 'bg-amber-950/90 text-amber-300 border-amber-500/40' }
                    : { bg: 'from-purple-950/90 via-stone-950 to-stone-900', borderStyle: 'from-purple-400 via-stone-700 to-rose-500', badge: '야생 생물', badgeBg: 'bg-purple-950/90 text-purple-300 border-purple-500/40' };

                  return (
                    <div className="w-full flex flex-col items-center space-y-5">
                      {/* Dark Premium Photocard Container with White Sticker Window */}
                      <div className="relative w-[280px] sm:w-[310px]">
                        {/* Gradient Line Border using extracted colors or category gradient */}
                        <div
                          style={extractedPalette ? { background: extractedPalette.gradientBorder } : undefined}
                          className={`p-[2px] rounded-[26px] ${extractedPalette ? '' : `bg-gradient-to-br ${typeTheme.borderStyle}`} shadow-[0_16px_40px_rgba(0,0,0,0.9)] relative overflow-hidden`}
                        >
                          {/* Card Inner Body (Black background) */}
                          <div className={`bg-gradient-to-b ${typeTheme.bg} rounded-[24px] p-4 flex flex-col justify-between text-stone-100 relative shadow-2xl min-h-[410px]`}>
                            
                            {/* Top Header: Category Tag & Specimen Number */}
                            <div className="flex items-center justify-between pb-2 border-b border-white/10">
                              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${typeTheme.badgeBg}`}>
                                {typeTheme.badge}
                              </span>
                              <span className="text-[10px] font-mono font-bold text-stone-400 tracking-wider">
                                {formatSpecimenNoUpper(sp.number, 1)}
                              </span>
                            </div>

                            {/* Center Image Foil Window - CLEAN WHITE BACKGROUND */}
                            <div className="relative my-3 rounded-2xl bg-white border border-stone-200 p-3 h-52 flex items-center justify-center overflow-hidden shadow-md">
                              {/* Specimen Cutout Sticker */}
                              {stickerImg ? (
                                <img
                                  src={stickerImg}
                                  alt={sp.koreanName}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.25)]"
                                />
                              ) : (
                                <span className="text-5xl">🌿</span>
                              )}
                            </div>

                            {/* Specimen Info */}
                            <div className="space-y-1 text-center my-1">
                              <h4 className="text-base font-black text-white tracking-tight">
                                {formatSpeciesDisplayName(sp, { language: userStats?.language, showEnglishNameWithLocal: userStats?.showEnglishNameWithLocal })}
                              </h4>
                              <p className="text-[11px] text-amber-200/90 font-serif italic tracking-wide">
                                {sp.scientificName}
                              </p>
                            </div>

                            {/* Location & Date Footer */}
                            <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] text-stone-400 font-mono">
                              <span className="truncate max-w-[150px]">{sp.locationCoord?.name || '자연 생태구역'}</span>
                              <span>
                                {sp.observations?.[0]?.date
                                  ? new Date(sp.observations[0].date).toLocaleDateString('ko-KR')
                                  : '2026.08.18'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Pagination Carousel Controls (If multiple selected) */}
                      {selectedForShareSpecimens.length > 1 && (
                        <div className="flex items-center justify-center gap-4 py-1">
                          <button
                            type="button"
                            onClick={() => setCurrentShareCardIndex((prev) => (prev > 0 ? prev - 1 : selectedForShareSpecimens.length - 1))}
                            className="p-2 rounded-full bg-stone-900 hover:bg-stone-800 border border-stone-700 text-white transition-colors"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-mono font-bold text-amber-300">
                            {currentShareCardIndex + 1} / {selectedForShareSpecimens.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCurrentShareCardIndex((prev) => (prev < selectedForShareSpecimens.length - 1 ? prev + 1 : 0))}
                            className="p-2 rounded-full bg-stone-900 hover:bg-stone-800 border border-stone-700 text-white transition-colors"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* Single Save Action Button */}
                      <div className="w-[280px] sm:w-[310px] pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShareCopyToast('🎴 포토카드 이미지가 저장되었습니다!');
                            setTimeout(() => setShareCopyToast(null), 2500);
                          }}
                          className="w-full py-3 bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-stone-950 rounded-2xl text-xs font-black transition-all shadow-xl flex items-center justify-center gap-2"
                        >
                          <Download className="w-4 h-4" />
                          <span>포토카드 저장하기</span>
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="text-center py-12 text-stone-400 text-xs">
                  선택된 포토카드가 없습니다.
                </div>
              )}
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* FLOW P-3 STEP 3: Light-mode floating lock card when free slot limit is reached */}
      {!userStats.isProUser && slotSummary.isFull && (
        <div
          className={`fixed bottom-20 left-4 right-4 z-40 max-w-md mx-auto bg-white/95 backdrop-blur-md text-[#202320] border border-[#c4eb43] rounded-[22px] p-3.5 shadow-[0_12px_32px_rgba(32,35,32,0.12)] flex gap-2.5 ${
            !isUnder14 && slotSummary.canEarnMoreInvites && onOpenInviteEvent
              ? 'flex-col sm:flex-row sm:items-center sm:justify-between'
              : 'flex-row items-center justify-between'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#f4fbdd] border border-[#c4eb43] flex items-center justify-center text-[#5c7608] shrink-0">
              <LockOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-[#202320] flex items-center gap-1.5 flex-wrap">
                <span className="whitespace-nowrap">새 생물 등록 잠김</span>
                <span className="text-[11px] text-[#5c7608] font-bold tabular-nums whitespace-nowrap">
                  · {slotSummary.usedSlots} / {slotSummary.totalFreeSlots}칸
                </span>
              </div>
              <p className="text-[11px] text-[#626961] break-keep leading-snug mt-0.5">
                {!isUnder14 && slotSummary.canEarnMoreInvites
                  ? '친구 초대로 +1칸 받거나 PRO로 무제한 칸을 열 수 있어요'
                  : 'PRO를 시작하면 제한 없이 도감에 등록할 수 있어요'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isUnder14 && slotSummary.canEarnMoreInvites && onOpenInviteEvent && (
              <button
                type="button"
                onClick={onOpenInviteEvent}
                className="flex-1 sm:flex-initial h-10 px-3 bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#202320] font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center gap-1"
              >
                <span>친구 초대 +1칸</span>
                {!friendInviteActive && (
                  <span className="text-[10px] text-[#6d8911] font-bold">· 곧 열려요</span>
                )}
              </button>
            )}
            {onOpenSubscriptionModal && (
              <button
                type="button"
                onClick={() => onOpenSubscriptionModal('slot_limit')}
                className="flex-1 sm:flex-initial h-10 px-3.5 bg-black hover:bg-[#202320] text-white font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                칸 제한 풀기
              </button>
            )}
          </div>
        </div>
      )}

      {/* C-01g Persistent Floating Daily Quest Widget (Offsets above slot lock card when full so they never overlap) */}
      {showQuestBar && orderedDailyQuests.length > 0 && (
        isQuestBarCollapsed ? (
          <button
            type="button"
            onClick={() => {
              setIsQuestBarCollapsed(false);
              try {
                localStorage.setItem('moalog_quest_bar_collapsed', 'false');
              } catch {}
            }}
            className={`fixed right-4 z-30 min-h-[44px] px-4 rounded-full bg-white border border-[#e4e7e2] shadow-lg hover:shadow-xl text-[12px] font-bold text-[#181a18] flex items-center gap-1.5 cursor-pointer hover:border-[#181a18] transition-all ${
              !userStats.isProUser && slotSummary.isFull ? 'bottom-44 sm:bottom-36' : 'bottom-20'
            }`}
            title="오늘의 퀘스트 펼치기"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#526b07]" />
            <span className="tabular-nums">퀘스트 {dailyDoneCount}/{orderedDailyQuests.length}</span>
          </button>
        ) : (() => {
          const activeQ = orderedDailyQuests[questCardIdx] || orderedDailyQuests[0];
          return (
            <div
              className={`fixed right-4 z-30 w-[calc(100vw-32px)] max-w-sm bg-white rounded-2xl border border-[#e4e7e2] shadow-2xl p-3.5 space-y-2 animate-fadeIn ${
                !userStats.isProUser && slotSummary.isFull ? 'bottom-44 sm:bottom-36' : 'bottom-20'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#526b07] tabular-nums flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#526b07]" />
                  <span>오늘의 퀘스트 · {dailyDoneCount}/{orderedDailyQuests.length}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsQuestBarCollapsed(true);
                    try {
                      localStorage.setItem('moalog_quest_bar_collapsed', 'true');
                      if (allQuestsDoneToday) {
                        localStorage.setItem('moalog_quest_bar_done_dismissed', todayQuestKey);
                        setQuestDoneDismissedDate(todayQuestKey);
                      }
                    } catch {}
                  }}
                  className="min-h-[28px] px-2 text-[11px] font-semibold text-[#8c948a] hover:text-[#202320] cursor-pointer"
                >
                  {allQuestsDoneToday ? '닫기' : '접기'}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setQuestCardIdx((i) => (i - 1 + orderedDailyQuests.length) % orderedDailyQuests.length)
                  }
                  className="w-10 h-10 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#555c54] shrink-0 cursor-pointer"
                  aria-label="이전 퀘스트"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (allQuestsDoneToday) {
                      try {
                        localStorage.setItem('moalog_quest_bar_done_dismissed', todayQuestKey);
                        setQuestDoneDismissedDate(todayQuestKey);
                      } catch {}
                    }
                    onOpenQuestModal();
                  }}
                  className="flex-1 min-w-0 min-h-[44px] px-2 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          activeQ.completed
                            ? 'bg-[#f4fbdd] text-[#6d8911]'
                            : 'bg-[#f4f5f4] text-[#626961]'
                        }`}
                      >
                        {activeQ.completed ? '완료' : '진행중'}
                      </span>
                      <span className="text-[11px] text-[#8c948a] tabular-nums">
                        {questCardIdx + 1}/{orderedDailyQuests.length}
                      </span>
                    </div>
                    <p className="text-[13px] font-bold text-[#202320] truncate mt-0.5">
                      {activeQ.title}
                    </p>
                  </div>
                  <span
                    className={`text-[12px] font-bold shrink-0 tabular-nums ${
                      activeQ.completed ? 'text-[#6d8911]' : 'text-[#202320]'
                    }`}
                  >
                    {activeQ.completed ? '받음' : `+${activeQ.xpReward} XP`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuestCardIdx((i) => (i + 1) % orderedDailyQuests.length)}
                  className="w-10 h-10 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#555c54] shrink-0 cursor-pointer"
                  aria-label="다음 퀘스트"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })()
      )}

      {/* C-01n One-time Subscription Expired Notice Sheet */}
      {isExpiredNoticeOpen && (
        <div
          className="fixed inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            setIsExpiredNoticeOpen(false);
            try {
              localStorage.setItem('moalog_expired_notice_seen', 'true');
            } catch {}
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-t-[28px] sm:rounded-[28px] p-6 border border-[#e6e9e5] shadow-2xl space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#fff4ef] text-[#ff5100] flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[18px] font-bold text-[#202320]">이용권이 종료되었어요</h3>
              <p className="text-[13px] text-[#626961] leading-relaxed break-keep tabular-nums">
                지금까지 모은 {slotSummary.usedSlots}종은 그대로 안전하게 보관돼요. 새 종을 도감에 추가하려면 이용권이 필요해요.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsExpiredNoticeOpen(false);
                  try {
                    localStorage.setItem('moalog_expired_notice_seen', 'true');
                  } catch {}
                }}
                className="flex-1 h-12 rounded-xl bg-[#f4f5f4] text-[#202320] text-[14px] font-bold cursor-pointer"
              >
                확인
              </button>
              {onOpenSubscriptionModal && (
                <button
                  type="button"
                  onClick={() => {
                    setIsExpiredNoticeOpen(false);
                    try {
                      localStorage.setItem('moalog_expired_notice_seen', 'true');
                    } catch {}
                    onOpenSubscriptionModal('slot_limit');
                  }}
                  className="flex-1 h-12 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer"
                >
                  이용권 보기
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

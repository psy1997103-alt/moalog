import React, { useState, useEffect, useRef } from 'react';
import { Specimen, UserStats, Observation, NaturalistPersona, UserAccount, CommunityMemo } from './types';
import { INITIAL_SPECIMENS } from './data/defaultSpecimens';
import { NATURALIST_PERSONAS } from './data/personas';
import type { BioBlitzCenter } from './data/communityMapData';
import {
  evaluateExplorerBadges,
  type EvaluatedBadge,
} from './data/badges';
import { getAppFeatureFlags } from './utils/launchPolicy';
import { getLocalDateKey } from './utils/dailyQuests';
import { obfuscateCoordinates, getProtectedRegionLabel } from './utils/imagePrivacy';
import { Navigation } from './components/Navigation';
import { Header } from './components/Header';
import { ArchiveView } from './components/ArchiveView';
import type { ProUpsellContext } from './components/SubscriptionModal';
import type { OnboardingCompletePayload } from './components/OnboardingModal';
import { Toast } from './components/Toast';

const LensView = React.lazy(() =>
  import('./components/LensView').then((m) => ({ default: m.LensView }))
);
const FieldMapView = React.lazy(() =>
  import('./components/FieldMapView').then((m) => ({ default: m.FieldMapView }))
);
const DetailView = React.lazy(() =>
  import('./components/DetailView').then((m) => ({ default: m.DetailView }))
);
const MyPageModal = React.lazy(() =>
  import('./components/MyPageModal').then((m) => ({ default: m.MyPageModal }))
);
const SubscriptionModal = React.lazy(() =>
  import('./components/SubscriptionModal').then((m) => ({ default: m.SubscriptionModal }))
);
const LoginModal = React.lazy(() =>
  import('./components/LoginModal').then((m) => ({ default: m.LoginModal }))
);
const OnboardingModal = React.lazy(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal }))
);
const ExportCardModal = React.lazy(() =>
  import('./components/ExportCardModal').then((m) => ({ default: m.ExportCardModal }))
);
const ExplorerQuestModal = React.lazy(() =>
  import('./components/ExplorerQuestModal').then((m) => ({ default: m.ExplorerQuestModal }))
);
const AttendanceRetentionModal = React.lazy(() =>
  import('./components/AttendanceRetentionModal').then((m) => ({ default: m.AttendanceRetentionModal }))
);
const BadgeUnlockModal = React.lazy(() =>
  import('./components/BadgeUnlockModal').then((m) => ({ default: m.BadgeUnlockModal }))
);
const SharedMemoLandingView = React.lazy(() =>
  import('./components/SharedMemoLandingView').then((m) => ({ default: m.SharedMemoLandingView }))
);
const InviteEventModal = React.lazy(() =>
  import('./components/InviteEventModal').then((m) => ({ default: m.InviteEventModal }))
);
const ArchiveSearchModal = React.lazy(() =>
  import('./components/ArchiveSearchModal').then((m) => ({ default: m.ArchiveSearchModal }))
);
import { DAILY_NEW_SPECIES_XP_CAP, NEW_SPECIES_XP_REWARD, getUnder14DesignFlags } from './utils/levelPolicy';
import {
  BASE_FREE_SLOTS,
  clearPendingReferralStorage,
  generateReferralCode,
  getFreeSlotSummary,
  getOrCreateReferralCode,
  readPendingReferralFromUrlOrStorage,
} from './utils/referralEvent';
import {
  resolveRepresentativeIndex,
  normalizeSpecimenObservations,
  syncRepresentativeStickerImage,
} from './utils/representativePhoto';
import { syncSilentCameraStorage, syncHapticsStorage } from './utils/cutoutHelper';
import { syncAutoTranslator, teardownAutoTranslator } from './utils/autoTranslator';
import { isSameSpecimenIdentity } from './utils/speciesNameHelper';
import { formatSpecimenNoLabel } from './utils/specimenNumber';

const DEFAULT_USER_STATS: UserStats = {
  freeScans: BASE_FREE_SLOTS,
  isProUser: false,
  planType: 'free',
  streakDays: 0,
  exploredHabitats: [],
  totalScans: 0,
  soundEnabled: true,
  hapticsEnabled: true,
  highResCloudSync: true,
  pushDiscoveryAlerts: true,
  homeCity: '서울',
  taxonomyDisplayMode: 'common_first',
  photoQuality: 'original',
  unitSystem: 'metric',
  viewJournalMode: true,
  language: 'ko',
  useSystemLanguage: true,
  showEnglishNameWithLocal: true,
  country: 'KR',
  autoDetectCountry: true,
  questAlertsEnabled: true,
  captureBadgeAlertsEnabled: true,
  masterAlertsEnabled: true,
  marketingAlertsEnabled: false,
  liveActivityAlertsEnabled: true,
  captureRecordsPublic: true,
  badgeHistoryPublic: true,
  hideFromRanking: false,
  saveCapturedPhotosToDevice: false,
  mapSettings: {
    defaultVisibility: 'public',
    shareLocation: true,
    hideExactLocation: true,
    notifyComment: true,
    notifyLike: true,
    notifyReply: false,
    notifyNearby: false,
    notifyBadge: true,
  },
  badges: [],
  exp: 0,
  aiAssistantEnabled: true,
};

const DEFAULT_USER_ACCOUNT: UserAccount = {
  isLoggedIn: false,
  email: '',
  name: '게스트',
  provider: 'guest',
};

const CURRENT_STORAGE_VERSION = 'moalog_v7';

// Clear stale cached state if storage version is outdated
if (typeof window !== 'undefined') {
  try {
    const version = localStorage.getItem('moalog_app_version');
    if (version !== CURRENT_STORAGE_VERSION) {
      localStorage.removeItem('moalog_specimens');
      localStorage.removeItem('moalog_user_stats');
      localStorage.removeItem('moalog_user_account');
      localStorage.removeItem('moalog_onboarded');
      localStorage.setItem('moalog_app_version', CURRENT_STORAGE_VERSION);
    }
  } catch {}
}

function getShareCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/m\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  // Anonymous shared memo web landing (/m/{code})
  const [sharedMemoCode, setSharedMemoCode] = useState<string | null>(() => getShareCodeFromLocation());

  useEffect(() => {
    const handlePopState = () => setSharedMemoCode(getShareCodeFromLocation());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Navigation tab state (3 tabs: 'archive' | 'lens' | 'map')
  const [currentTab, setCurrentTab] = useState<'archive' | 'lens' | 'map'>('archive');

  // Specimen collection state with local storage fallback
  const [specimens, setSpecimens] = useState<Specimen[]>(() => {
    try {
      const saved = localStorage.getItem('moalog_specimens');
      if (saved) {
        const parsed = JSON.parse(saved) as Specimen[];
        // Heal any legacy/corrupted double-prefixed numbers (e.g., NO.NO.016 -> No.016)
        return Array.isArray(parsed)
          ? parsed
              .filter((s) => !s.isDeleted)
              .map((s, idx) => ({
                ...s,
                number: formatSpecimenNoLabel(s.number, idx + 1),
              }))
          : parsed;
      }
    } catch {}
    // DEFAULT START: Only Kingfisher is collected. Everything else is uncollected.
    return INITIAL_SPECIMENS.map(s => 
      s.id === 'sp-kingfisher-001' ? { ...s, isCollected: true } : { ...s, isCollected: false }
    );
  });

  // User profile & stats
  const [userStats, setUserStats] = useState<UserStats>(() => {
    try {
      const saved = localStorage.getItem('moalog_user_stats');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed.badges) parsed.badges = [];
        return parsed;
      }
    } catch {}
    return DEFAULT_USER_STATS;
  });

  // User Account state (Defaults to guest mode unless saved in local storage)
  const [userAccount, setUserAccount] = useState<UserAccount>(() => {
    try {
      const saved = localStorage.getItem('moalog_user_account');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_USER_ACCOUNT;
  });

  // Modals & overlay states
  const [selectedSpecimen, setSelectedSpecimen] = useState<Specimen | null>(null);
  const [isMyPageOpen, setIsMyPageOpen] = useState(false);
  const [myPageInitialSubPage, setMyPageInitialSubPage] = useState<'main' | 'notifications'>('main');
  const openMyPageWithSubPage = (subPage: 'main' | 'notifications' = 'main') => {
    setMyPageInitialSubPage(subPage);
    setIsMyPageOpen(true);
  };
  const [isArchiveDetailOpen, setIsArchiveDetailOpen] = useState(false);
  const [isReportSubTabActive, setIsReportSubTabActive] = useState(false);
  const [openReportSearchNonce, setOpenReportSearchNonce] = useState(0);
  const [openMapSettingsNonce, setOpenMapSettingsNonce] = useState(0);
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false);
  const [subscriptionContext, setSubscriptionContext] = useState<ProUpsellContext>('general');
  const [subscriptionPendingSpecimen, setSubscriptionPendingSpecimen] = useState<Specimen | null>(null);
  const openSubscriptionModal = (
    context: ProUpsellContext = 'general',
    pendingSp: Specimen | null = null
  ) => {
    setSubscriptionContext(context);
    setSubscriptionPendingSpecimen(pendingSp);
    setIsSubscriptionOpen(true);
  };
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isQuestModalOpen, setIsQuestModalOpen] = useState(false);
  const [isInviteEventOpen, setIsInviteEventOpen] = useState(false);
  const [pendingUrlReferralCode, setPendingUrlReferralCode] = useState<string>(() =>
    readPendingReferralFromUrlOrStorage()
  );
  const [isGlobalExportCardOpen, setIsGlobalExportCardOpen] = useState(false);
  const [globalExportSpecimen, setGlobalExportSpecimen] = useState<Specimen | null>(null);

  const handleOpenExportCard = (sp?: Specimen) => {
    if (!sp) return;
    setGlobalExportSpecimen(sp);
    setIsGlobalExportCardOpen(true);
  };

  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    try {
      return !localStorage.getItem('moalog_onboarded');
    } catch {
      return false;
    }
  });
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<'splash' | 'preview'>('splash');
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);

  // Search & Taxonomy breadcrumb filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [taxonomyFilter, setTaxonomyFilter] = useState<string | null>(null);
  const [isArchiveSearchModalOpen, setIsArchiveSearchModalOpen] = useState(false);
  const [pendingMapHotspot, setPendingMapHotspot] = useState<BioBlitzCenter | null>(null);

  // Notifications & micro interactions
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [hasNewStickerNotice, setHasNewStickerNotice] = useState(false);
  type EasterEggPopupItem = {
    emoji: string;
    title: string;
    description: string;
    subtitle: string;
  };
  const [easterEggQueue, setEasterEggQueue] = useState<EasterEggPopupItem[]>([]);
  const activeEasterEggPopup = easterEggQueue[0] || null;

  // Badge unlock celebration queue + capture handoff
  const [badgeUnlockQueue, setBadgeUnlockQueue] = useState<EvaluatedBadge[]>([]);
  const [badgeModalBatchTotal, setBadgeModalBatchTotal] = useState(1);
  const [recentCaptureBadges, setRecentCaptureBadges] = useState<EvaluatedBadge[]>([]);
  const knownUnlockedBadgesRef = useRef<Set<string>>(new Set());
  const hasInitializedBadgesRef = useRef(false);
  const skipNextBadgePopupRef = useRef(false);
  const activeBadgeUnlock = badgeUnlockQueue[0] || null;

  const evaluateBadgesNow = (forceCheck = false) => {
    const evaluated = evaluateExplorerBadges(specimens, userStats, userAccount);
    const unlockedNow = evaluated.filter((b) => b.isUnlocked);

    if (!hasInitializedBadgesRef.current || skipNextBadgePopupRef.current) {
      knownUnlockedBadgesRef.current = new Set(unlockedNow.map((b) => b.id));
      hasInitializedBadgesRef.current = true;
      skipNextBadgePopupRef.current = false;
      const missingIds = unlockedNow
        .map((b) => b.id)
        .filter((id) => !(userStats.badges || []).includes(id));
      if (missingIds.length > 0) {
        setUserStats((prev) => ({
          ...prev,
          badges: Array.from(new Set([...(prev.badges || []), ...missingIds])),
        }));
      }
      return;
    }

    const newlyUnlocked = unlockedNow.filter(
      (b) => !knownUnlockedBadgesRef.current.has(b.id)
    );
    if (newlyUnlocked.length === 0 && !forceCheck) return;
    if (newlyUnlocked.length === 0) return;

    newlyUnlocked.forEach((b) => knownUnlockedBadgesRef.current.add(b.id));
    const bonusXp = newlyUnlocked.reduce((sum, b) => sum + (b.xpReward || 0), 0);

    setUserStats((prev) => ({
      ...prev,
      badges: Array.from(new Set([...(prev.badges || []), ...newlyUnlocked.map((b) => b.id)])),
      exp: (prev.exp || 0) + bonusXp,
    }));

    if (userStats.captureBadgeAlertsEnabled !== false) {
      if (currentTab === 'lens') {
        setRecentCaptureBadges((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [...prev, ...newlyUnlocked.filter((b) => !existingIds.has(b.id))];
        });
      } else {
        const existingIds = new Set(badgeUnlockQueue.map((p) => p.id));
        const additions = newlyUnlocked.filter((b) => !existingIds.has(b.id));
        if (additions.length > 0) {
          setBadgeModalBatchTotal(badgeUnlockQueue.length + additions.length);
          setBadgeUnlockQueue((prev) => {
            const prevIds = new Set(prev.map((p) => p.id));
            return [...prev, ...additions.filter((b) => !prevIds.has(b.id))];
          });
        }
      }
    }
  };

  const evaluateBadgesRef = useRef(evaluateBadgesNow);
  evaluateBadgesRef.current = evaluateBadgesNow;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      evaluateBadgesRef.current();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [specimens, userStats.streakDays, userStats.exploredHabitats?.length, userAccount?.isLoggedIn]);

  useEffect(() => {
    const handleCheckBadgesEvent = () => {
      evaluateBadgesRef.current(true);
    };
    window.addEventListener('moalog:check-badges', handleCheckBadgesEvent);
    return () => window.removeEventListener('moalog:check-badges', handleCheckBadgesEvent);
  }, []);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem('moalog_specimens', JSON.stringify(specimens));
    } catch {}
  }, [specimens]);

  useEffect(() => {
    try {
      localStorage.setItem('moalog_user_stats', JSON.stringify(userStats));
      if (userStats.isProUser) {
        localStorage.setItem('moalog_was_pro_user', 'true');
      }
    } catch {}
    syncSilentCameraStorage(userStats.soundEnabled !== false);
    syncHapticsStorage(userStats.hapticsEnabled !== false);
  }, [userStats]);

  // Listen for daily quest XP awards across views
  useEffect(() => {
    const handleQuestXp = (e: Event) => {
      const xp = Number((e as CustomEvent)?.detail?.xp || 0);
      if (xp > 0) {
        setUserStats((prev) => ({ ...prev, exp: (prev.exp || 0) + xp }));
      }
    };
    window.addEventListener('moalog_xp_earned', handleQuestXp);
    return () => window.removeEventListener('moalog_xp_earned', handleQuestXp);
  }, []);

  // Automatic daily attendance recognition on app visit (§4)
  useEffect(() => {
    if (isOnboardingOpen) return;
    try {
      const todayKey = getLocalDateKey(new Date());
      const yesterdayKey = getLocalDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
      const lastVisitDate = localStorage.getItem('moalog_last_attendance_date');
      if (lastVisitDate !== todayKey) {
        localStorage.setItem('moalog_last_attendance_date', todayKey);
        setUserStats((prev) => {
          const nextStreak =
            lastVisitDate === yesterdayKey ? Math.max(1, (prev.streakDays || 0) + 1) : 1;
          return { ...prev, streakDays: nextStreak };
        });
        if (userStats.questAlertsEnabled !== false) {
          const t = window.setTimeout(() => {
            setIsAttendanceModalOpen(true);
          }, 500);
          return () => window.clearTimeout(t);
        }
      }
    } catch {}
  }, [isOnboardingOpen]);

  // Keep userStats.freeScans strictly synced with active collected count for free users
  // (covers deletion, restoration, permanent delete, trash empty, pending confirmation, and referral bonuses)
  useEffect(() => {
    if (userStats.isProUser) return;
    const activeCollected = specimens.filter((s) => !s.isDeleted && s.isCollected && !s.isPending).length;
    const summary = getFreeSlotSummary(userStats, activeCollected);
    const expectedFreeScans = summary.remainingSlots;
    if (userStats.freeScans !== expectedFreeScans) {
      setUserStats((prev) =>
        prev.isProUser || prev.freeScans === expectedFreeScans
          ? prev
          : { ...prev, freeScans: expectedFreeScans }
      );
    }
  }, [
    specimens,
    userStats.isProUser,
    userStats.freeScans,
    userStats.inviteeBonusClaimed,
    userStats.referralInvites,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem('moalog_user_account', JSON.stringify(userAccount));
    } catch {}
  }, [userAccount]);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    syncAutoTranslator(userStats.language || 'ko');
  }, [userStats.language]);

  useEffect(() => {
    return () => {
      teardownAutoTranslator();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const normalizeEasterCategory = (raw?: string): string => {
    const c = (raw || '').toLowerCase();
    if (c === 'amphibians' || c === 'reptiles' || c === 'herptiles') return 'herptiles';
    if (c === 'arachnids' || c === 'mollusks' || c === 'crustaceans' || c === 'invertebrates') return 'invertebrates';
    return c || 'plants';
  };

  // Non-badge Easter Eggs evaluator (3 confirmed: 한밤의 올빼미, 단골손님 10일, 다섯 갈래)
  const evaluateNonBadgeEasterEggs = (
    targetSpecimen: Specimen,
    liveObs: Observation | undefined,
    statsSnapshot: UserStats,
    allSpecimensList: Specimen[],
    isUnder14: boolean
  ): {
    nextUnlockedEasterEggs: string[];
    nextMilestone10SpeciesIds: string[];
    newPopups: EasterEggPopupItem[];
  } => {
    const unlockedEggs = [...(statsSnapshot.unlockedEasterEggs || [])];
    const milestone10 = [...(statsSnapshot.milestone10SpeciesIds || [])];
    const newPopups: EasterEggPopupItem[] = [];

    if (targetSpecimen.isPending || !liveObs || liveObs.isCapturedWithLens !== true) {
      return {
        nextUnlockedEasterEggs: unlockedEggs,
        nextMilestone10SpeciesIds: milestone10,
        newPopups,
      };
    }

    // 1. 한밤의 올빼미 (00:00~03:59 live-lens only, excluded for under14)
    const parsedHour = parseInt((liveObs.time || '').split(':')[0] || '', 10);
    const captureHour = !Number.isNaN(parsedHour) ? parsedHour : new Date().getHours();

    if (!isUnder14 && captureHour >= 0 && captureHour < 4 && !unlockedEggs.includes('easter_midnight')) {
      unlockedEggs.push('easter_midnight');
      newPopups.push({
        emoji: '🦉',
        subtitle: '숨은 순간 발견 · 한밤(00~04시)',
        title: '한밤의 올빼미',
        description: '모두가 잠든 깊은 밤, 라이브 렌즈로 깨어 있는 자연을 만났어요!',
      });
    }

    // 2. 단골손님: same species observed via live-lens on 10 distinct calendar dates (once per species)
    const liveObsDates = new Set(
      (targetSpecimen.observations || [])
        .filter((o) => o.isCapturedWithLens === true)
        .map((o) => (o.date || '').replace(/-/g, '.').trim())
        .filter(Boolean)
    );
    const speciesKey = (targetSpecimen.scientificName || targetSpecimen.koreanName || '').trim();

    if (liveObsDates.size >= 10 && speciesKey && !milestone10.includes(speciesKey)) {
      milestone10.push(speciesKey);
      newPopups.push({
        emoji: '🌿',
        subtitle: '같은 생물 10일째 라이브 기록',
        title: `${targetSpecimen.koreanName} 단골손님`,
        description: `${targetSpecimen.koreanName}을(를) 열 번의 서로 다른 날에 만나며 진짜 단골이 되었어요!`,
      });
    }

    // 3. 다섯 갈래: 5 distinct normalized categories captured via live-lens on the same date
    const obsDateNorm = (liveObs.date || '').replace(/-/g, '.').trim();
    if (obsDateNorm && !unlockedEggs.includes('easter_five_branches')) {
      const sameDayCats = new Set<string>();
      sameDayCats.add(normalizeEasterCategory(targetSpecimen.category));
      allSpecimensList.forEach((sp) => {
        if (sp.isDeleted || sp.isPending || !sp.isCollected) return;
        const hasLiveOnDate = (sp.observations || []).some(
          (o) =>
            o.isCapturedWithLens === true &&
            (o.date || '').replace(/-/g, '.').trim() === obsDateNorm
        );
        if (hasLiveOnDate) {
          sameDayCats.add(normalizeEasterCategory(sp.category));
        }
      });
      if (sameDayCats.size >= 5) {
        unlockedEggs.push('easter_five_branches');
        newPopups.push({
          emoji: '🌈',
          subtitle: '하루 5분류 라이브 포착',
          title: '다섯 갈래 탐험가',
          description: '하루 만에 다섯 가지 다른 분류의 생물을 라이브 렌즈로 만났어요!',
        });
      }
    }

    return {
      nextUnlockedEasterEggs: unlockedEggs,
      nextMilestone10SpeciesIds: milestone10,
      newPopups,
    };
  };

  // Specimen Collection Handler from Lens
  const handleCollectSpecimen = (
    newSpecimen: Specimen,
    observation?: Observation,
    options?: { suppressAttendanceModal?: boolean }
  ) => {
    const currentCollected = specimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted);
    const existingIdx = specimens.findIndex((s) => s.id === newSpecimen.id || isSameSpecimenIdentity(s, newSpecimen));
    const existingCollected =
      existingIdx >= 0 && specimens[existingIdx].isCollected && !specimens[existingIdx].isPending && !specimens[existingIdx].isDeleted;

    const slotSummary = getFreeSlotSummary(userStats, currentCollected.length);
    const { under14: isUnder14User } = getUnder14DesignFlags(userAccount);

    // FREE USER DYNAMIC SLOT LIMIT CHECK (10 base + referral bonus slots)
    if (!userStats.isProUser && currentCollected.length >= slotSummary.totalFreeSlots && !existingCollected && !newSpecimen.isPending) {
      if (!userAccount.isLoggedIn) {
        showToast('로그인하면 더 많은 생물을 기록할 수 있어요!');
        setIsLoginOpen(true);
        return;
      }
      showToast(
        !isUnder14User && slotSummary.canEarnMoreInvites
          ? `무료 도감 ${slotSummary.totalFreeSlots}칸이 찼습니다. 친구 초대로 +1칸 받거나 이용권을 확인해 보세요.`
          : `무료 도감 ${slotSummary.totalFreeSlots}칸이 모두 찼습니다. 이용권을 구독해주세요.`
      );
      setIsSubscriptionOpen(true);
      return;
    }

    setSpecimens((prev) => {
      const idx = prev.findIndex((s) => s.id === newSpecimen.id || isSameSpecimenIdentity(s, newSpecimen));
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = newSpecimen;
        return updated;
      }
      return [newSpecimen, ...prev];
    });

    // 5-1 XP 정책: 새 종 등록 +30 XP (포착 10 + 새 종 20), 재포착 0 XP, 하루 최대 10종(300 XP)
    const isNewSpeciesDiscovery = !newSpecimen.isPending && !existingCollected;
    const unlockedInviteeBonusNow =
      isNewSpeciesDiscovery &&
      Boolean(userStats.inviteeBonusPending && !userStats.inviteeBonusClaimed) &&
      !isUnder14User;

    if (!newSpecimen.isPending) {
      setHasNewStickerNotice(true);
      if (unlockedInviteeBonusNow) {
        showToast(`첫 등록 완료! 친구 초대 무료 +1칸 추가 (총 ${slotSummary.totalFreeSlots + 1}칸)`);
      } else if (!options?.suppressAttendanceModal) {
        showToast(`'${newSpecimen.koreanName}' 도감 등록 완료`);
        // Show retention modal only when quest/attendance alerts are enabled
        if (userStats.questAlertsEnabled !== false) {
          setTimeout(() => {
            setIsAttendanceModalOpen(true);
          }, 600);
        }
      }
    } else {
      showToast(`'${newSpecimen.koreanName}' 보관함에 담아두었어요.`);
    }

    let earnedXp = 0;
    if (isNewSpeciesDiscovery) {
      const todayKey = new Date().toISOString().slice(0, 10);
      let dailyCount = 0;
      try {
        const stored = JSON.parse(localStorage.getItem('moalog_daily_new_xp') || '{}');
        if (stored.date === todayKey && typeof stored.count === 'number') {
          dailyCount = stored.count;
        }
        if (dailyCount < DAILY_NEW_SPECIES_XP_CAP) {
          earnedXp = NEW_SPECIES_XP_REWARD;
          localStorage.setItem(
            'moalog_daily_new_xp',
            JSON.stringify({ date: todayKey, count: dailyCount + 1 })
          );
        }
      } catch {
        earnedXp = NEW_SPECIES_XP_REWARD;
      }
    }

    const latestObs = observation || newSpecimen.observations?.[0];
    const nextCollectedTotal = isNewSpeciesDiscovery ? currentCollected.length + 1 : currentCollected.length;
    const nextTotalSlots = unlockedInviteeBonusNow
      ? slotSummary.totalFreeSlots + 1
      : slotSummary.totalFreeSlots;
    const eggPreview = evaluateNonBadgeEasterEggs(
      newSpecimen,
      latestObs,
      userStats,
      specimens,
      isUnder14User
    );
    setUserStats((prev) => {
      const eggResult = evaluateNonBadgeEasterEggs(
        newSpecimen,
        latestObs,
        prev,
        specimens,
        isUnder14User
      );
      return {
        ...prev,
        freeScans: !prev.isProUser ? Math.max(0, nextTotalSlots - nextCollectedTotal) : prev.freeScans,
        totalScans: prev.totalScans + 1,
        exp: (prev.exp || 0) + earnedXp,
        unlockedEasterEggs: eggResult.nextUnlockedEasterEggs,
        milestone10SpeciesIds: eggResult.nextMilestone10SpeciesIds,
        inviteeBonusPending: unlockedInviteeBonusNow ? false : prev.inviteeBonusPending,
        inviteeBonusClaimed: unlockedInviteeBonusNow ? true : prev.inviteeBonusClaimed,
      };
    });
    if (eggPreview.newPopups.length > 0) {
      setEasterEggQueue((q) => [...q, ...eggPreview.newPopups]);
    }
  };

  // Update Specimen (e.g. Confirm pending, reclassify, update location/notes)
  const handleUpdateSpecimen = (updated: Specimen) => {
    const prevMatch = specimens.find((s) => s.id === updated.id);
    const isValidationOnlyUpdate =
      prevMatch &&
      !prevMatch.isDataValidated &&
      updated.isDataValidated &&
      prevMatch.koreanName === updated.koreanName &&
      prevMatch.originalImage === updated.originalImage &&
      prevMatch.observations?.length === updated.observations?.length &&
      prevMatch.locationCoord?.name === updated.locationCoord?.name;

    const isConfirmingPendingToCollected =
      Boolean(prevMatch?.isPending) && !updated.isPending && updated.isCollected && !updated.isDeleted;

    if (isConfirmingPendingToCollected && !userStats.isProUser) {
      const currentCollected = specimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted);
      const alreadySameSpecies = currentCollected.some(
        (s) => s.id !== updated.id && isSameSpecimenIdentity(s, updated)
      );
      const slotSummary = getFreeSlotSummary(userStats, currentCollected.length);
      const { under14: isUnder14User } = getUnder14DesignFlags(userAccount);

      if (!alreadySameSpecies && currentCollected.length >= slotSummary.totalFreeSlots) {
        if (!userAccount.isLoggedIn) {
          showToast('로그인하면 더 많은 생물을 기록할 수 있어요!');
          setIsLoginOpen(true);
          return;
        }
        showToast(
          !isUnder14User && slotSummary.canEarnMoreInvites
            ? `무료 도감 ${slotSummary.totalFreeSlots}칸이 찼습니다. 친구 초대로 +1칸 받거나 이용권을 확인해 보세요.`
            : `무료 도감 ${slotSummary.totalFreeSlots}칸이 모두 찼습니다. 이용권을 구독해주세요.`
        );
        setIsSubscriptionOpen(true);
        return;
      }
    }

    const normalized =
      updated.observations && updated.observations.length > 0
        ? normalizeSpecimenObservations(updated.observations, updated.originalImage)
        : null;
    const finalUpdated: Specimen = normalized
      ? {
          ...updated,
          observations: normalized.observations,
          originalImage: normalized.representativeUrl || updated.originalImage,
        }
      : updated;

    setSpecimens((prev) => prev.map((s) => (s.id === finalUpdated.id ? finalUpdated : s)));
    setSelectedSpecimen((prev) => (prev?.id === finalUpdated.id ? finalUpdated : prev));

    // Sync any community memos created from this specimen so place & species stay aligned
    void (async () => {
      try {
        const rawQuick = localStorage.getItem('moalog_community_memos_v1');
        if (!rawQuick) return;
        const { MAP_COMMUNITY_STORAGE_KEYS, isSpecimenProtected } = await import('./data/communityMapData');
        const rawMemos = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.MEMOS);
        if (rawMemos) {
          const parsed: CommunityMemo[] = JSON.parse(rawMemos);
          if (Array.isArray(parsed)) {
            let changed = false;
            const nextMemos = parsed.map((m) => {
              if (m.authorId !== 'me' || m.specimenId !== finalUpdated.id) return m;
              const nextPlaceName = finalUpdated.locationCoord?.name || m.placeName;
              const isProtected = m.isProtectedSpecies || isSpecimenProtected(finalUpdated);
              let nextLat = m.lat;
              let nextLng = m.lng;
              if (typeof finalUpdated.locationCoord?.lat === 'number' && typeof finalUpdated.locationCoord?.lng === 'number') {
                const masked = obfuscateCoordinates(
                  finalUpdated.locationCoord.lat,
                  finalUpdated.locationCoord.lng,
                  isProtected
                );
                nextLat = masked.lat;
                nextLng = masked.lng;
              }
              changed = true;
              return {
                ...m,
                speciesKoreanName: finalUpdated.koreanName,
                speciesScientificName: finalUpdated.scientificName,
                category: finalUpdated.category || m.category,
                placeName: nextPlaceName,
                regionLabel: isProtected
                  ? getProtectedRegionLabel(
                      nextPlaceName,
                      finalUpdated.locationCoord?.city,
                      finalUpdated.locationCoord?.district
                    )
                  : nextPlaceName,
                lat: nextLat,
                lng: nextLng,
                isProtectedSpecies: isProtected,
              };
            });
            if (changed) {
              localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.MEMOS, JSON.stringify(nextMemos));
            }
          }
        }
      } catch {}
    })();

    if (!isValidationOnlyUpdate) {
      showToast(`'${finalUpdated.koreanName}' 정보가 업데이트되었습니다.`);
    }
  };

  const handleDeleteSpecimen = (specimenId: string) => {
    setSpecimens((prev) => prev.filter((s) => s.id !== specimenId));
    setSelectedSpecimen(null);
    showToast('관찰 기록이 삭제되었습니다.');
  };

  const handleDeleteObservation = (specimenId: string, observationIndex: number) => {
    const computeUpdatedSpecimen = (s: Specimen): Specimen => {
      const prevList = s.observations ? [...s.observations] : [];
      const prevRepIndex = resolveRepresentativeIndex(prevList, s.originalImage);
      const isDeletingRep = observationIndex === prevRepIndex;

      const obsList = [...prevList];
      if (obsList.length > 0 && observationIndex >= 0 && observationIndex < obsList.length) {
        obsList.splice(observationIndex, 1);
      }

      let nextObservations = obsList;
      let nextOriginal = s.originalImage || '';
      let nextSticker = s.stickerImage;

      if (obsList.length > 0) {
        const normalized = normalizeSpecimenObservations(
          obsList,
          isDeletingRep ? undefined : s.originalImage,
          isDeletingRep ? 0 : undefined
        );
        nextObservations = normalized.observations;
        nextOriginal = normalized.representativeUrl || obsList[0].photoUrl || nextOriginal;
        if (isDeletingRep) {
          nextSticker = syncRepresentativeStickerImage(s.stickerImage, s.originalImage, nextOriginal);
        }
      }

      return {
        ...s,
        observations: nextObservations,
        originalImage: nextOriginal,
        stickerImage: nextSticker,
      };
    };

    setSpecimens((prev) => prev.map((s) => (s.id === specimenId ? computeUpdatedSpecimen(s) : s)));
    setSelectedSpecimen((prev) => (prev?.id === specimenId ? computeUpdatedSpecimen(prev) : prev));
    showToast('관찰 사진이 삭제되었습니다.');
  };

  const handleDeleteMultipleSpecimens = (specimenIds: string[]) => {
    setSpecimens((prev) => prev.filter((s) => !specimenIds.includes(s.id)));
    showToast(`${specimenIds.length}개의 기록이 삭제되었습니다.`);
  };

  // Add observation log to existing specimen (preserves single existing representative image)
  const handleAddObservation = (specimenId: string, observation: Observation) => {
    const target = specimens.find((s) => s.id === specimenId);
    if (!target) return;

    const existingObs = target.observations && target.observations.length > 0 ? [...target.observations] : [];
    if (existingObs.length === 0 && target.originalImage) {
      existingObs.push({
        id: `obs-origin-${target.id}`,
        date: new Date().toISOString().split('T')[0].replace(/-/g, '.'),
        time: '10:00',
        location: target.locationCoord?.name || target.habitatType || '야생 생태 관찰지',
        weather: '☀️ 맑음',
        temperature: '24°C',
        photoUrl: target.originalImage,
        isRepresentative: true,
        memo: '대표 관찰 사진 포착',
      });
    }
    const hasExistingRep = existingObs.length > 0;
    const nextObsItem: Observation = {
      ...observation,
      isRepresentative: !hasExistingRep,
    };
    const combined = [...existingObs, nextObsItem];
    const normalized = normalizeSpecimenObservations(
      combined,
      hasExistingRep ? target.originalImage : nextObsItem.photoUrl
    );
    const updated: Specimen = {
      ...target,
      originalImage: normalized.representativeUrl || target.originalImage || nextObsItem.photoUrl,
      observations: normalized.observations,
    };

    setSpecimens((prev) => prev.map((s) => (s.id === specimenId ? updated : s)));
    setSelectedSpecimen((prev) => (prev?.id === specimenId ? updated : prev));

    const isUnder14Add = getUnder14DesignFlags(userAccount).under14;
    const eggPreview = evaluateNonBadgeEasterEggs(
      updated,
      nextObsItem,
      userStats,
      specimens,
      isUnder14Add
    );
    setUserStats((statsPrev) => {
      const eggResult = evaluateNonBadgeEasterEggs(
        updated,
        nextObsItem,
        statsPrev,
        specimens,
        isUnder14Add
      );
      return {
        ...statsPrev,
        unlockedEasterEggs: eggResult.nextUnlockedEasterEggs,
        milestone10SpeciesIds: eggResult.nextMilestone10SpeciesIds,
      };
    });
    if (eggPreview.newPopups.length > 0) {
      setEasterEggQueue((q) => [...q, ...eggPreview.newPopups]);
    }
    showToast('새로운 관찰 기록이 추가되었습니다.');
  };

  // Taxonomy breadcrumb click handler
  const handleSelectTaxonomyFilter = (taxonName: string) => {
    setSelectedSpecimen(null);
    setTaxonomyFilter(taxonName);
    setCurrentTab('archive');
  };

  const handleCompleteOnboarding = (payload?: OnboardingCompletePayload) => {
    try {
      localStorage.setItem('moalog_onboarded', 'true');
    } catch {}

    if (payload?.account) {
      setUserAccount(payload.account);
    }

    if (payload?.isNewSignup) {
      skipNextBadgePopupRef.current = true;
      const nextPersona = payload.selectedPersona || 'general';
      const isUnder14Signup = Boolean(payload.account?.isUnder14 || payload.account?.ageGroup === 'under14');
      const appliedRef = !isUnder14Signup ? payload.appliedReferralCode?.trim() : '';
      const myReferralCode = generateReferralCode(payload.account);
      const chosenPlan = !isUnder14Signup ? payload.selectedPlan : undefined;
      setUserStats((prev) => ({
        ...prev,
        isProUser: Boolean(chosenPlan),
        planType: chosenPlan || 'free',
        subscribedAt: chosenPlan ? new Date().toISOString() : undefined,
        freeScans: chosenPlan ? 9999 : 10,
        exp: 0,
        badges: [],
        persona: nextPersona,
        preferredLocations: payload.preferredLocations,
        visitFrequency: payload.visitFrequency,
        purposes: payload.purposes,
        referralCode: myReferralCode,
        referredByCode: appliedRef || undefined,
        inviteeBonusPending: Boolean(appliedRef),
        inviteeBonusClaimed: false,
        referralInvites: [],
      }));
      clearPendingReferralStorage();
      setPendingUrlReferralCode('');
      // 신규 가입 완료(A-12) 시 도감은 0 / 10칸 상태로 시작 (A-02d 샘플 카드는 저장하지 않음)
      setSpecimens(INITIAL_SPECIMENS.map((s) => ({ ...s, isCollected: false })));
    } else if (payload?.selectedPersona) {
      setUserStats((prev) => ({ ...prev, persona: payload.selectedPersona }));
      showToast(`'${NATURALIST_PERSONAS[payload.selectedPersona]?.title || '관찰자'}' 성향 데이터가 정상 설정되었습니다.`);
    }

    if (payload?.targetTab) {
      setCurrentTab(payload.targetTab);
    }
    setIsOnboardingOpen(false);
  };

  const handleLoginSuccess = (acc: UserAccount) => {
    skipNextBadgePopupRef.current = true;
    setUserAccount(acc);

    // 1. Upgrade user stats & retain exp/scans
    setUserStats((prev) => ({
      ...prev,
      isProUser: true,
      planType: prev.planType === 'free' ? 'yearly' : prev.planType,
      freeScans: 9999,
      exp: Math.max(prev.exp || 0, 500),
      totalScans: Math.max(prev.totalScans || 0, INITIAL_SPECIMENS.length),
    }));

    // 2. Merge guest collected specimens + full preset example collection
    setSpecimens((guestSpecimens) => {
      const guestMap = new Map<string, Specimen>(guestSpecimens.map((s) => [s.id, s]));

      const enrichedPresets: Specimen[] = INITIAL_SPECIMENS.map((preset) => {
        const guestEntry = guestMap.get(preset.id);
        if (guestEntry) {
          const mergedObs =
            guestEntry.observations && guestEntry.observations.length > 0
              ? guestEntry.observations
              : (preset.observations && preset.observations.length > 0 ? preset.observations : []);
          const nextOriginal = guestEntry.originalImage || preset.originalImage;
          const normalized = mergedObs.length > 0
            ? normalizeSpecimenObservations(mergedObs, nextOriginal)
            : null;
          return {
            ...preset,
            isCollected: true,
            originalImage: normalized?.representativeUrl || nextOriginal,
            stickerImage: guestEntry.stickerImage || preset.stickerImage,
            observations: normalized ? normalized.observations : mergedObs,
          };
        }
        return {
          ...preset,
          isCollected: true,
        };
      });

      const customGuestSpecimens = guestSpecimens.filter(
        (s) => !INITIAL_SPECIMENS.some((preset) => preset.id === s.id)
      );

      return [...customGuestSpecimens, ...enrichedPresets];
    });

    showToast(
      `${acc.provider === 'google' ? 'Google' : acc.provider === 'apple' ? 'Apple' : 'Kakao'} 계정 연동 완료! 게스트 기록과 전체 예시 도감이 하나로 통합되었습니다.`
    );
  };

  const handleLogout = () => {
    skipNextBadgePopupRef.current = true;
    setUserAccount({
      isLoggedIn: false,
      email: '',
      name: '게스트',
      provider: 'guest',
    });
    setUserStats(DEFAULT_USER_STATS);
    // When logging out, we reset to the default state: only Kingfisher collected.
    setSpecimens(INITIAL_SPECIMENS.map(s => s.id === 'sp-kingfisher-001' ? { ...s, isCollected: true } : { ...s, isCollected: false }));
    try {
      localStorage.removeItem('moalog_onboarded');
      localStorage.removeItem('moalog_specimens');
      localStorage.removeItem('moalog_user_stats');
      localStorage.removeItem('moalog_ai_consent');
      localStorage.setItem(
        'moalog_user_account',
        JSON.stringify({
          isLoggedIn: false,
          email: '',
          name: '게스트',
          provider: 'guest',
        })
      );
    } catch {}
    setIsMyPageOpen(false);
    setOnboardingInitialStep('preview');
    setIsOnboardingOpen(true);
    showToast('안전하게 로그아웃되었습니다. 첫 화면으로 이동합니다.');
  };

  const handleDeleteAccount = () => {
    skipNextBadgePopupRef.current = true;
    const wasLoggedIn = userAccount.isLoggedIn;
    try {
      localStorage.clear();
    } catch {}
    setSpecimens(
      INITIAL_SPECIMENS.map((s) =>
        s.id === 'sp-kingfisher-001' ? { ...s, isCollected: true } : { ...s, isCollected: false }
      )
    );
    setUserStats(DEFAULT_USER_STATS);
    setUserAccount({
      isLoggedIn: false,
      email: '',
      name: '게스트',
      provider: 'guest',
    });
    setIsMyPageOpen(false);
    setIsOnboardingOpen(true);
    showToast(
      wasLoggedIn
        ? '회원 탈퇴 및 모든 계정 데이터가 완전히 삭제되었습니다.'
        : '기기에 저장된 관찰 기록과 설정이 초기화되었습니다.'
    );
  };

  const rawActiveSpecimens = specimens.filter((s) => !s.isDeleted);
  const activeSpecimens = rawActiveSpecimens;
  const collectedCount = activeSpecimens.filter((s) => s.isCollected && !s.isPending).length;
  const totalCount = activeSpecimens.length;
  const pendingCount = activeSpecimens.filter((s) => s.isPending).length;

  const availableExamplePresets = React.useMemo(() => {
    const currentCollected = specimens.filter((s) => !s.isDeleted && s.isCollected && !s.isPending);
    const deletedIds = new Set(specimens.filter((s) => s.isDeleted).map((s) => s.id));
    return INITIAL_SPECIMENS.filter((preset) => {
      if (deletedIds.has(preset.id)) return false;
      if (!preset.originalImage && !preset.stickerImage) return false;
      return !currentCollected.some(
        (c) => c.id === preset.id || isSameSpecimenIdentity(c, preset)
      );
    });
  }, [specimens]);

  const handleLoadExampleSpecimens = () => {
    if (availableExamplePresets.length === 0) {
      showToast('불러올 수 있는 예시 도감이 모두 등록되어 있어요.');
      return;
    }

    const currentCollected = specimens.filter((s) => !s.isDeleted && s.isCollected && !s.isPending);
    const slotSummary = getFreeSlotSummary(userStats, currentCollected.length);
    const allowedCount = userStats.isProUser
      ? availableExamplePresets.length
      : Math.max(0, slotSummary.remainingSlots);

    if (!userStats.isProUser && allowedCount <= 0) {
      if (!userAccount.isLoggedIn) {
        showToast('무료 도감 칸이 모두 찼어요. 로그인하거나 이용권을 확인해 보세요.');
        setIsLoginOpen(true);
      } else {
        showToast(`무료 도감 ${slotSummary.totalFreeSlots}칸이 모두 찼어요.`);
        openSubscriptionModal('slot_limit');
      }
      return;
    }

    const toLoad = availableExamplePresets.slice(0, allowedCount);
    if (toLoad.length === 0) return;

    skipNextBadgePopupRef.current = true;
    const toLoadMap = new Map<string, Specimen>(
      toLoad.map((preset) => [
        preset.id,
        { ...preset, isCollected: true, isPending: false, isDeleted: false },
      ])
    );

    setSpecimens((prev) => {
      const seenIds = new Set<string>();
      const updatedPrev = prev.map((sp) => {
        const replacement = toLoadMap.get(sp.id);
        if (replacement) {
          seenIds.add(sp.id);
          return {
            ...sp,
            ...replacement,
            isCollected: true,
            isPending: false,
            isDeleted: false,
          };
        }
        return sp;
      });
      const additions = toLoad
        .filter((preset) => !seenIds.has(preset.id))
        .map((preset) => ({
          ...preset,
          isCollected: true,
          isPending: false,
          isDeleted: false,
        }));
      return [...updatedPrev, ...additions];
    });

    if (!userStats.isProUser && toLoad.length < availableExamplePresets.length) {
      showToast(`예시 생물 ${toLoad.length}종을 불러왔어요. (무료 도감 한도 내)`);
    } else {
      showToast(`예시 생물 ${toLoad.length}종을 도감에 불러왔어요.`);
    }
  };

  // Render 19-B / 19-C standalone web landing when opened at /m/{code}
  if (sharedMemoCode) {
    return (
      <React.Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#fbfbfb]">
            <div className="w-7 h-7 border-2 border-[#202320] border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <SharedMemoLandingView
          shareCode={sharedMemoCode}
          onBackToApp={() => {
            if (typeof window !== 'undefined') {
              window.history.pushState({}, '', '/');
            }
            setSharedMemoCode(null);
            setCurrentTab('map');
          }}
        />
      </React.Suspense>
    );
  }

  return (
    <div className={`relative ${currentTab === 'map' || currentTab === 'lens' ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'} bg-[#fbfbfb] text-[#202320] flex flex-col antialiased select-none`}>
      {/* Toast Notification */}
      {toastMessage && <Toast message={toastMessage} onClose={() => setToastMessage(null)} />}

      {/* Global Top Header: ONLY on 'archive' main view, hidden inside category detail view, 'lens', and 'map' */}
      {currentTab === 'archive' && !isArchiveDetailOpen && (
        <Header
          collectedCount={collectedCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenSearchModal={() => setIsArchiveSearchModalOpen(true)}
          onOpenMyPage={() => setIsMyPageOpen(true)}
          onOpenSubscriptionModal={() => openSubscriptionModal('general')}
          userStats={userStats}
        />
      )}

      {/* Main 3-Tab View Contents */}
      <main className={`flex-1 relative ${currentTab === 'map' || currentTab === 'lens' ? 'h-full w-full overflow-hidden' : ''}`}>
        {currentTab === 'archive' && (
          <ArchiveView
            specimens={activeSpecimens}
            pendingSpecimens={activeSpecimens.filter((s) => s.isPending)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectSpecimen={(sp) => setSelectedSpecimen(sp)}
            onDeleteMultipleSpecimens={handleDeleteMultipleSpecimens}
            onOpenLens={() => setCurrentTab('lens')}
            filterTaxonomy={taxonomyFilter}
            onClearTaxonomyFilter={() => setTaxonomyFilter(null)}
            userStats={userStats}
            onOpenMyPage={() => setIsMyPageOpen(true)}
            onUpdatePersona={(newPersona) =>
              setUserStats((prev) => ({ ...prev, persona: newPersona }))
            }
            onOpenQuestModal={() => setIsQuestModalOpen(true)}
            onOpenAttendance={() => setIsAttendanceModalOpen(true)}
            onOpenSubscriptionModal={(ctx) => openSubscriptionModal(ctx || 'slot_limit')}
            onOpenInviteEvent={() => setIsInviteEventOpen(true)}
            userAccount={userAccount}
            onOpenLoginModal={() => setIsLoginOpen(true)}
            onDetailCategoryChange={setIsArchiveDetailOpen}
            onSubTabChange={(tab) => setIsReportSubTabActive(tab === 'report')}
            openReportSearchNonce={openReportSearchNonce}
            onLoadExampleSpecimens={handleLoadExampleSpecimens}
            availableExampleCount={availableExamplePresets.length}
          />
        )}

        {currentTab === 'lens' && (
          <React.Suspense fallback={<div className="w-full h-[calc(100dvh-76px)] bg-[#181a18] flex items-center justify-center"><div className="w-8 h-8 rounded-full border-2 border-white border-t-transparent animate-spin" /></div>}>
            <LensView
              onCollectSpecimen={handleCollectSpecimen}
              existingSpecimens={activeSpecimens}
              freeScansRemaining={userStats.freeScans}
              isProUser={userStats.isProUser}
              currentPersona={userStats.persona || 'general'}
              userStats={userStats}
              userAccount={userAccount}
              onUpdateStats={(patch) => setUserStats((prev) => ({ ...prev, ...patch }))}
              recentCaptureBadges={recentCaptureBadges}
              onInspectCaptureBadges={() => {
                if (recentCaptureBadges.length > 0) {
                  setBadgeModalBatchTotal(recentCaptureBadges.length);
                  setBadgeUnlockQueue(recentCaptureBadges);
                  setRecentCaptureBadges([]);
                }
              }}
              onDismissCaptureDone={() => {
                if (recentCaptureBadges.length > 0) {
                  setBadgeModalBatchTotal(recentCaptureBadges.length);
                  setBadgeUnlockQueue((prev) => [...prev, ...recentCaptureBadges]);
                  setRecentCaptureBadges([]);
                }
              }}
              onSelectSpecimen={(sp) => {
                setHasNewStickerNotice(false);
                setCurrentTab('archive');
                setSelectedSpecimen(sp);
              }}
              onNavigateToArchive={() => {
                setHasNewStickerNotice(false);
                setCurrentTab('archive');
              }}
              onOpenPaywall={(ctx, pendingSp) => openSubscriptionModal(ctx || 'slot_limit', pendingSp || null)}
              onOpenInviteEvent={() => setIsInviteEventOpen(true)}
            />
          </React.Suspense>
        )}

        {currentTab === 'map' && (
          <React.Suspense fallback={<div className="w-full h-[calc(100dvh-76px)] bg-[#f4f5f4] flex items-center justify-center"><div className="w-8 h-8 rounded-full border-2 border-[#181a18] border-t-transparent animate-spin" /></div>}>
            <FieldMapView
              specimens={activeSpecimens.filter((s) => !s.isPending)}
              userStats={userStats}
              userAccount={userAccount}
              onUpdatePersona={(newPersona) => setUserStats((prev) => ({ ...prev, persona: newPersona }))}
              onUpdateStats={(patch) => setUserStats((prev) => ({ ...prev, ...patch }))}
              onUpdateMapSettings={(patch) =>
                setUserStats((prev) => ({
                  ...prev,
                  mapSettings: { ...prev.mapSettings, ...patch },
                }))
              }
              onTogglePushDiscoveryAlerts={() =>
                setUserStats((prev) => ({
                  ...prev,
                  pushDiscoveryAlerts: !prev.pushDiscoveryAlerts,
                }))
              }
              onOpenAttendanceModal={() => setIsAttendanceModalOpen(true)}
              onSelectSpecimen={(sp) => setSelectedSpecimen(sp)}
              onOpenLens={() => setCurrentTab('lens')}
              onOpenExportCard={handleOpenExportCard}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              isProUser={userStats.isProUser}
              onOpenPaywall={() => setIsSubscriptionOpen(true)}
              onOpenLoginModal={() => setIsLoginOpen(true)}
              onOpenMyPage={() => openMyPageWithSubPage('main')}
              onUpdateAccount={(updated) => setUserAccount((prev) => ({ ...prev, ...updated }))}
              onOpenNotificationSettings={() => openMyPageWithSubPage('notifications')}
              openMapSettingsNonce={openMapSettingsNonce}
              onConsumeOpenMapSettings={() => setOpenMapSettingsNonce(0)}
              pendingHotspotToFocus={pendingMapHotspot}
              onConsumePendingHotspot={() => setPendingMapHotspot(null)}
              onShowToast={showToast}
            />
          </React.Suspense>
        )}
      </main>

      {/* Global 3-Tab Bottom GNB */}
      {currentTab !== 'lens' && (
        <Navigation
          currentTab={currentTab}
          userAccount={userAccount}
          onSelectTab={(tab) => {
            if (tab === 'archive') setHasNewStickerNotice(false);
            if (tab !== 'archive') setIsArchiveDetailOpen(false);
            setCurrentTab(tab);
          }}
          hasNewStickerNotice={hasNewStickerNotice}
          pendingCount={pendingCount}
        />
      )}

      {/* Encyclopedia Detail View Sheet Modal */}
      {selectedSpecimen && (
        <React.Suspense fallback={null}>
          <DetailView
            specimen={selectedSpecimen}
            allSpecimens={specimens}
            currentPersona={userStats.persona || 'general'}
            userStats={userStats}
            userAccount={userAccount}
            onClose={() => setSelectedSpecimen(null)}
            onSelectTaxonomyFilter={handleSelectTaxonomyFilter}
            onAddObservation={handleAddObservation}
            onUpdateSpecimen={handleUpdateSpecimen}
            onDeleteSpecimen={handleDeleteSpecimen}
            onDeleteObservation={handleDeleteObservation}
            onOpenExportCard={handleOpenExportCard}
            onUpdateStats={(patch) => setUserStats((prev) => ({ ...prev, ...patch }))}
            onUpdateAccount={(patch) => setUserAccount((prev) => ({ ...prev, ...patch }))}
            onOpenSubscriptionModal={(ctx) => openSubscriptionModal(ctx || 'general', selectedSpecimen)}
            onOpenLens={() => {
              setSelectedSpecimen(null);
              setCurrentTab('lens');
            }}
          />
        </React.Suspense>
      )}

      {/* My Page & Settings Modal */}
      {isMyPageOpen && (
        <React.Suspense fallback={null}>
          <MyPageModal
            key={myPageInitialSubPage}
            initialSubPage={myPageInitialSubPage}
            userStats={userStats}
            onUpdateStats={(newStats) => setUserStats((prev) => ({ ...prev, ...newStats }))}
            onClose={() => {
              setIsMyPageOpen(false);
              setMyPageInitialSubPage('main');
            }}
            collectedCount={collectedCount}
            totalCount={totalCount}
            onShowToast={showToast}
            specimens={specimens}
            userAccount={userAccount}
            onUpdateAccount={(updated) => setUserAccount((prev) => ({ ...prev, ...updated }))}
            onOpenLoginModal={() => setIsLoginOpen(true)}
            onOpenSubscriptionModal={() => setIsSubscriptionOpen(true)}
            onOpenInviteEvent={() => {
              setIsMyPageOpen(false);
              setIsInviteEventOpen(true);
            }}
            onOpenMapSettings={() => {
              setIsMyPageOpen(false);
              setCurrentTab('map');
              setOpenMapSettingsNonce((n) => n + 1);
            }}
            onLogout={handleLogout}
            onDeleteAccount={handleDeleteAccount}
          />
        </React.Suspense>
      )}

      {/* Dedicated Subscription & In-App Purchase Modal */}
      {isSubscriptionOpen && (
        <React.Suspense fallback={null}>
          <SubscriptionModal
            isOpen={isSubscriptionOpen}
            onClose={() => {
              setIsSubscriptionOpen(false);
              setSubscriptionPendingSpecimen(null);
            }}
            userStats={userStats}
            userAccount={userAccount}
            collectedCount={collectedCount}
            collectedSpecimens={activeSpecimens.filter((s) => s.isCollected && !s.isPending)}
            pendingSpecimen={subscriptionPendingSpecimen}
            initialContext={subscriptionContext}
            onOpenInviteEvent={() => {
              setIsSubscriptionOpen(false);
              setIsInviteEventOpen(true);
            }}
            onSubscribe={(planType) => {
              const summary = getFreeSlotSummary(userStats, collectedCount);
              setUserStats((prev) => ({
                ...prev,
                isProUser: planType !== 'free',
                planType: planType,
                freeScans: planType !== 'free' ? 9999 : Math.max(0, summary.totalFreeSlots - collectedCount),
              }));
            }}
            onShowToast={showToast}
          />
        </React.Suspense>
      )}

      {/* Launch Referral Event Modal (+1 Free Slot for Inviter & Invitee, max 5) */}
      {isInviteEventOpen && (
        <React.Suspense fallback={null}>
          <InviteEventModal
            isOpen={isInviteEventOpen}
            onClose={() => setIsInviteEventOpen(false)}
            userStats={{
              ...userStats,
              referralCode: getOrCreateReferralCode(userStats, userAccount),
            }}
            userAccount={userAccount}
            collectedCount={collectedCount}
            onUpdateStats={(patch) => setUserStats((prev) => ({ ...prev, ...patch }))}
            onShowToast={showToast}
          />
        </React.Suspense>
      )}

      {/* Social Login / Auth Modal */}
      {isLoginOpen && (
        <React.Suspense fallback={null}>
          <LoginModal
            isOpen={isLoginOpen}
            onClose={() => setIsLoginOpen(false)}
            onLoginSuccess={(acc) => {
              handleLoginSuccess(acc);
            }}
            onShowToast={showToast}
          />
        </React.Suspense>
      )}

      {/* Onboarding Guide & Welcome Modal */}
      {isOnboardingOpen && (
        <React.Suspense fallback={null}>
          <OnboardingModal
            onComplete={handleCompleteOnboarding}
            onLoginSuccess={(acc, opts) => {
              if (opts?.isNewSignup) {
                setUserAccount(acc);
              } else {
                handleLoginSuccess(acc);
              }
            }}
            userAccount={userAccount}
            initialPersona={userStats.persona || 'general'}
            initialStep={onboardingInitialStep}
            initialReferralCode={pendingUrlReferralCode}
          />
        </React.Suspense>
      )}

      {/* Specimen Photo Card Modal */}
      {isGlobalExportCardOpen && (
        <React.Suspense fallback={null}>
          <ExportCardModal
            isOpen={isGlobalExportCardOpen}
            onClose={() => setIsGlobalExportCardOpen(false)}
            specimen={globalExportSpecimen}
            specimens={specimens}
            userStats={userStats}
            userAccount={userAccount}
            onShowToast={showToast}
          />
        </React.Suspense>
      )}

      {/* Archive Full-Screen Dedicated Search Modal */}
      {isArchiveSearchModalOpen && (
        <React.Suspense fallback={null}>
          <ArchiveSearchModal
            isOpen={isArchiveSearchModalOpen}
            onClose={() => setIsArchiveSearchModalOpen(false)}
            specimens={activeSpecimens}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectSpecimen={(sp) => setSelectedSpecimen(sp)}
            communityActive={getAppFeatureFlags(userAccount).communityActive}
            onOpenExploreMap={(term) => {
              setSearchQuery(term);
              setCurrentTab('map');
            }}
          />
        </React.Suspense>
      )}

      {/* Explorer Quest & Level Modal */}
      {isQuestModalOpen && (
        <React.Suspense fallback={null}>
          <ExplorerQuestModal
            isOpen={isQuestModalOpen}
            onClose={() => setIsQuestModalOpen(false)}
            userStats={userStats}
            userAccount={userAccount}
            specimens={specimens}
          />
        </React.Suspense>
      )}

      {/* FLOW 1-5 STEP 5: 출석 리텐션 팝업 */}
      {isAttendanceModalOpen && (
        <React.Suspense fallback={null}>
          <AttendanceRetentionModal
            isOpen={isAttendanceModalOpen}
            streakDays={userStats.streakDays}
            onClose={() => setIsAttendanceModalOpen(false)}
            onOpenLens={() => {
              setIsAttendanceModalOpen(false);
              setCurrentTab('lens');
            }}
          />
        </React.Suspense>
      )}

      {/* Non-badge Pure Easter Egg Popup Queue (Time-of-day 00~04 / 04~06 & Same species 10th live observation) */}
      {activeEasterEggPopup && (
        <div
          className="fixed inset-0 z-[130] bg-black/50 backdrop-blur-xs flex items-center justify-center p-5"
          onClick={() => setEasterEggQueue((q) => q.slice(1))}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-[28px] p-6 text-center shadow-2xl border border-[#e6e9e5] space-y-4"
          >
            <div className="w-16 h-16 rounded-2xl bg-[#f4fbdd] border border-[#c4eb43] flex items-center justify-center text-3xl mx-auto">
              {activeEasterEggPopup.emoji}
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-[#6d8911]">{activeEasterEggPopup.subtitle}</p>
              <h3 className="text-[20px] font-bold text-[#202320]">{activeEasterEggPopup.title}</h3>
              <p className="text-[13px] text-[#626961] leading-relaxed break-keep">
                {activeEasterEggPopup.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEasterEggQueue((q) => q.slice(1))}
              className="w-full h-12 rounded-2xl bg-black hover:bg-[#202320] text-white text-[14px] font-bold cursor-pointer"
            >
              확인
            </button>
          </div>
        </div>
      )}
      {/* Badge Unlock Celebration Modal */}
      {activeBadgeUnlock && (() => {
        const { showShare, totalBadgesCount } = getAppFeatureFlags(userAccount);
        const totalPolicy = totalBadgesCount;
        const unlockedTotal = evaluateExplorerBadges(specimens, userStats, userAccount).filter(
          (b) => b.isUnlocked
        ).length;
        const currentStepIndex = Math.max(1, badgeModalBatchTotal - badgeUnlockQueue.length + 1);
        return (
          <React.Suspense fallback={null}>
            <BadgeUnlockModal
              badge={activeBadgeUnlock}
              queueCount={badgeModalBatchTotal}
              currentIndex={currentStepIndex}
              unlockedTotal={unlockedTotal}
              totalPolicyBadges={totalPolicy}
              showShare={showShare}
              onClose={() => {
                setBadgeUnlockQueue((q) => {
                  const rest = q.slice(1);
                  if (rest.length === 0) setBadgeModalBatchTotal(1);
                  return rest;
                });
              }}
              onOpenBadgeCollection={() => {
                setBadgeUnlockQueue([]);
                setBadgeModalBatchTotal(1);
                setIsQuestModalOpen(true);
              }}
              onShowToast={showToast}
            />
          </React.Suspense>
        );
      })()}
    </div>
  );
}

import React, { useState, useRef, useMemo } from 'react';
import { Specimen, Observation, SpeciesEcologyDetail, UserStats, UserAccount } from '../types';
import { getApiSource, getIdentificationSourceMetadata, API_SOURCES } from '../utils/apiSources';
import { isValidEcologyDetail, isSpecimenDataMatch, validateSpecimenEcologyData, isMeaningfulContent } from '../utils/validation';
import {
  getSpeciesPrimaryName,
  getSpeciesEnglishName,
  formatSpeciesDisplayName,
  getLocalizedEcologyText,
  registerLocalizedSpeciesName,
  isSameSpecimenIdentity,
  isPolytypicSharedScientificName,
  isDomesticatedSpeciesOrBreed,
  normalizeKoreanCommonName,
} from '../utils/speciesNameHelper';
import { buildTaxonomySteps } from '../utils/taxonomyRanks';
import { extractSpecimenDigits } from '../utils/specimenNumber';
import {
  MapPin,
  Sparkles,
  Trophy,
  Calendar,
  Layers,
  Star,
  CloudSun,
  X,
  Crown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Tag,
  Compass,
  Edit3,
  Bot,
  Info,
  Check,
  Zap,
  Sliders,
  Maximize2,
  Scan,
  Activity,
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  MessageCircleQuestion,
  HelpCircle,
  ExternalLink,
  Eye,
  Camera,
  Play,
  Pause,
  Radio,
  Video,
  Focus,
  Sun,
  Aperture,
  Target,
  Grid,
  CheckCircle2,
  Volume2,
  VolumeX,
  Square,
  RotateCcw,
  AlertTriangle,
  FileText,
  Shield,
  ShieldCheck,
  Leaf,
  Dna,
  Ruler,
  Utensils,
  Trees,
  ShieldAlert,
  RefreshCw,
  Bookmark,
  Globe,
  Share2,
  Share,
  Copy,
  Download,
  Quote,
  Lock,
  MoreHorizontal,
  Music,
  Plus,
  Triangle,
  Scissors,
  Flag,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SPECIES_ECOLOGY_ENCYCLOPEDIA } from '../data/hotspots';
import { stopAnySynthesizedSound, BioAudioTrack } from '../utils/natureAudio';
import { EditSpecimenModal } from './EditSpecimenModal';
import { AiChatbotModal } from './AiChatbotModal';
import { ExportCardModal } from './ExportCardModal';
import { InfoCriteriaModal, InfoModalContent } from './InfoCriteriaModal';
import { DataSourcesModal, ActiveSpecimenSourceItem } from './DataSourcesModal';
import { getGlobalEcoStatusProfile } from '../utils/globalEcologyTaxonomy';
import { MorphingAudioPlayer } from './MorphingAudioPlayer';
import { stripExifFromImageFile, getProtectedRegionLabel } from '../utils/imagePrivacy';
import { getUnder14DesignFlags } from '../utils/levelPolicy';
import { hasAiDataConsent, persistAiDataConsent } from '../utils/aiConsent';
import {
  resolveRepresentativeIndex,
  normalizeSpecimenObservations,
  syncRepresentativeStickerImage,
} from '../utils/representativePhoto';
import { computePhotoGrade } from '../utils/artScore';
import { isSpecimenProtected } from '../data/communityMapData';
import { ScoreRubricModal, HexGradeBadge } from './detail/ScoreRubricModal';
import { FullscreenPhotoModal } from './detail/FullscreenPhotoModal';
import { DiscoveryLocationModal } from './detail/DiscoveryLocationModal';
import { ProUpsellContext } from './SubscriptionModal';
import { recordDailyQuestProgress, DailyQuestTrigger } from '../utils/dailyQuests';
import { getFreeSlotSummary } from '../utils/referralEvent';
import { imageUrlToBase64 } from '../utils/imageQuality';
import { getDailyPrecisionQuota, consumeDailyPrecisionQuota } from '../utils/dailyAiQuota';
import { SquareCropModal } from './SquareCropModal';
import { VideoClipEditorModal, VideoEditSavePayload } from './VideoClipEditorModal';



export type CardVisualTheme = 'photo' | 'sticker_classic' | 'stamp_vintage' | 'collector_card';

// Client-side cache for ecology details across persona and species
const clientEcologyDetailsCache = new Map<string, any>();
// Client-side cache for AI photo art scores across photo URLs and species
const clientPhotoArtScoreCache = new Map<string, any>();
const clientSeasonHeadlineCache = new Map<string, string>();

interface INatTaxon {
  id: number;
  name: string; // Scientific name
  preferred_common_name?: string; // Common name
  wikipedia_summary?: string; // Summary
  observations_count?: number; // Map info/popularity
  default_photo?: {
    medium_url: string;
    attribution: string;
    license_code?: string | null;
  };
  ancestor_names?: string[]; // Taxonomy
  taxon_schemes?: any[];
}

// Commercial open-license guard: strictly allow CC0 / PD / CC BY (reject NC, ND, SA, All Rights Reserved)
const isCommercialOpenLicense = (licenseCode?: string | null): boolean => {
  if (!licenseCode) return false;
  const norm = String(licenseCode).toLowerCase().trim();
  if (norm.includes('nc') || norm.includes('nd') || norm.includes('sa') || norm.includes('all-rights') || norm === 'c') {
    return false;
  }
  return norm === 'cc0' || norm === 'pd' || norm.startsWith('cc-by') || norm === 'cc by';
};

// xeno-canto license URL guard: allow CC0 and CC BY only (reject -nc, -nd, -sa)
const isXenoCantoCommercialLicense = (licUrl?: string | null): boolean => {
  if (!licUrl) return false;
  const norm = String(licUrl).toLowerCase();
  if (norm.includes('-nc') || norm.includes('-nd') || norm.includes('-sa')) return false;
  return norm.includes('/by/') || norm.includes('zero') || norm.includes('cc0');
};

export function toFriendlyCategoryName(raw: string | undefined | null, categoryKey?: string): string {
  const str = (raw || categoryKey || '').toLowerCase();
  if (/조기어강|어강|fish|fishes|어류/.test(str)) return '어류';
  if (/파충강|reptil|파충/.test(str)) return '파충류';
  if (/양서강|amphib|양서/.test(str)) return '양서류';
  if (/조강|bird|조류/.test(str)) return '조류';
  if (/포유강|mammal|포유/.test(str)) return '포유류';
  if (/곤충강|insect|곤충/.test(str)) return '곤충류';
  if (/식물|plant|속씨식물|겉씨식물|양치식물/.test(str)) return '식물';
  if (/균류|버섯|fungi|담자균|자낭균/.test(str)) return '균류';
  if (/거미|arachnid/.test(str)) return '거미류';
  if (/연갑|갑각|crustacean/.test(str)) return '갑각류';
  if (/복족|연체|mollusk/.test(str)) return '연체동물';
  if (!raw) return '생물';
  const clean = raw.split('(')[0].trim().replace(/(강|목)$/, '류');
  return clean || '생물';
}

interface DetailViewProps {
  specimen: Specimen;
  allSpecimens?: Specimen[];
  currentPersona: string;
  userStats?: UserStats;
  userAccount?: UserAccount;
  onClose: () => void;
  onSelectTaxonomyFilter: (taxon: string) => void;
  onAddObservation: (specimenId: string, observation: Observation) => void;
  onUpdateSpecimen?: (updatedSpecimen: Specimen) => void;
  onDeleteSpecimen?: (specimenId: string) => void;
  onDeleteObservation?: (specimenId: string, observationIndex: number) => void;
  onOpenLens?: () => void;
  onOpenExportCard?: (specimen: Specimen) => void;
  onOpenSubscriptionModal?: (context?: ProUpsellContext) => void;
  onUpdateStats?: (patch: Partial<UserStats>) => void;
  onUpdateAccount?: (patch: Partial<UserAccount>) => void;
}

export const DetailView: React.FC<DetailViewProps> = ({
  specimen,
  allSpecimens,
  currentPersona,
  userStats,
  userAccount,
  onClose,
  onSelectTaxonomyFilter,
  onAddObservation,
  onUpdateSpecimen,
  onDeleteSpecimen,
  onDeleteObservation,
  onOpenLens,
  onOpenExportCard,
  onOpenSubscriptionModal,
  onUpdateStats,
  onUpdateAccount,
}) => {
  // Photo selection carousel index
  const [selectedObservationIndex, setSelectedObservationIndex] = useState(0);

  // Local Samsung Health Export Card Modal State
  const [isLocalExportOpen, setIsLocalExportOpen] = useState(false);

  // Data Sources & Licenses Modal (G-03d)
  const [isDataSourcesOpen, setIsDataSourcesOpen] = useState(false);

  // Image tap controls and Bottom Sheet State (F-01b / F-05b)
  const [isShareBottomSheetOpen, setIsShareBottomSheetOpen] = useState(false);
  const [shareFormatTab, setShareFormatTab] = useState<'card' | 'photo'>('card');
  const [shareCardCutoutMode, setShareCardCutoutMode] = useState<'cutout' | 'full'>('cutout');
  const [includePhotoLogoAndName, setIncludePhotoLogoAndName] = useState(true);
  const [shareBottomSheetToast, setShareBottomSheetToast] = useState<string | null>(null);

  // Active Visual Theme mode (Photo, Sticker, Postal Stamp, Collector Card)
  const [visualTheme, setVisualTheme] = useState<CardVisualTheme>('photo');

  // In-place photo detail & composition review toggle (사진 클릭 시 같은 화면 내에서 내용 전환)
  const [isPhotoReviewMode, setIsPhotoReviewMode] = useState(false);

  // Active Top 4 Core Ecology Slot selection ('slot1' default open matching C-05)
  const [activeEcoSlot, setActiveEcoSlot] = useState<'slot1' | 'slot2' | 'slot3' | 'slot4' | null>('slot1');

  // 2단계 상세 백과사전 아코디언 상태 (소리 기본 펼침, 나머지 접힘)
  const [expandedCategories, setExpandedCategories] = useState<{
    appearance: boolean;
    habitat: boolean;
    ecology: boolean;
    sound: boolean;
    soundOrScent?: boolean;
    etymology: boolean;
    funFact: boolean;
    breeding?: boolean;
    fieldTip?: boolean;
  }>({
    appearance: false,
    habitat: false,
    ecology: false,
    sound: true,
    soundOrScent: false,
    etymology: false,
    funFact: false,
    breeding: false,
    fieldTip: false,
  });

  const toggleCategory = (key: keyof typeof expandedCategories) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Wikipedia full text expand state
  const [isWikiExpanded, setIsWikiExpanded] = useState(false);

  // Live Photo & PRO Video motion state
  const [isLivePlaying, setIsLivePlaying] = useState(false);
  const [liveSecondsLeft, setLiveSecondsLeft] = useState(0);
  const liveTimerRef = useRef<number | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  // Modals, menu & toasts
  const [isZoomModalOpen, setIsZoomModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editInitialTab, setEditInitialTab] = useState<'location' | 'delete'>('location');
  const [pendingCropImageUrl, setPendingCropImageUrl] = useState<string | null>(null);
  const [isVideoEditorOpen, setIsVideoEditorOpen] = useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [isAiConsentModalOpen, setIsAiConsentModalOpen] = useState(false);
  const [isScoreRubricOpen, setIsScoreRubricOpen] = useState(false);
  const [isDiscoveryLocationOpen, setIsDiscoveryLocationOpen] = useState(false);
  const [showPhotoActions, setShowPhotoActions] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isPrecisionVerifyOpen, setIsPrecisionVerifyOpen] = useState(false);
  const [isPrecisionVerifyLoading, setIsPrecisionVerifyLoading] = useState(false);
  const [precisionVerifyNote, setPrecisionVerifyNote] = useState<string | null>(null);
  const [precisionVerifyCandidates, setPrecisionVerifyCandidates] = useState<
    Array<{
      koreanName: string;
      englishName?: string;
      scientificName?: string;
      category?: string;
      family?: string;
      genus?: string;
      confidence?: number;
      wikiSummary?: string;
    }>
  >([]);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>('종/품종 오분류');
  const [reportDetails, setReportDetails] = useState<string>('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [showCaptureHintTooltip, setShowCaptureHintTooltip] = useState<boolean>(() => {
    try {
      return localStorage.getItem('moalog_detail_capture_hint_seen') !== 'true';
    } catch {
      return true;
    }
  });
  const [showDrMoaTooltip, setShowDrMoaTooltip] = useState<boolean>(() => {
    try {
      return localStorage.getItem('moalog_detail_drmoa_hint_seen') !== 'true';
    } catch {
      return true;
    }
  });
  const dismissCaptureHintTooltip = () => {
    setShowCaptureHintTooltip(false);
    try {
      localStorage.setItem('moalog_detail_capture_hint_seen', 'true');
    } catch {}
  };
  const dismissDrMoaTooltip = () => {
    setShowDrMoaTooltip(false);
    try {
      localStorage.setItem('moalog_detail_drmoa_hint_seen', 'true');
    } catch {}
  };
  const [wasUnseenOnOpen] = useState<boolean>(() => {
    if (!specimen.isCollected) return false;
    if ((specimen as any).isNew === false) return false;
    try {
      const raw = localStorage.getItem('moalog_viewed_species_ids');
      const viewed: string[] = raw ? JSON.parse(raw) : [];
      return !viewed.includes(specimen.id);
    } catch {
      return true;
    }
  });
  React.useEffect(() => {
    if (!specimen.isCollected) return;
    try {
      const raw = localStorage.getItem('moalog_viewed_species_ids');
      const viewed: string[] = raw ? JSON.parse(raw) : [];
      if (!viewed.includes(specimen.id)) {
        localStorage.setItem('moalog_viewed_species_ids', JSON.stringify([...viewed, specimen.id]));
      }
    } catch {}
  }, [specimen.id, specimen.isCollected]);

  const [actionToast, setActionToast] = useState<{ message: string; onClick?: () => void } | null>(null);
  const actionToastTimerRef = useRef<number | null>(null);
  const triggerActionToast = (message: string, onClick?: () => void, durationMs = 2400) => {
    setActionToast({ message, onClick });
    if (actionToastTimerRef.current) window.clearTimeout(actionToastTimerRef.current);
    actionToastTimerRef.current = window.setTimeout(() => {
      setActionToast(null);
      actionToastTimerRef.current = null;
    }, durationMs);
  };

  const triggerQuestEvent = React.useCallback(
    (trigger: DailyQuestTrigger) => {
      if (!userStats) return;
      const collectedCnt = (allSpecimens || []).filter(
        (s) => s.isCollected && !s.isPending && !s.isDeleted
      ).length;
      const summary = getFreeSlotSummary(userStats, collectedCnt);
      const res = recordDailyQuestProgress(trigger, 1, userStats, userAccount, summary.isFull);
      if (res.xpGained > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('moalog_xp_earned', { detail: { xp: res.xpGained } }));
      }
    },
    [allSpecimens, userStats, userAccount]
  );

  React.useEffect(() => {
    if (!isPhotoReviewMode && specimen.isCollected) {
      triggerQuestEvent('detail_encyclopedia');
    }
  }, [specimen.id, isPhotoReviewMode, specimen.isCollected, triggerQuestEvent]);
  const [undoPhotoState, setUndoPhotoState] = useState<{
    observations: Observation[];
    originalImage?: string;
    stickerImage?: string;
    prevIndex: number;
  } | null>(null);
  const [undoCoverState, setUndoCoverState] = useState<{
    observations: Observation[];
    originalImage?: string;
    stickerImage?: string;
    prevIndex: number;
  } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const coverUndoTimerRef = useRef<number | null>(null);

  const [milestoneToastCount, setMilestoneToastCount] = useState<number | null>(() => {
    const obsCount = specimen.observations?.length || 0;
    if (obsCount >= 10 && obsCount % 10 === 0) {
      try {
        const key = `moalog_detail_milestone_${specimen.id}_${obsCount}`;
        if (localStorage.getItem(key) !== 'dismissed') {
          return obsCount;
        }
      } catch {}
    }
    return null;
  });

  // Info Criteria Modal State
  const [infoModalData, setInfoModalData] = useState<InfoModalContent | null>(null);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);

  const openInfoModal = (data: InfoModalContent) => {
    setInfoModalData(data);
    setIsInfoModalOpen(true);
  };

  // Refs for smooth scrolling to specific sections when clicking tags
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const obsScrollRef = useRef<HTMLDivElement>(null);
  const taxonomySectionRef = useRef<HTMLDivElement>(null);
  const habitatSectionRef = useRef<HTMLDivElement>(null);
  const dietSectionRef = useRef<HTMLDivElement>(null);
  const sizeSectionRef = useRef<HTMLDivElement>(null);

  // iNaturalist API Data State
  const [inatData, setInatData] = useState<INatTaxon | null>(null);
  const [gbifData, setGbifData] = useState<any>(null);
  const [isLoadingInat, setIsLoadingInat] = useState(false);
  const [inatHistogram, setInatHistogram] = useState<Record<number, number> | null>(null);
  const [inatAncestors, setInatAncestors] = useState<Array<{ rank: string; name: string; preferred_common_name?: string }> | null>(null);
  const [liveWikiSummary, setLiveWikiSummary] = useState<string>('');

  // Live Deep Ecology & Observation Tips API State
  const [liveEcologyDetail, setLiveEcologyDetail] = useState<SpeciesEcologyDetail | null>(null);
  const [isEcologyDetailAi, setIsEcologyDetailAi] = useState(false);
  const [isLoadingEcologyDetail, setIsLoadingEcologyDetail] = useState(false);
  const [liveSeasonHeadline, setLiveSeasonHeadline] = useState<string | null>(null);
  const [isHistogramSettled, setIsHistogramSettled] = useState(false);

  // Real Photo Art & Subject Match Analysis API state
  const [livePhotoArtScore, setLivePhotoArtScore] = useState<any>(null);
  const [isPhotoArtAi, setIsPhotoArtAi] = useState(false);
  const [isLoadingPhotoArt, setIsLoadingPhotoArt] = useState(false);
  const [photoArtRetryTick, setPhotoArtRetryTick] = useState(0);
  const lastPersistedPhotoScoreRef = useRef<string>('');
  const [chartTooltip, setChartTooltip] = useState<{idx: number, count: number} | null>(null);

  // Real Audio Vocalization Recording State (CC0 / CC BY recordings only — never show fake/synth card when none exist)
  const [audioData, setAudioData] = useState<BioAudioTrack | null>(null);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isDomesticatedOrCultivated = React.useMemo(
    () => isDomesticatedSpeciesOrBreed(specimen),
    [specimen.koreanName, specimen.scientificName]
  );

  const isNonVocalByMeta = React.useMemo(() => {
    const raw = (specimen.category || '').toLowerCase();
    const name = specimen.koreanName || '';
    const gbifKingdom = (gbifData?.kingdom || '').toLowerCase();
    if (isDomesticatedOrCultivated) return true;
    if (gbifKingdom === 'plantae' || gbifKingdom === 'fungi') return true;
    if (
      raw === 'plants' ||
      raw === 'fungi' ||
      raw === 'fishes' ||
      raw === 'fish' ||
      raw === 'arachnids' ||
      raw === 'mollusks' ||
      raw === 'crustaceans' ||
      raw === 'invertebrates' ||
      raw === 'reptiles'
    ) {
      return true;
    }
    if (!raw && /버섯|곰팡이|균근|민들레|나무|진달래|개나리|소나무|벚나무|코스모스|고사리|이끼|풀|꽃|수목|단풍|바오밥|라플레시아|파리지옥|몬스테라|세쿼이아|거미|달팽이|게|조개|도마뱀|거북|뱀|물고기/.test(name)) {
      return true;
    }
    return false;
  }, [specimen.category, specimen.koreanName, gbifData?.kingdom, isDomesticatedOrCultivated]);

  // Stop sound on unmount
  React.useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
      if (coverUndoTimerRef.current) {
        window.clearTimeout(coverUndoTimerRef.current);
      }
      stopAnySynthesizedSound();
    };
  }, []);

  // Fetch xeno-canto first (independent of inatData?.id), then fall back to iNaturalist audio if no xeno-canto track found
  const xcCheckedSciRef = useRef<string>('');
  const xcFoundAudioRef = useRef<boolean>(false);

  React.useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopAnySynthesizedSound();
    setIsPlayingAudio(false);
    setAudioCurrentTime(0);
    setAudioDuration(0);

    // 식물·균류 등 비발성 생물군은 오디오를 조회하거나 표시하지 않음
    if (isNonVocalByMeta) {
      setAudioData(null);
      setIsLoadingAudio(false);
      xcCheckedSciRef.current = '';
      xcFoundAudioRef.current = false;
      return;
    }

    if (!specimen.scientificName) {
      setAudioData(null);
      setIsLoadingAudio(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7000);
    let isMounted = true;

    const tryInatAudio = async () => {
      if (!inatData?.id) return;
      setIsLoadingAudio(true);
      try {
        const res = await fetch(
          `https://api.inaturalist.org/v1/observations?taxon_id=${inatData.id}&sounds=true&sound_license=cc0,cc-by&per_page=10`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const soundRes = await res.json();
        if (!isMounted) return;
        const results = Array.isArray(soundRes?.results) ? soundRes.results : [];
        let validSound: any = null;
        for (const obs of results) {
          const candidate = Array.isArray(obs?.sounds)
            ? obs.sounds.find((s: any) => s?.file_url && isCommercialOpenLicense(s.license_code))
            : null;
          if (candidate) {
            validSound = candidate;
            break;
          }
        }
        if (validSound?.file_url) {
          const licText = String(validSound.license_code || '').toUpperCase();
          setAudioData({
            url: validSound.file_url,
            title: `${specimen.koreanName} 야생 생태 녹음`,
            source: `iNaturalist (${licText})`,
            author: validSound.attribution || `녹음 © 관찰자 · ${licText} · iNaturalist`,
            type: 'recording',
            description: '',
          });
        }
      } catch {
        // Ignore abort / CORS / network errors cleanly
      } finally {
        if (isMounted) setIsLoadingAudio(false);
      }
    };

    if (xcCheckedSciRef.current === specimen.scientificName) {
      if (!xcFoundAudioRef.current && inatData?.id) {
        tryInatAudio();
      }
      return () => {
        isMounted = false;
        window.clearTimeout(timer);
        controller.abort();
      };
    }

    setAudioData(null);
    xcFoundAudioRef.current = false;
    setIsLoadingAudio(true);

    fetch(`https://xeno-canto.org/api/2/recordings?query=${encodeURIComponent(specimen.scientificName)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        xcCheckedSciRef.current = specimen.scientificName || '';
        const validRec = Array.isArray(data?.recordings)
          ? data.recordings.find((r: any) => r?.file && isXenoCantoCommercialLicense(r.lic))
          : null;
        if (validRec) {
          xcFoundAudioRef.current = true;
          const rawUrl = validRec.file.startsWith('//') ? `https:${validRec.file}` : validRec.file;
          const licBadge = String(validRec.lic || '').toLowerCase().includes('zero') || String(validRec.lic || '').toLowerCase().includes('cc0')
            ? 'CC0'
            : 'CC BY';
          setAudioData({
            url: rawUrl,
            title: `${specimen.koreanName} (${validRec.en || validRec.gen || '야생 녹음'}) - ${validRec.type || '울음소리'}`,
            source: `xeno-canto (XC${validRec.id} · ${licBadge})`,
            author: validRec.rec ? `녹음 © ${validRec.rec}` : `xeno-canto 자연음향 (${licBadge})`,
            type: 'recording',
            description: '',
          });
          return;
        }
        return tryInatAudio();
      })
      .catch(() => {
        xcCheckedSciRef.current = specimen.scientificName || '';
        return tryInatAudio();
      })
      .finally(() => {
        if (isMounted) setIsLoadingAudio(false);
      });

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [specimen.scientificName, specimen.category, specimen.koreanName, inatData?.id, isNonVocalByMeta]);

  const handlePlayAudio = () => {
    if (!audioRef.current || !audioData?.url) {
      setIsPlayingAudio(false);
      return;
    }
    audioRef.current.play().then(() => {
      setIsPlayingAudio(true);
    }).catch(() => {
      setIsPlayingAudio(false);
    });
  };

  const handlePauseAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    stopAnySynthesizedSound();
    setIsPlayingAudio(false);
  };

  const handleStopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    stopAnySynthesizedSound();
    setIsPlayingAudio(false);
    setAudioCurrentTime(0);
  };

  const toggleMute = () => {
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  React.useEffect(() => {
    const query = specimen.scientificName || specimen.koreanName;
    if (!query) {
      setIsHistogramSettled(true);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7500);
    let isMounted = true;
    setIsLoadingInat(true);
    setInatData(null);
    setInatHistogram(null);
    setIsHistogramSettled(false);
    setLiveSeasonHeadline(null);
    const lang = userStats?.language || 'ko';

    fetch(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(query)}&locale=${lang}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`iNat HTTP ${res.status}`))))
      .then((data) => {
        if (!isMounted) return;
        if (data?.results && data.results.length > 0) {
          const isSharedBreedSci = isPolytypicSharedScientificName(specimen.scientificName);
          const normSpecKo = normalizeKoreanCommonName(specimen.koreanName);
          const exactMatch = data.results.find((r: any) =>
            (specimen.scientificName && (r?.name || '').toLowerCase() === specimen.scientificName.toLowerCase()) ||
            (r?.preferred_common_name && normSpecKo && normalizeKoreanCommonName(r.preferred_common_name) === normSpecKo)
          );
          const chosen = exactMatch || data.results[0];
          const sanitizedTaxon = chosen?.default_photo && !isCommercialOpenLicense(chosen.default_photo.license_code)
            ? { ...chosen, default_photo: undefined }
            : chosen;
          setInatData(sanitizedTaxon);
          const chosenCommon = typeof sanitizedTaxon?.preferred_common_name === 'string'
            ? sanitizedTaxon.preferred_common_name.trim()
            : '';
          // Protect specific breed names (e.g. '골든 리트리버') from being overwritten by generic species names ('개')
          const shouldSkipGenericKoOverwrite =
            lang === 'ko' && isSharedBreedSci && normSpecKo.length >= 2 && normalizeKoreanCommonName(chosenCommon) !== normSpecKo;
          if (chosenCommon && !shouldSkipGenericKoOverwrite) {
            registerLocalizedSpeciesName({
              scientificName: sanitizedTaxon.name || specimen.scientificName,
              taxonId: sanitizedTaxon.id || specimen.taxonId,
              koreanName: specimen.koreanName,
              language: lang,
              name: chosenCommon,
            });
            if (
              onUpdateSpecimen &&
              specimen.localizedNames?.[lang] !== chosenCommon
            ) {
              onUpdateSpecimen({
                ...specimen,
                ...(lang === 'en' && !specimen.englishName
                  ? { englishName: chosenCommon }
                  : {}),
                localizedNames: {
                  ...(specimen.localizedNames || {}),
                  [lang]: chosenCommon,
                },
              });
            }
          }
          if (!sanitizedTaxon?.id) {
            setIsHistogramSettled(true);
          }
        } else {
          setIsHistogramSettled(true);
        }
      })
      .catch(() => {
        if (isMounted) setIsHistogramSettled(true);
      })
      .finally(() => {
        if (isMounted) setIsLoadingInat(false);
      });

    if (specimen.scientificName) {
      fetch(`https://api.gbif.org/v1/species/match?name=${encodeURIComponent(specimen.scientificName)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!isMounted) return;
          if (data && data.usageKey) {
            setGbifData(data);
          }
        })
        .catch(() => {});
    }

    const wikiLang = ['ko', 'en', 'ja', 'zh', 'fr', 'es', 'de'].includes(lang) ? lang : 'en';
    const wikiQueryName =
      lang === 'ko'
        ? (specimen.koreanName || specimen.scientificName)
        : (specimen.scientificName || specimen.englishName || specimen.koreanName);
    if (wikiQueryName) {
      fetch(`https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiQueryName)}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!isMounted) return;
          if (data?.extract && typeof data.extract === 'string') {
            setLiveWikiSummary(data.extract.trim());
          }
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [specimen.scientificName, specimen.koreanName, userStats?.language]);

  // Fetch Category-aware Encyclopedia & Taxonomy from Authoritative Public APIs & Local DB Cache (No LLM)
  React.useEffect(() => {
    const { under14: isUnder14, minor: isMinor } = getUnder14DesignFlags(userAccount);

    const reqLang = userStats?.language || 'ko';
    const cacheKey = `${isUnder14 ? 'u14' : isMinor ? 'u18' : 'std'}_${reqLang}_${(specimen.koreanName || '').trim().toLowerCase()}_${(specimen.scientificName || '').trim().toLowerCase()}_${specimen.category}_${currentPersona}`;
    if (clientEcologyDetailsCache.has(cacheKey)) {
      const cached = clientEcologyDetailsCache.get(cacheKey);
      if (validateSpecimenEcologyData(cached, specimen)) {
        setLiveEcologyDetail(cached);
        setIsLoadingEcologyDetail(false);
        return;
      } else {
        clientEcologyDetailsCache.delete(cacheKey);
      }
    }

    let isMounted = true;
    setIsLoadingEcologyDetail(true);

    fetch('/api/ecology-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: specimen.id,
        taxonId: specimen.taxonId || specimen.id,
        koreanName: specimen.koreanName,
        scientificName: specimen.scientificName || '',
        category: specimen.category,
        family: specimen.family || '',
        persona: currentPersona,
        language: reqLang,
        isUnder14,
        isMinor,
      }),
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Non-JSON response received from server');
        }
        return res.json();
      })
      .then((resData) => {
        if (!isMounted) return;
        if (resData?.success && resData?.data) {
          const isDataValidated = validateSpecimenEcologyData(resData.data, specimen);
          if (isDataValidated) {
            const isAiSource = !resData.isFallback;
            const validatedData: SpeciesEcologyDetail = {
              ...resData.data,
              isDataValidated: isAiSource,
              taxonId: resData.data.taxonId || specimen.taxonId || specimen.id,
            };
            if (isAiSource) {
              clientEcologyDetailsCache.set(cacheKey, validatedData);
            }
            const resolvedLocalized = (resData.data as any).localizedName;
            if (typeof resolvedLocalized === 'string' && resolvedLocalized.trim()) {
              registerLocalizedSpeciesName({
                scientificName: validatedData.scientificName || specimen.scientificName,
                taxonId: validatedData.taxonId || specimen.taxonId,
                koreanName: specimen.koreanName,
                language: reqLang,
                name: resolvedLocalized.trim(),
              });
            }
            if (typeof validatedData.englishName === 'string' && validatedData.englishName.trim()) {
              registerLocalizedSpeciesName({
                scientificName: validatedData.scientificName || specimen.scientificName,
                taxonId: validatedData.taxonId || specimen.taxonId,
                koreanName: specimen.koreanName,
                language: 'en',
                name: validatedData.englishName.trim(),
              });
            }
            setIsEcologyDetailAi(isAiSource);
            setLiveEcologyDetail(validatedData);
            if (onUpdateSpecimen && isAiSource && !specimen.isDataValidated) {
              onUpdateSpecimen({ ...specimen, isDataValidated: true });
            }
          } else {
            console.warn('[Pipeline Verification] Rejected mismatched AI metadata for:', specimen.koreanName);
            setIsEcologyDetailAi(false);
            setLiveEcologyDetail(null);
          }
        }
      })
      .catch((err) => {
        console.warn('Graceful fallback applied for live ecology details:', err?.message || err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingEcologyDetail(false);
      });

    return () => {
      isMounted = false;
    };
  }, [specimen.id, specimen.taxonId, specimen.koreanName, specimen.scientificName, specimen.category, currentPersona, userStats?.language, userStats?.aiDataConsentAccepted]);

  // Fetch real iNaturalist phenology monthly histogram & ancestors taxonomy chain when inatData is available
  React.useEffect(() => {
    if (!inatData?.id) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7500);
    let isMounted = true;

    if (isDomesticatedOrCultivated) {
      setInatHistogram(null);
      setIsHistogramSettled(true);
    } else {
      setIsHistogramSettled(false);
      // 1. Monthly observation histogram (wild species only)
      fetch(`https://api.inaturalist.org/v1/observations/histogram?taxon_id=${inatData.id}&date_field=observed`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!isMounted) return;
          if (data?.results?.month_of_year) {
            setInatHistogram(data.results.month_of_year);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (isMounted) setIsHistogramSettled(true);
        });
    }

    // 2. Ancestors taxonomy chain
    const lang = userStats?.language || 'ko';
    fetch(`https://api.inaturalist.org/v1/taxa/${inatData.id}?locale=${lang}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted) return;
        if (data?.results?.[0]?.ancestors) {
          setInatAncestors(data.results[0].ancestors);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [inatData?.id, userStats?.language]);

  // Ref for local photo upload input
  const photoFileInputRef = useRef<HTMLInputElement>(null);

  // Guarantee observation photos and sort so the single representative photo is always first (index 0)
  const rawObservations: Observation[] = useMemo(() => {
    if (specimen.observations && specimen.observations.length > 0) {
      return [...specimen.observations];
    }
    return [
      {
        id: 'sample-obs-1',
        date: '',
        time: '',
        location: specimen.locationCoord?.name || specimen.habitatType || '자연 서식지',
        weather: '',
        temperature: '',
        photoUrl: specimen.originalImage || specimen.stickerImage || '',
        isRepresentative: true,
        memo: '',
      },
    ];
  }, [specimen.observations, specimen.locationCoord?.name, specimen.habitatType, specimen.originalImage, specimen.stickerImage]);

  const sortedObservations = useMemo(() => {
    if (rawObservations.length === 0) return rawObservations;
    const repIndex = resolveRepresentativeIndex(rawObservations, specimen.originalImage);
    const { observations: normalized } = normalizeSpecimenObservations(
      rawObservations,
      specimen.originalImage,
      repIndex >= 0 ? repIndex : 0
    );
    return normalized;
  }, [rawObservations, specimen.originalImage]);

  // Strictly enforce max 12 photos
  const displayObservations = sortedObservations.slice(0, 12);
  const repIndexInDisplay = useMemo(
    () => resolveRepresentativeIndex(displayObservations, specimen.originalImage),
    [displayObservations, specimen.originalImage]
  );

  // Add photo up to max 12 handler (EXIF stripped + 1:1 square crop modal)
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (displayObservations.length >= 12) {
      triggerActionToast('표본 사진은 최대 12장까지 등록할 수 있습니다.');
      return;
    }
    try {
      const cleanDataUrl = await stripExifFromImageFile(file);
      if (cleanDataUrl) {
        setPendingCropImageUrl(cleanDataUrl);
      }
    } catch {
      // Ignore failed image conversion safely
    }
  };

  const handleConfirmCroppedPhotoUpload = (croppedDataUrl: string) => {
    setPendingCropImageUrl(null);
    const now = new Date();
    const newObs: Observation = {
      id: `obs-${Date.now()}`,
      date: `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      location: specimen.locationCoord?.name || '야생 생태 관찰지',
      weather: '☀️ 맑음',
      temperature: '24°C',
      photoUrl: croppedDataUrl,
      isRepresentative: false,
      isCapturedWithLens: false,
      memo: '추가 등록된 표본 사진',
    };
    const nextIdx = displayObservations.length;
    if (onAddObservation) {
      onAddObservation(specimen.id, newObs);
    } else if (onUpdateSpecimen) {
      const combined = [...displayObservations, newObs].slice(0, 12);
      const normalized = normalizeSpecimenObservations(combined, specimen.originalImage);
      onUpdateSpecimen({
        ...specimen,
        originalImage: normalized.representativeUrl || specimen.originalImage,
        observations: normalized.observations,
      });
    }
    setSelectedObservationIndex(nextIdx);
    triggerActionToast('1:1 비율로 맞춰 사진을 추가했어요');
  };

  // Delete photo handler (with 5-second Undo toast)
  const handleDeletePhoto = (indexToDelete: number) => {
    // If it's the last photo, trigger total specimen deletion confirm modal
    if (displayObservations.length <= 1) {
      setIsDeleteConfirmOpen(true);
      return;
    }
    const prevSnapshot = {
      observations: specimen.observations ? [...specimen.observations] : [...displayObservations],
      originalImage: specimen.originalImage,
      stickerImage: specimen.stickerImage,
      prevIndex: selectedObservationIndex,
    };
    const isDeletingCover = indexToDelete === repIndexInDisplay;
    const remainingObs = displayObservations.filter((_, idx) => idx !== indexToDelete);
    const normalized = normalizeSpecimenObservations(
      remainingObs,
      isDeletingCover ? undefined : specimen.originalImage,
      isDeletingCover ? 0 : undefined
    );
    const nextOriginal = normalized.representativeUrl || remainingObs[0]?.photoUrl || specimen.originalImage;
    const nextSticker = isDeletingCover
      ? syncRepresentativeStickerImage(specimen.stickerImage, specimen.originalImage, nextOriginal)
      : specimen.stickerImage;

    if (onUpdateSpecimen) {
      onUpdateSpecimen({
        ...specimen,
        originalImage: nextOriginal,
        stickerImage: nextSticker,
        observations: normalized.observations,
      });
    }
    setSelectedObservationIndex((prev) => {
      if (isDeletingCover) return 0;
      if (prev > indexToDelete) return prev - 1;
      return Math.max(0, Math.min(prev, normalized.observations.length - 1));
    });
    setUndoPhotoState(prevSnapshot);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoPhotoState(null);
    }, 5000);
  };

  const handleUndoPhotoDelete = () => {
    if (!undoPhotoState || !onUpdateSpecimen) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    onUpdateSpecimen({
      ...specimen,
      observations: undoPhotoState.observations,
      originalImage: undoPhotoState.originalImage,
      stickerImage: undoPhotoState.stickerImage,
    });
    setSelectedObservationIndex(undoPhotoState.prevIndex);
    setUndoPhotoState(null);
  };

  const handleTriggerPrecisionVerify = async () => {
    if (!hasAiDataConsent(userStats)) {
      setIsAiConsentModalOpen(true);
      return;
    }
    const quota = consumeDailyPrecisionQuota(userStats?.isProUser);
    if (!quota.allowed) {
      triggerActionToast(`오늘 무료 정밀 판별(${quota.limit}회)을 모두 사용했어요.`);
      onOpenSubscriptionModal?.('chatbot_limit');
      return;
    }
    const photoUrl = activeObs?.photoUrl || specimen.originalImage || specimen.stickerImage || '';
    if (!photoUrl) {
      triggerActionToast('재판별할 사진이 없어요.');
      return;
    }
    setIsPrecisionVerifyOpen(true);
    setIsPrecisionVerifyLoading(true);
    setPrecisionVerifyCandidates([]);
    setPrecisionVerifyNote(null);

    try {
      const { under14: isUnder14, minor: isMinor } = getUnder14DesignFlags(userAccount);
      const encoded = await imageUrlToBase64(photoUrl);
      const res = await fetch('/api/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: encoded?.base64,
          photoUrl: encoded?.base64 ? undefined : photoUrl,
          mimeType: encoded?.mimeType || 'image/jpeg',
          deepVerify: true,
          focusCropNote: '사용자가 도감 상세 화면에서 AI 정밀 재판별을 요청했습니다.',
          language: userStats?.language || 'ko',
          persona: currentPersona || 'general',
          isUnder14,
          isMinor,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data) {
        setPrecisionVerifyNote(json?.error || '정밀 판별 요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const d = json.data;
      if (d.isHuman) {
        setPrecisionVerifyNote('인물 사진으로 감지되어 도감 생물 분류를 변경할 수 없어요.');
        return;
      }
      if (d.hasOrganism === false || !d.koreanName) {
        setPrecisionVerifyNote('사진 속 생물을 명확히 확인하지 못했어요. 더 선명한 사진을 추가해 보세요.');
        return;
      }
      const rawList = [
        {
          koreanName: d.koreanName,
          englishName: d.englishName,
          scientificName: d.scientificName,
          category: d.category,
          family: d.family,
          genus: d.genus,
          confidence: d.confidence,
          wikiSummary: d.wikiSummary,
        },
        ...(Array.isArray(d.candidates) ? d.candidates : []),
      ];
      const seen = new Set<string>();
      const deduped = rawList
        .filter((item) => {
          if (!item?.koreanName) return false;
          const key = `${String(item.koreanName).trim().toLowerCase()}|${String(item.scientificName || '').trim().toLowerCase()}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 4);
      setPrecisionVerifyCandidates(deduped);
    } catch {
      setPrecisionVerifyNote('네트워크 상태를 확인한 뒤 다시 시도해 주세요.');
    } finally {
      setIsPrecisionVerifyLoading(false);
    }
  };

  const handleApplyPrecisionCandidate = (cand: {
    koreanName: string;
    englishName?: string;
    scientificName?: string;
    category?: string;
    family?: string;
    genus?: string;
    confidence?: number;
    wikiSummary?: string;
  }) => {
    if (!onUpdateSpecimen) return;
    onUpdateSpecimen({
      ...specimen,
      koreanName: cand.koreanName,
      englishName: cand.englishName || specimen.englishName,
      scientificName: cand.scientificName || specimen.scientificName,
      category: (cand.category as Specimen['category']) || specimen.category,
      family: cand.family || specimen.family,
      genus: cand.genus || specimen.genus,
      wikiSummary: cand.wikiSummary || specimen.wikiSummary,
      confidence: typeof cand.confidence === 'number' ? cand.confidence : specimen.confidence,
      isDataValidated: false,
    });
    setLiveEcologyDetail(null);
    setIsPrecisionVerifyOpen(false);
    triggerActionToast(`도감 정보를 '${cand.koreanName}'(으)로 업데이트했어요`);
  };

  const handleSubmitSpeciesReport = async () => {
    if (isSubmittingReport) return;
    setIsSubmittingReport(true);
    try {
      const res = await fetch('/api/species-reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          koreanName: specimen.koreanName,
          scientificName: specimen.scientificName || '',
          category: specimen.category,
          language: userStats?.language || 'ko',
          reason: reportReason,
          details: reportDetails.trim(),
          dataSource: staticEcoDetail ? 'curated' : (liveEcologyDetail?.dataSource || 'auto_cached'),
        }),
      });
      if (!res.ok) {
        triggerActionToast('신고 접수에 실패했어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      const normKo = (specimen.koreanName || '').trim().toLowerCase();
      const normSci = (specimen.scientificName || '').trim().toLowerCase();
      for (const k of Array.from(clientEcologyDetailsCache.keys())) {
        if ((normKo && k.includes(normKo)) || (normSci && k.includes(normSci))) {
          clientEcologyDetailsCache.delete(k);
        }
      }
      if (!staticEcoDetail) {
        setLiveEcologyDetail(null);
      }
      setIsReportModalOpen(false);
      setReportDetails('');
      triggerActionToast('신고가 접수되었어요 · 잘못된 자동 캐시를 초기화했어요');
    } catch {
      triggerActionToast('네트워크 오류로 신고를 보내지 못했어요.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Active Observation record
  const activeObs =
    displayObservations[selectedObservationIndex] ||
    displayObservations[0] || {
      id: 'default-obs',
      date: '',
      time: '',
      location: specimen.locationCoord?.name || specimen.habitatType || '자연 서식지',
      weather: '',
      temperature: '',
      photoUrl: specimen.originalImage || specimen.stickerImage || '',
      memo: '',
    };

  const totalPhotosCount = displayObservations.length;

  // Active display photo URL
  const currentObsPhoto =
    activeObs.photoUrl || specimen.originalImage || specimen.stickerImage || '';
  const currentStickerPhoto = specimen.stickerImage || currentObsPhoto;

  // Static encyclopedia deep info fallback (strict identity check — no unsafe substring collisions)
  const staticEcoDetail = SPECIES_ECOLOGY_ENCYCLOPEDIA.find((e) =>
    isSameSpecimenIdentity(
      { koreanName: e.koreanName, scientificName: e.scientificName },
      { koreanName: specimen.koreanName, scientificName: specimen.scientificName }
    )
  );

  // Dynamic API-first ecoDetail (do not mix stale local DB fields when live AI succeeded)
  const rawEcoDetail = liveEcologyDetail || staticEcoDetail;

  const userCountry = userStats?.country || 'KR';
  const userLang = userStats?.language || 'ko';

  const ecoDetail = useMemo(() => {
    if (!rawEcoDetail) return rawEcoDetail;
    return {
      ...rawEcoDetail,
      habitat: getLocalizedEcologyText(rawEcoDetail.habitat || '', userCountry, userLang),
      dietAndBehavior: getLocalizedEcologyText(rawEcoDetail.dietAndBehavior || '', userCountry, userLang),
      etymology: getLocalizedEcologyText(rawEcoDetail.etymology || '', userCountry, userLang),
      lynxBirdLifeNote: getLocalizedEcologyText(rawEcoDetail.lynxBirdLifeNote || '', userCountry, userLang),
      keyIdentification: getLocalizedEcologyText(rawEcoDetail.keyIdentification || '', userCountry, userLang),
      specialNotes: getLocalizedEcologyText(rawEcoDetail.specialNotes || '', userCountry, userLang),
      status: getLocalizedEcologyText(rawEcoDetail.status || '', userCountry, userLang),
    };
  }, [rawEcoDetail, userCountry, userLang]);

  const detailGlobalProfile = useMemo(
    () =>
      getGlobalEcoStatusProfile({
        koreanName: specimen.koreanName,
        scientificName: specimen.scientificName || '',
        category: specimen.category,
        family: ecoDetail?.family || specimen.family,
        order: ecoDetail?.order || specimen.order,
        statusText: ecoDetail?.status || '',
        dietText: ecoDetail?.dietAndBehavior || '',
        habitatText: ecoDetail?.habitat || specimen.habitatType || '',
        keyIdentification: ecoDetail?.keyIdentification || specimen.description || '',
      }),
    [specimen, ecoDetail]
  );

  // Real Multimodal Vision Art & Field Note Correlation Fetch (with client cache & observation persistence)
  React.useEffect(() => {
    if (!hasAiDataConsent(userStats)) {
      setLivePhotoArtScore(null);
      setIsPhotoArtAi(false);
      setIsLoadingPhotoArt(false);
      return;
    }
    let isMounted = true;
    const { under14: isUnder14, minor: isMinor } = getUnder14DesignFlags(userAccount);
    const photoUrl = activeObs?.photoUrl || specimen.originalImage || specimen.stickerImage;
    if (!photoUrl) {
      setLivePhotoArtScore(null);
      setIsPhotoArtAi(false);
      setIsLoadingPhotoArt(false);
      return;
    }

    const reqLang = userStats?.language || 'ko';
    const cacheKey = `${isUnder14 ? 'u14' : isMinor ? 'u18' : 'std'}_${reqLang}_${specimen.id}_${(specimen.koreanName || '').trim().toLowerCase()}_${photoUrl}`;
    const isRetry = photoArtRetryTick > 0;

    if (!isRetry && clientPhotoArtScoreCache.has(cacheKey)) {
      const cached = clientPhotoArtScoreCache.get(cacheKey);
      setLivePhotoArtScore(cached);
      setIsPhotoArtAi(true);
      setIsLoadingPhotoArt(false);
      return;
    }

    setLivePhotoArtScore(null);
    setIsPhotoArtAi(false);

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 25000);
    setIsLoadingPhotoArt(true);

    (async () => {
      try {
        const encoded = await imageUrlToBase64(photoUrl);
        if (!isMounted) return;
        const res = await fetch('/api/analyze-photo-art', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            imageBase64: encoded?.base64,
            photoUrl: encoded?.base64 ? undefined : photoUrl,
            mimeType: encoded?.mimeType || 'image/jpeg',
            koreanName: specimen.koreanName,
            scientificName: specimen.scientificName,
            category: specimen.category,
            fieldNotes: isUnder14 ? '' : (activeObs?.memo || specimen.notes || ''),
            location: isUnder14 ? '' : (activeObs?.location || specimen.locationCoord?.name || ''),
            habitatType: activeObs?.detectedHabitatName || specimen.habitatType || '',
            weather: activeObs?.weather || '',
            date: isUnder14 ? '' : (activeObs?.date || ''),
            language: reqLang,
            isUnder14,
            isMinor,
            bypassCache: isRetry,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const resData = await res.json();
        if (!isMounted) return;
        if (resData?.success && resData.data) {
          const data = resData.data;
          if (!resData.isFallback) {
            clientPhotoArtScoreCache.set(cacheKey, data);
          }
          setIsPhotoArtAi(!resData.isFallback);
          setLivePhotoArtScore(data);

          // Persist fresh Vision AI score onto the observation so revisiting is instant
          if (
            !resData.isFallback &&
            onUpdateSpecimen &&
            typeof data.scale === 'number' &&
            typeof data.gaze === 'number' &&
            typeof data.background === 'number' &&
            typeof data.sharpness === 'number' &&
            specimen.observations &&
            specimen.observations.length > 0
          ) {
            const nextDetails = {
              scale: Math.min(100, Math.max(0, Math.round(data.scale))),
              gaze: Math.min(100, Math.max(0, Math.round(data.gaze))),
              background: Math.min(100, Math.max(0, Math.round(data.background))),
              sharpness: Math.min(100, Math.max(0, Math.round(data.sharpness))),
            };
            const nextTotal = Math.round(
              (nextDetails.scale + nextDetails.gaze + nextDetails.background + nextDetails.sharpness) / 4
            );
            const nextGrade = computePhotoGrade(nextTotal);
            const nextReview =
              typeof data.oneLineReview === 'string' && data.oneLineReview.trim()
                ? data.oneLineReview.trim()
                : activeObs?.aiOneLineReview;

            const targetIdx = specimen.observations.findIndex(
              (obs) => (activeObs?.id && obs.id === activeObs.id) || obs.photoUrl === photoUrl
            );
            if (targetIdx >= 0) {
              const targetObs = specimen.observations[targetIdx];
              const persistSig = `${specimen.id}:${targetObs.id || targetIdx}:${nextTotal}:${nextGrade}:${nextReview || ''}`;
              const alreadyMatches =
                targetObs.photoScore === nextTotal &&
                targetObs.photoGrade === nextGrade &&
                targetObs.photoScoreDetails?.scale === nextDetails.scale &&
                targetObs.photoScoreDetails?.gaze === nextDetails.gaze &&
                targetObs.photoScoreDetails?.background === nextDetails.background &&
                targetObs.photoScoreDetails?.sharpness === nextDetails.sharpness &&
                (!nextReview || targetObs.aiOneLineReview === nextReview);

              if (!alreadyMatches && lastPersistedPhotoScoreRef.current !== persistSig) {
                lastPersistedPhotoScoreRef.current = persistSig;
                const updatedObservations = specimen.observations.map((obs, idx) =>
                  idx === targetIdx
                    ? {
                        ...obs,
                        photoScore: nextTotal,
                        photoScoreDetails: nextDetails,
                        photoGrade: nextGrade,
                        ...(nextReview ? { aiOneLineReview: nextReview } : {}),
                      }
                    : obs
                );
                onUpdateSpecimen({
                  ...specimen,
                  observations: updatedObservations,
                });
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          console.warn('Live photo art score fetch error:', err);
        }
      } finally {
        if (isMounted) setIsLoadingPhotoArt(false);
      }
    })();

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    activeObs?.id,
    activeObs?.photoUrl,
    activeObs?.memo,
    activeObs?.location,
    specimen.id,
    specimen.koreanName,
    specimen.scientificName,
    specimen.category,
    selectedObservationIndex,
    photoArtRetryTick,
    userStats?.language,
    userStats?.aiDataConsentAccepted,
  ]);

  // Compute real AI Photo Art Score from live Vision result or saved observation score (NEVER fabricate hash scores)
  const photoArtScore = (() => {
    const savedDetails = activeObs?.photoScoreDetails;
    const hasLiveAxes =
      livePhotoArtScore &&
      typeof livePhotoArtScore.scale === 'number' &&
      typeof livePhotoArtScore.gaze === 'number' &&
      typeof livePhotoArtScore.background === 'number' &&
      typeof livePhotoArtScore.sharpness === 'number';
    const hasSavedAxes =
      savedDetails &&
      typeof savedDetails.scale === 'number' &&
      typeof savedDetails.gaze === 'number' &&
      typeof savedDetails.background === 'number' &&
      typeof savedDetails.sharpness === 'number';
    const hasPhotoScore = Boolean(hasLiveAxes || hasSavedAxes);

    const isSubjectMatched =
      livePhotoArtScore?.isSubjectMatched !== undefined
        ? Boolean(livePhotoArtScore.isSubjectMatched)
        : true;
    const targetMatchRate =
      typeof livePhotoArtScore?.targetMatchRate === 'number'
        ? livePhotoArtScore.targetMatchRate
        : specimen.confidence ?? null;

    const clamp100 = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
    const rawAxes = [
      livePhotoArtScore?.scale,
      livePhotoArtScore?.gaze,
      livePhotoArtScore?.background,
      livePhotoArtScore?.sharpness,
    ].filter((n): n is number => typeof n === 'number' && !Number.isNaN(n));
    const looksLegacy25 =
      rawAxes.length > 0 &&
      Math.max(...rawAxes) <= 25 &&
      (livePhotoArtScore?.total === undefined || livePhotoArtScore.total > 25);

    const resolveAxis = (liveVal: unknown, legacy20Val: unknown, savedVal: number | undefined): number | null => {
      let raw: number | null = null;
      if (typeof liveVal === 'number' && !Number.isNaN(liveVal)) {
        raw = looksLegacy25 ? liveVal * 4 : liveVal;
      } else if (typeof legacy20Val === 'number' && !Number.isNaN(legacy20Val)) {
        raw = legacy20Val * 5;
      } else if (typeof savedVal === 'number' && !Number.isNaN(savedVal)) {
        raw = savedVal <= 25 ? savedVal * 4 : savedVal;
      }
      if (raw === null) return null;
      const clamped = clamp100(raw);
      return isSubjectMatched ? clamped : Math.min(44, clamped);
    };

    const scale = resolveAxis(livePhotoArtScore?.scale, livePhotoArtScore?.framing, savedDetails?.scale);
    const gaze = resolveAxis(livePhotoArtScore?.gaze, livePhotoArtScore?.pose, savedDetails?.gaze);
    const background = resolveAxis(livePhotoArtScore?.background, undefined, savedDetails?.background);
    const sharpness = resolveAxis(livePhotoArtScore?.sharpness, undefined, savedDetails?.sharpness);

    const total =
      scale !== null && gaze !== null && background !== null && sharpness !== null
        ? Math.round((scale + gaze + background + sharpness) / 4)
        : typeof activeObs?.photoScore === 'number'
        ? Math.round(activeObs.photoScore)
        : null;
    const grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F' | '-' =
      total !== null ? computePhotoGrade(total) : (activeObs?.photoGrade || '-');

    const fieldNoteCorrelation =
      livePhotoArtScore?.fieldNoteCorrelation ||
      (hasPhotoScore && !isSubjectMatched
        ? '사진 속 피사체가 목표 대상 생물과 일치하지 않아 필드 노트 기록과의 상관관계가 성립하지 않습니다.'
        : 'AI 사진 분석 결과를 불러오면 필드 노트와의 맥락이 함께 표시됩니다.');

    const feedbackTip =
      livePhotoArtScore?.feedbackTip ||
      (hasPhotoScore
        ? isSubjectMatched
          ? '피사체의 주 시선 방향에 여백을 두고 동정 형질이 잘 보이도록 기록했어요.'
          : '목표 생물이 프레임 내에 명확히 들어오도록 피사체를 다시 확인하고 재촬영하세요.'
        : 'AI 사진 점수 분석이 대기 중입니다. 잠시 후 다시 분석을 눌러 주세요.');

    const fieldNoteTip =
      livePhotoArtScore?.fieldNoteTip ||
      ecoDetail?.bestObservationTip ||
      `${specimen.koreanName}의 서식 환경과 특징이 잘 드러나는 빛 조건에서 관찰해 보세요.`;

    const compositionAnalysis =
      livePhotoArtScore?.compositionAnalysis ||
      (hasPhotoScore
        ? isSubjectMatched
          ? '피사체의 주요 생태 형질이 안정적으로 포착되었습니다.'
          : '목표 종의 핵심 형질이 포착되지 않았거나 다른 대상이 촬영되었습니다.'
        : '아직 AI 구도 분석이 완료되지 않았습니다.');

    const oneLineReview =
      livePhotoArtScore?.oneLineReview ||
      activeObs?.aiOneLineReview ||
      (hasPhotoScore
        ? !isSubjectMatched
          ? `⚠️ 사진 내 피사체가 [${specimen.koreanName}]의 고유 형태 형질과 일치하지 않아 감점 처리되었습니다.`
          : `${specimen.koreanName}의 주요 외형이 포착된 관찰 기록입니다.`
        : '아직 AI 한줄평이 생성되지 않았습니다. 아래 다시 분석 버튼을 눌러 주세요.');

    const appraisalTitle = !hasPhotoScore
      ? 'AI 사진 분석 대기'
      : !isSubjectMatched
      ? '⚠️ 피사체 불일치 / 재촬영 필요'
      : grade === 'S'
      ? `S등급 ${specimen.koreanName} 생태 걸작`
      : `${grade}등급 ${specimen.koreanName} 관찰작`;

    return {
      hasPhotoScore,
      total,
      grade,
      isSubjectMatched,
      targetMatchRate,
      scale,
      gaze,
      background,
      sharpness,
      scalePct: scale,
      gazePct: gaze,
      backgroundPct: background,
      sharpnessPct: sharpness,
      fieldNoteCorrelation,
      feedbackTip,
      fieldNoteTip,
      compositionAnalysis,
      oneLineReview,
      appraisalOneLiner: `한줄평: ${oneLineReview}`,
      appraisalTitle,
      framingDetail: compositionAnalysis,
      lightingDetail: '자연 채광 및 피사체 분리도 분석',
    };
  })();

  // Swipe gesture for horizontal photo / card navigation
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndXRef.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    const isLeftSwipe = distance > 35;
    const isRightSwipe = distance < -35;

    if (isLeftSwipe) {
      handleNextPhoto();
    } else if (isRightSwipe) {
      handlePrevPhoto();
    }

    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  const handlePrevPhoto = () => {
    setSelectedObservationIndex((prev) =>
      prev > 0 ? prev - 1 : totalPhotosCount - 1
    );
  };

  const handleNextPhoto = () => {
    setSelectedObservationIndex((prev) =>
      prev < totalPhotosCount - 1 ? prev + 1 : 0
    );
  };

  const isRepresentativeCover =
    repIndexInDisplay >= 0 && selectedObservationIndex === repIndexInDisplay;

  // Set active photo as the single representative cover (C-06c with 5-second Undo)
  const handleSetAsRepresentativeCover = (targetIdx?: number) => {
    if (!onUpdateSpecimen) return;

    const idxToSet = typeof targetIdx === 'number' ? targetIdx : selectedObservationIndex;
    if (idxToSet === repIndexInDisplay) return;

    const chosenObs = displayObservations[idxToSet];
    if (!chosenObs) return;

    const prevSnapshot = {
      observations: specimen.observations ? [...specimen.observations] : [...displayObservations],
      originalImage: specimen.originalImage,
      stickerImage: specimen.stickerImage,
      prevIndex: idxToSet,
    };

    const normalized = normalizeSpecimenObservations(
      displayObservations,
      chosenObs.photoUrl || specimen.originalImage,
      idxToSet
    );
    const nextOriginal = normalized.representativeUrl || chosenObs.photoUrl || specimen.originalImage;
    const nextSticker = syncRepresentativeStickerImage(
      specimen.stickerImage,
      specimen.originalImage,
      nextOriginal
    );

    const updated: Specimen = {
      ...specimen,
      originalImage: nextOriginal,
      stickerImage: nextSticker,
      observations: normalized.observations,
    };

    onUpdateSpecimen(updated);
    setSelectedObservationIndex(0);
    setShowPhotoActions(false);
    setUndoPhotoState(null);
    setUndoCoverState(prevSnapshot);
    if (coverUndoTimerRef.current) window.clearTimeout(coverUndoTimerRef.current);
    coverUndoTimerRef.current = window.setTimeout(() => {
      setUndoCoverState(null);
    }, 5000);
  };

  const handleUndoCoverChange = () => {
    if (!undoCoverState || !onUpdateSpecimen) return;
    if (coverUndoTimerRef.current) window.clearTimeout(coverUndoTimerRef.current);
    onUpdateSpecimen({
      ...specimen,
      observations: undoCoverState.observations,
      originalImage: undoCoverState.originalImage,
      stickerImage: undoCoverState.stickerImage,
    });
    setSelectedObservationIndex(undoCoverState.prevIndex);
    setUndoCoverState(null);
  };

  const handleDirectDownloadCurrentPhoto = () => {
    const imgUrl = currentObsPhoto;
    if (!imgUrl) return;
    const isPro = Boolean(userStats?.isProUser);
    const fileBase = `moalog-${specimen.koreanName}-${selectedObservationIndex + 1}`;
    const triggerDownload = (href: string, ext: string) => {
      const link = document.createElement('a');
      link.href = href;
      link.download = `${fileBase}.${ext}`;
      link.target = '_blank';
      link.rel = 'noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    if (isPro) {
      triggerDownload(imgUrl, 'png');
      triggerActionToast('원본 화질로 기기에 저장했어요');
      return;
    }

    // 무료 회원: 최대 변 1600px 표준 화질 저장 + 클릭 가능한 이용권 안내 토스트
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxEdge = 1600;
        let { width, height } = img;
        if (width > maxEdge || height > maxEdge) {
          if (width >= height) {
            height = Math.round((height * maxEdge) / width);
            width = maxEdge;
          } else {
            width = Math.round((width * maxEdge) / height);
            height = maxEdge;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          triggerDownload(canvas.toDataURL('image/jpeg', 0.9), 'jpg');
        } else {
          triggerDownload(imgUrl, 'png');
        }
      } catch {
        triggerDownload(imgUrl, 'png');
      }
      triggerActionToast(
        '표준 화질로 저장했어요 · 원본은 이용권으로',
        () => onOpenSubscriptionModal?.('general'),
        3600
      );
    };
    img.onerror = () => {
      triggerDownload(imgUrl, 'png');
      triggerActionToast(
        '표준 화질로 저장했어요 · 원본은 이용권으로',
        () => onOpenSubscriptionModal?.('general'),
        3600
      );
    };
    img.src = imgUrl;
  };

  // Toggle Live Photo / PRO Video playback
  const handleToggleLivePhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeObs?.videoUrl) {
      setIsLivePlaying((prev) => !prev);
      return;
    }

    if (isLivePlaying) {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      setIsLivePlaying(false);
      setLiveSecondsLeft(0);
      return;
    }

    setIsLivePlaying(true);
    setLiveSecondsLeft(3.0);

    const startTime = Date.now();
    const duration = 3000;

    if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    liveTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, (duration - elapsed) / 1000);
      setLiveSecondsLeft(+remaining.toFixed(1));

      if (remaining <= 0) {
        if (liveTimerRef.current) clearInterval(liveTimerRef.current);
        setIsLivePlaying(false);
      }
    }, 100);
  };

  const handleSaveEditedVideoObservation = (payload: VideoEditSavePayload) => {
    setIsVideoEditorOpen(false);
    if (!onUpdateSpecimen) return;

    const shouldBeRep = payload.setAsRepresentative || isRepresentativeCover;
    const prevList =
      specimen.observations && specimen.observations.length > 0
        ? [...specimen.observations]
        : [...displayObservations];

    const updatedList = prevList.map((obs, idx) => {
      const isTarget = idx === selectedObservationIndex || (obs.id && obs.id === activeObs.id);
      if (isTarget) {
        return {
          ...obs,
          photoUrl: payload.coverImageUrl || obs.photoUrl,
          videoTrimStart: payload.trimStart,
          videoTrimEnd: payload.trimEnd,
          videoDuration: payload.duration,
          isLiveVideo: true,
          isRepresentative: shouldBeRep ? true : obs.isRepresentative,
        };
      }
      return shouldBeRep ? { ...obs, isRepresentative: false } : obs;
    });

    const nextOriginal = shouldBeRep
      ? payload.coverImageUrl || specimen.originalImage
      : specimen.originalImage;
    const nextSticker = shouldBeRep
      ? syncRepresentativeStickerImage(specimen.stickerImage, specimen.originalImage, nextOriginal)
      : specimen.stickerImage;

    onUpdateSpecimen({
      ...specimen,
      originalImage: nextOriginal,
      stickerImage: nextSticker,
      observations: updatedList,
    });
    triggerActionToast(
      shouldBeRep ? '동영상 구간과 도감 대표이미지를 저장했어요' : '동영상 구간과 썸네일을 수정했어요'
    );
  };

  // Category detection - strict precedence
  const rawCat = (specimen.category || '').toLowerCase();
  const specName = specimen.koreanName || '';
  
  const isBird = rawCat === 'birds' || (!rawCat && /새|오리|까치|직박구리|참새|매|수리|백로|왜가리|물총새|두루미|올빼미|부엉이|벌새|딱따구리|갈매기|도요|가마우지|꿩|비둘기|제비|박새|꾀꼬리|핀치|독수리|흰머리수리|펠리컨|투칸|플라밍고|펭귄/.test(specName));
  const isInsect = rawCat === 'insects' || (!rawCat && !isBird && /나비|잠자리|벌|딱정벌레|메뚜기|매미|꽃등에|무당벌레|사마귀|장수풍뎅이|사슴벌레|길앞잡이|모기|파리/.test(specName));
  const isFish = rawCat === 'fishes' || rawCat === 'fish' || (!rawCat && !isBird && !isInsect && /잉어|붕어|피라미|가물치|쏘가리|은어|쉬리|각시붕어|꺽지|버들치|금강모치|열목어|비단잉어|송사리|미꾸리|메기|상어|가오리|복어|참복|자주복|흰동가리|망둑|감성돔|농어/.test(specName));
  const isMammal = rawCat === 'mammals' || (!rawCat && !isBird && !isInsect && !isFish && /다람쥐|너구리|고양이|족제비|노루|고라니|수달|호랑이|표범|늑대|여우|박쥐|토끼|멧돼지|사슴|곰|고래|물개|바다사자|사자|캥거루|리머|여우원숭이|아이벡스|판다/.test(specName));
  const isFungi = rawCat === 'fungi' || (!rawCat && !isBird && !isInsect && !isFish && !isMammal && /버섯|곰팡이|균근|효모/.test(specName));
  const isReptile = rawCat === 'reptiles' || (!rawCat && !isBird && !isInsect && !isFish && !isMammal && !isFungi && /뱀|구렁이|살모사|유혈목이|꽃뱀|도마뱀|거북|카멜레온|악어|이구아나/.test(specName));
  const isAmphibian = rawCat === 'amphibians' || (!rawCat && !isBird && !isInsect && !isFish && !isMammal && !isFungi && !isReptile && /개구리|두꺼비|도롱뇽|맹꽁이|무당개구리|수원청개구리|금개구리/.test(specName));
  const isHerptile = isReptile || isAmphibian || rawCat === 'herptiles';
  const isArachnid = rawCat === 'arachnids' || (!rawCat && /거미|타란툴라|전갈/.test(specName));
  const isMollusk = rawCat === 'mollusks' || (!rawCat && /달팽이|민달팽이|문어|오징어|해파리|말미잘|조개|소라|고둥/.test(specName));
  const isCrustacean = rawCat === 'crustaceans' || (!rawCat && /게|가재|새우|집게/.test(specName));
  const isInvertebrate = isArachnid || isMollusk || isCrustacean;
  const isPlant = rawCat === 'plants' || (!isBird && !isInsect && !isFish && !isMammal && !isFungi && !isHerptile && !isArachnid && !isMollusk && !isCrustacean && /민들레|나무|진달래|개나리|소나무|벚나무|서양민들레|고사리|이끼|풀|꽃|수목|단풍|소나무|참나무|바오밥|미선나무|금강초롱꽃|가시박|돼지풀|몬스테라|세쿼이아|라플레시아|파리지옥/.test(specName));

  // Species Classification text parsing
  const taxonomyList = specimen.taxonomyPath || [];
  const orderString =
    taxonomyList.find((t) => t.endsWith('목')) || specimen.family;
  const kingdomString =
    taxonomyList.find((t) => t.endsWith('계')) || (isPlant ? '식물계' : isFungi ? '균계' : '동물계');

  // Specific size or physical stats (never fabricate arbitrary cm ranges)
  const traitList = specimen.traitChips || [];
  const speciesSizeText =
    ecoDetail?.size ||
    traitList.find((t) => (t || '').includes('cm') || (t || '').includes('mm') || (t || '').includes('m') || (t || '').includes('길이') || (t || '').includes('초장')) ||
    (isLoadingEcologyDetail ? '규격 정보 조회 중' : '개체별 상이 (미등록)');

  // Diet and enemies / interactions
  const dietText =
    ecoDetail?.dietAndBehavior ||
    (isLoadingEcologyDetail
      ? '생태 및 섭식 정보를 분석하고 있어요.'
      : isPlant
      ? '광합성으로 양분을 생성하는 식물군입니다.'
      : isFungi
      ? '유기물을 분해하거나 공생하여 양분을 얻는 균류입니다.'
      : '상세 섭식 정보 미등록');

  const enemiesText =
    isBird
      ? '맹금류 등 상위 포식자 및 서식 환경 변화'
      : isPlant
      ? '초식 동물 및 병해충, 서식 환경 변화'
      : isFungi
      ? '균식성 동물 및 건조·환경 변화'
      : isFish
      ? '대형 수생 포식자 및 수질 변화'
      : isInsect
      ? '조류·거미 등 포식자'
      : '상위 포식자 및 서식 환경 변화';

  // Habitat / Seasonality
  const seasonText = ecoDetail?.seasonality || (isLoadingEcologyDetail ? '관찰 시기 확인 중' : '관찰 시기 통계 확인 필요');
  const habitatRangeText =
    specimen.habitatType ||
    ecoDetail?.habitat ||
    (isLoadingEcologyDetail ? '서식 환경 확인 중' : '자연 서식지');
  const populationText = detailGlobalProfile.hasConservationData && ecoDetail?.status ? ecoDetail.status : '보전 등급 별도 미지정';

  // Core Tag Chips for Step 1 UI
  const primaryTags = [
    { label: isPlant ? '식물' : isFungi ? '균류' : isFish ? '어류' : isInsect ? '곤충류' : isMammal ? '포유류' : isHerptile ? '양서파충류' : '조류', section: 'habitat' },
    { label: orderString || (isPlant ? '식물 분류군' : isFungi ? '균류 분류군' : isFish ? '어류 분류군' : isInsect ? '곤충 분류군' : isMammal ? '포유류 분류군' : '조류 분류군'), section: 'taxonomy' },
    {
      label: isPlant ? '광합성' : isFungi ? '분해·공생' : isFish ? '수생 서식' : isInsect ? '곤충 생태' : isMammal ? '포유 생태' : '야생 생태',
      section: 'diet',
    },
    { label: speciesSizeText.split(' ')[1] || speciesSizeText, section: 'size' },
  ];

  const observationSeasonStats = useMemo(() => {
    const currentMonthNum = new Date().getMonth() + 1;
    const rawHistCounts = Array.from({ length: 12 }, (_, idx) =>
      inatHistogram && inatHistogram[idx + 1] !== undefined
        ? inatHistogram[idx + 1]
        : 0
    );
    const totalHistObs = rawHistCounts.reduce((acc, v) => acc + v, 0);
    const hasRealHistogram = totalHistObs > 0;
    const monthCounts = rawHistCounts;
    const maxMonthCount = hasRealHistogram ? Math.max(...monthCounts, 1) : 1;

    let peakMonthIdx = 0;
    if (hasRealHistogram) {
      monthCounts.forEach((c, idx) => {
        if (c > monthCounts[peakMonthIdx]) peakMonthIdx = idx;
      });
    }
    const peakMonthNum = hasRealHistogram ? peakMonthIdx + 1 : 0;
    const activeMonths = hasRealHistogram
      ? monthCounts
          .map((c, idx) => (c / maxMonthCount >= 0.65 ? idx + 1 : 0))
          .filter((m) => m > 0)
      : [];
    const curMonthRatio = hasRealHistogram ? monthCounts[currentMonthNum - 1] / maxMonthCount : 0;
    const currentActivityLevel: 'high' | 'moderate' | 'low' =
      curMonthRatio >= 0.65 ? 'high' : curMonthRatio >= 0.2 ? 'moderate' : 'low';

    return {
      currentMonthNum,
      monthCounts,
      maxMonthCount,
      peakMonthNum,
      activeMonths,
      totalHistObs,
      hasRealHistogram,
      currentActivityLevel,
    };
  }, [inatHistogram]);

  React.useEffect(() => {
    if (isDomesticatedOrCultivated || !hasAiDataConsent(userStats)) return;
    if (!isHistogramSettled || isLoadingEcologyDetail || !observationSeasonStats.hasRealHistogram) return;
    const speciesKeyName = (specimen.koreanName || specimen.scientificName || '').trim().toLowerCase();
    if (!speciesKeyName) return;

    const {
      currentMonthNum,
      peakMonthNum,
      activeMonths,
      totalHistObs,
      currentActivityLevel,
    } = observationSeasonStats;

    const { under14: isUnder14, minor: isMinor } = getUnder14DesignFlags(userAccount);

    const reqLang = userStats?.language || 'ko';
    const cacheKey = `${reqLang}_${speciesKeyName}_${(specimen.scientificName || '').trim().toLowerCase()}_${specimen.category}_${peakMonthNum}_${currentMonthNum}_${currentActivityLevel}_${activeMonths.join(',')}`;
    if (clientSeasonHeadlineCache.has(cacheKey)) {
      setLiveSeasonHeadline(clientSeasonHeadlineCache.get(cacheKey)!);
      return;
    }

    let isMounted = true;
    fetch('/api/season-headline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        koreanName: specimen.koreanName,
        scientificName: specimen.scientificName || '',
        category: specimen.category,
        seasonality: ecoDetail?.seasonality || '',
        peakMonth: peakMonthNum,
        activeMonths,
        currentMonth: currentMonthNum,
        currentActivityLevel,
        totalObservations: totalHistObs,
        language: reqLang,
        isUnder14,
        isMinor,
      }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((resData) => {
        if (!isMounted) return;
        const raw = typeof resData?.data?.headline === 'string' ? resData.data.headline : '';
        const cleaned = raw
          .replace(/이\s*제철이에요|이\s*제철입니다/g, '에 자주 목격돼요')
          .replace(/제철/g, '자주 목격되는 시기')
          .trim();
        if (cleaned) {
          clientSeasonHeadlineCache.set(cacheKey, cleaned);
          setLiveSeasonHeadline(cleaned);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [
    isHistogramSettled,
    isLoadingEcologyDetail,
    specimen.koreanName,
    specimen.scientificName,
    specimen.category,
    ecoDetail?.seasonality,
    observationSeasonStats,
    userStats?.language,
    userStats?.aiDataConsentAccepted,
  ]);

  // Helper to scroll to section smoothly
  const scrollToSection = (section: string) => {
    let targetRef: React.RefObject<HTMLDivElement> | null = null;
    if (section === 'taxonomy') targetRef = taxonomySectionRef;
    else if (section === 'habitat') targetRef = habitatSectionRef;
    else if (section === 'diet') targetRef = dietSectionRef;
    else if (section === 'size') targetRef = sizeSectionRef;

    if (targetRef && targetRef.current) {
      targetRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  // Design styles for visual theme switcher
  const visualThemesList: { id: CardVisualTheme; label: string; icon: string }[] = [
    { id: 'photo', label: '관찰 원본', icon: '📷' },
    { id: 'sticker_classic', label: '도감 스티커', icon: '🏷️' },
    { id: 'stamp_vintage', label: '우표 에디션', icon: '📮' },
    { id: 'collector_card', label: '스탯 카드', icon: '✨' },
  ];

  // Wikipedia full text content (요약 없는 공식 위키백과 내용 원문)
  const fullWikipediaContent =
    specimen.wikiSummary ||
    (ecoDetail?.keyIdentification
      ? `${specimen.koreanName}(${specimen.scientificName})는 ${(specimen.taxonomyPath || []).join(' ')}에 속하는 생물종입니다. ${ecoDetail.keyIdentification} ${ecoDetail.habitat ? `주요 서식지는 ${ecoDetail.habitat}입니다.` : ''} ${ecoDetail.dietAndBehavior || ''}`
      : `${specimen.koreanName}(${specimen.scientificName})는 ${(specimen.taxonomyPath || []).join(' ')}에 속하는 생물종으로, 한반도 자연 생태계의 주요 구성원입니다.`);

  // Summary Description for top overview
  const summaryDescription =
    specimen.description ||
    ecoDetail?.keyIdentification ||
    `${specimen.koreanName}는 ${specimen.family || '고유 생물군'}에 속하는 생물종으로 한반도 자연 생태계의 구성원입니다.`;

  const heroBadgeGradient =
    photoArtScore.grade === 'S'
      ? { from: '#5eead4', to: '#3b82f6' }
      : photoArtScore.grade === 'A'
      ? { from: '#bef264', to: '#10b981' }
      : photoArtScore.grade === 'B'
      ? { from: '#fde047', to: '#f59e0b' }
      : { from: '#d6d3d1', to: '#78716c' };

  const cleanFamilyLabel = (ecoDetail?.family || specimen.family || '').split('(')[0].trim();
  const displayEnglishName =
    userStats?.showEnglishNameWithLocal === false
      ? ''
      : getSpeciesEnglishName(specimen) || ecoDetail?.englishName || '';
  const isScientificFirst = userStats?.taxonomyDisplayMode === 'scientific_first' && Boolean(specimen.scientificName);
  const localizedCommonName = getSpeciesPrimaryName(specimen, userStats?.language);
  const identitySubtitle = (
    isScientificFirst
      ? [localizedCommonName, cleanFamilyLabel, displayEnglishName]
      : [specimen.scientificName, cleanFamilyLabel, displayEnglishName]
  )
    .filter((v) => Boolean(v && v.trim().length > 0))
    .join(' · ');

  const friendlyCatLabel = toFriendlyCategoryName(
    (specimen as any).categoryLabel || ecoDetail?.categoryLabel,
    specimen.category
  );

  const formattedNumber = extractSpecimenDigits(specimen.number, 1);

  return (
    <>
      {/* ================= FULL SCREEN CONTAINER ================= */}
      <motion.div
        id={`specimen-detail-${specimen.id}`}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.22 }}
        className="fixed inset-0 z-50 bg-[#fbfbfb] text-[#202320] w-full h-full overflow-y-auto select-none flex flex-col scrollbar-none"
      >
        {/* Top Sticky Header Bar (C-05 / C-06 exact visual layout) */}
        <header className="sticky top-0 z-50 bg-gradient-to-b from-[#f8f9f5] via-[#fafbf8]/95 to-white/90 backdrop-blur-md shrink-0">
          <div className="max-w-lg mx-auto w-full px-4 py-3 flex items-center justify-between">
            {/* Left: Circular Back Button */}
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white border border-[#eef0ec] hover:bg-[#f4f5f4] text-[#202320] flex items-center justify-center transition-colors cursor-pointer shadow-[0_2px_10px_rgba(0,0,0,0.05)] shrink-0"
              title="뒤로가기"
              aria-label="뒤로가기"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>

            {/* Center: Segmented Toggle (백과 | 포착) + C-05 Discovery Tooltip */}
            <div className="relative flex items-center">
              <div className="flex items-center bg-[#eceeed] p-1 rounded-[15px]">
                <button
                  type="button"
                  onClick={() => setIsPhotoReviewMode(false)}
                  className={`px-4 py-1.5 rounded-[11px] text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    !isPhotoReviewMode
                      ? 'bg-white text-[#202320] font-bold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      : 'text-[#7b8279] font-semibold hover:text-[#202320]'
                  }`}
                >
                  백과
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPhotoReviewMode(true);
                    dismissCaptureHintTooltip();
                  }}
                  className={`relative px-4 py-1.5 rounded-[11px] text-[13px] transition-all cursor-pointer whitespace-nowrap ${
                    isPhotoReviewMode
                      ? 'bg-white text-[#202320] font-bold shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
                      : 'text-[#7b8279] font-semibold hover:text-[#202320]'
                  }`}
                >
                  <span>포착</span>
                  {!isPhotoReviewMode && showCaptureHintTooltip && (
                    <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-[#ff5a1f]" />
                  )}
                </button>
              </div>

              {/* C-05 Tooltip: 점수 이유를 확인해 보세요 */}
              <AnimatePresence>
                {!isPhotoReviewMode && showCaptureHintTooltip && (
                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    onClick={() => {
                      setIsPhotoReviewMode(true);
                      dismissCaptureHintTooltip();
                    }}
                    className="absolute top-full left-1/2 -translate-x-1/4 mt-2 z-50 bg-[#323632]/95 text-white text-[13px] font-medium px-4 py-2 rounded-[12px] shadow-xl whitespace-nowrap cursor-pointer"
                  >
                    <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#323632] rotate-45 rounded-[1px]" />
                    <span className="relative z-10">점수 이유를 확인해 보세요</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* Right: Circular More (•••) Action Menu */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                className="w-11 h-11 rounded-full bg-white border border-[#eef0ec] hover:bg-[#f4f5f4] text-[#202320] flex items-center justify-center transition-colors cursor-pointer shadow-[0_2px_10px_rgba(0,0,0,0.05)]"
                title="더보기"
                aria-label="더보기"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>

              {isMoreMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsMoreMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-12 w-52 bg-white rounded-2xl border border-[#e6e9e5] shadow-xl py-1.5 z-50 text-[13px] font-medium text-[#202320]">
                    {onUpdateSpecimen && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            setEditInitialTab('location');
                            setIsEditModalOpen(true);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4 text-[#6d746b]" />
                          <span>위치 · 관찰 메모 수정</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            setIsDiscoveryLocationOpen(true);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                        >
                          <MapPin className="w-4 h-4 text-[#6d746b]" />
                          <span>발견 위치 수정</span>
                        </button>
                      </>
                    )}
                    {activeObs?.videoUrl && onUpdateSpecimen && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          if (!userStats?.isProUser) {
                            onOpenSubscriptionModal?.('live_photo');
                            return;
                          }
                          setIsVideoEditorOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Scissors className="w-4 h-4 text-[#6d746b]" />
                        <span>동영상 수정 · 대표이미지</span>
                      </button>
                    )}
                    {!isRepresentativeCover && displayObservations.length > 1 && onUpdateSpecimen && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          handleSetAsRepresentativeCover();
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#6d746b]" />
                        <span>대표로 지정</span>
                      </button>
                    )}
                    {onUpdateSpecimen && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          handleTriggerPrecisionVerify();
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center justify-between gap-2.5 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5">
                          <Sparkles className="w-4 h-4 text-[#5eb300]" />
                          <span>AI 정밀 재판별</span>
                        </div>
                        <span className="text-[11px] font-bold text-[#6d746b]">
                          {(() => {
                            const q = getDailyPrecisionQuota(userStats?.isProUser);
                            return q.isUnlimited ? 'PRO' : `${q.remaining}/${q.limit}`;
                          })()}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        setIsReportModalOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Flag className="w-4 h-4 text-[#6d746b]" />
                      <span>정보 오류 신고</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        photoFileInputRef.current?.click();
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-[#6d746b]" />
                      <span>사진 추가하기</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        setIsZoomModalOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4 text-[#6d746b]" />
                      <span>사진 크게 보기</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMoreMenuOpen(false);
                        setIsShareBottomSheetOpen(true);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Share2 className="w-4 h-4 text-[#6d746b]" />
                      <span>{getUnder14DesignFlags(userAccount).showShare ? '이미지 공유' : '기기에 저장'}</span>
                    </button>
                    {getUnder14DesignFlags(userAccount).showShare && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          if (onOpenExportCard) {
                            onOpenExportCard(specimen);
                          } else {
                            setIsLocalExportOpen(true);
                          }
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#f4f5f4] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-[#6d746b]" />
                        <span>도감 카드 저장</span>
                      </button>
                    )}
                    {displayObservations.length > 1 &&
                      !displayObservations[selectedObservationIndex]?.id?.startsWith('sample-') && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            handleDeletePhoto(selectedObservationIndex);
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-red-50 text-red-600 flex items-center gap-2.5 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>현재 사진 삭제</span>
                        </button>
                      )}
                    {onDeleteSpecimen && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMoreMenuOpen(false);
                          setIsDeleteConfirmOpen(true);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-red-50 text-red-600 flex items-center gap-2.5 border-t border-[#f0f2ef] mt-1 pt-2.5 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>표본 기록 삭제</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Body */}
        <div ref={scrollContainerRef} className="flex-1 w-full max-w-lg mx-auto px-4 pb-24 relative">
          {/* Action Toast */}
          <AnimatePresence>
            {actionToast && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                onClick={() => {
                  if (actionToast.onClick) {
                    const cb = actionToast.onClick;
                    setActionToast(null);
                    cb();
                  }
                }}
                className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#202320] text-white px-4 py-2.5 rounded-full shadow-lg text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                  actionToast.onClick ? 'cursor-pointer hover:bg-black' : ''
                }`}
              >
                <Check className="w-3.5 h-3.5 text-[#b5e635] shrink-0" />
                <span>{actionToast.message}</span>
                {actionToast.onClick && <ChevronRight className="w-3.5 h-3.5 text-[#b5e635] shrink-0" />}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Hidden Photo File Upload Input */}
          <input
            type="file"
            ref={photoFileInputRef}
            onChange={handlePhotoUpload}
            accept="image/*"
            className="hidden"
          />

          {/* ========================================================
              1. Hero Image Card (C-05, C-06, C-06e, C-06g, C-06s)
              ======================================================== */}
          <div
            onClick={() => setShowPhotoActions((prev) => !prev)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="relative w-full aspect-[1/0.96] rounded-[24px] bg-[#f0f2ef] overflow-hidden cursor-pointer select-none mt-1"
          >
            {/* Subtle top/bottom contrast scrim when controls or dots are visible */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/25 via-transparent to-transparent z-10" />

            {/* Top-left Live Pill & PRO Video Edit Pill */}
            {(specimen.isLive || activeObs?.videoUrl) && (
              <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleLivePhoto(e);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-xs text-[#202320] text-[13px] font-bold flex items-center gap-1.5 shadow-sm transition-transform active:scale-95 cursor-pointer"
                  title={isLivePlaying ? 'Live 일시정지' : 'Live 영상 재생'}
                >
                  <span>{activeObs?.videoUrl ? 'Live 3초 영상' : 'Live 3초'}</span>
                  {isLivePlaying ? (
                    <Pause className="w-3.5 h-3.5 text-[#202320]" />
                  ) : (
                    <span className="w-4.5 h-4.5 rounded-full bg-[#8cc63f] text-white flex items-center justify-center">
                      <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                    </span>
                  )}
                </button>

                {activeObs?.videoUrl && onUpdateSpecimen && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!userStats?.isProUser) {
                        onOpenSubscriptionModal?.('live_photo');
                        return;
                      }
                      setIsVideoEditorOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#181a18]/85 hover:bg-black backdrop-blur-xs text-[#c4eb43] text-[12px] font-bold flex items-center gap-1 shadow-sm transition-transform active:scale-95 cursor-pointer"
                    title="동영상 구간 편집 및 대표이미지 지정"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>영상 수정 · 대표</span>
                  </button>
                )}
              </div>
            )}

            {/* Top-right Photo Overlay Controls (C-06g: Share, Download, Trash on tap) */}
            <AnimatePresence>
              {showPhotoActions && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setIsShareBottomSheetOpen(true)}
                    className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-xs text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="사진 공유"
                    title="공유하기"
                  >
                    <Share className="w-4.5 h-4.5 stroke-[2]" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDirectDownloadCurrentPhoto}
                    className="w-11 h-11 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-xs text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="사진 저장"
                    title="저장하기"
                  >
                    <Download className="w-4.5 h-4.5 stroke-[2]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(selectedObservationIndex)}
                    className="w-11 h-11 rounded-full bg-black/40 hover:bg-red-600/85 backdrop-blur-xs text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="사진 삭제"
                    title="삭제하기"
                  >
                    <Trash2 className="w-4.5 h-4.5 stroke-[2]" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Photo or Trimmed PRO Video Display */}
            {activeObs?.videoUrl && isLivePlaying ? (
              <video
                ref={heroVideoRef}
                key={`hero-video-${selectedObservationIndex}-${activeObs.videoUrl}`}
                src={activeObs.videoUrl}
                playsInline
                muted
                autoPlay
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  const start = activeObs.videoTrimStart ?? 0;
                  if (start > 0) {
                    try {
                      vid.currentTime = start;
                    } catch {}
                  }
                }}
                onTimeUpdate={(e) => {
                  const vid = e.currentTarget;
                  const start = activeObs.videoTrimStart ?? 0;
                  const end = activeObs.videoTrimEnd;
                  if (typeof end === 'number' && end > start + 0.2 && vid.currentTime >= end) {
                    vid.currentTime = start;
                  }
                }}
                onEnded={(e) => {
                  const vid = e.currentTarget;
                  vid.currentTime = activeObs.videoTrimStart ?? 0;
                  vid.play().catch(() => {});
                }}
                className="w-full h-full object-cover"
              />
            ) : currentObsPhoto ? (
              <motion.img
                key={`hero-photo-${selectedObservationIndex}-${currentObsPhoto}`}
                src={currentObsPhoto}
                alt={specimen.koreanName}
                referrerPolicy="no-referrer"
                animate={
                  isLivePlaying
                    ? {
                        scale: [1, 1.045, 1.02, 1.05, 1],
                        rotate: [0, -0.6, 0.6, -0.3, 0],
                        x: [0, -2, 2, -1, 0],
                        y: [0, -2, 1, -1, 0],
                      }
                    : { scale: 1, rotate: 0, x: 0, y: 0 }
                }
                transition={
                  isLivePlaying
                    ? { duration: 3.0, ease: 'easeInOut', repeat: Infinity }
                    : { duration: 0.2 }
                }
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#8c948a] text-sm font-medium">
                사진 없음
              </div>
            )}

            {/* Bottom-left Representative Badge (✓ 대표 or 대표로 지정 in C-06g) */}
            {isRepresentativeCover ? (
              <div className="absolute bottom-3.5 left-3.5 z-20 pointer-events-none">
                <div className="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-xs text-white text-[12px] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-white fill-white/25" />
                  <span>대표</span>
                </div>
              </div>
            ) : (
              onUpdateSpecimen &&
              displayObservations.length > 1 && (
                <div className="absolute bottom-3.5 left-3.5 z-20">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSetAsRepresentativeCover();
                    }}
                    className="px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-xs text-white text-[12px] font-semibold transition-colors cursor-pointer active:scale-95"
                  >
                    대표로 지정
                  </button>
                </div>
              )
            )}

            {/* Bottom-right Fullscreen Button (C-06g) */}
            <AnimatePresence>
              {showPhotoActions && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.14 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsZoomModalOpen(true);
                  }}
                  className="absolute bottom-3.5 right-3.5 z-20 w-11 h-11 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-xs text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="사진 크게 보기"
                  title="크게 보기"
                >
                  <Maximize2 className="w-4.5 h-4.5 stroke-[2.2]" />
                </motion.button>
              )}
            </AnimatePresence>

            {/* Bottom-center Carousel Pagination Dots (Pill + dots cleanly without opaque box) */}
            {displayObservations.length >= 2 && (
              <div
                className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {displayObservations.map((obs, idx) => {
                  const isActive = idx === selectedObservationIndex;
                  return (
                    <button
                      key={`hero-dot-${obs.id || idx}`}
                      type="button"
                      onClick={() => setSelectedObservationIndex(idx)}
                      aria-label={`사진 ${idx + 1} 보기`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        isActive ? 'w-6 bg-white shadow-xs' : 'w-1.5 bg-white/55 hover:bg-white/85'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* ========================================================
              2. Shared Identity Header (C-05 & C-06 exact badge/title/score strip)
              ======================================================== */}
          <div className="pt-4">
            {/* Badges Row: NO.049 · 식물 · NEW */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-[7px] border border-[#dfe2dd] bg-white text-[#4c544b] text-[12px] font-bold tabular-nums">
                NO.{formattedNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded-[7px] border border-[#8cc63f] bg-[#f7fbea] text-[#4c7c0f] text-[12px] font-bold">
                {friendlyCatLabel}
              </span>
              {wasUnseenOnOpen && (
                <span className="px-2.5 py-0.5 rounded-[7px] bg-[#111311] text-white text-[12px] font-bold tracking-wide">
                  NEW
                </span>
              )}
              {onUpdateSpecimen && (
                <button
                  type="button"
                  onClick={handleTriggerPrecisionVerify}
                  className="ml-auto px-2.5 py-0.5 rounded-[7px] border border-[#dfe2dd] bg-[#f8f9f8] hover:bg-[#eef1ec] text-[#3f463e] text-[11.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3 h-3 text-[#5eb300]" />
                  <span>AI 정밀 재판별</span>
                </button>
              )}
            </div>

            {/* Korean Name & Clickable Score Trigger */}
            <div className="flex items-center justify-between gap-3 mt-2.5">
              <div className="min-w-0">
                <h2 className={`text-[26px] sm:text-[28px] font-extrabold text-[#202320] tracking-[-0.02em] leading-[1.18] break-keep ${isScientificFirst ? 'italic font-serif' : ''}`}>
                  {isScientificFirst ? specimen.scientificName : localizedCommonName}
                </h2>
                <p className="text-[14px] italic font-serif text-[#626961] mt-1 leading-snug break-words">
                  {isScientificFirst ? localizedCommonName : specimen.scientificName}
                </p>
              </div>

              {/* Right: Clickable Hexagon Badge + "AI 점수" / Number -> Opens C-06b Rubric Sheet */}
              <button
                type="button"
                onClick={() => setIsScoreRubricOpen(true)}
                className="flex items-center gap-2 shrink-0 min-h-[44px] py-1 px-1.5 -mr-1.5 rounded-2xl hover:bg-[#f4f5f4] transition-colors cursor-pointer text-left"
                title="AI 점수 산정 기준 보기"
                aria-label="AI 점수 산정 기준 보기"
              >
                <HexGradeBadge grade={photoArtScore.grade} size="lg" uid={`hero-${specimen.id}`} />
                <div className="flex flex-col leading-none">
                  <span className="text-[11px] font-medium text-[#8c948a] whitespace-nowrap">
                    AI 점수
                  </span>
                  <span className="text-[24px] font-extrabold text-[#202320] tabular-nums tracking-tight mt-0.5">
                    {photoArtScore.total !== null ? photoArtScore.total : (isLoadingPhotoArt ? '...' : '—')}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {isPhotoReviewMode ? (
            (() => {
              const firstMeetDate =
                displayObservations[displayObservations.length - 1]?.date ||
                activeObs?.date ||
                '기록됨';
              const rawLoc = activeObs?.location || specimen.locationCoord?.name || '';
              const shortLocation =
                rawLoc && rawLoc !== '야외 생태 서식지' && rawLoc !== '자연 서식지' ? rawLoc : '위치 정하기';
              const confidenceVal =
                specimen.confidence ?? photoArtScore.targetMatchRate ?? null;
              const isPendingVisionOnly = isLoadingPhotoArt && !photoArtScore.hasPhotoScore;
              const oneLineReview = isPendingVisionOnly
                ? '사진 속 생물의 배율과 시선, 초점 상태를 분석하고 있어요...'
                : photoArtScore.oneLineReview;

              const ringItems: Array<{ label: string; value: number | null }> = [
                {
                  label: '배율',
                  value: isPendingVisionOnly || !photoArtScore.hasPhotoScore ? null : (photoArtScore.scalePct ?? null),
                },
                {
                  label: '시선',
                  value: isPendingVisionOnly || !photoArtScore.hasPhotoScore ? null : (photoArtScore.gazePct ?? null),
                },
                {
                  label: '배경',
                  value: isPendingVisionOnly || !photoArtScore.hasPhotoScore ? null : (photoArtScore.backgroundPct ?? null),
                },
                {
                  label: '선명도',
                  value: isPendingVisionOnly || !photoArtScore.hasPhotoScore ? null : (photoArtScore.sharpnessPct ?? null),
                },
              ];

              const radius = 25;
              const circumference = 2 * Math.PI * radius;
              const obsPointText =
                ecoDetail?.keyIdentification || summaryDescription;
              const shootingTipText =
                ecoDetail?.bestObservationTip || photoArtScore.fieldNoteTip;
              const userCustomMemo =
                activeObs?.memo &&
                activeObs.memo !== '대표 관찰 사진 포착' &&
                activeObs.memo !== '추가 등록된 표본 사진'
                  ? activeObs.memo
                  : '';

              return (
                <div className="space-y-3 pt-4 select-none">
                  {/* 1. 3 Summary Tiles (포착 · 첫 만남 · 장소) */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                    <div className="bg-[#f5f6f5] rounded-[16px] px-3.5 py-3 min-w-0">
                      <span className="text-[12px] font-medium text-[#8c948a] block whitespace-nowrap">
                        포착
                      </span>
                      <span className="text-[15px] sm:text-[16px] font-bold text-[#202320] mt-1 block tabular-nums whitespace-nowrap">
                        {displayObservations.length}회
                      </span>
                    </div>
                    <div className="bg-[#f5f6f5] rounded-[16px] px-3.5 py-3 min-w-0">
                      <span className="text-[12px] font-medium text-[#8c948a] block whitespace-nowrap">
                        첫 만남
                      </span>
                      <span className="text-[15px] sm:text-[16px] font-bold text-[#202320] mt-1 block tabular-nums whitespace-nowrap">
                        {firstMeetDate}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsDiscoveryLocationOpen(true)}
                      className="bg-[#f5f6f5] hover:bg-[#eceeed] rounded-[16px] px-3.5 py-3 min-w-0 text-left transition-colors cursor-pointer"
                      title="발견 위치 보기 및 변경"
                    >
                      <span className="text-[12px] font-medium text-[#8c948a] block whitespace-nowrap">
                        장소
                      </span>
                      <span className="text-[15px] sm:text-[16px] font-bold text-[#202320] mt-1 block truncate">
                        {shortLocation}
                      </span>
                    </button>
                  </div>

                  {isSpecimenProtected(specimen) && (
                    <div className="rounded-[14px] bg-[#f4fbdd] border border-[#c4eb43] px-3.5 py-2.5 flex items-center gap-2 text-[12px] text-[#3f5306]">
                      <ShieldCheck className="w-4 h-4 text-[#6d8911] shrink-0" />
                      <span className="leading-snug font-medium">
                        보호종 기록입니다 · 지도·커뮤니티·카드 공유 시 정확한 위치가 광역 권역(약 2km)으로 자동 숨김 처리돼요.
                      </span>
                    </div>
                  )}

                  {/* 2. AI 한줄평 Card (C-06 & C-06s Lime-bordered clean card) */}
                  <div className="p-[1.5px] rounded-[20px] bg-gradient-to-r from-[#a3e635] via-[#c4eb43] to-[#5eead4]">
                    <div className="bg-white rounded-[18.5px] p-4">
                      <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#4a5248]">
                        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 shrink-0" fill="none">
                          <path
                            d="M8 1L9.7 5.8L14.5 7.5L9.7 9.2L8 14L6.3 9.2L1.5 7.5L6.3 5.8L8 1Z"
                            fill="#14b8a6"
                          />
                        </svg>
                        <span>AI 한줄평</span>
                      </div>
                      <p className="text-[14px] text-[#202320] leading-[1.6] font-medium mt-2 break-keep">
                        {oneLineReview}
                      </p>
                    </div>
                  </div>

                    {/* 3. AI 점수 Card (4 Circular Ring Gauges, header opens C-06b Rubric Sheet) */}
                    <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-[15px] font-bold text-[#202320] whitespace-nowrap">
                            AI 점수
                          </h3>
                          <button
                            type="button"
                            onClick={() => setIsScoreRubricOpen(true)}
                            className="w-11 h-11 -my-2 -ml-1 rounded-full text-[#8c948a] hover:text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                            title="점수 산출 기준 보기"
                            aria-label="점수 산출 기준 보기"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                        </div>
                        {confidenceVal !== null && (
                          <span className="text-[12px] font-medium text-[#8c948a] tabular-nums whitespace-nowrap shrink-0">
                            신뢰도 {confidenceVal}%
                          </span>
                        )}
                      </div>

                      {/* 4 Rings */}
                      <div className="grid grid-cols-4 gap-2 my-4">
                        {ringItems.map((ring) => {
                          const hasScore = ring.value !== null && !Number.isNaN(ring.value);
                          const numericVal = hasScore ? Math.max(0, Math.min(100, ring.value as number)) : 0;
                          const offset =
                            circumference - (numericVal / 100) * circumference;
                          return (
                            <div
                              key={ring.label}
                              className="flex flex-col items-center"
                            >
                              <div className="relative w-[62px] h-[62px] flex items-center justify-center">
                                <svg
                                  viewBox="0 0 64 64"
                                  className="w-full h-full -rotate-90"
                                >
                                  <circle
                                    cx="32"
                                    cy="32"
                                    r={radius}
                                    fill="none"
                                    stroke="#f0f2ef"
                                    strokeWidth="5"
                                  />
                                  {hasScore && (
                                    <circle
                                      cx="32"
                                      cy="32"
                                      r={radius}
                                      fill="none"
                                      stroke="#b5e635"
                                      strokeWidth="5"
                                      strokeLinecap="round"
                                      strokeDasharray={circumference}
                                      strokeDashoffset={offset}
                                    />
                                  )}
                                </svg>
                                <span className="absolute inset-0 flex items-center justify-center text-[15px] font-bold text-[#202320] tabular-nums">
                                  {hasScore ? numericVal : '—'}
                                </span>
                              </div>
                              <span className="text-[12px] text-[#8c948a] mt-1.5 font-medium">
                                {ring.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] text-[#6d746b] leading-[1.55] break-keep flex-1">
                          {isPendingVisionOnly ? '네 가지 사진 구도 지표를 계산하고 있어요.' : photoArtScore.feedbackTip}
                        </p>
                        {!isLoadingPhotoArt && (
                          <button
                            type="button"
                            onClick={() => setPhotoArtRetryTick((n) => n + 1)}
                            className="shrink-0 h-8 px-2.5 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[11px] font-semibold text-[#202320] flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>다시 분석</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4. 관찰 노트 Card */}
                    <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[15px] font-bold text-[#202320]">
                          관찰 노트
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setEditInitialTab('location');
                            setIsEditModalOpen(true);
                          }}
                          className="min-h-[34px] px-3 py-1 rounded-full bg-[#f4f5f4] hover:bg-[#e9ece8] text-[12px] font-semibold text-[#202320] transition-colors cursor-pointer"
                          title="관찰 정보 및 메모 수정"
                        >
                          {userCustomMemo ? '수정' : '정보 수정'}
                        </button>
                      </div>

                      <div className="mt-3.5">
                        <h4 className="text-[13px] font-bold text-[#202320]">
                          관찰 포인트
                        </h4>
                        <p className="text-[13px] text-[#6d746b] leading-[1.6] mt-1 break-keep">
                          {obsPointText}
                        </p>
                      </div>

                      <div className="border-t border-[#f0f2ef] my-3.5" />

                      <div>
                        <h4 className="text-[13px] font-bold text-[#202320]">
                          촬영 팁
                        </h4>
                        <p className="text-[13px] text-[#6d746b] leading-[1.6] mt-1 break-keep">
                          {shootingTipText}
                        </p>
                      </div>

                      {userCustomMemo && (
                        <>
                          <div className="border-t border-[#f0f2ef] my-3.5" />
                          <div>
                            <h4 className="text-[13px] font-bold text-[#202320]">
                              내 메모
                            </h4>
                            <p className="text-[13px] text-[#6d746b] leading-[1.6] mt-1 break-keep">
                              {userCustomMemo}
                            </p>
                          </div>
                        </>
                      )}
                    </div>

                    {!hasAiDataConsent(userStats) && (
                      <div className="bg-white rounded-2xl border border-[#e6e9e5] p-3.5 flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[#535952] font-medium leading-snug">
                          사진 구도 정밀 평가와 AI 한줄평을 받아볼 수 있어요
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsAiConsentModalOpen(true)}
                          className="px-3 py-2 rounded-xl bg-black text-white text-[12px] font-bold shrink-0 cursor-pointer"
                        >
                          AI 분석 보기
                        </button>
                      </div>
                    )}

                    <p className="text-center text-[11px] text-[#8c948a] pt-1">
                      {isPhotoArtAi
                        ? '한줄평과 AI 점수는 AI Vision이 분석한 구도·생태 참고 정보예요'
                        : '사진 구도 참고 평가가 표시되고 있어요 · AI 분석은 참고용이에요'}
                    </p>
                  </div>
                );
              })()
            ) : (
              /* ========================================================
                  [생태 백과 모드] 태그버튼, 관찰팁, 정보상세 아코디언
                  ======================================================== */
              <div className="space-y-5 pt-1">
                {/* 4 Clean Upper Fixed Category Slots & Detailed Sections */}
                {(() => {
                  // Real data tags from ecoDetail or species taxonomy
                  const tagsList = specimen.traitChips || ecoDetail?.tags || [];

                  // --- 상단 카테고리 (4개 슬롯 생물군별 정밀 규격 매핑) ---
                  // 1. 계통 분류 (Taxonomy)
                  const slot1Label = '분류';
                  const orderStr = (ecoDetail?.order || specimen.order || '').split('(')[0].trim();
                  const familyStr = (ecoDetail?.family || specimen.family || '').split('(')[0].trim();
                  const slot1Val = familyStr || orderStr || toFriendlyCategoryName(specimen.categoryLabel || ecoDetail?.categoryLabel, specimen.category);

                  const fullText = (ecoDetail?.dietAndBehavior || '') + ' ' + 
                    (ecoDetail?.keyIdentification || '') + ' ' + 
                    (ecoDetail?.status || '') + ' ' + 
                    (ecoDetail?.categoryFocus || '') + ' ' + 
                    (specimen.description || '') + ' ' + 
                    (specimen.wikiSummary || '') + ' ' + 
                    (tagsList.join(' '));

                  // 2. 생장 및 식성 (Growth / Diet & Nutrition)
                  const slot2Label = isPlant ? '생장' : isFungi ? '영양' : isArachnid ? '포식' : '식성';
                  let slot2Val = '잡식성';

                  if (isBird) {
                    if (fullText.includes('연어') || fullText.includes('어식') || fullText.includes('물고기') || fullText.includes('잠수')) slot2Val = '어식/포식';
                    else if (fullText.includes('맹금') || fullText.includes('육식') || fullText.includes('사냥')) slot2Val = '육식/맹금';
                    else if (fullText.includes('벌새') || fullText.includes('꽃꿀') || fullText.includes('흡밀')) slot2Val = '흡밀/꽃꿀';
                    else if (fullText.includes('종자') || fullText.includes('곡식') || fullText.includes('씨앗') || fullText.includes('초식')) slot2Val = '초식/종자';
                    else if (fullText.includes('곤충') || fullText.includes('벌레')) slot2Val = '곤충/잡식';
                    else slot2Val = '잡식성';
                  } else if (isPlant) {
                    if (fullText.includes('식충') || fullText.includes('파리지옥')) slot2Val = '식충/독립영양';
                    else if (fullText.includes('기생') || fullText.includes('라플레시아')) slot2Val = '전기생성';
                    else if (fullText.includes('한해살이') || fullText.includes('1년생')) slot2Val = '한해살이';
                    else if (fullText.includes('두해살이') || fullText.includes('2년생')) slot2Val = '두해살이';
                    else if (fullText.includes('상록') || fullText.includes('목본') || fullText.includes('나무') || fullText.includes('교목') || fullText.includes('관목')) slot2Val = '목본(나무)';
                    else slot2Val = '여러해살이';
                  } else if (isFungi) {
                    if (fullText.includes('균근') || fullText.includes('공생')) slot2Val = '공생균';
                    else if (fullText.includes('목재') || fullText.includes('고목') || fullText.includes('썩은')) slot2Val = '목재부후균';
                    else slot2Val = '부생균';
                  } else if (isInsect) {
                    if (fullText.includes('흡밀') || fullText.includes('꿀') || fullText.includes('수액')) slot2Val = '흡밀/수액';
                    else if (fullText.includes('식엽') || fullText.includes('잎') || fullText.includes('풀')) slot2Val = '초식/식엽';
                    else if (fullText.includes('육식') || fullText.includes('포식') || fullText.includes('사냥') || fullText.includes('곤충')) slot2Val = '육식/포식';
                    else slot2Val = '초식/잡식';
                  } else if (isArachnid) {
                    slot2Val = '육식/포식';
                  } else if (isCrustacean) {
                    if (fullText.includes('포식') || fullText.includes('어류')) slot2Val = '육식/포식';
                    else slot2Val = '잡식/유기물';
                  } else if (isMollusk) {
                    if (fullText.includes('육식') || fullText.includes('포식')) slot2Val = '육식성';
                    else slot2Val = '초식/조류식';
                  } else if (isFish) {
                    if (fullText.includes('저서') || fullText.includes('모래') || fullText.includes('바닥')) slot2Val = '저서/잡식';
                    else if (fullText.includes('육식') || fullText.includes('어식') || fullText.includes('포식')) slot2Val = '육식성';
                    else if (fullText.includes('초식') || fullText.includes('이끼') || fullText.includes('부착조류')) slot2Val = '초식성';
                    else slot2Val = '잡식성';
                  } else if (isMammal) {
                    if (fullText.includes('육식') || fullText.includes('포식') || fullText.includes('사냥')) slot2Val = '육식성';
                    else if (fullText.includes('초식') || fullText.includes('풀') || fullText.includes('나뭇잎')) slot2Val = '초식성';
                    else slot2Val = '잡식성';
                  } else if (isAmphibian || isReptile) {
                    if (isAmphibian) slot2Val = '곤충/소동물';
                    else slot2Val = '육식/포식';
                  } else {
                    if (fullText.includes('육식') || fullText.includes('포식')) slot2Val = '육식성';
                    else if (fullText.includes('초식') || fullText.includes('식물')) slot2Val = '초식성';
                    else slot2Val = '잡식성';
                  }

                  // 3. 표준 규격 (Size & Dimension) - 실측 데이터 유무 엄격 판별 (가짜 임의 데이터 금지)
                  const slot3Label = '규격';
                  let rawSize = ecoDetail?.size ? ecoDetail.size.split(',')[0].split('(')[0].trim() : (specimen.size || '');
                  rawSize = rawSize.replace(/^(성체|성충|전장|체장|수고|초장|약|최대)\s*/g, '').trim();
                  const hasSlot3 = Boolean(rawSize && rawSize !== '표준 규격' && rawSize !== '규격 표준 참조' && rawSize !== '정보 없음' && rawSize.trim().length > 0);
                  let slot3Val = rawSize;
                  if (hasSlot3 && /^\d+(\.\d+)?(~|-)\d+(\.\d+)?$/.test(slot3Val)) {
                    slot3Val += 'cm';
                  }
                  const hasSlot2 = Boolean(slot2Val && slot2Val !== '정보 없음' && slot2Val.trim().length > 0);

                  // 4. 글로벌 생물지리학적 구역 및 카테고리별 핵심 생태 지위 (Global Niche & Conservation / Safety Profile)
                  const globalProfile = getGlobalEcoStatusProfile({
                    koreanName: specimen.koreanName,
                    scientificName: specimen.scientificName || '',
                    category: specimen.category,
                    family: ecoDetail?.family || specimen.family,
                    order: ecoDetail?.order || specimen.order,
                    statusText: ecoDetail?.status || '',
                    dietText: ecoDetail?.dietAndBehavior || '',
                    habitatText: ecoDetail?.habitat || specimen.habitatType || '',
                    keyIdentification: ecoDetail?.keyIdentification || specimen.description || '',
                  });

                  const slot4Label = globalProfile.slot4Label;
                  const slot4Val = globalProfile.slot4Val;
                  // Force slot4Theme to 'normal' for all fungi regardless of IUCN category
                  const slot4Theme = isFungi ? 'normal' : globalProfile.slot4Theme;

                  // --- API/도감 데이터 기반 직관적인 핵심 요약 배지 (천적, 먹이, 서식, 시기) ---
                  const fullEcoText = [
                    ecoDetail?.dietAndBehavior || '',
                    ecoDetail?.habitat || '',
                    ecoDetail?.specialNotes || '',
                    ecoDetail?.keyIdentification || '',
                    specimen.description || '',
                    specimen.wikiSummary || '',
                    (specimen.traitChips || []).join(' '),
                  ].join(' ');

                  // 먹이 요약
                  let foodBadge = '';
                  if (isPlant) {
                    if (fullEcoText.includes('식충') || fullEcoText.includes('파리지옥')) {
                      foodBadge = '먹이: 소형 곤충 & 광합성';
                    } else if (fullEcoText.includes('기생') || fullEcoText.includes('라플레시아')) {
                      foodBadge = '영양: 숙주 덩굴식물 양분';
                    } else {
                      foodBadge = '양분: 햇빛(광합성), 수분·무기염류';
                    }
                  } else if (isFungi) {
                    foodBadge = '영양: 고목·낙엽 부식 유기물';
                  } else {
                    const foodItems: string[] = [];
                    if (/나무\s*열매|열매|과실|버찌|감|사과/i.test(fullEcoText)) foodItems.push('나무 열매');
                    if (/씨앗|곡물|볍씨|종자|곡식/i.test(fullEcoText)) foodItems.push('씨앗·곡물');
                    if (/곤충|벌레|메뚜기|파리|모기|애벌레|유충|딱정벌레/i.test(fullEcoText)) foodItems.push('곤충·유충');
                    if (/물고기|어류|연어|송어|치어|피라미/i.test(fullEcoText)) foodItems.push('어류');
                    if (/꽃꿀|꿀|화분|흡밀/i.test(fullEcoText)) foodItems.push('꽃꿀·화분');
                    if (/수초|수생\s*식물|말|개구리밥/i.test(fullEcoText)) foodItems.push('수초·수생식물');
                    if (/다슬기|우렁이|조개|패각/i.test(fullEcoText)) foodItems.push('다슬기·패류');
                    if (/소형\s*포유류|쥐|설치류|토끼/i.test(fullEcoText)) foodItems.push('소형 포유류');
                    if (/풀|나뭇잎|초본|새순/i.test(fullEcoText)) foodItems.push('풀·새순');
                    if (/동물\s*사체|부패/i.test(fullEcoText)) foodItems.push('동물 사체');

                    if (foodItems.length > 0) {
                      foodBadge = `먹이: ${foodItems.slice(0, 2).join(', ')}`;
                    } else if (ecoDetail?.diet) {
                      foodBadge = `먹이: ${ecoDetail.diet.replace(/성$/, '')}`;
                    } else {
                      foodBadge = isLoadingEcologyDetail ? '먹이: 분석 중' : `먹이: ${slot2Val}`;
                    }
                  }

                  // 시기 요약
                  let seasonBadge = '';
                  if (isDomesticatedOrCultivated) {
                    seasonBadge = '시기: 연중 (반려·사육)';
                  } else if (ecoDetail?.seasonality) {
                    const s = ecoDetail.seasonality.split('(')[0].trim();
                    seasonBadge = `시기: ${s}`;
                  } else if (specimen.seasonalTip) {
                    seasonBadge = `시기: ${specimen.seasonalTip.slice(0, 12)}`;
                  } else if (observationSeasonStats.hasRealHistogram && observationSeasonStats.peakMonthNum > 0) {
                    seasonBadge = `시기: ${observationSeasonStats.peakMonthNum}월 관찰 다수`;
                  } else {
                    seasonBadge = isLoadingEcologyDetail ? '시기: 확인 중' : '시기: 관찰 통계 확인 필요';
                  }

                  // 천적 요약 (실제 생태 문구에 언급된 경우에만 구체화, 그 외에는 일반화 유지)
                  let predatorBadge = '';
                  const predatorMatch = fullEcoText.match(/천적(?:은|이|으로)?\s*([가-힣\s,·]+?)(?:에게|이|가|등|을|를|의|에|\.|$)/);
                  if (predatorMatch && predatorMatch[1].trim().length > 1 && predatorMatch[1].trim().length < 20) {
                    predatorBadge = `천적: ${predatorMatch[1].trim()}`;
                  } else if (isPlant) {
                    predatorBadge = '영향 요인: 초식 곤충·동물, 병해충';
                  } else if (isFungi) {
                    predatorBadge = '영향 요인: 균식성 생물, 건조 기후';
                  } else {
                    predatorBadge = '천적: 상위 포식자 및 환경 요인';
                  }

                  // 서식지 요약
                  let habitatBadge = '';
                  if (ecoDetail?.habitat) {
                    const h = ecoDetail.habitat.split(/[,·]/).slice(0, 2).map(s => s.trim()).join(', ');
                    habitatBadge = `서식: ${h}`;
                  } else if (specimen.habitatType) {
                    habitatBadge = `서식: ${specimen.habitatType}`;
                  } else {
                    habitatBadge = isLoadingEcologyDetail ? '서식: 확인 중' : '서식: 자연 서식처';
                  }

                  // 생태 지위 요약 (중복 '보전' 단어 제거, 지위/관리로 정돈)
                  let statusBadge = '';
                  if (globalProfile.isEndemic) {
                    statusBadge = '지위: 한반도 고유종';
                  } else if (globalProfile.isInvasiveGlobal) {
                    statusBadge = '관리: 생태계 교란생물';
                  } else if (globalProfile.iucnCategory && ['CR', 'EN', 'VU', 'NT'].includes(globalProfile.iucnCategory)) {
                    statusBadge = `지위: 멸종위기 (${globalProfile.iucnCategory})`;
                  } else {
                    statusBadge = '지위: 자생 생물';
                  }

                  const cleanSlot4Val = (slot4Val || '').replace(/\s*·\s*(LC|NT|VU|EN|CR|EW|EX|DD|NE)$/i, '').trim() || slot4Val;
                  
                  // Fungi(균류/버섯)는 3대 묶음([분류], [영양], [규격])으로 온전히 도메인을 감싸며,
                  // 실질적 멸종위기 보전 등급(CR/EN/VU 등) 데이터가 있는 경우에만 4번째 슬롯을 활성화
                  const hasSlot4 = Boolean(
                    globalProfile.hasSlot4 &&
                    (!isFungi || (globalProfile.iucnCategory && ['CR', 'EN', 'VU'].includes(globalProfile.iucnCategory)))
                  );

                  // 활성화 가능한 유효 슬롯 목록 (데이터 없으면 UI에서 깔끔하게 제외)
                  const availableEcoSlots = [
                    { id: 'slot1' as const, label: slot1Label, val: slot1Val, icon: Dna, color: 'text-emerald-500' },
                    ...(hasSlot2 ? [{ 
                      id: 'slot2' as const, 
                      label: slot2Label, 
                      val: slot2Val, 
                      icon: isPlant ? Leaf : isFungi ? Sparkles : (isArachnid || slot2Label === '포식') ? Target : Utensils, 
                      color: isPlant ? 'text-emerald-500' : isFungi ? 'text-amber-500' : (isArachnid || slot2Label === '포식') ? 'text-rose-500' : 'text-amber-500' 
                    }] : []),
                    ...(hasSlot3 ? [{ id: 'slot3' as const, label: slot3Label, val: slot3Val, icon: Ruler, color: 'text-sky-500' }] : []),
                    ...(hasSlot4 ? [{ id: 'slot4' as const, label: '생태특화', val: cleanSlot4Val, icon: Shield, color: 'text-indigo-500' }] : []),
                  ];

                  const ecoGridColsClass = 
                    availableEcoSlots.length === 4 ? 'grid-cols-4' :
                    availableEcoSlots.length === 3 ? 'grid-cols-3' :
                    availableEcoSlots.length === 2 ? 'grid-cols-2' : 'grid-cols-1';

                  // Data availability checks
                  const appearanceText = isMeaningfulContent(ecoDetail?.keyIdentification)
                    ? ecoDetail!.keyIdentification!
                    : isMeaningfulContent(specimen?.description)
                    ? specimen!.description!
                    : '';

                  const habitatText = isMeaningfulContent(ecoDetail?.habitat)
                    ? ecoDetail!.habitat!
                    : isMeaningfulContent(specimen?.habitatType)
                    ? specimen!.habitatType!
                    : '';

                  const ecologyText = isMeaningfulContent(ecoDetail?.dietAndBehavior)
                    ? ecoDetail!.dietAndBehavior!
                    : isMeaningfulContent(ecoDetail?.callOrSound)
                    ? ecoDetail!.callOrSound!
                    : '';

                  const etymologyText = isMeaningfulContent(ecoDetail?.etymology) ? ecoDetail!.etymology! : '';
                  
                  // Replace ecoDetail.specialNotes with a fixed disclaimer for fungi
                  const FUNGI_SAFETY_DISCLAIMER = '야생 버섯의 식독 여부는 절대 임의로 판단하거나 섭취하지 마시고, 반드시 국립산림과학원 등 공인 전문 기관 및 균류 전문가에게 확인하세요.';
                  const effectiveSpecialNotes = isFungi ? FUNGI_SAFETY_DISCLAIMER : (isMeaningfulContent(ecoDetail?.specialNotes) ? ecoDetail!.specialNotes! : '');
                  const specialText = effectiveSpecialNotes || (isFungi ? '' : (isMeaningfulContent(ecoDetail?.status) ? ecoDetail!.status! : '')) || (isFungi ? '' : (isMeaningfulContent(ecoDetail?.lynxBirdLifeNote) ? ecoDetail!.lynxBirdLifeNote! : '')) || (isFungi ? FUNGI_SAFETY_DISCLAIMER : '');

                  // Authentic raw tags directly from API response (excluding fungi toxicity keywords)
                  const rawApiTags = Array.from(new Set([
                    ...(ecoDetail?.tags || []),
                    ...(ecoDetail?.status ? [ecoDetail.status.split('•')[0].trim()] : []),
                    ...(ecoDetail?.order ? [ecoDetail.order.split('(')[0].trim()] : []),
                  ])).filter(tag => tag && tag.length >= 2 && (!isFungi || !/독|독성|식독|독우산|맹독/.test(tag)));

                  // Banned generic stopwords that should NEVER appear as standalone keyword tags
                  const GENERIC_STOPWORDS = new Set([
                    '유래', '어원', '기원', '이름', '명칭', '특징', '설명', '서식', '생태', '환경',
                    '관찰', '경우', '위해', '때문', '모습', '대한', '통해', '등의', '가장', '매우',
                    '정보', '상세', '보전', '상태', '동정', '포인트', '주요', '기타', '발견', '기록',
                    '국내', '전국', '분포', '주로', '하며', '있는', '없는', '따라', '가지', '나타',
                    '하나', '가지', '사이', '이루', '위치', '크기', '길이', '무게', '높이', '비해'
                  ]);

                  // Strictly text-grounded keyword extractor that extracts authentic tags ONLY from the actual section text
                  const extractKeyBadges = (
                    text: string,
                    category: 'appearance' | 'habitat' | 'ecology' | 'etymology' | 'funFact' | 'breeding' | 'fieldTip'
                  ): string[] => {
                    const result: string[] = [];

                    if (!text || text.trim().length === 0) return result;

                    // 1. Quoted terms directly mentioned in the text (e.g. '쉬리', '금린어', '각시붕어', "에메랄드")
                    const quotedMatches = text.match(/['"「『]([가-힣a-zA-Z0-9\s]{2,10})['"」』]/g);
                    if (quotedMatches) {
                      quotedMatches.forEach(qm => {
                        const clean = qm.replace(/['"「『」』]/g, '').trim();
                        if (clean.length >= 2 && clean.length <= 8 && !GENERIC_STOPWORDS.has(clean) && !result.includes(clean)) {
                          result.push(clean);
                        }
                      });
                    }

                    // 2. Include authentic tags from API ONLY IF they actually appear in this specific section's text
                    rawApiTags.forEach(tag => {
                      if (tag && tag.length >= 2 && !GENERIC_STOPWORDS.has(tag) && text.includes(tag) && !result.includes(tag)) {
                        result.push(tag);
                      }
                    });

                    // 3. Domain-specific dictionary matching against the ACTUAL content of the text
                    const domainDictionary: Record<string, string[]> = {
                      appearance: [
                        '검은눈선', '눈줄무늬', '에메랄드빛', '황금색', '체색변화', '호랑무늬', '줄무늬', '반점',
                        '원뿔형부리', '갈고리부리', '물갈퀴', '혼인색', '깃털', '비늘', '흡반', '안점',
                        '지느러미', '아가미', '턱수염', '외골격', '포자', '균모', '자루', '배판', '등갑',
                        '백색', '주황색', '노란색', '녹색', '검은색', '갈색', '회색', '청록색', '체색',
                        '대형', '중형', '소형', '긴꼬리', '깃', '날개', '부리', '잎맥', '꽃잎', '가시'
                      ],
                      habitat: [
                        '열대우림', '온대림', '침엽수림', '활엽수림', '혼합림', '산림', '원시림', '수림',
                        '1급수계곡', '계곡', '하천', '여울', '소(沼)', '하구', '습지', '내륙습지', '연안습지',
                        '갯벌', '해안', '해양', '연안', '산호초', '호수', '저수지', '논', '밭', '경작지',
                        '초원', '사막', '동굴', '암벽', '고산지대', '곶자왈', '갈대밭', '간석지',
                        '도심', '공원', '주택가', '정원', '가로수', '수변', '자갈밭', '모래밭', '낙엽층'
                      ],
                      ecology: [
                        '수서곤충', '곤충식', '어식성', '초식성', '잡식성', '육식성', '흡밀성', '플랑크톤',
                        '씨앗식', '열매식', '패류식', '시체청소', '야행성', '주행성', '박명성',
                        '군집생활', '단독생활', '영역표시', '동면', '월동', '경계음', '구애행동', '텃새',
                        '철새', '여름철새', '겨울철새', '나그네새', '공생', '변온동물', '정온동물', '탁란',
                        '저장행동', '수분매개', '포식자', '먹이사슬', '분해자', '기생', '잠복사냥'
                      ],
                      etymology: [
                        '순우리말', '한자어', '라틴어', '자산어보', '향약집성방', '조선시대', '삼국유사',
                        '한국고유종', '특산종', '한국특산', '지명유래', '인명명명', '모리교수', '린네',
                        '형태유래', '울음소리유래', '체색유래', '생태습성유래', '설화유래', '방언'
                      ],
                      funFact: isFungi
                        ? ['생태계분해자', '공생균', '안전수칙', '전문가확인']
                        : [
                          '천연기념물', '멸종위기야생생물', '멸종위기I급', '멸종위기II급', '국가적색목록',
                          '기후변화지표종', '생태계교란생물', '해양보호생물', '국외반출승인대상', '보호야생생물',
                          '취약(VU)', '위기(EN)', '위급(CR)', '준위협(NT)', '관심대상(LC)', '고유종', '희귀종'
                        ],
                      breeding: ['난생', '태생', '산란기', '포란', '둥지육추', '완전변태', '불완전변태', '유충', '포자번식', '종자번식', '수분활동'],
                      fieldTip: ['동정키', '실루엣', '빛반사제거', '접사관찰', '울음소리식별', '발자국흔적', '서식지식별']
                    };

                    const dict = domainDictionary[category] || [];
                    dict.forEach(kw => {
                      if (text.includes(kw) && !GENERIC_STOPWORDS.has(kw) && !result.includes(kw)) {
                        result.push(kw);
                      }
                    });

                    // 4. Extract Latin names or scientific terms mentioned in etymology / appearance (e.g. Coreoleuciscus, splendidus, uyekii)
                    if (category === 'etymology' || category === 'appearance') {
                      const latinWords = text.match(/[A-Z][a-z]{3,15}|[a-z]{4,15}/g);
                      if (latinWords) {
                        latinWords.forEach(lw => {
                          if (lw.length >= 4 && !['from', 'with', 'that', 'this', 'have', 'been', 'which'].includes(lw.toLowerCase()) && !result.includes(lw) && result.length < 5) {
                            result.push(lw);
                          }
                        });
                      }
                    }

                    // 5. If etymology category still has no specific badges, look for root words ending in '어', '말', '명' in text
                    if (category === 'etymology' && result.length === 0) {
                      const wordMatches = text.match(/[가-힣]{2,6}(?=에서|라는|으로|의|을|를)/g);
                      if (wordMatches) {
                        wordMatches.forEach(wm => {
                          if (!GENERIC_STOPWORDS.has(wm) && wm.length >= 2 && wm.length <= 6 && !result.includes(wm)) {
                            result.push(wm);
                          }
                        });
                      }
                    }

                    // 6. Natural Korean noun morpheme extractor for unlisted specific terms
                    if (result.length < 3) {
                      const words = text
                        .replace(/[^\w\s가-힣]/g, ' ')
                        .split(/\s+/)
                        .map(w => w.trim())
                        .filter(w => {
                          if (w.length < 2 || w.length > 7) return false;
                          if (GENERIC_STOPWORDS.has(w)) return false;
                          if (/다$|며$|고$|는$|을$|를$|에$|의$|로$|서$|한$|된$|하여$|으로$/.test(w)) return false;
                          return /^[가-힣]+$/.test(w);
                        });

                      words.forEach(w => {
                        if (result.length < 4 && !result.includes(w) && !GENERIC_STOPWORDS.has(w)) {
                          result.push(w);
                        }
                      });
                    }

                    // Strict deduplication & filter out any accidentally included generic stopwords
                    return Array.from(new Set(result))
                      .filter(tag => !GENERIC_STOPWORDS.has(tag) && tag.length >= 2)
                      .slice(0, 4);
                  };

                  const appearanceBadges = extractKeyBadges(appearanceText, 'appearance');
                  const habitatBadges = extractKeyBadges(habitatText, 'habitat');
                  const ecologyBadges = extractKeyBadges(ecologyText, 'ecology');
                  const etymologyBadges = extractKeyBadges(etymologyText, 'etymology');
                  const funFactBadges = extractKeyBadges(specialText, 'funFact');
                  
                  const rawBreedingBadges = extractKeyBadges(ecoDetail?.lynxBirdLifeNote || '', 'breeding');
                  const breedingBadges = rawBreedingBadges.length > 0
                    ? rawBreedingBadges
                    : [friendlyCatLabel, '생활사'];

                  const finalSlot3Val = hasSlot3 ? slot3Val : speciesSizeText;
                  const finalSlot4Val = cleanSlot4Val || '야생 생물';

                  // Real API 5-step taxonomic hierarchy (계 - 문 - 강 - 목 - 과)
                  const taxonomySteps = buildTaxonomySteps({
                    inatAncestors,
                    gbifData,
                    specimenTaxonomyPath: specimen.taxonomyPath,
                    specimenOrder: specimen.order,
                    specimenFamily: specimen.family,
                    ecoOrder: ecoDetail?.order,
                    ecoFamily: ecoDetail?.family,
                    category: specimen.category,
                  });

                  const cleanInatWiki = (inatData?.wikipedia_summary || '')
                    .replace(/<[^>]+>/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();

                  const isKoUi = (userStats?.language || 'ko') === 'ko';
                  const hasKoreanChars = (text: string) => /[가-힣]/.test(text);
                  const safeClientInatWiki =
                    isMeaningfulContent(cleanInatWiki) && (!isKoUi || hasKoreanChars(cleanInatWiki))
                      ? cleanInatWiki
                      : '';
                  const safeSpecimenWiki =
                    isMeaningfulContent(specimen.wikiSummary) && (!isKoUi || hasKoreanChars(specimen.wikiSummary!))
                      ? specimen.wikiSummary!
                      : '';
                  const safeLiveWiki =
                    isMeaningfulContent(liveWikiSummary) && (!isKoUi || hasKoreanChars(liveWikiSummary))
                      ? liveWikiSummary
                      : '';

                  const hasVerifiedTaxonRegistry = Boolean(gbifData?.usageKey || inatData?.id);
                  const realTaxonomyNarrative =
                    (isMeaningfulContent((ecoDetail as any)?.wikiSummary) ? (ecoDetail as any).wikiSummary : '') ||
                    (isMeaningfulContent(ecoDetail?.keyIdentification)
                      ? `${ecoDetail!.keyIdentification}${gbifData?.usageKey ? ` (GBIF Taxon #${gbifData.usageKey})` : ''}`
                      : '') ||
                    safeSpecimenWiki ||
                    safeLiveWiki ||
                    safeClientInatWiki ||
                    (hasVerifiedTaxonRegistry
                      ? `${gbifData?.usageKey ? `GBIF Backbone(#${gbifData.usageKey})` : 'iNaturalist'} 분류 체계에 등재된 ${taxonomySteps[1].value} · ${taxonomySteps[3].value} · ${taxonomySteps[4].value} 계통의 생물종(${specimen.scientificName || specimen.koreanName})입니다.`
                      : isLoadingInat || isLoadingEcologyDetail
                      ? 'GBIF · iNaturalist · 백과 분류 정보를 조회하고 있어요.'
                      : `학명 ${specimen.scientificName || specimen.koreanName}의 상위 분류 체계(${taxonomySteps[1].value} · ${taxonomySteps[3].value} · ${taxonomySteps[4].value}) 기준 정보입니다.`);

                  const realGrowthNarrative =
                    (isMeaningfulContent(ecoDetail?.dietAndBehavior) ? ecoDetail!.dietAndBehavior! : '') ||
                    (isMeaningfulContent((ecoDetail as any)?.wikiSummary) ? (ecoDetail as any).wikiSummary : '') ||
                    safeSpecimenWiki ||
                    safeLiveWiki ||
                    realTaxonomyNarrative;

                  const fourSlots = [
                    {
                      id: 'slot1' as const,
                      label: '분류',
                      icon: Dna,
                      activeColorClass: 'text-[#6366f1]',
                      taxonomySteps,
                      items: [] as { label: string; value: string; isItalic?: boolean }[],
                      detailNarrative: realTaxonomyNarrative,
                    },
                    {
                      id: 'slot2' as const,
                      label: slot2Label,
                      icon: isPlant ? Leaf : isFungi ? Sparkles : isArachnid || slot2Label === '포식' ? Target : Utensils,
                      activeColorClass: 'text-[#43b556]',
                      taxonomySteps: null,
                      items: [
                        {
                          label: isPlant ? '양분' : isFungi ? '영양' : '먹이',
                          value: foodBadge.replace(/^(먹이|양분|영양):\s*/, ''),
                        },
                        {
                          label: isPlant ? '생육' : isFungi ? '유형' : isArachnid ? '포식' : '식성',
                          value: slot2Val,
                        },
                        {
                          label: '시기',
                          value: seasonBadge.replace(/^시기:\s*/, ''),
                        },
                      ],
                      detailNarrative: realGrowthNarrative,
                    },
                    {
                      id: 'slot3' as const,
                      label: '규격',
                      icon: Triangle,
                      activeColorClass: 'text-[#8c948a]',
                      taxonomySteps: null,
                      items: [
                        { label: '크기', value: finalSlot3Val },
                        {
                          label: '기준',
                          value: isBird
                            ? '부리 끝 ~ 꼬리 끝 전장'
                            : isPlant
                            ? '지상부 수고 · 초장'
                            : isFungi
                            ? '갓 지름 · 자루 길이'
                            : isFish
                            ? '주둥이 ~ 꼬리 전장'
                            : '성체 표준 계측치',
                        },
                      ],
                      detailNarrative:
                        (isMeaningfulContent(ecoDetail?.keyIdentification) ? ecoDetail!.keyIdentification! : '') ||
                        (hasSlot3
                          ? `${specimen.koreanName}의 알려진 규격은 약 ${finalSlot3Val}입니다.`
                          : isLoadingEcologyDetail
                          ? '생태 및 형태 규격 정보를 불러오고 있어요.'
                          : `${specimen.koreanName}의 상세 계측 규격 데이터가 아직 등록되지 않았습니다.`),
                    },
                    {
                      id: 'slot4' as const,
                      label: '생태 특화',
                      icon: Shield,
                      activeColorClass: 'text-[#64748b]',
                      taxonomySteps: null,
                      items: [
                        { label: '생태', value: finalSlot4Val },
                        { label: isPlant || isFungi ? '영향' : '천적', value: predatorBadge.replace(/^(천적|영향 요인):\s*/, '') },
                        { label: '서식', value: habitatBadge.replace(/^서식:\s*/, '') },
                      ],
                      detailNarrative:
                        globalProfile.slot4DetailedNarrative ||
                        (isMeaningfulContent(ecoDetail?.habitat) ? ecoDetail!.habitat! : '') ||
                        (isLoadingEcologyDetail
                          ? '서식지 및 생태 지위 정보를 불러오고 있어요.'
                          : `${specimen.koreanName}의 상세 생태 지위 정보는 추가 관찰 데이터가 쌓이면 보강됩니다.`),
                    },
                  ];

                  const activeSlotIndex = Math.max(
                    0,
                    fourSlots.findIndex((s) => s.id === activeEcoSlot)
                  );
                  const activeSlotObj = activeEcoSlot ? fourSlots[activeSlotIndex] : null;
                  const caretPercent = `${activeSlotIndex * 25 + 12.5}%`;

                  // Seasonality 12-month bar chart data (genuine iNaturalist data only)
                  const {
                    currentMonthNum,
                    monthCounts,
                    maxMonthCount,
                    peakMonthNum,
                    totalHistObs,
                    hasRealHistogram,
                    currentActivityLevel,
                  } = observationSeasonStats;
                  const curMonthStatusText =
                    currentActivityLevel === 'high'
                      ? `지금(${currentMonthNum}월)이 가장 많이 보이는 시기예요`
                      : currentActivityLevel === 'moderate'
                      ? `지금(${currentMonthNum}월)도 가끔 만날 수 있어요`
                      : `지금(${currentMonthNum}월)은 만나기 드문 시기예요`;
                  const rawLlmPeak = (liveEcologyDetail?.peakObservationText || '')
                    .replace(/이\s*제철이에요|이\s*제철입니다/g, '에 자주 목격돼요')
                    .replace(/제철/g, '자주 목격되는 시기')
                    .trim();
                  const peakSummaryPhrase = hasRealHistogram
                    ? (rawLlmPeak || `${peakMonthNum}월에 자주 목격돼요`)
                    : (ecoDetail?.seasonality || '');
                  const seasonHeadline = !isHistogramSettled
                    ? 'iNaturalist 실제 월별 관찰 데이터를 불러오고 있어요'
                    : hasRealHistogram
                    ? (liveSeasonHeadline || `${peakSummaryPhrase} · ${curMonthStatusText}`)
                    : (ecoDetail?.seasonality || '월별 관찰 데이터가 아직 충분하지 않아요');

                  // Conservative badges grounded in verified metadata (avoid inventing false habitat/life-cycle tags)
                  const appearancePills =
                    appearanceBadges.length > 0
                      ? appearanceBadges
                      : [friendlyCatLabel, ...(cleanFamilyLabel ? [cleanFamilyLabel] : [])];
                  const habitatPills =
                    habitatBadges.length > 0
                      ? habitatBadges
                      : ecoDetail?.habitat
                      ? [ecoDetail.habitat.split(/[,.·]/)[0].trim()]
                      : [habitatRangeText];
                  const ecologyPills =
                    ecologyBadges.length > 0
                      ? ecologyBadges
                      : [slot2Val, ...(ecoDetail?.seasonality ? [ecoDetail.seasonality.split('(')[0].trim()] : [])];
                  const epithetPart = (specimen.scientificName || '').split(' ')[1] || '';
                  const etymologyPills =
                    etymologyBadges.length > 0
                      ? etymologyBadges
                      : epithetPart
                      ? [`${epithetPart} (학명 종소명)`]
                      : ['학명 정보'];
                  const conservationPills =
                    funFactBadges.length > 0
                      ? funFactBadges
                      : detailGlobalProfile.isEndemic
                      ? ['한국 고유종']
                      : detailGlobalProfile.iucnCategory
                      ? [`IUCN ${detailGlobalProfile.iucnCategory}`]
                      : ['공식 보전등급 미확인'];
                  const breedingPills = breedingBadges;

                  const accordionItems = [
                    {
                      key: 'appearance' as const,
                      emoji: '🔍',
                      title: '외형 특징',
                      pills: appearancePills,
                      body:
                        appearanceText ||
                        (isLoadingEcologyDetail
                          ? '외형 특징 정보를 불러오고 있어요.'
                          : `${specimen.koreanName}의 상세 외형 설명이 아직 등록되지 않았습니다.`),
                    },
                    {
                      key: 'habitat' as const,
                      emoji: '🏞️',
                      title: '서식 환경',
                      pills: habitatPills,
                      body:
                        habitatText ||
                        (isLoadingEcologyDetail
                          ? '서식 환경 정보를 불러오고 있어요.'
                          : `${specimen.koreanName}의 상세 서식 환경 정보가 아직 등록되지 않았습니다.`),
                    },
                    {
                      key: 'ecology' as const,
                      emoji: '🥣',
                      title: '섭식 속성',
                      pills: ecologyPills,
                      body: ecologyText || dietText,
                    },
                    {
                      key: 'etymology' as const,
                      emoji: '🕵️',
                      title: '이름 유래',
                      pills: etymologyPills,
                      body:
                        etymologyText ||
                        (isLoadingEcologyDetail
                          ? '이름 유래 정보를 불러오고 있어요.'
                          : `학명 ${specimen.scientificName || specimen.koreanName}에 대한 상세 어원 자료가 아직 등록되지 않았습니다.`),
                    },
                    {
                      key: 'funFact' as const,
                      emoji: '📌',
                      title: '보전 상태',
                      pills: conservationPills,
                      body:
                        specialText ||
                        (isLoadingEcologyDetail
                          ? '보전 상태 정보를 불러오고 있어요.'
                          : `${specimen.koreanName}은(는) ${populationText} 상태입니다.`),
                    },
                    {
                      key: 'breeding' as const,
                      emoji: '🪹',
                      title: '번식 및 생활사',
                      pills: breedingPills,
                      body:
                        ecoDetail?.lynxBirdLifeNote ||
                        (isLoadingEcologyDetail
                          ? '번식 및 생활사 정보를 불러오고 있어요.'
                          : `${specimen.koreanName}의 상세 번식·생활사 자료가 아직 등록되지 않았습니다.`),
                    },
                  ];

                  return (
                    <div className="space-y-3 pt-4">
                      {isLoadingEcologyDetail && !staticEcoDetail && (
                        <div className="px-3.5 py-2.5 rounded-[14px] bg-[#f4fbdd] border border-[#d7ef8a] flex items-center gap-2 text-[12px] font-medium text-[#4c7c0f]">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>공식 출처(GBIF · iNaturalist · 위키백과)를 조회해 도감 정보를 채우고 있어요...</span>
                        </div>
                      )}
                      {/* 1. 4 Icon Category Slot Buttons (C-05 exact proportions) */}
                      <div className="grid grid-cols-4 gap-2">
                        {fourSlots.map((slot) => {
                          const isSelected = activeEcoSlot === slot.id;
                          const IconComp = slot.icon;
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() =>
                                setActiveEcoSlot(isSelected ? null : slot.id)
                              }
                              className="flex flex-col items-center justify-center gap-1.5 py-1 transition-all cursor-pointer"
                            >
                              <div
                                className={`w-14 h-14 rounded-[18px] flex items-center justify-center transition-all ${
                                  isSelected
                                    ? `bg-white border-[1.5px] border-[#d6dad4] shadow-[0_2px_8px_rgba(0,0,0,0.05)] ${slot.activeColorClass}`
                                    : 'bg-[#f4f5f4] border border-transparent text-[#8c948a] opacity-80 hover:opacity-100'
                                }`}
                              >
                                <IconComp
                                  className={`w-5 h-5 ${
                                    slot.id === 'slot2' && !isSelected
                                      ? 'text-[#9bd452]'
                                      : slot.id === 'slot3' || slot.id === 'slot4'
                                      ? 'fill-current opacity-55'
                                      : ''
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-[12px] tracking-tight truncate max-w-full px-1 ${
                                  isSelected
                                    ? 'font-bold text-[#202320]'
                                    : 'font-medium text-[#6d746b]'
                                }`}
                              >
                                {slot.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* 1b. Expanded Caret Detail Box (C-05 & C-05b wrapping taxonomy chips + narrative) */}
                      <AnimatePresence mode="wait">
                        {activeSlotObj && (
                          <motion.div
                            key={activeSlotObj.id}
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.16 }}
                            className="relative bg-[#f2f3f1] rounded-[22px] p-4"
                          >
                            {/* Upward Caret pointing to active slot */}
                            <div
                              className="absolute -top-1.5 w-3 h-3 bg-[#f2f3f1] rotate-45 -translate-x-1/2"
                              style={{ left: caretPercent }}
                            />
                            <div className="space-y-3.5 relative z-10">
                              {/* Slot 1: Wrapping Breadcrumb Chips (계 식물계 > 문 관속식물문 > ... > 과 국화과) */}
                              {activeSlotObj.taxonomySteps ? (
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                                  {activeSlotObj.taxonomySteps.map((step, idx, arr) => {
                                    const isLast = idx === arr.length - 1;
                                    return (
                                      <React.Fragment key={step.rankKey}>
                                        <span
                                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] text-[13px] leading-none whitespace-nowrap ${
                                            isLast
                                              ? 'bg-[#111311] text-white font-bold shadow-xs'
                                              : 'bg-white text-[#202320] font-bold shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                                          }`}
                                        >
                                          <span
                                            className={`font-medium ${
                                              isLast ? 'text-white/75' : 'text-[#8c948a]'
                                            }`}
                                          >
                                            {step.rankLabel}
                                          </span>
                                          <span>{step.value}</span>
                                        </span>
                                        {!isLast && (
                                          <ChevronRight className="w-3.5 h-3.5 text-[#8c948a] shrink-0" />
                                        )}
                                      </React.Fragment>
                                    );
                                  })}
                                </div>
                              ) : (
                                /* Slots 2, 3, 4: Clean key-value rows */
                                <div className="space-y-1.5">
                                  {activeSlotObj.items.map((row, rIdx) => (
                                    <div
                                      key={rIdx}
                                      className="grid grid-cols-[52px_1fr] items-baseline text-[13px]"
                                    >
                                      <span className="text-[#8c948a] font-medium">
                                        {row.label}
                                      </span>
                                      <span
                                        className={`text-[#202320] font-medium break-keep ${
                                          row.isItalic ? 'italic font-serif' : ''
                                        }`}
                                      >
                                        {row.value}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              <p className="text-[14px] text-[#2c302c] leading-[1.65] break-keep">
                                {activeSlotObj.detailNarrative}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Fungi Safety Disclaimer if Fungi */}
                      {isFungi && (
                        <div className="p-3.5 rounded-[18px] bg-[#fffbeb] border border-[#fde68a] text-[12px] text-[#78350f] leading-relaxed">
                          <strong className="block font-bold mb-0.5">
                            🍄 야생 버섯 안전 수칙
                          </strong>
                          야생 버섯은 외형만으로 식독 여부를 판단하기 어렵습니다. 절대 임의로 섭취하지 말고 전문 기관에 확인하세요.
                        </div>
                      )}

                      {/* 2. 출현 시즌 Card (wild species only; hidden for domesticated breeds/livestock/cultivars) */}
                      {!isDomesticatedOrCultivated && (
                      <div className="bg-white rounded-[22px] border border-[#eceeed] p-4 shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center justify-center w-5 h-5 text-[15px] leading-none" aria-hidden="true">
                              📅
                            </span>
                            <h3 className="text-[15px] font-bold text-[#202320]">
                              출현 시즌
                            </h3>
                          </div>
                          {hasRealHistogram && (
                            <span className="text-[11px] font-medium text-[#8c948a]">
                              iNaturalist {totalHistObs.toLocaleString()}건 기준
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] text-[#6d746b] mt-2 break-keep">
                          {seasonHeadline}
                        </p>

                        {!isHistogramSettled ? (
                          <div className="mt-4">
                            <div className="grid grid-cols-12 gap-1.5 items-end h-[72px] animate-pulse">
                              {Array.from({ length: 12 }).map((_, idx) => (
                                <div
                                  key={idx}
                                  className="w-full rounded-t-[5px] bg-[#eceeed]"
                                  style={{ height: `${18 + ((idx * 17) % 36)}px` }}
                                />
                              ))}
                            </div>
                            <p className="mt-2.5 text-[11px] text-[#8c948a]">
                              월별 실제 관찰 빈도를 확인하고 있어요...
                            </p>
                          </div>
                        ) : !hasRealHistogram ? (
                          <div className="mt-3 rounded-[14px] bg-[#f6f7f5] px-3.5 py-3 text-[12px] text-[#6d746b] leading-relaxed">
                            iNaturalist에 축적된 월별 관찰 통계가 부족해 그래프를 표시하지 않았어요.
                          </div>
                        ) : (
                          <>
                            {/* 12-Month Bar Chart */}
                            <div className="mt-4">
                              <div className="grid grid-cols-12 gap-1.5 items-end h-[72px]">
                                {monthCounts.map((count, idx) => {
                                  const ratio = count / maxMonthCount;
                                  const isPeak = ratio >= 0.65;
                                  const isModerate = !isPeak && ratio >= 0.18;
                                  const barHeightPx = Math.max(
                                    4,
                                    Math.round(ratio * 66)
                                  );
                                  const isSelected = chartTooltip?.idx === idx;
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      aria-label={`${idx + 1}월 관찰 빈도`}
                                      onClick={() =>
                                        setChartTooltip((prev) =>
                                          prev?.idx === idx ? null : { idx, count }
                                        )
                                      }
                                      className="h-full flex items-end justify-center cursor-pointer focus:outline-none relative"
                                    >
                                      {isSelected && (
                                        <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#202320] text-white text-[10px] font-semibold whitespace-nowrap z-20">
                                          {idx + 1}월 {count.toLocaleString()}건
                                        </span>
                                      )}
                                      <div
                                        className={`w-full rounded-t-[5px] transition-all ${
                                          isSelected
                                            ? 'bg-[#202320]'
                                            : isPeak
                                            ? 'bg-[#a7e026]'
                                            : isModerate
                                            ? 'bg-[#d7ef8a]'
                                            : 'bg-[#eaede9]'
                                        }`}
                                        style={{ height: `${barHeightPx}px` }}
                                      />
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Month Numbers Row */}
                              <div className="grid grid-cols-12 gap-1.5 text-center mt-1.5">
                                {monthCounts.map((_, idx) => {
                                  const mNum = idx + 1;
                                  const isCurrentMonth = mNum === currentMonthNum;
                                  return (
                                    <div
                                      key={mNum}
                                      className="flex flex-col items-center"
                                    >
                                      <span
                                        className={`text-[11px] tabular-nums ${
                                          isCurrentMonth
                                            ? 'font-bold text-[#202320]'
                                            : 'text-[#6d746b]'
                                        }`}
                                      >
                                        {mNum}
                                      </span>
                                      {isCurrentMonth && (
                                        <span className="w-1 h-1 rounded-full bg-[#202320] mt-0.5" />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Legend */}
                            <div className="flex items-center gap-4 mt-3.5 text-[12px] text-[#6d746b]">
                              <span className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#a7e026]" />
                                <span>자주 목격</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#d7ef8a]" />
                                <span>보여요</span>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#e6e9e5]" />
                                <span>드물어요</span>
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                      )}

                      {/* 3. 소리 Card — 발성 생물군에서 검증된 CC0/CC BY 실녹음이 있을 때만 표시 (식물·균류 제외) */}
                      {!isPlant && !isFungi && !isNonVocalByMeta && Boolean(audioData?.url) && (
                        <div className="bg-white rounded-[22px] border border-[#eceeed] overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.02)]">
                          <button
                            type="button"
                            onClick={() => toggleCategory('sound')}
                            className="w-full px-4 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfa] transition-colors"
                          >
                            <div className="flex items-center gap-2">
                              <Music className="w-4 h-4 text-[#8c948a]" />
                              <span className="text-[15px] font-bold text-[#202320]">
                                소리
                              </span>
                            </div>
                            {expandedCategories.sound ? (
                              <ChevronUp className="w-4 h-4 text-[#8c948a]" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-[#8c948a]" />
                            )}
                          </button>

                          {expandedCategories.sound && (
                            <div className="px-4 pb-4 space-y-2.5">
                              <MorphingAudioPlayer
                                audioUrl={audioData?.url}
                                audioTitle={audioData?.title || `${specimen.koreanName} 야생 녹음`}
                                sourceLabel={audioData?.source || '야생 녹음'}
                                audioRef={audioRef}
                                isPlaying={isPlayingAudio}
                                currentTime={audioCurrentTime}
                                duration={audioDuration || 12}
                                isMuted={isMuted}
                                onPlay={handlePlayAudio}
                                onPause={handlePauseAudio}
                                onStop={handleStopAudio}
                                onSeek={(time) => {
                                  setAudioCurrentTime(time);
                                  if (audioRef.current) {
                                    audioRef.current.currentTime = time;
                                  }
                                }}
                                onToggleMute={toggleMute}
                                specimenName={specimen.koreanName}
                              />

                              <p className="text-[12px] text-[#6d746b] truncate">
                                {`${audioData?.author || '야생 현장 녹음'} · ${audioData?.source}`}
                              </p>

                              <audio
                                ref={audioRef}
                                src={audioData?.url}
                                preload="metadata"
                                onTimeUpdate={() => {
                                  if (audioRef.current) {
                                    setAudioCurrentTime(audioRef.current.currentTime);
                                  }
                                }}
                                onLoadedMetadata={() => {
                                  if (audioRef.current) {
                                    setAudioDuration(audioRef.current.duration);
                                  }
                                }}
                                onPlay={() => setIsPlayingAudio(true)}
                                onPause={() => setIsPlayingAudio(false)}
                                onEnded={() => {
                                  setIsPlayingAudio(false);
                                  setAudioCurrentTime(0);
                                }}
                                onError={() => {
                                  setIsPlayingAudio(false);
                                  setAudioData(null);
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {/* 4. Compact Collapsible Detail Accordion Cards (C-05b clean collapsed header) */}
                      <div className="space-y-2.5">
                        {accordionItems.map((item) => {
                          const isOpen = Boolean(expandedCategories[item.key]);
                          return (
                            <div
                              key={item.key}
                              className="bg-white rounded-[22px] border border-[#eceeed] overflow-hidden shadow-[0_1px_4px_rgba(0,0,0,0.02)]"
                            >
                              <button
                                type="button"
                                onClick={() => toggleCategory(item.key)}
                                className="w-full px-4 py-4 flex items-center justify-between text-left cursor-pointer hover:bg-[#fafbfa] transition-colors"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="text-[16px] leading-none">
                                    {item.emoji}
                                  </span>
                                  <span className="text-[15px] font-bold text-[#202320]">
                                    {item.title}
                                  </span>
                                </div>
                                {isOpen ? (
                                  <ChevronUp className="w-4 h-4 text-[#8c948a] shrink-0" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-[#8c948a] shrink-0" />
                                )}
                              </button>

                              {isOpen && (
                                <div className="px-4 pb-4 pt-2.5 border-t border-[#f0f2ef] bg-[#fafbfa] space-y-2">
                                  {item.pills.length > 0 && (
                                    <p className="text-[12px] text-[#8c948a] font-medium">
                                      {item.pills.join(' · ')}
                                    </p>
                                  )}
                                  <p className="text-[13px] text-[#4a5248] leading-[1.6] break-keep">
                                    {item.body}
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* 5. Bottom Real Dynamic Source Attribution Link */}
                      {(() => {
                        const dynamicSourceLabels: string[] = [];
                        if (gbifData?.usageKey) dynamicSourceLabels.push('GBIF Backbone (CC BY 4.0)');
                        if (inatData?.id || inatHistogram) dynamicSourceLabels.push('iNaturalist');
                        if (specimen.wikiUrl || liveWikiSummary) dynamicSourceLabels.push('Wikipedia (CC BY-SA 4.0)');
                        if (staticEcoDetail || (liveEcologyDetail && !isEcologyDetailAi)) {
                          dynamicSourceLabels.push('모아로그 생태 도감 DB');
                        }
                        if (isEcologyDetailAi || isPhotoArtAi) dynamicSourceLabels.push('AI 생태 해설');
                        if (audioData?.url) {
                          dynamicSourceLabels.push(audioData.source.includes('xeno-canto') ? 'xeno-canto 녹음' : 'iNaturalist 녹음');
                        }
                        if (dynamicSourceLabels.length === 0) {
                          dynamicSourceLabels.push('관찰 기록 기반 기본 데이터');
                        }
                        const sourceBadgeLabel = staticEcoDetail
                          ? '검수 도감'
                          : liveEcologyDetail?.temporaryUnverified
                          ? '임시 조회 · 공식 ID 미확인 (DB 미저장)'
                          : liveEcologyDetail
                          ? '공식 출처 자동 캐싱'
                          : null;
                        return (
                          <div className="pt-2 pb-4 space-y-2">
                            {sourceBadgeLabel && (
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-[6px] text-[11px] font-bold border ${
                                    staticEcoDetail
                                      ? 'bg-[#f7fbea] border-[#c4eb43] text-[#4c7c0f]'
                                      : liveEcologyDetail?.temporaryUnverified
                                      ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
                                      : 'bg-[#f4f5f4] border-[#dfe2dd] text-[#4c544b]'
                                  }`}
                                >
                                  {sourceBadgeLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setIsReportModalOpen(true)}
                                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#8c948a] hover:text-[#202320] cursor-pointer transition-colors"
                                >
                                  <Flag className="w-3 h-3" />
                                  <span>정보 오류 신고</span>
                                </button>
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setIsDataSourcesOpen(true)}
                              className="w-full flex items-center justify-between text-left text-[12px] text-[#8c948a] hover:text-[#202320] transition-colors cursor-pointer"
                            >
                              <span className="leading-[1.5] break-keep">
                                출처 · {dynamicSourceLabels.join(' · ')}
                              </span>
                              <ChevronRight className="w-4 h-4 shrink-0 ml-2" />
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })()}
              </div>
            )}

          {/* Floating Bottom-Right Dr. Moa Graduation-Cap FAB & Tooltip (C-05t / C-06) */}
          <div className="fixed bottom-6 right-5 sm:right-[calc(50%-236px)] z-40 flex items-center gap-2.5">
            <AnimatePresence>
              {showDrMoaTooltip && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  onClick={() => {
                    dismissDrMoaTooltip();
                    setIsAiChatOpen(true);
                  }}
                  className="relative bg-[#323632]/95 text-white text-[12px] font-medium px-3.5 py-2 rounded-[12px] shadow-xl text-center leading-snug cursor-pointer whitespace-nowrap"
                >
                  <span className="block">더 궁금한 건</span>
                  <span className="block">척척박사님께 여쭤봐요!</span>
                  <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-2.5 h-2.5 bg-[#323632] rotate-45 rounded-[1px]" />
                </motion.button>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => {
                dismissDrMoaTooltip();
                setIsAiChatOpen(true);
              }}
              className="w-13 h-13 rounded-full bg-white border border-[#eceeed] shadow-[0_6px_22px_rgba(0,0,0,0.12)] hover:scale-105 active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
              aria-label="척척박사에게 물어보기"
              title="척척박사에게 물어보기"
            >
              <svg viewBox="0 0 28 28" className="w-7 h-7" fill="none">
                <path
                  d="M14 5L3 10.5L14 16L25 10.5L14 5Z"
                  fill="#181a18"
                />
                <path
                  d="M7.5 13.5V18.8C7.5 20.5 10.4 22 14 22C17.6 22 20.5 20.5 20.5 18.8V13.5L14 16.8L7.5 13.5Z"
                  fill="#181a18"
                />
                <path
                  d="M23.5 11.2V17"
                  stroke="#a3e635"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <circle cx="23.5" cy="18" r="1.4" fill="#a3e635" />
              </svg>
            </button>
          </div>
        </div>
      </motion.div>

      {/* C-06b: Score Rubric Modal */}
      <ScoreRubricModal
        isOpen={isScoreRubricOpen}
        onClose={() => setIsScoreRubricOpen(false)}
      />

      {/* C-06h: Fullscreen Black Lightbox Viewer */}
      <FullscreenPhotoModal
        isOpen={isZoomModalOpen}
        onClose={() => setIsZoomModalOpen(false)}
        specimenName={specimen.koreanName}
        observations={displayObservations}
        selectedIndex={selectedObservationIndex}
        onChangeIndex={setSelectedObservationIndex}
        fallbackPhoto={currentObsPhoto}
        onDownload={handleDirectDownloadCurrentPhoto}
        onEdit={() => {
          setEditInitialTab('location');
          setIsEditModalOpen(true);
        }}
      />

      {/* C-06j / C-06k: Interactive Discovery Location Modal */}
      <DiscoveryLocationModal
        isOpen={isDiscoveryLocationOpen}
        onClose={() => setIsDiscoveryLocationOpen(false)}
        specimen={specimen}
        activeObsIndex={selectedObservationIndex}
        language={userStats?.language}
        onSaveLocation={(nextCoord) => {
          if (onUpdateSpecimen) {
            const updatedObs = displayObservations.map((obs, idx) =>
              idx === selectedObservationIndex
                ? { ...obs, location: nextCoord.name }
                : obs
            );
            onUpdateSpecimen({
              ...specimen,
              locationCoord: {
                ...(specimen.locationCoord || { x: 50, y: 50 }),
                name: nextCoord.name,
                city: nextCoord.city,
                district: nextCoord.district,
                lat: nextCoord.lat,
                lng: nextCoord.lng,
              },
              observations: updatedObs,
            });
          }
          setIsDiscoveryLocationOpen(false);
          triggerActionToast('발견 위치를 저장했어요');
        }}
      />

      {isEditModalOpen && (
        <EditSpecimenModal
          specimen={{ ...specimen, observations: displayObservations }}
          activeObsIndex={selectedObservationIndex}
          initialTab={editInitialTab}
          language={userStats?.language}
          onClose={() => setIsEditModalOpen(false)}
          onSave={(updated) => {
            const prevMemo = specimen.observations?.[selectedObservationIndex]?.memo || '';
            const nextMemo = updated.observations?.[selectedObservationIndex]?.memo || '';
            if (nextMemo.trim() && nextMemo.trim() !== prevMemo.trim()) {
              triggerQuestEvent('memo_write');
            }
            if (onUpdateSpecimen) onUpdateSpecimen(updated);
            setIsEditModalOpen(false);
          }}
          onDeleteSpecimen={(specimenId) => {
            setIsEditModalOpen(false);
            if (onDeleteSpecimen) onDeleteSpecimen(specimenId);
            onClose();
          }}
          onDeleteObservation={(specimenId, obsIdx) => {
            setIsEditModalOpen(false);
            if (onUpdateSpecimen) {
              handleDeletePhoto(obsIdx);
            } else if (onDeleteObservation) {
              onDeleteObservation(specimenId, obsIdx);
              if (selectedObservationIndex >= Math.max(0, displayObservations.length - 2)) {
                setSelectedObservationIndex(0);
              }
            }
          }}
        />
      )}

      {/* AI Chatbot Modal (F-4 척척박사) */}
      {isAiChatOpen && (
        <AiChatbotModal
          specimen={specimen}
          ecoDetail={ecoDetail}
          userStats={userStats}
          userAccount={userAccount}
          gbifUsageKey={gbifData?.usageKey}
          inatTaxonId={inatData?.id}
          onUpdateStats={onUpdateStats}
          onUpdateAccount={onUpdateAccount}
          onOpenEncyclopedia={() => setIsPhotoReviewMode(false)}
          onAskedQuestion={() => {
            if (userStats?.isProUser) triggerQuestEvent('ask_dr_moa');
          }}
          onClose={() => setIsAiChatOpen(false)}
          onOpenSubscriptionModal={(ctx) => {
            setIsAiChatOpen(false);
            onOpenSubscriptionModal?.(ctx || 'chatbot_limit');
          }}
        />
      )}

      {/* Explicit Third-Party AI Consent Modal (DetailView photo/ecology analysis) */}
      <AnimatePresence>
        {isAiConsentModalOpen && (
          <div
            className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
            onClick={() => setIsAiConsentModalOpen(false)}
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white text-[#202320] rounded-t-[28px] sm:rounded-[28px] p-6 shadow-2xl space-y-4"
            >
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4fbdd] text-[#526b07] text-[12px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>외부 AI 데이터 전송 안내</span>
              </div>
              <div className="space-y-2">
                <h3 className="text-[19px] font-bold text-[#202320] leading-snug">
                  AI 정밀 분석을 위해 데이터를 보낼까요?
                </h3>
                <p className="text-[13.5px] text-[#535952] leading-[1.6] break-keep">
                  사진 구도 평가와 AI 한줄평, 생태 해설을 위해{' '}
                  <strong className="text-[#202320]">관찰 사진(EXIF 위치 정보 제거)과 생물 텍스트</strong>가 외부 제3자 AI 서비스인{' '}
                  <strong className="text-[#202320]">Anthropic (Claude 상업용 API)</strong>으로 전송됩니다. 모델 학습에는 사용되지 않습니다.
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsAiConsentModalOpen(false);
                    triggerActionToast('AI 전송에 동의하지 않아 분석을 실행하지 않았어요.');
                  }}
                  className="flex-1 h-12 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-[14px] font-bold cursor-pointer transition-colors"
                >
                  동의하지 않음
                </button>
                <button
                  type="button"
                  onClick={() => {
                    persistAiDataConsent();
                    onUpdateStats?.({
                      aiDataConsentAccepted: true,
                      aiChatConsentAccepted: true,
                      aiAssistantEnabled: true,
                    });
                    setIsAiConsentModalOpen(false);
                  }}
                  className="flex-1 h-12 rounded-xl bg-black hover:bg-[#202320] text-white text-[14px] font-bold cursor-pointer transition-colors"
                >
                  동의하고 계속하기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      {isDeleteConfirmOpen && (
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
              <h3 className="text-sm font-bold text-[#202424]">
                기록을 삭제하시겠습니까?
              </h3>
              <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                삭제된 관찰 기록과 사진은 바로 지워지며 다시 복구할 수 없습니다.
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsDeleteConfirmOpen(false)}
                className="flex-1 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-2xl text-xs font-bold transition-colors cursor-pointer"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteSpecimen) {
                    setIsDeleteConfirmOpen(false);
                    onDeleteSpecimen(specimen.id);
                    onClose();
                  }
                }}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white rounded-2xl text-xs font-bold transition-colors shadow-md cursor-pointer"
              >
                삭제하기
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Info Criteria Modal */}
      <InfoCriteriaModal
        isOpen={isInfoModalOpen}
        onClose={() => setIsInfoModalOpen(false)}
        data={infoModalData}
      />

      {/* 1:1 Album Photo Crop Modal */}
      <SquareCropModal
        isOpen={Boolean(pendingCropImageUrl)}
        imageUrl={pendingCropImageUrl}
        subtitle="도감 카드에 들어갈 1:1 비율을 맞춰 주세요"
        confirmLabel="1:1 사진 추가하기"
        onCancel={() => setPendingCropImageUrl(null)}
        onConfirm={handleConfirmCroppedPhotoUpload}
      />

      {/* PRO Video Clip Editor & Representative Frame Picker Modal */}
      <VideoClipEditorModal
        isOpen={isVideoEditorOpen}
        videoUrl={activeObs?.videoUrl || null}
        initialTrimStart={activeObs?.videoTrimStart}
        initialTrimEnd={activeObs?.videoTrimEnd}
        initialDuration={activeObs?.videoDuration}
        initialCoverImage={currentObsPhoto}
        isRepresentativeAlready={isRepresentativeCover}
        allowToggleRepresentative={displayObservations.length > 1 || !isRepresentativeCover}
        onCancel={() => setIsVideoEditorOpen(false)}
        onSave={handleSaveEditedVideoObservation}
      />

      {/* Share Bottom Sheet (F-01b 카드 · F-05b 사진 공유하기) */}
      <AnimatePresence>
        {isShareBottomSheetOpen && (() => {
          const { showShare } = getUnder14DesignFlags(userAccount);
          const displayHandle = userAccount?.isLoggedIn
            ? `@${(userAccount.email || userAccount.name || 'explorer').split('@')[0]}`
            : '@moalog_explorer';
          const rawLoc = activeObs?.location || specimen.locationCoord?.city || '';
          const safeCityRegion = isSpecimenProtected(specimen)
            ? getProtectedRegionLabel(
                rawLoc,
                specimen.locationCoord?.city,
                specimen.locationCoord?.district
              )
            : rawLoc.split(/\s+/).slice(0, 2).join(' ') || specimen.habitatType || '관찰 기록';
          const previewImageUrl =
            shareFormatTab === 'card' && shareCardCutoutMode === 'cutout'
              ? currentStickerPhoto || currentObsPhoto
              : currentObsPhoto;

          const triggerDownloadImage = () => {
            const imgUrl = previewImageUrl;
            if (!imgUrl) return;
            const link = document.createElement('a');
            link.href = imgUrl;
            link.download = `moalog-${specimen.koreanName}-${shareFormatTab}.png`;
            link.target = '_blank';
            link.rel = 'noreferrer';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setShareBottomSheetToast('이미지를 기기에 저장했어요');
            setTimeout(() => setShareBottomSheetToast(null), 2200);
          };

          const triggerShareAction = () => {
            const shareTitle = `Moalog · ${getSpeciesPrimaryName(specimen, userStats?.language)}`;
            const shareText = `${getSpeciesPrimaryName(specimen, userStats?.language)} (${specimen.scientificName}) · ${safeCityRegion}`;
            if (navigator.share) {
              navigator
                .share({
                  title: shareTitle,
                  text: shareText,
                  url: window.location.href,
                })
                .catch(() => {});
            } else if (navigator.clipboard) {
              navigator.clipboard.writeText(`${shareTitle}\n${shareText}\n${window.location.href}`);
            }
            setShareBottomSheetToast('공유할 준비가 완료되었어요');
            setTimeout(() => setShareBottomSheetToast(null), 2200);
          };

          return (
            <div
              className="fixed inset-0 z-[115] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setIsShareBottomSheetOpen(false)}
            >
              <motion.div
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white text-[#202320] rounded-t-[30px] sm:rounded-[30px] max-w-md w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden relative"
              >
                {/* Drag Handle */}
                <div className="w-10 h-1 bg-[#d2d7d1] rounded-full mx-auto mt-3 mb-2 shrink-0" />

                {/* Header */}
                <div className="px-5 pb-3 flex items-center justify-between shrink-0">
                  <h3 className="text-[20px] font-bold tracking-tight text-[#202320]">
                    {showShare ? '공유하기' : '기기에 저장'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsShareBottomSheetOpen(false)}
                    className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] transition-colors cursor-pointer"
                    aria-label="닫기"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-5 space-y-4 scrollbar-none">
                  {/* Top Segmented Control: 누끼 | 통이미지 (F-01b when 카드 mode active) */}
                  {shareFormatTab === 'card' && (
                    <div className="grid grid-cols-2 bg-[#f0f2ef] p-1 rounded-[14px]">
                      <button
                        type="button"
                        onClick={() => setShareCardCutoutMode('cutout')}
                        className={`py-2 rounded-[10px] text-[13px] transition-all cursor-pointer ${
                          shareCardCutoutMode === 'cutout'
                            ? 'bg-white text-[#202320] font-bold shadow-2xs'
                            : 'text-[#8c948a] font-medium'
                        }`}
                      >
                        누끼
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareCardCutoutMode('full')}
                        className={`py-2 rounded-[10px] text-[13px] transition-all cursor-pointer ${
                          shareCardCutoutMode === 'full'
                            ? 'bg-white text-[#202320] font-bold shadow-2xs'
                            : 'text-[#8c948a] font-medium'
                        }`}
                      >
                        통이미지
                      </button>
                    </div>
                  )}

                  {/* Observation Thumbnails Strip */}
                  {displayObservations.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5">
                      {displayObservations.slice(0, 6).map((obs, idx) => {
                        const isSelectedObs = idx === selectedObservationIndex;
                        const thumbUrl = obs.photoUrl || currentObsPhoto;
                        return (
                          <button
                            key={obs.id || idx}
                            type="button"
                            onClick={() => setSelectedObservationIndex(idx)}
                            className={`w-12 h-12 rounded-[12px] overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                              isSelectedObs
                                ? 'border-[#202320] opacity-100'
                                : 'border-transparent opacity-55 hover:opacity-85'
                            }`}
                          >
                            {thumbUrl && (
                              <img
                                src={thumbUrl}
                                alt={`${specimen.koreanName} 사진 ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Format Switcher Pills: 카드 | 사진 */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShareFormatTab('card')}
                      className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-colors cursor-pointer ${
                        shareFormatTab === 'card'
                          ? 'bg-black text-white'
                          : 'bg-white border border-[#e6e9e5] text-[#626961] hover:text-[#202320]'
                      }`}
                    >
                      카드
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareFormatTab('photo')}
                      className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-colors cursor-pointer ${
                        shareFormatTab === 'photo'
                          ? 'bg-black text-white'
                          : 'bg-white border border-[#e6e9e5] text-[#626961] hover:text-[#202320]'
                      }`}
                    >
                      사진
                    </button>
                  </div>

                  {/* Preview Frame Stage (F-01b / F-05b) */}
                  <div className="bg-[#f4f5f4] rounded-[24px] p-5 flex items-center justify-center">
                    {shareFormatTab === 'card' ? (
                      <div className="w-[216px] rounded-[20px] bg-gradient-to-b from-[#2f3528] via-[#1f241c] to-[#171b16] p-3.5 text-white shadow-xl flex flex-col items-center">
                        <span className="text-[11px] font-bold tracking-tight text-white/95 mb-2.5">
                          Moalog
                        </span>

                        <div className="w-full rounded-[16px] bg-white/10 border border-white/10 p-2.5 space-y-2.5">
                          <div className="flex justify-center -mt-4">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#2a2f26] border border-white/15 text-[10px] font-semibold text-white/90">
                              {friendlyCatLabel} · No.{formattedNumber}
                            </span>
                          </div>

                          <div className="w-full aspect-square rounded-[12px] overflow-hidden bg-[#2b3025] flex items-center justify-center">
                            {previewImageUrl && (
                              <img
                                src={previewImageUrl}
                                alt={specimen.koreanName}
                                referrerPolicy="no-referrer"
                                className={`w-full h-full ${
                                  shareCardCutoutMode === 'cutout' ? 'object-contain p-2' : 'object-cover'
                                }`}
                              />
                            )}
                          </div>

                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[14px] font-bold text-white truncate">
                                {getSpeciesPrimaryName(specimen, userStats?.language)}
                              </p>
                              <p className="text-[10px] italic text-white/60 truncate">
                                {specimen.scientificName}
                              </p>
                              <p className="text-[10px] text-white/75 mt-1 truncate tabular-nums">
                                {showShare ? `${safeCityRegion} · ${activeObs?.date || ''}` : (activeObs?.date || '')}
                              </p>
                            </div>
                            {/* Hexagon Grade Pill */}
                            <div className="w-7 h-7 shrink-0 flex items-center justify-center relative">
                              <svg viewBox="0 0 36 40" className="w-full h-full">
                                <polygon
                                  points="18,2 34,11 34,29 18,38 2,29 2,11"
                                  fill={heroBadgeGradient.from}
                                  stroke="rgba(255,255,255,0.4)"
                                  strokeWidth="1.5"
                                />
                              </svg>
                              <span className="relative z-10 text-[10px] font-black text-[#202320]">
                                {photoArtScore.grade}
                              </span>
                            </div>
                          </div>
                        </div>

                        {showShare && (
                          <span className="text-[10px] text-white/60 font-medium mt-2.5">
                            {displayHandle}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="relative w-full max-w-[260px] aspect-[4/5] rounded-[18px] overflow-hidden bg-white shadow-sm">
                        {currentObsPhoto && (
                          <img
                            src={currentObsPhoto}
                            alt={specimen.koreanName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                        {includePhotoLogoAndName && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-3.5 text-white flex items-end justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[14px] font-bold truncate">
                                {getSpeciesPrimaryName(specimen, userStats?.language)}
                              </p>
                              <p className="text-[10px] text-white/80 italic truncate">
                                {specimen.scientificName}
                              </p>
                            </div>
                            <span className="text-[11px] font-bold tracking-tight text-[#c4eb43] shrink-0">
                              Moalog
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Toggle: 이름 · 로고 넣기 (F-05b when 사진 tab active) */}
                  {shareFormatTab === 'photo' && (
                    <div className="flex items-center justify-between gap-3 py-1">
                      <div>
                        <p className="text-[14px] font-bold text-[#202320]">이름 · 로고 넣기</p>
                        <p className="text-[12px] text-[#8c948a] mt-0.5">
                          {includePhotoLogoAndName
                            ? '사진 아래 생물 이름과 로고가 함께 들어가요'
                            : '사진만 그대로 저장돼요'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIncludePhotoLogoAndName((prev) => !prev)}
                        aria-label="이름 · 로고 넣기"
                        aria-pressed={includePhotoLogoAndName}
                        className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 cursor-pointer ${
                          includePhotoLogoAndName ? 'bg-black justify-end' : 'bg-[#e6e9e5] justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                      </button>
                    </div>
                  )}

                  {/* Action Buttons (F-01b / F-05b) */}
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={triggerDownloadImage}
                      className={`h-12 rounded-[14px] text-[14px] font-bold transition-colors cursor-pointer ${
                        showShare
                          ? 'flex-1 bg-white border border-[#e6e9e5] hover:bg-[#f4f5f4] text-[#202320]'
                          : 'w-full bg-black hover:bg-[#202320] text-white'
                      }`}
                    >
                      {showShare ? '저장' : '기기에 저장'}
                    </button>
                    {showShare && (
                      <button
                        type="button"
                        onClick={triggerShareAction}
                        className="flex-1 h-12 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold transition-colors cursor-pointer"
                      >
                        공유하기
                      </button>
                    )}
                  </div>

                  {/* EXIF / Exact Location Privacy Notice */}
                  <p className="text-center text-[11px] text-[#8c948a]">
                    {showShare
                      ? '공유 이미지에는 정확한 위치가 표시되지 않아요'
                      : '만 14세 미만 회원은 기기 저장만 가능하며 닉네임·위치·링크가 제외돼요'}
                  </p>
                </div>

                {/* Toast Notification inside Bottom Sheet */}
                <AnimatePresence>
                  {shareBottomSheetToast && (
                    <motion.div
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 12 }}
                      className="absolute bottom-20 inset-x-5 bg-[#202320] text-white font-semibold text-xs py-2.5 px-3 rounded-xl shadow-xl flex items-center justify-center gap-1.5 text-center z-50"
                    >
                      <Check className="w-4 h-4 text-[#c4eb43]" />
                      <span>{shareBottomSheetToast}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Export Card Modal */}
      <ExportCardModal
        isOpen={isLocalExportOpen}
        onClose={() => setIsLocalExportOpen(false)}
        specimen={specimen}
        specimens={allSpecimens && allSpecimens.length > 0 ? allSpecimens : [specimen]}
        userStats={userStats}
        userAccount={userAccount}
      />

      {/* G-03d Data Sources & Licensing Modal (with live active sources for this specimen) */}
      <DataSourcesModal
        isOpen={isDataSourcesOpen}
        onClose={() => setIsDataSourcesOpen(false)}
        specimenName={specimen.koreanName}
        activeSources={(() => {
          const items: ActiveSpecimenSourceItem[] = [];
          if (gbifData?.usageKey) {
            items.push({
              label: 'GBIF Backbone Taxonomy (CC BY 4.0)',
              detail: `분류키 #${gbifData.usageKey} · ${specimen.scientificName}`,
              href: `https://www.gbif.org/species/${gbifData.usageKey}`,
            });
          }
          if (inatData?.id) {
            items.push({
              label: 'iNaturalist Taxa & 관찰 통계',
              detail: `Taxon #${inatData.id}${inatHistogram ? ' · 월별 관찰 빈도 히스토그램 연동' : ''}`,
              href: `https://www.inaturalist.org/taxa/${inatData.id}`,
            });
          }
          if (specimen.wikiUrl || liveWikiSummary) {
            const activeLang = userStats?.language || 'ko';
            const wikiLang = ['ko', 'en', 'ja', 'zh', 'fr', 'es', 'de'].includes(activeLang) ? activeLang : 'en';
            const wikiTitle =
              wikiLang === 'ko'
                ? specimen.koreanName || specimen.scientificName
                : specimen.scientificName || specimen.englishName || specimen.koreanName;
            items.push({
              label: 'Wikipedia (CC BY-SA 4.0)',
              detail: `${specimen.koreanName} 백과 요약`,
              href:
                specimen.wikiUrl ||
                `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(wikiTitle)}`,
            });
          }
          if (staticEcoDetail || (liveEcologyDetail && !isEcologyDetailAi)) {
            items.push({
              label: '모아로그 생태 도감 DB',
              detail: staticEcoDetail?.lynxBirdLifeNote || '종별 동정 포인트 · 서식 특성 기준 데이터',
            });
          }
          if (isEcologyDetailAi || isPhotoArtAi) {
            items.push({
              label: 'AI 생태 · 사진 분석',
              detail: '관찰 포인트 요약 및 포착 구도 분석 (참고용)',
            });
          }
          if (audioData?.url) {
            items.push({
              label: audioData.source,
              detail: `${audioData.author || '원작자 표기'} · 야생 녹음 스트림`,
            });
          }
          return items;
        })()}
      />

      {/* Floating Bottom Toasts: C-06c Cover Changed · C-06d Photo Deleted · C-06i 10th Observation Milestone */}
      <AnimatePresence>
        {(undoCoverState || undoPhotoState || milestoneToastCount) && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[130] w-[calc(100%-32px)] max-w-md bg-[#565a55]/95 backdrop-blur-md text-white px-4 py-3 rounded-[18px] shadow-2xl flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-5 h-5 rounded-full bg-white text-[#565a55] flex items-center justify-center text-[12px] font-black shrink-0">
                i
              </span>
              <span className="text-[13px] sm:text-[14px] font-semibold truncate">
                {undoPhotoState
                  ? '사진을 삭제했어요'
                  : undoCoverState
                  ? '대표 사진으로 바꿨어요'
                  : `꾸준히 관찰하셨네요 · 같은 생물 ${milestoneToastCount}번째 기록`}
              </span>
            </div>

            {undoPhotoState ? (
              <button
                type="button"
                onClick={handleUndoPhotoDelete}
                className="px-4 py-2 rounded-[12px] bg-white hover:bg-[#f4f5f4] text-[#202320] text-[13px] font-bold shrink-0 cursor-pointer transition-colors"
              >
                되돌리기
              </button>
            ) : undoCoverState ? (
              <button
                type="button"
                onClick={handleUndoCoverChange}
                className="px-4 py-2 rounded-[12px] bg-white hover:bg-[#f4f5f4] text-[#202320] text-[13px] font-bold shrink-0 cursor-pointer transition-colors"
              >
                되돌리기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (milestoneToastCount) {
                    try {
                      localStorage.setItem(
                        `moalog_detail_milestone_${specimen.id}_${milestoneToastCount}`,
                        'dismissed'
                      );
                    } catch {}
                  }
                  setMilestoneToastCount(null);
                }}
                className="px-4 py-2 rounded-[12px] bg-white hover:bg-[#f4f5f4] text-[#202320] text-[13px] font-bold shrink-0 cursor-pointer transition-colors"
              >
                확인
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI Precision Re-identification Bottom Sheet (고신뢰 오분류 대비 2차 정밀 판별) */}
      <AnimatePresence>
        {isPrecisionVerifyOpen && (
          <div
            className="fixed inset-0 z-[125] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
            onClick={() => !isPrecisionVerifyLoading && setIsPrecisionVerifyOpen(false)}
          >
            <motion.div
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white text-[#202320] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-4 max-h-[82dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#5eb300]" />
                  <h3 className="text-[17px] font-bold text-[#202320]">AI 정밀 재판별</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPrecisionVerifyOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4 text-[#6d746b]" />
                </button>
              </div>

              {isPrecisionVerifyLoading ? (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                  <RefreshCw className="w-6 h-6 text-[#5eb300] animate-spin" />
                  <p className="text-[14px] font-semibold text-[#202320]">
                    2차 정밀 비전 모델로 품종·해외종까지 다시 살피고 있어요...
                  </p>
                  <p className="text-[12px] text-[#8c948a]">
                    기존 결과({specimen.koreanName})와 다른 후보가 있는지 확인 중입니다
                  </p>
                </div>
              ) : precisionVerifyNote ? (
                <div className="p-4 rounded-2xl bg-[#f4f5f4] text-[13px] text-[#4c544b] leading-relaxed">
                  {precisionVerifyNote}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-[12.5px] text-[#6d746b]">
                    아래 후보 중 사진과 일치하는 생물/품종을 누르면 도감 정보가 즉시 교체돼요.
                  </p>
                  {precisionVerifyCandidates.map((cand, idx) => (
                    <button
                      key={`${cand.koreanName}-${idx}`}
                      type="button"
                      onClick={() => handleApplyPrecisionCandidate(cand)}
                      className="w-full p-3.5 rounded-2xl border border-[#eceeed] bg-[#fafbfa] hover:bg-[#f2f3f1] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14px] font-bold text-[#202320] truncate">
                            {cand.koreanName}
                          </span>
                          {idx === 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#202320] text-[#c4eb43] text-[10px] font-bold shrink-0">
                              1순위
                            </span>
                          )}
                        </div>
                        {cand.scientificName && (
                          <p className="text-[11.5px] italic font-serif text-[#6d746b] truncate mt-0.5">
                            {cand.scientificName}
                          </p>
                        )}
                      </div>
                      <span className="text-[12px] font-bold text-[#4c7c0f] shrink-0">
                        {typeof cand.confidence === 'number' ? `${Math.round(cand.confidence)}% · 적용` : '적용'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Species Data Error Report Modal (동적 DB 오염 신고) */}
      <AnimatePresence>
        {isReportModalOpen && (
          <div
            className="fixed inset-0 z-[125] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
            onClick={() => !isSubmittingReport && setIsReportModalOpen(false)}
          >
            <motion.div
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 28, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white text-[#202320] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#d97706]" />
                  <h3 className="text-[17px] font-bold text-[#202320]">정보 오류 신고</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="w-8 h-8 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4 text-[#6d746b]" />
                </button>
              </div>

              <p className="text-[12.5px] text-[#6d746b] leading-relaxed">
                자동 생성된 설명이나 종 판별이 잘못된 경우 신고해 주세요. 접수 즉시 해당 자동 캐시 데이터를 초기화해 다시 조회하도록 처리합니다.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {['종/품종 오분류', '번역·설명 오류', '반려·가축 UI 오류', '기타'].map((reasonOpt) => {
                  const active = reportReason === reasonOpt;
                  return (
                    <button
                      key={reasonOpt}
                      type="button"
                      onClick={() => setReportReason(reasonOpt)}
                      className={`px-3 py-1.5 rounded-[10px] text-[12px] font-bold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#202320] text-white border-[#202320]'
                          : 'bg-[#f4f5f4] text-[#4c544b] border-transparent hover:bg-[#eaede9]'
                      }`}
                    >
                      {reasonOpt}
                    </button>
                  );
                })}
              </div>

              <textarea
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                rows={3}
                placeholder="틀린 내용이나 올바른 이름을 적어주시면 개선에 큰 도움이 돼요 (선택)"
                className="w-full rounded-2xl border border-[#dfe2dd] bg-[#fafbfa] px-3.5 py-2.5 text-[13px] text-[#202320] placeholder:text-[#9ca39a] focus:outline-none focus:border-[#202320]"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  disabled={isSubmittingReport}
                  className="flex-1 h-11 rounded-xl bg-[#f4f5f4] text-[#4c544b] text-[13.5px] font-bold cursor-pointer"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={handleSubmitSpeciesReport}
                  disabled={isSubmittingReport}
                  className="flex-1 h-11 rounded-xl bg-black hover:bg-[#202320] text-white text-[13.5px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingReport ? '접수 중...' : '신고 접수하기'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

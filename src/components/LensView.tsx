import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Zap,
  ZapOff,
  Upload,
  Check,
  X,
  Sparkles,
  Camera,
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Share2,
  Pencil,
  Lock,
  Play,
  Disc,
  Crosshair,
  ImagePlus,
  RefreshCw,
  AlertTriangle,
  ScanSearch,
  RotateCw,
  LockOpen,
  SwitchCamera,
  Scissors,
  Mail,
  Video,
  Copy,
  ShieldCheck,
} from 'lucide-react';
import { Specimen, Observation, UserStats, UserAccount, SupportedLanguage } from '../types';
import { ProUpsellContext } from './SubscriptionModal';
import { sounds, getFormattedNow, saveDataUrlToDevice } from '../utils/cutoutHelper';
import {
  loadImage,
  imageToCanvas,
  autoRemoveBackground,
  extractDominantPalette,
} from '../utils/cutoutProcessor';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'motion/react';
import { SPECIES_ECOLOGY_ENCYCLOPEDIA } from '../data/hotspots';
import { stripExifFromImageFile } from '../utils/imagePrivacy';
import {
  getSpeciesTaxonomyCategoryLabel,
  registerLocalizedSpeciesName,
  getSpeciesPrimaryName,
  isSameSpecimenIdentity,
} from '../utils/speciesNameHelper';
import { extractSpecimenDigits, formatSpecimenNoLabel, formatSpecimenNoUpper } from '../utils/specimenNumber';
import {
  getLevelProgress,
  getLevelFromXp,
  getUnder14DesignFlags,
  NEW_SPECIES_XP_REWARD,
  DAILY_NEW_SPECIES_XP_CAP,
} from '../utils/levelPolicy';
import { getFreeSlotSummary } from '../utils/referralEvent';
import { getExplorerTitleInfo } from '../utils/explorerTitles';
import {
  assessImageQuality,
  cropImageAtFocus,
  imageUrlToBase64,
  ImageQualityReport,
} from '../utils/imageQuality';
import { computePhotoGrade } from '../utils/artScore';
import { EvaluatedBadge } from '../data/badges';
import { recordDailyQuestProgress } from '../utils/dailyQuests';
import { getAppFeatureFlags } from '../utils/launchPolicy';
import { SquareCropModal, cropImageCenterSquareDataUrl } from './SquareCropModal';
import { hasAiDataConsent, persistAiDataConsent } from '../utils/aiConsent';
import { getDailyPrecisionQuota, consumeDailyPrecisionQuota } from '../utils/dailyAiQuota';
import {
  VideoClipEditorModal,
  VideoEditSavePayload,
  extractSquareFrameFromVideo,
} from './VideoClipEditorModal';

async function checkFileHasExifCaptureDate(file: File): Promise<boolean> {
  try {
    const slice = file.slice(0, 131072);
    const buf = await slice.arrayBuffer();
    const text = new TextDecoder('latin1').decode(new Uint8Array(buf));
    return /\b(?:19|20)\d{2}:(?:0[1-9]|1[0-2]):(?:0[1-9]|[12]\d|3[01]) (?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\b/.test(text);
  } catch {
    return false;
  }
}

function allocateMonotonicDexNumber(existingSpecimens: Specimen[]): string {
  const maxExistingNo = existingSpecimens.reduce((max, s) => {
    const n = parseInt(extractSpecimenDigits(s.number, 0), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  let nextNo = maxExistingNo + 1;
  try {
    const storedNext = parseInt(localStorage.getItem('moalog_next_dex_number') || '0', 10);
    if (Number.isFinite(storedNext) && storedNext > nextNo) {
      nextNo = storedNext;
    }
    localStorage.setItem('moalog_next_dex_number', String(nextNo + 1));
  } catch {}
  return formatSpecimenNoLabel(nextNo, nextNo);
}

const HexGradeBadge: React.FC<{ grade: string; size?: 'md' | 'sm' }> = ({ grade, size = 'md' }) => {
  const g = (grade || 'B').toUpperCase();
  const gradient =
    g === 'S'
      ? 'from-[#6ad2ff] via-[#38bdf8] to-[#2563eb]'
      : g === 'A'
      ? 'from-[#fde68a] via-[#f59e0b] to-[#b45309]'
      : g === 'B'
      ? 'from-[#f1f5f9] via-[#cbd5e1] to-[#64748b]'
      : g === 'C'
      ? 'from-[#a1a1aa] via-[#71717a] to-[#3f3f46]'
      : g === 'D'
      ? 'from-[#fdba74] via-[#f97316] to-[#c2410c]'
      : 'from-[#fca5a5] via-[#ef4444] to-[#b91c1c]';

  const dim = size === 'sm' ? 'w-5 h-5 text-[9px]' : 'w-7 h-7 text-[13px]';
  return (
    <span
      className={`${dim} relative inline-flex items-center justify-center font-extrabold text-white bg-gradient-to-br ${gradient} shadow-sm shrink-0`}
      style={{
        clipPath: 'polygon(50% 0%, 94% 25%, 94% 75%, 50% 100%, 6% 75%, 6% 25%)',
      }}
    >
      <span className="drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">{g}</span>
    </span>
  );
};

interface LensViewProps {
  onCollectSpecimen: (
    newSpecimen: Specimen,
    observation: Observation,
    options?: { suppressAttendanceModal?: boolean }
  ) => void;
  existingSpecimens: Specimen[];
  freeScansRemaining: number;
  isProUser: boolean;
  currentPersona: string;
  userStats?: UserStats;
  userAccount?: UserAccount;
  onUpdateStats?: (patch: Partial<UserStats>) => void;
  onSelectSpecimen?: (specimen: Specimen) => void;
  onNavigateToArchive: () => void;
  onOpenPaywall: (context?: ProUpsellContext, pendingSp?: Specimen | null) => void;
  onOpenInviteEvent?: () => void;
  recentCaptureBadges?: EvaluatedBadge[];
  onInspectCaptureBadges?: () => void;
  onDismissCaptureDone?: () => void;
  isOnboarding?: boolean;
  onOnboardingComplete?: (specimen: Specimen, capturedImage: string) => void;
  onOnboardingBack?: () => void;
}

const ALBUM_STORAGE_KEY = 'moalog_camera_album';

export interface IdentifiedSpeciesData {
  name: string;
  englishName?: string;
  localizedNames?: Partial<Record<SupportedLanguage, string>>;
  scientific: string;
  category: Specimen['category'];
  family: string;
  genus: string;
  confidence: number;
  colorPalette: string[];
  taxonomyPath: string[];
  traitChips: string[];
  habitatType: string;
  wikiSummary: string;
  wikiUrl: string;
  seasonalTip: string;
}

function createEmptySpeciesData(partial?: Partial<IdentifiedSpeciesData>): IdentifiedSpeciesData {
  return {
    name: '',
    scientific: '',
    category: 'plants',
    family: '',
    genus: '',
    confidence: 0,
    colorPalette: ['#4D7C0F', '#EAB308', '#14532D'],
    taxonomyPath: [],
    traitChips: [],
    habitatType: '',
    wikiSummary: '',
    wikiUrl: '',
    seasonalTip: '',
    ...partial,
  };
}

interface CaptureShot {
  id: string;
  imageUrl: string;
  cutoutUrl?: string;
  isManualSelected?: boolean;
  createdAt: number; // epoch ms
  species: IdentifiedSpeciesData;
  isAlbum: boolean;
  isLive: boolean;
  zoomScale: number;
  focusPoint: { x: number; y: number };
  cropOffset?: { x: number; y: number };
  cropZoom?: number;
  focusAfMode: 'Auto Multi-AF' | 'Spot Tap-AF';
  confidence: number;
  identificationMeta?: {
    stage1Engine: string;
    stage2Engine?: string;
    escalatedToGemini: boolean;
    escalationReasons?: string[];
    imageQualityScore?: number;
  };
  isRegistered?: boolean;
  registeredSpecimenId?: string;
  hasUploadDate?: boolean;
  videoUrl?: string;
  videoTrimStart?: number;
  videoTrimEnd?: number;
  videoDuration?: number;
}

interface StoredAlbumItem {
  id: string;
  imageUrl: string;
  createdAt: number;
  speciesName: string;
  scientificName: string;
  category: Specimen['category'];
  family: string;
  genus: string;
  confidence: number;
  isLive: boolean;
  isRegistered: boolean;
  registeredSpecimenId?: string;
  videoUrl?: string;
  videoTrimStart?: number;
  videoTrimEnd?: number;
  videoDuration?: number;
}

type CaptureFlowScreen =
  | null
  | 'candidates' // B-10e / B-10e5
  | 'rechecking' // B-10e0
  | 'low_confidence' // legacy fallback
  | 'not_found' // B-08b
  | 'offline' // B-09
  | 'reanalysis_failed' // B-10e1
  | 'result'; // B-10 ('ready' | 'manual_confirm' | 'analyzing' | 'done')

interface CandidateOption {
  koreanName: string;
  scientificName: string;
  category: Specimen['category'];
  family: string;
  genus?: string;
  keyIdentification?: string;
  tags?: string[];
  percent: number;
}

interface ManualSpeciesChoice {
  id: string;
  koreanName: string;
  scientificName: string;
  category: Specimen['category'];
  family: string;
  genus?: string;
  keyIdentification?: string;
  tags?: string[];
  thumbnailUrl?: string;
  isCustom?: boolean;
}

function cleanFamilyName(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/\s*\([^)]*\)/g, '').trim();
}

function appendEuro(word: string): string {
  const trimmed = word.trim();
  if (!trimmed) return '으로';
  const lastChar = trimmed.charCodeAt(trimmed.length - 1);
  if (lastChar < 0xac00 || lastChar > 0xd7a3) return `${trimmed}(으)로`;
  const jong = (lastChar - 0xac00) % 28;
  return jong === 0 || jong === 8 ? `${trimmed}로` : `${trimmed}으로`;
}

async function createSafeCutoutPreview(
  srcUrl: string
): Promise<{ cutoutUrl?: string; colorPalette?: string[] }> {
  try {
    const img = await loadImage(srcUrl);
    const canvas = imageToCanvas(img, 540);
    const cutout = autoRemoveBackground(canvas, {
      tolerance: 28,
      feather: 2,
      protectCenter: true,
    });
    const outCtx = cutout.getContext('2d');
    if (!outCtx) return { colorPalette: extractDominantPalette(canvas, 5) };
    const data = outCtx.getImageData(0, 0, cutout.width, cutout.height).data;
    let opaquePixels = 0;
    const totalSampled = Math.floor(data.length / 16);
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] > 30) opaquePixels++;
    }
    const opaqueRatio = totalSampled > 0 ? opaquePixels / totalSampled : 0;
    if (opaqueRatio < 0.08 || opaqueRatio > 0.94) {
      return { colorPalette: extractDominantPalette(canvas, 5) };
    }
    return {
      cutoutUrl: cutout.toDataURL('image/png'),
      colorPalette: extractDominantPalette(cutout, 5),
    };
  } catch {
    return {};
  }
}

function loadStoredAlbum(): StoredAlbumItem[] {
  try {
    const raw = localStorage.getItem(ALBUM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAlbumItem[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const maxAgeMs = 30 * 24 * 60 * 60 * 1000;
    return parsed.filter(
      (item) => item && !item.isRegistered && now - (item.createdAt || now) < maxAgeMs
    );
  } catch {
    return [];
  }
}

function getDateGroupLabel(ts: number): string {
  const now = new Date();
  const target = new Date(ts);
  if (
    now.getFullYear() === target.getFullYear() &&
    now.getMonth() === target.getMonth() &&
    now.getDate() === target.getDate()
  ) {
    return '오늘';
  }
  return `${target.getMonth() + 1}월 ${target.getDate()}일`;
}

function getDaysRemainingIn30Days(ts: number): number {
  const elapsedDays = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
  return Math.max(1, 30 - elapsedDays);
}

function parseObsDateTimestamp(dateStr?: string): number {
  if (!dateStr) return Date.now() - 1000 * 60 * 60 * 24 * 3;
  const cleaned = dateStr.replace(/\./g, '-');
  const parsed = Date.parse(cleaned);
  return Number.isNaN(parsed) ? Date.now() - 1000 * 60 * 60 * 24 * 3 : parsed;
}

export const LensView: React.FC<LensViewProps> = ({
  onCollectSpecimen,
  existingSpecimens,
  isProUser,
  currentPersona,
  userStats,
  userAccount,
  onUpdateStats,
  onSelectSpecimen,
  onNavigateToArchive,
  onOpenPaywall,
  onOpenInviteEvent,
  recentCaptureBadges = [],
  onInspectCaptureBadges,
  onDismissCaptureDone,
  isOnboarding = false,
  onOnboardingComplete,
  onOnboardingBack,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);

  const [hasCameraStream, setHasCameraStream] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<'starting' | 'active' | 'denied' | 'unavailable'>('starting');
  const [cameraFacingMode, setCameraFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraRetryTick, setCameraRetryTick] = useState(0);

  // Zoom & gesture
  const [zoomScale, setZoomScale] = useState(1.0);
  const touchStartDistanceRef = useRef<number | null>(null);
  const startZoomScaleRef = useRef<number>(1.0);

  // Camera controls (reflects Settings soundEnabled + moalog_silent_camera immediately)
  const isSilentMode = (() => {
    if (userStats?.soundEnabled === false) return true;
    try {
      return localStorage.getItem('moalog_silent_camera') === 'true';
    } catch {
      return false;
    }
  })();

  const [flashSetting, setFlashSetting] = useState<'off' | 'auto' | 'on'>(() => {
    try {
      const saved = localStorage.getItem('moalog_flash_setting');
      if (saved === 'auto' || saved === 'on' || saved === 'off') return saved;
    } catch {}
    return 'auto';
  });

  const [isLiveMotionEnabled, setIsLiveMotionEnabled] = useState(false);
  const [isRecordingLive, setIsRecordingLive] = useState(false);
  const [pendingLiveUnlockAfterPaywall, setPendingLiveUnlockAfterPaywall] = useState(false);
  const [pendingAlbumUnlockAfterPaywall, setPendingAlbumUnlockAfterPaywall] = useState(false);
  const pendingOfflineAlbumItemRef = useRef<StoredAlbumItem | null>(null);
  const [isShutterFired, setIsShutterFired] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false); // B-07a
  const [analysisStageText, setAnalysisStageText] = useState<'scanning' | 'deep_scan'>('scanning');
  const [scanningPreviewUrl, setScanningPreviewUrl] = useState<string | null>(null);
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);

  // 1:1 album crop, PRO video clip editor & missing-species mail modal states
  const [pendingGalleryCrop, setPendingGalleryCrop] = useState<{
    imageUrl: string;
    hasExifDate: boolean;
  } | null>(null);
  const [isVideoEditorOpen, setIsVideoEditorOpen] = useState(false);
  const [isPreviewPlayingVideo, setIsPreviewPlayingVideo] = useState(false);
  const [isMissingSpeciesMailOpen, setIsMissingSpeciesMailOpen] = useState(false);
  const [missingSpeciesDraftName, setMissingSpeciesDraftName] = useState('');
  const [missingSpeciesDraftNote, setMissingSpeciesDraftNote] = useState('');

  const isLiveActive = isProUser && isLiveMotionEnabled;

  // Tap focus
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number } | null>(null);
  const lastFocusPercentRef = useRef<{ x: number; y: number; isTap: boolean }>({ x: 50, y: 46, isTap: false });

  // Local 촬영 앨범 persistence (PRO 전용: 등록 전 사진만 보관)
  const [storedAlbum, setStoredAlbum] = useState<StoredAlbumItem[]>(() => loadStoredAlbum());
  const [isAlbumOpen, setIsAlbumOpen] = useState(false);
  const [isAlbumSelectMode, setIsAlbumSelectMode] = useState(false);
  const [selectedAlbumIds, setSelectedAlbumIds] = useState<string[]>([]);

  useEffect(() => {
    if (isProUser && pendingLiveUnlockAfterPaywall) {
      setIsLiveMotionEnabled(true);
      setPendingLiveUnlockAfterPaywall(false);
    } else if (!isProUser && isLiveMotionEnabled) {
      setIsLiveMotionEnabled(false);
    }

    if (isProUser && pendingAlbumUnlockAfterPaywall) {
      const pendingOfflineItem = pendingOfflineAlbumItemRef.current;
      if (pendingOfflineItem) {
        pendingOfflineAlbumItemRef.current = null;
        setStoredAlbum((prev) =>
          prev.some((i) => i.id === pendingOfflineItem.id)
            ? prev
            : [pendingOfflineItem, ...prev.slice(0, 39)]
        );
      }
      setIsAlbumSelectMode(false);
      setSelectedAlbumIds([]);
      setIsAlbumOpen(true);
      setPendingAlbumUnlockAfterPaywall(false);
    } else if (!isProUser && isAlbumOpen) {
      setIsAlbumOpen(false);
    }
  }, [
    isProUser,
    pendingLiveUnlockAfterPaywall,
    isLiveMotionEnabled,
    pendingAlbumUnlockAfterPaywall,
    isAlbumOpen,
  ]);

  // Active flow state (B-07b / B-08b / B-09 / B-10e / B-10e0 / B-10e1 / B-10e3 / B-10e4 / B-10e5 / B-10e6 / B-10)
  const identifyReqSeqRef = useRef(0);
  const [pendingAiIdentify, setPendingAiIdentify] = useState<{
    targetImageUrl: string;
    options?: {
      fromAlbum?: boolean;
      existingAlbumId?: string;
      isReanalysis?: boolean;
      useRecheckSheet?: boolean;
      deepVerify?: boolean;
      focusCropNote?: string;
      videoMeta?: {
        videoUrl: string;
        videoTrimStart: number;
        videoTrimEnd: number;
        videoDuration: number;
      };
    };
  } | null>(null);
  const [captureFlow, setCaptureFlow] = useState<CaptureFlowScreen>(null);
  const [confidenceTier, setConfidenceTier] = useState<'low' | 'very_low'>('low');
  const [activeShot, setActiveShot] = useState<CaptureShot | null>(null);
  const [candidateList, setCandidateList] = useState<CandidateOption[]>([]);
  const [selectedCandidateIndex, setSelectedCandidateIndex] = useState(0);
  const [isTipsExpanded, setIsTipsExpanded] = useState(true);
  const [isDirectEditSheetOpen, setIsDirectEditSheetOpen] = useState(false);
  const [isOtherSpeciesSheetOpen, setIsOtherSpeciesSheetOpen] = useState(false);
  const [directEditTarget, setDirectEditTarget] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [b07bPreviewUrl, setB07bPreviewUrl] = useState<string | null>(null);

  // B-10 3-step & manual confirm stages
  const [resultStage, setResultStage] = useState<'ready' | 'manual_confirm' | 'analyzing' | 'done'>('ready');
  const [registeredSpecimen, setRegisteredSpecimen] = useState<Specimen | null>(null);
  const [captureResultMeta, setCaptureResultMeta] = useState<{
    wasNewDiscovery: boolean;
    gainedXp: number;
    obsCount: number;
    leveledUp: boolean;
  } | null>(null);
  const [xpAnimationState, setXpAnimationState] = useState<{
    beforeExp: number;
    afterExp: number;
    animateToAfter: boolean;
  }>({ beforeExp: 0, afterExp: 0, animateToAfter: false });

  const closeCaptureResultSheet = (resetPhoto = false) => {
    const wasDone = captureFlow === 'result' && resultStage === 'done';
    setCaptureFlow(null);
    setIsOtherSpeciesSheetOpen(false);
    if (resetPhoto) setCustomPhotoUrl(null);
    if (wasDone) {
      onDismissCaptureDone?.();
    }
  };

  // Manual species picker (B-10e3)
  const [isManualSpeciesPickerOpen, setIsManualSpeciesPickerOpen] = useState(false);
  const [manualSearchQuery, setManualSearchQuery] = useState('');
  const [manualCategory, setManualCategory] = useState('all');
  const [pendingManualOption, setPendingManualOption] = useState<ManualSpeciesChoice | null>(null);
  const [remoteTaxaChoices, setRemoteTaxaChoices] = useState<ManualSpeciesChoice[]>([]);
  const [isSearchingRemoteTaxa, setIsSearchingRemoteTaxa] = useState(false);

  useEffect(() => {
    if (!isManualSpeciesPickerOpen) return;
    const q = manualSearchQuery.trim();
    if (!q) {
      setRemoteTaxaChoices([]);
      setIsSearchingRemoteTaxa(false);
      return;
    }
    const controller = new AbortController();
    setIsSearchingRemoteTaxa(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/taxa-search?q=${encodeURIComponent(q)}&category=${encodeURIComponent(manualCategory)}&lang=${encodeURIComponent(userStats?.language || 'ko')}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (json?.success && Array.isArray(json.results)) {
          const mapped: ManualSpeciesChoice[] = json.results.map((r: any) => ({
            id: String(r.id || `remote-${r.koreanName}`),
            koreanName: String(r.koreanName || r.englishName || r.scientificName || '').trim(),
            scientificName: String(r.scientificName || '').trim(),
            category: (r.category || 'others') as Specimen['category'],
            family: cleanFamilyName(r.family || ''),
            genus: String(r.genus || '').trim(),
            keyIdentification: String(r.keyIdentification || '').trim(),
            tags: Array.isArray(r.tags) ? r.tags : [],
            thumbnailUrl: r.thumbnailUrl || undefined,
          })).filter((c: ManualSpeciesChoice) => c.koreanName.length > 0);
          setRemoteTaxaChoices(mapped);
        }
      } catch {
        // Ignore abort/network errors gracefully
      } finally {
        setIsSearchingRemoteTaxa(false);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isManualSpeciesPickerOpen, manualSearchQuery, manualCategory, userStats?.language]);

  // Compute B-07b isolated cutout preview when direct edit target changes
  useEffect(() => {
    if (!isDirectEditSheetOpen || !activeShot?.imageUrl) {
      setB07bPreviewUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const cropped = await cropImageAtFocus(activeShot.imageUrl, directEditTarget, 0.56);
        const { cutoutUrl } = await createSafeCutoutPreview(cropped);
        if (!cancelled) {
          setB07bPreviewUrl(cutoutUrl || cropped);
        }
      } catch {
        if (!cancelled) setB07bPreviewUrl(activeShot.cutoutUrl || activeShot.imageUrl);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDirectEditSheetOpen, activeShot?.imageUrl, activeShot?.cutoutUrl, directEditTarget.x, directEditTarget.y]);

  // Quota / Paywall / Reanalysis / P15 states
  const [isFlow16LimitModalOpen, setIsFlow16LimitModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [offlineReason, setOfflineReason] = useState<'network' | 'timeout' | 'server'>('network');
  const [offlineDetailText, setOfflineDetailText] = useState<string | null>(null);
  const [reanalysisStatus, setReanalysisStatus] = useState<'idle' | 'reanalyzing' | 'done' | 'failed'>('idle');
  const [lastReanalysisArgs, setLastReanalysisArgs] = useState<{
    croppedUrl: string;
    isAlbum: boolean;
    existingAlbumId?: string;
    focusCropNote: string;
  } | null>(null);
  const [isTenSlotsCelebrationOpen, setIsTenSlotsCelebrationOpen] = useState(false);
  const [showStorageNotice, setShowStorageNotice] = useState<boolean>(() => {
    if (isOnboarding) return false;
    try {
      return localStorage.getItem('moalog_seen_storage_notice') !== 'true';
    } catch {
      return false;
    }
  });

  // Environment data (neutral until live geolocation + weather/OSM respond)
  const [liveCoords, setLiveCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [liveEnv, setLiveEnv] = useState<{
    name: string;
    city: string;
    district: string;
    country: string;
    temperature: string;
    weather: string;
  }>({
    name: '현재 위치',
    city: '',
    district: '',
    country: '대한민국',
    temperature: '',
    weather: '',
  });

  // Upload photo metadata
  const [uploadDate, setUploadDate] = useState(() => getFormattedNow().date);
  const [uploadTime, setUploadTime] = useState(() => getFormattedNow().time);
  const [uploadHasExifDate, setUploadHasExifDate] = useState(true);

  const collectedSpecimens = useMemo(
    () => (existingSpecimens || []).filter((s) => s.isCollected && !s.isPending && !s.isDeleted),
    [existingSpecimens]
  );
  const collectedCount = collectedSpecimens.length;
  const slotSummary = getFreeSlotSummary(userStats, collectedCount);
  const { under14: isUnder14, minor: isMinor, showShare } = getUnder14DesignFlags(userAccount);

  // Sync album to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ALBUM_STORAGE_KEY, JSON.stringify(storedAlbum));
    } catch {}
  }, [storedAlbum]);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 2800);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Real geolocation + weather on mount
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (cancelled) return;
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setLiveCoords({ lat, lng });
        let liveTemp = '';
        let liveWeather = '';
        let locName = '현재 위치';
        let city = '';
        let district = '';
        let country = '대한민국';

        await Promise.allSettled([
          (async () => {
            const res = await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code`,
              { signal: AbortSignal.timeout(6000) }
            );
            if (!res.ok) return;
            const data = await res.json();
            if (data?.current?.temperature_2m !== undefined) {
              const t = Math.round(data.current.temperature_2m);
              liveTemp = `${t}°C`;
              const code = data.current.weather_code;
              if (code === 0) liveWeather = '☀️ 맑음';
              else if (code >= 1 && code <= 3) liveWeather = '⛅ 구름 조금';
              else if (code >= 45 && code <= 48) liveWeather = '🌫️ 안개';
              else if (code >= 51 && code <= 67) liveWeather = '🌧️ 비';
              else if (code >= 71 && code <= 77) liveWeather = '❄️ 눈';
              else if (code >= 80 && code <= 99) liveWeather = '⛈️ 소나기';
            }
          })(),
          (async () => {
            const reqLang = userStats?.language || 'ko';
            const geoRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1&accept-language=${encodeURIComponent(reqLang)}`,
              { signal: AbortSignal.timeout(6000) }
            );
            if (!geoRes.ok) return;
            const geoData = await geoRes.json();
            const addr = geoData.address || {};
            const pickValidGeo = (...vals: Array<string | undefined>) =>
              vals.find((v) => {
                const t = (v || '').trim();
                return t.length > 1 && !/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(t);
              }) || '';
            locName =
              pickValidGeo(
                addr.park,
                addr.leisure,
                addr.suburb,
                addr.neighbourhood,
                addr.quarter,
                addr.town,
                addr.city
              ) || '현재 위치';
            city = pickValidGeo(addr.city, addr.province, addr.state);
            const subArea = pickValidGeo(addr.suburb, addr.borough);
            district = `${city} ${subArea}`.trim();
            if (addr.country) country = addr.country;
          })(),
        ]);

        if (!cancelled) {
          setLiveEnv({
            name: locName,
            city,
            district,
            country,
            temperature: liveTemp,
            weather: liveWeather,
          });
        }
      },
      () => {},
      { timeout: 5000, maximumAge: 60000 }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Camera WebRTC stream (videoRef stays mounted so stream attaches on first launch)
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    async function startCamera() {
      setCameraStatus('starting');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setHasCameraStream(false);
        setCameraStatus('unavailable');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: cameraFacingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        cameraStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setHasCameraStream(true);
          setCameraStatus('active');
        }
      } catch (err) {
        if (cancelled) return;
        cameraStreamRef.current = null;
        setHasCameraStream(false);
        const errName = (err as Error)?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraStatus('denied');
        } else {
          setCameraStatus('unavailable');
        }
      }
    }
    startCamera();
    return () => {
      cancelled = true;
      cameraStreamRef.current = null;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [cameraRetryTick, cameraFacingMode]);

  // Capture Album items: strictly unregistered captures (filter-free)
  const unregisteredAlbumItems = useMemo(() => {
    return storedAlbum
      .filter((item) => !item.isRegistered)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [storedAlbum]);

  const groupedAlbumSections = useMemo(() => {
    const groups: { label: string; items: StoredAlbumItem[] }[] = [];
    unregisteredAlbumItems.forEach((item) => {
      const label = getDateGroupLabel(item.createdAt);
      const found = groups.find((g) => g.label === label);
      if (found) found.items.push(item);
      else groups.push({ label, items: [item] });
    });
    return groups;
  }, [unregisteredAlbumItems]);

  const unregisteredAlbumCount = unregisteredAlbumItems.length;

  // Pinch zoom handlers
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStartDistanceRef.current = dist;
      startZoomScaleRef.current = zoomScale;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && touchStartDistanceRef.current !== null) {
      const currentDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = currentDist / touchStartDistanceRef.current;
      const next = Math.min(5.0, Math.max(0.7, startZoomScaleRef.current * factor));
      setZoomScale(Math.round(next * 10) / 10);
    }
  };

  const handleTouchEnd = () => {
    touchStartDistanceRef.current = null;
  };

  // Viewfinder tap focus
  const handleViewfinderClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isAnalyzing || captureFlow || isAlbumOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setFocusPoint({ x, y });
    lastFocusPercentRef.current = {
      x: Math.round(Math.max(5, Math.min(95, (x / rect.width) * 100))),
      y: Math.round(Math.max(5, Math.min(95, (y / rect.height) * 100))),
      isTap: true,
    };
    if (!isSilentMode) sounds.playTone(880, 0.05);
    setTimeout(() => setFocusPoint(null), 1300);
  };

  // Capture active WebRTC camera frame when live video stream is running
  const captureLiveVideoFrame = (): string | null => {
    const video = videoRef.current;
    if (!video || !hasCameraStream || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return null;
    }
    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const effectiveZoom = Math.max(1, zoomScale);
      const cropW = Math.round(vw / effectiveZoom);
      const cropH = Math.round(vh / effectiveZoom);
      const sx = Math.max(0, Math.round((vw - cropW) / 2));
      const sy = Math.max(0, Math.round((vh - cropH) / 2));

      const maxOut = 960;
      const scale = Math.min(1, maxOut / Math.max(cropW, cropH));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(cropW * scale));
      canvas.height = Math.max(1, Math.round(cropH * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.88);
    } catch {
      return null;
    }
  };

  const upsertAlbumItem = (newItem: StoredAlbumItem) => {
    if (!isProUser) return;
    setStoredAlbum((prev) => {
      const exists = prev.some((item) => item.id === newItem.id);
      if (exists) {
        return prev.map((item) => (item.id === newItem.id ? { ...item, ...newItem } : item));
      }
      return [newItem, ...prev.slice(0, 39)];
    });
  };

  // Core Vision identification pipeline (BioCLIP taxonomic classification via Claude Haiku Vision)
  const runIdentificationPipelineInner = async (
    targetImageUrl: string,
    options?: {
      fromAlbum?: boolean;
      existingAlbumId?: string;
      isReanalysis?: boolean;
      useRecheckSheet?: boolean;
      deepVerify?: boolean;
      focusCropNote?: string;
      videoMeta?: {
        videoUrl: string;
        videoTrimStart: number;
        videoTrimEnd: number;
        videoDuration: number;
      };
    }
  ) => {
    const reqSeq = ++identifyReqSeqRef.current;
    const focusInfo = lastFocusPercentRef.current;
    const nowMs = Date.now();
    const shotId = options?.existingAlbumId || `alb-${nowMs}`;
    const fromAlbum = Boolean(options?.fromAlbum);
    const isReanalysis = Boolean(options?.isReanalysis);
    const useRecheckSheet = Boolean(options?.useRecheckSheet);
    const deepVerify = Boolean(options?.deepVerify);
    const videoMeta = options?.videoMeta;
    if (deepVerify) {
      const quota = consumeDailyPrecisionQuota(isProUser);
      if (!quota.allowed) {
        setIsAnalyzing(false);
        setReanalysisStatus('idle');
        setIsOtherSpeciesSheetOpen(false);
        setToastMessage(`오늘 무료 정밀 판별(${quota.limit}회)을 모두 사용했어요.`);
        onOpenPaywall('chatbot_limit');
        return;
      }
    }
    setIsPreviewPlayingVideo(false);

    if (isReanalysis) {
      setReanalysisStatus('reanalyzing');
    } else {
      setReanalysisStatus('idle');
    }

    setScanningPreviewUrl(targetImageUrl);
    setAnalysisStageText(isReanalysis || deepVerify ? 'deep_scan' : 'scanning');
    setIsOtherSpeciesSheetOpen(false);
    setCandidateList([]);
    setSelectedCandidateIndex(0);

    // Kick off non-blocking cutout isolation & dominant palette extraction
    const cutoutPromise = createSafeCutoutPreview(targetImageUrl);
    cutoutPromise.then((cutoutData) => {
      if (reqSeq !== identifyReqSeqRef.current) return;
      if (!cutoutData.cutoutUrl && !cutoutData.colorPalette) return;
      setActiveShot((prev) =>
        prev && prev.id === shotId
          ? {
              ...prev,
              cutoutUrl: cutoutData.cutoutUrl || prev.cutoutUrl,
              species: {
                ...prev.species,
                colorPalette: cutoutData.colorPalette || prev.species.colorPalette,
              },
            }
          : prev
      );
    });

    if (useRecheckSheet) {
      setIsAnalyzing(false);
      setCaptureFlow('rechecking');
    } else {
      setIsAnalyzing(true);
    }

    const saveAsOfflineShot = async (
      reason: 'network' | 'timeout' | 'server' = 'network',
      detail?: string
    ) => {
      if (reqSeq !== identifyReqSeqRef.current) return;
      const cutoutData = await cutoutPromise;
      if (reqSeq !== identifyReqSeqRef.current) return;
      const offlineAlbumItem: StoredAlbumItem = {
        id: shotId,
        imageUrl: targetImageUrl,
        createdAt: nowMs,
        speciesName: '미확인',
        scientificName: '',
        category: 'plants',
        family: '',
        genus: '',
        confidence: 0,
        isLive: Boolean((isLiveMotionEnabled && isProUser) || videoMeta?.videoUrl),
        isRegistered: false,
        videoUrl: videoMeta?.videoUrl,
        videoTrimStart: videoMeta?.videoTrimStart,
        videoTrimEnd: videoMeta?.videoTrimEnd,
        videoDuration: videoMeta?.videoDuration,
      };
      if (isProUser) {
        upsertAlbumItem(offlineAlbumItem);
      } else {
        pendingOfflineAlbumItemRef.current = offlineAlbumItem;
      }
      setActiveShot({
        id: shotId,
        imageUrl: targetImageUrl,
        cutoutUrl: cutoutData.cutoutUrl,
        createdAt: nowMs,
        species: createEmptySpeciesData({
          colorPalette: cutoutData.colorPalette,
        }),
        isAlbum: fromAlbum,
        isLive: offlineAlbumItem.isLive,
        zoomScale,
        focusPoint: { x: focusInfo.x, y: focusInfo.y },
        focusAfMode: focusInfo.isTap ? 'Spot Tap-AF' : 'Auto Multi-AF',
        confidence: 0,
        isRegistered: false,
        videoUrl: videoMeta?.videoUrl,
        videoTrimStart: videoMeta?.videoTrimStart,
        videoTrimEnd: videoMeta?.videoTrimEnd,
        videoDuration: videoMeta?.videoDuration,
      });
      setOfflineReason(reason);
      setOfflineDetailText(detail || null);
      setIsAnalyzing(false);
      setCaptureFlow('offline');
    };

    // Offline check (B-09)
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setTimeout(() => {
        saveAsOfflineShot('network');
      }, 550);
      return;
    }

    let qualityReport: ImageQualityReport = {
      qualityScore: 85,
      isLowQuality: false,
      issues: [],
      width: 800,
      height: 800,
      meanLuminance: 128,
      sharpnessVariance: 24,
    };

    try {
      const [assessed, encoded] = await Promise.all([
        assessImageQuality(targetImageUrl),
        imageUrlToBase64(targetImageUrl),
      ]);
      if (reqSeq !== identifyReqSeqRef.current) return;
      qualityReport = assessed;

      let finalResult: any = null;
      const stage1Engine = 'bioclip';
      let stage2Engine = 'bioclip';
      const escalationReasons: string[] = [];
      if (qualityReport.isLowQuality) escalationReasons.push(...qualityReport.issues);

      setAnalysisStageText('deep_scan');
      try {
        const requestPayload = JSON.stringify({
          imageBase64: encoded?.base64,
          photoUrl: encoded?.base64 ? undefined : targetImageUrl,
          mimeType: encoded?.mimeType || 'image/jpeg',
          imageQualityIssues: qualityReport.issues,
          focusCropNote: options?.focusCropNote || '',
          deepVerify,
          lat: isUnder14 ? undefined : liveCoords?.lat,
          lng: isUnder14 ? undefined : liveCoords?.lng,
          timestamp: isUnder14 ? undefined : new Date().toISOString(),
          persona: currentPersona || 'general',
          language: userStats?.language || 'ko',
          regionMode: 'auto',
          isUnder14,
          isMinor,
        });

        let s2Res = await fetch('/api/identify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(40000) : undefined,
          body: requestPayload,
        });

        if ((s2Res.status === 502 || s2Res.status === 503) && reqSeq === identifyReqSeqRef.current) {
          await new Promise((r) => setTimeout(r, 450));
          if (reqSeq !== identifyReqSeqRef.current) return;
          s2Res = await fetch('/api/identify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(40000) : undefined,
            body: requestPayload,
          });
        }

        if (reqSeq !== identifyReqSeqRef.current) return;

        if (s2Res.ok) {
          const s2Json = await s2Res.json().catch(() => null);
          if (s2Json?.success && s2Json.data) {
            finalResult = s2Json.data;
            stage2Engine = s2Json.engine || 'bioclip';
          }
        } else {
          const errJson = await s2Res.json().catch(() => null);
          const serverMsg = typeof errJson?.error === 'string' ? errJson.error : undefined;
          setIsAnalyzing(false);
          if (isReanalysis || useRecheckSheet) {
            setReanalysisStatus('failed');
            setCaptureFlow('reanalysis_failed');
            return;
          }
          await saveAsOfflineShot(
            s2Res.status === 429 ? 'server' : 'server',
            serverMsg || (s2Res.status === 429 ? '요청이 많아 잠시 쉬고 있어요. 보관함에서 다시 확인할 수 있어요.' : undefined)
          );
          return;
        }
      } catch (err) {
        if (reqSeq !== identifyReqSeqRef.current) return;
        setIsAnalyzing(false);
        if (isReanalysis || useRecheckSheet) {
          setReanalysisStatus('failed');
          setCaptureFlow('reanalysis_failed');
          return;
        }
        const isTimeout = (err as Error)?.name === 'TimeoutError' || (err as Error)?.name === 'AbortError';
        const isNetOffline = typeof navigator !== 'undefined' && !navigator.onLine;
        await saveAsOfflineShot(isTimeout ? 'timeout' : isNetOffline ? 'network' : 'server');
        return;
      }

      if (reqSeq !== identifyReqSeqRef.current) return;
      setIsAnalyzing(false);

      if (!finalResult) {
        if (isReanalysis || useRecheckSheet) {
          setReanalysisStatus('failed');
          setCaptureFlow('reanalysis_failed');
          return;
        }
        await saveAsOfflineShot('server');
        return;
      }

      if (isReanalysis || useRecheckSheet) {
        setReanalysisStatus('done');
      }

      if (finalResult.isHuman) {
        setCaptureFlow(null);
        setToastMessage('인물 사진은 도감에 등록할 수 없어요.');
        return;
      }

      const cutoutData = await cutoutPromise;
      if (reqSeq !== identifyReqSeqRef.current) return;

      const finalConf = typeof finalResult.confidence === 'number' ? Math.round(finalResult.confidence) : 0;
      const hasOrganism = finalResult.hasOrganism !== false;

      // B-08b: Empty space or recognition failed
      if (!hasOrganism || !finalResult.koreanName || finalConf < 35) {
        upsertAlbumItem({
          id: shotId,
          imageUrl: targetImageUrl,
          createdAt: nowMs,
          speciesName: '미확인',
          scientificName: '',
          category: 'plants',
          family: '',
          genus: '',
          confidence: finalConf,
          isLive: Boolean((isLiveMotionEnabled && isProUser) || videoMeta?.videoUrl),
          isRegistered: false,
          videoUrl: videoMeta?.videoUrl,
          videoTrimStart: videoMeta?.videoTrimStart,
          videoTrimEnd: videoMeta?.videoTrimEnd,
          videoDuration: videoMeta?.videoDuration,
        });
        setActiveShot({
          id: shotId,
          imageUrl: targetImageUrl,
          cutoutUrl: cutoutData.cutoutUrl,
          createdAt: nowMs,
          species: createEmptySpeciesData({
            confidence: finalConf,
            colorPalette: cutoutData.colorPalette,
          }),
          isAlbum: fromAlbum,
          isLive: Boolean((isLiveMotionEnabled && isProUser) || videoMeta?.videoUrl),
          zoomScale,
          focusPoint: { x: focusInfo.x, y: focusInfo.y },
          focusAfMode: focusInfo.isTap ? 'Spot Tap-AF' : 'Auto Multi-AF',
          confidence: finalConf,
          identificationMeta: {
            stage1Engine,
            stage2Engine,
            escalatedToGemini: true,
            escalationReasons,
            imageQualityScore: qualityReport.qualityScore,
          },
          isRegistered: false,
          videoUrl: videoMeta?.videoUrl,
          videoTrimStart: videoMeta?.videoTrimStart,
          videoTrimEnd: videoMeta?.videoTrimEnd,
          videoDuration: videoMeta?.videoDuration,
        });
        setCaptureFlow('not_found');
        return;
      }

      const finalName = finalResult.koreanName;
      const finalSci = finalResult.scientificName || '';
      const finalCat = (finalResult.category || 'plants') as Specimen['category'];
      const finalFamily = cleanFamilyName(finalResult.family || '');
      const finalGenus = finalResult.genus || (finalSci ? finalSci.split(' ')[0] : '');
      const activeLang = userStats?.language || 'ko';
      const resolvedLocalizedNames: Partial<Record<SupportedLanguage, string>> = {};
      if (finalResult.koreanName) resolvedLocalizedNames.ko = finalResult.koreanName;
      if (finalResult.englishName) resolvedLocalizedNames.en = finalResult.englishName;
      if (finalResult.localizedName) resolvedLocalizedNames[activeLang] = finalResult.localizedName;

      if (finalResult.localizedName) {
        registerLocalizedSpeciesName({
          scientificName: finalSci,
          koreanName: finalName,
          language: activeLang,
          name: finalResult.localizedName,
        });
      }
      if (finalResult.englishName) {
        registerLocalizedSpeciesName({
          scientificName: finalSci,
          koreanName: finalName,
          language: 'en',
          name: finalResult.englishName,
        });
      }

      const identifiedSpecies = createEmptySpeciesData({
        name: finalName,
        englishName: finalResult.englishName || '',
        localizedNames: resolvedLocalizedNames,
        scientific: finalSci,
        category: finalCat,
        family: finalFamily,
        genus: finalGenus,
        confidence: finalConf,
        colorPalette: cutoutData.colorPalette || ['#4D7C0F', '#EAB308', '#14532D'],
        taxonomyPath: Array.isArray(finalResult.taxonomyPath) ? finalResult.taxonomyPath : [],
        traitChips: Array.isArray(finalResult.traitChips) ? finalResult.traitChips : [],
        habitatType: finalResult.habitatType || '',
        wikiSummary: finalResult.wikiSummary || '',
        wikiUrl: finalResult.wikiUrl || '',
        seasonalTip: finalResult.seasonalTip || '',
      });

      const shotObj: CaptureShot = {
        id: shotId,
        imageUrl: targetImageUrl,
        cutoutUrl: cutoutData.cutoutUrl,
        isManualSelected: false,
        createdAt: nowMs,
        species: identifiedSpecies,
        isAlbum: fromAlbum,
        isLive: Boolean((isLiveMotionEnabled && isProUser) || videoMeta?.videoUrl),
        zoomScale,
        focusPoint: { x: focusInfo.x, y: focusInfo.y },
        focusAfMode: focusInfo.isTap ? 'Spot Tap-AF' : 'Auto Multi-AF',
        confidence: finalConf,
        identificationMeta: {
          stage1Engine,
          stage2Engine,
          escalatedToGemini: true,
          escalationReasons,
          imageQualityScore: qualityReport.qualityScore,
        },
        isRegistered: false,
        hasUploadDate: fromAlbum ? uploadHasExifDate : true,
        videoUrl: videoMeta?.videoUrl,
        videoTrimStart: videoMeta?.videoTrimStart,
        videoTrimEnd: videoMeta?.videoTrimEnd,
        videoDuration: videoMeta?.videoDuration,
      };

      if (userStats) {
        const q1 = recordDailyQuestProgress('capture_any', 1, userStats, userAccount, slotSummary.isFull);
        const q2 = recordDailyQuestProgress('scan_two', 1, userStats, userAccount, slotSummary.isFull);
        const q3 =
          finalCat === 'plants'
            ? recordDailyQuestProgress('plant_capture', 1, userStats, userAccount, slotSummary.isFull)
            : { xpGained: 0 };
        const totalQXp = q1.xpGained + q2.xpGained + q3.xpGained;
        if (totalQXp > 0 && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('moalog_xp_earned', { detail: { xp: totalQXp } }));
        }
      }

      upsertAlbumItem({
        id: shotId,
        imageUrl: targetImageUrl,
        createdAt: nowMs,
        speciesName: finalName,
        scientificName: finalSci,
        category: finalCat,
        family: finalFamily,
        genus: finalGenus,
        confidence: finalConf,
        isLive: shotObj.isLive,
        isRegistered: false,
        videoUrl: videoMeta?.videoUrl,
        videoTrimStart: videoMeta?.videoTrimStart,
        videoTrimEnd: videoMeta?.videoTrimEnd,
        videoDuration: videoMeta?.videoDuration,
      });

      const apiCandidates = Array.isArray(finalResult.candidates) ? finalResult.candidates : [];
      const parsedCandidates: CandidateOption[] = apiCandidates
        .filter((c: any) => c && c.koreanName)
        .slice(0, 3)
        .map((c: any, idx: number) => ({
          koreanName: c.koreanName,
          scientificName: c.scientificName || '',
          category: (c.category || finalCat) as Specimen['category'],
          family: cleanFamilyName(c.family || finalFamily || ''),
          genus: c.genus || '',
          keyIdentification: c.keyIdentification || '',
          tags: Array.isArray(c.tags) ? c.tags : [],
          percent:
            typeof c.confidence === 'number' && c.confidence > 0
              ? Math.round(c.confidence)
              : idx === 0
              ? Math.max(finalConf, 55)
              : Math.max(10, Math.round((100 - finalConf) / Math.max(1, apiCandidates.length - 1))),
        }));

      // Keep only genuine AI identification candidates (no unrelated encyclopedia padding)
      if (finalConf < 80) {
        const hasPrimary = parsedCandidates.some((c) => c.koreanName === finalName);
        if (!hasPrimary) {
          parsedCandidates.unshift({
            koreanName: finalName,
            scientificName: finalSci,
            category: finalCat,
            family: finalFamily,
            genus: finalGenus,
            keyIdentification: finalResult.wikiSummary || '',
            tags: identifiedSpecies.traitChips,
            percent: Math.max(36, Math.min(78, finalConf)),
          });
        }
      }

      setCandidateList(parsedCandidates.slice(0, 3));
      setActiveShot(shotObj);

      // B-10e5: Very low confidence (35..59%) -> Family/category level guess + unselected candidates
      if (finalConf < 60) {
        setConfidenceTier('very_low');
        setSelectedCandidateIndex(-1);
        setCaptureFlow('candidates');
        return;
      }

      // B-10e: Low-medium confidence (60..79%) -> Top 1 pre-selected candidates
      if (finalConf < 80) {
        setConfidenceTier('low');
        setSelectedCandidateIndex(0);
        setCaptureFlow('candidates');
        return;
      }

      // B-10: High confidence (>= 80%) -> Ready-to-register sheet
      setResultStage('ready');
      setRegisteredSpecimen(null);
      setCaptureResultMeta(null);
      setCaptureFlow('result');
    } catch {
      if (reqSeq !== identifyReqSeqRef.current) return;
      setIsAnalyzing(false);
      if (isReanalysis || useRecheckSheet) {
        setReanalysisStatus('failed');
        setCaptureFlow('reanalysis_failed');
        return;
      }
      await saveAsOfflineShot(typeof navigator !== 'undefined' && !navigator.onLine ? 'network' : 'server');
    }
  };

  const runIdentificationPipeline = async (
    targetImageUrl: string,
    options?: {
      fromAlbum?: boolean;
      existingAlbumId?: string;
      isReanalysis?: boolean;
      useRecheckSheet?: boolean;
      deepVerify?: boolean;
      focusCropNote?: string;
      videoMeta?: {
        videoUrl: string;
        videoTrimStart: number;
        videoTrimEnd: number;
        videoDuration: number;
      };
    }
  ) => {
    if (!hasAiDataConsent(userStats)) {
      setPendingAiIdentify({ targetImageUrl, options });
      return;
    }
    return runIdentificationPipelineInner(targetImageUrl, options);
  };

  // Record real PRO Live 3-second motion clip from WebRTC stream (falls back cleanly to frame if unsupported)
  const recordProLiveClip = (
    stream: MediaStream,
    fallbackImgUrl: string
  ): Promise<{ videoUrl?: string; duration: number }> => {
    return new Promise((resolve) => {
      if (typeof MediaRecorder === 'undefined') {
        resolve({ duration: 3.0 });
        return;
      }

      const preferredTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
        'video/mp4',
      ];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      const chunks: BlobPart[] = [];
      let stopTimer: number | null = null;
      const startedAt = Date.now();

      try {
        const recorder = mimeType
          ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 680_000 })
          : new MediaRecorder(stream, { videoBitsPerSecond: 680_000 });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = () => {
          if (stopTimer) window.clearTimeout(stopTimer);
          mediaRecorderRef.current = null;
          const elapsedSec = Math.max(0.8, Math.min(4.5, (Date.now() - startedAt) / 1000));
          const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' });
          if (blob.size <= 0) {
            resolve({ duration: elapsedSec });
            return;
          }
          if (blob.size <= 1_800_000) {
            const reader = new FileReader();
            reader.onloadend = () => {
              resolve({
                videoUrl: typeof reader.result === 'string' ? reader.result : URL.createObjectURL(blob),
                duration: Number(elapsedSec.toFixed(2)),
              });
            };
            reader.onerror = () => {
              resolve({
                videoUrl: URL.createObjectURL(blob),
                duration: Number(elapsedSec.toFixed(2)),
              });
            };
            reader.readAsDataURL(blob);
          } else {
            resolve({
              videoUrl: URL.createObjectURL(blob),
              duration: Number(elapsedSec.toFixed(2)),
            });
          }
        };

        recorder.onerror = () => {
          if (stopTimer) window.clearTimeout(stopTimer);
          mediaRecorderRef.current = null;
          resolve({ duration: 3.0 });
        };

        recorder.start(150);
        stopTimer = window.setTimeout(() => {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }, 3000);
      } catch {
        mediaRecorderRef.current = null;
        void fallbackImgUrl;
        resolve({ duration: 3.0 });
      }
    });
  };

  // Shutter trigger (B-01 -> immediate capture via WebRTC or native camera)
  const handleShutterClick = async () => {
    if (isAnalyzing) return;

    // Allow tapping shutter while recording PRO live video to finish early
    if (isRecordingLive) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    const liveFrame = !customPhotoUrl ? captureLiveVideoFrame() : null;
    const imgUrl = customPhotoUrl || liveFrame;

    // If live WebRTC camera isn't running yet, launch direct native camera capture immediately
    if (!imgUrl) {
      cameraInputRef.current?.click();
      return;
    }

    const shouldFlash = flashSetting === 'on' || flashSetting === 'auto';
    if (!isSilentMode) sounds.playShutter();
    else sounds.triggerHaptic(40);
    setIsShutterFired(true);
    setTimeout(() => setIsShutterFired(false), shouldFlash ? 240 : 120);

    if (isLiveActive && !customPhotoUrl) {
      setIsRecordingLive(true);
      const squareCover = await cropImageCenterSquareDataUrl(imgUrl, 1080, 0.9);
      const stream = cameraStreamRef.current;
      if (stream) {
        const rec = await recordProLiveClip(stream, squareCover);
        setIsRecordingLive(false);
        runIdentificationPipeline(squareCover, {
          fromAlbum: false,
          videoMeta: rec.videoUrl
            ? {
                videoUrl: rec.videoUrl,
                videoTrimStart: 0,
                videoTrimEnd: rec.duration,
                videoDuration: rec.duration,
              }
            : undefined,
        });
      } else {
        setTimeout(() => {
          setIsRecordingLive(false);
          runIdentificationPipeline(squareCover, { fromAlbum: false });
        }, 720);
      }
      return;
    }

    runIdentificationPipeline(imgUrl, { fromAlbum: Boolean(customPhotoUrl) });
  };

  // PRO video file upload handler (lets PRO users pick a video clip from album & edit/cover-pick)
  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isProUser) {
      onOpenPaywall('live_photo');
      return;
    }

    const now = getFormattedNow();
    setUploadDate(now.date);
    setUploadTime(now.time);
    setUploadHasExifDate(true);

    try {
      const objectUrl = URL.createObjectURL(file);
      const videoUrlForSave = await new Promise<string>((resolve) => {
        if (file.size <= 1_800_000) {
          const reader = new FileReader();
          reader.onloadend = () =>
            resolve(typeof reader.result === 'string' ? reader.result : objectUrl);
          reader.onerror = () => resolve(objectUrl);
          reader.readAsDataURL(file);
        } else {
          resolve(objectUrl);
        }
      });

      const probe = document.createElement('video');
      probe.muted = true;
      probe.playsInline = true;
      probe.preload = 'auto';
      probe.src = videoUrlForSave;

      await new Promise<void>((resolve) => {
        const done = () => resolve();
        probe.onloadeddata = done;
        probe.onerror = done;
        window.setTimeout(done, 2500);
      });

      const dur = Number.isFinite(probe.duration) && probe.duration > 0.3 ? Math.min(15, probe.duration) : 3.0;
      const frame = await extractSquareFrameFromVideo(probe, 1080);
      if (!frame) {
        setToastMessage('동영상에서 장면을 불러오지 못했어요.');
        return;
      }

      setCustomPhotoUrl(frame);
      setIsAlbumOpen(false);
      setCaptureFlow(null);
      runIdentificationPipeline(frame, {
        fromAlbum: true,
        videoMeta: {
          videoUrl: videoUrlForSave,
          videoTrimStart: 0,
          videoTrimEnd: Number(dur.toFixed(2)),
          videoDuration: Number((probe.duration && Number.isFinite(probe.duration) ? probe.duration : dur).toFixed(2)),
        },
      });
    } catch {
      setToastMessage('동영상을 불러오지 못했어요.');
    }
  };

  // File / Camera capture handler (distinguishes native camera shoot vs photo library import)
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    source: 'gallery' | 'camera' = 'gallery'
  ) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    const isDirectCamera = source === 'camera';
    if (!isDirectCamera && files.length > 1 && !isProUser) {
      setPendingAlbumUnlockAfterPaywall(true);
      setToastMessage('여러 장을 담아두는 촬영 앨범은 PRO 전용이에요.');
      onOpenPaywall('capture_album');
      return;
    }
    const firstFile = files[0];
    let resolvedExifDate = true;
    if (isDirectCamera) {
      const now = getFormattedNow();
      setUploadDate(now.date);
      setUploadTime(now.time);
      setUploadHasExifDate(true);
    } else {
      const hasExifDate = await checkFileHasExifCaptureDate(firstFile);
      resolvedExifDate = hasExifDate;
      setUploadHasExifDate(hasExifDate);
      if (hasExifDate && firstFile.lastModified) {
        const d = new Date(firstFile.lastModified);
        setUploadDate(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`);
        setUploadTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
      } else if (!hasExifDate) {
        setUploadDate('');
        setUploadTime('');
      } else {
        const now = getFormattedNow();
        setUploadDate(now.date);
        setUploadTime(now.time);
      }
    }

    try {
      const isOptimizedQuality = userStats?.photoQuality === 'optimized';
      const maxDim = isOptimizedQuality ? 1024 : 1600;
      const jpegQ = isOptimizedQuality ? 0.78 : 0.9;
      const cleanUrls = await Promise.all(files.map((file) => stripExifFromImageFile(file, maxDim, jpegQ)));

      // Multi-file photo library upload: auto 1:1 center-crop & store to unregistered album
      if (cleanUrls.length > 1) {
        const squaredUrls = await Promise.all(
          cleanUrls.map((url) => cropImageCenterSquareDataUrl(url, 1200, jpegQ))
        );
        const baseTs = Date.now();
        squaredUrls.forEach((url, idx) => {
          upsertAlbumItem({
            id: `alb-${baseTs + idx}`,
            imageUrl: url,
            createdAt: baseTs + idx,
            speciesName: '미확인',
            scientificName: '',
            category: 'plants',
            family: '',
            genus: '',
            confidence: 0,
            isLive: isLiveMotionEnabled && isProUser,
            isRegistered: false,
          });
        });
        setToastMessage(`${squaredUrls.length}장을 1:1 비율로 맞춰 앨범에 담았어요 · 등록 전 ${unregisteredAlbumCount + squaredUrls.length}장`);
        setIsAlbumOpen(true);
        return;
      }

      const cleanUrl = cleanUrls[0];
      if (isDirectCamera) {
        const shouldFlash = flashSetting === 'on' || flashSetting === 'auto';
        if (!isSilentMode) sounds.playShutter();
        else sounds.triggerHaptic(40);
        setIsShutterFired(true);
        setTimeout(() => setIsShutterFired(false), shouldFlash ? 240 : 120);
        setCustomPhotoUrl(null);
        setIsAlbumOpen(false);
        setCaptureFlow(null);
        runIdentificationPipeline(cleanUrl, { fromAlbum: false });
        return;
      }

      // Single photo from album: open 1:1 square crop modal before analyzing
      setIsAlbumOpen(false);
      setCaptureFlow(null);
      setPendingGalleryCrop({ imageUrl: cleanUrl, hasExifDate: resolvedExifDate });
    } catch {
      setToastMessage('사진을 불러오지 못했어요.');
    }
  };

  // Complete registration from B-10 ('ready' | 'manual_confirm' -> 'analyzing' -> 'done')
  const handleRegisterSpecimenFromResult = async (overrideShot?: CaptureShot) => {
    const targetShot = overrideShot || activeShot;
    if (!targetShot) return;

    const aiData = targetShot.species;
    const displayName = aiData.name || '자연 생물';
    const displayScientific = aiData.scientific || '';
    const displayCategory = aiData.category || 'plants';
    const displayFamily = cleanFamilyName(aiData.family) || '자연생물과';
    const displayGenus = aiData.genus || (displayScientific ? displayScientific.split(' ')[0] : '');

    const existingMatch = existingSpecimens.find((s) =>
      isSameSpecimenIdentity(
        { koreanName: s.koreanName, scientificName: s.scientificName },
        { koreanName: displayName, scientificName: displayScientific }
      )
    );
    const isNewDiscovery = !existingMatch || !existingMatch.isCollected || existingMatch.isPending;

    // Dynamic free-slot limit check before registration (10 base + referral bonus slots)
    if (!isProUser && collectedCount >= slotSummary.totalFreeSlots && (!existingMatch || !existingMatch.isCollected)) {
      const tempObs: Observation = {
        id: `obs-${Date.now()}`,
        date: targetShot.isAlbum ? uploadDate : getFormattedNow().date,
        time: targetShot.isAlbum ? uploadTime : getFormattedNow().time,
        location: `${liveEnv.name} (${liveEnv.district})`,
        weather: liveEnv.weather,
        temperature: liveEnv.temperature,
        photoUrl: targetShot.imageUrl,
        seasonLabel: targetShot.isAlbum ? '앨범 기록' : '실시간 포착',
        isCapturedWithLens: !targetShot.isAlbum,
        focusPoint: targetShot.focusPoint,
        focusAfMode: targetShot.focusAfMode,
        identificationMeta: targetShot.identificationMeta,
        videoUrl: targetShot.videoUrl,
        videoTrimStart: targetShot.videoTrimStart,
        videoTrimEnd: targetShot.videoTrimEnd,
        videoDuration: targetShot.videoDuration,
        isLiveVideo: Boolean(targetShot.videoUrl),
      };
      const pendingSp: Specimen = {
        id: `sp-${Date.now()}`,
        number: allocateMonotonicDexNumber(existingSpecimens),
        koreanName: displayName,
        scientificName: displayScientific,
        category: displayCategory,
        family: displayFamily,
        genus: displayGenus,
        isCollected: false,
        isPending: true,
        isLive: Boolean(targetShot.isLive || targetShot.videoUrl),
        confidence: targetShot.confidence || 96,
        stickerImage: targetShot.cutoutUrl || targetShot.imageUrl,
        originalImage: targetShot.imageUrl,
        colorPalette: aiData.colorPalette || ['#4D7C0F', '#EAB308', '#14532D'],
        taxonomyPath: aiData.taxonomyPath || [displayName],
        traitChips: aiData.traitChips || ['야생 생물'],
        habitatType: aiData.habitatType || liveEnv.name,
        wikiSummary: aiData.wikiSummary || '',
        wikiUrl: aiData.wikiUrl || '',
        seasonalTip: aiData.seasonalTip || '',
        observations: [tempObs],
        locationCoord: {
          name: liveEnv.name,
          city: liveEnv.city,
          district: liveEnv.district,
          country: liveEnv.country || '대한민국',
          environmentType: 'urban_park',
          x: 52,
          y: 56,
        },
      };
      setRegisteredSpecimen(pendingSp);
      setIsFlow16LimitModalOpen(true);
      return;
    }

    // Enter B-10 'analyzing' stage
    setResultStage('analyzing');
    sounds.playSwoosh();

    const prevExp = userStats?.exp ?? collectedCount * NEW_SPECIES_XP_REWARD;
    const isAlbumMissingDate = targetShot.isAlbum && targetShot.hasUploadDate === false;
    let gainedXp = 0;
    if (isNewDiscovery && !isAlbumMissingDate) {
      try {
        const todayKey = new Date().toISOString().slice(0, 10);
        const stored = JSON.parse(localStorage.getItem('moalog_daily_new_xp') || '{}');
        const dailyCount = stored.date === todayKey && typeof stored.count === 'number' ? stored.count : 0;
        if (dailyCount < DAILY_NEW_SPECIES_XP_CAP) {
          gainedXp = NEW_SPECIES_XP_REWARD;
        }
      } catch {
        gainedXp = NEW_SPECIES_XP_REWARD;
      }
    }
    const nextExp = prevExp + gainedXp;

    // Request real Claude Haiku photo art appraisal (/api/analyze-photo-art) while analyzing spinner shows
    let finalDetails: Observation['photoScoreDetails'] | undefined;
    let finalScore: number | undefined;
    let finalGrade: Observation['photoGrade'] | undefined;
    let finalReview: string | undefined;

    try {
      const encoded = await imageUrlToBase64(targetShot.imageUrl);
      const artRes = await fetch('/api/analyze-photo-art', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: encoded?.base64,
          photoUrl: encoded?.base64 ? undefined : targetShot.imageUrl,
          mimeType: encoded?.mimeType || 'image/jpeg',
          koreanName: displayName,
          scientificName: displayScientific,
          category: displayCategory,
          location: isUnder14 ? '' : `${liveEnv.name} (${liveEnv.district})`,
          habitatType: aiData.habitatType || liveEnv.name,
          weather: liveEnv.weather,
          date: isUnder14 ? '' : (targetShot.isAlbum ? uploadDate : getFormattedNow().date),
          language: userStats?.language || 'ko',
          isUnder14,
          isMinor,
        }),
      });
      if (artRes.ok) {
        const artJson = await artRes.json();
        const art = artJson?.data;
        if (artJson?.success && art && typeof art.scale === 'number' && typeof art.gaze === 'number' && typeof art.background === 'number' && typeof art.sharpness === 'number') {
          const looksLegacy25 = Math.max(art.scale, art.gaze, art.background, art.sharpness) <= 25 && (art.total === undefined || art.total > 25);
          const clamp100 = (n: number) => Math.min(100, Math.max(0, Math.round(looksLegacy25 ? n * 4 : n)));
          finalDetails = {
            scale: clamp100(art.scale),
            gaze: clamp100(art.gaze),
            background: clamp100(art.background),
            sharpness: clamp100(art.sharpness),
          };
          finalScore = Math.round((finalDetails.scale + finalDetails.gaze + finalDetails.background + finalDetails.sharpness) / 4);
          finalGrade = computePhotoGrade(finalScore);
          finalReview = art.oneLineReview || art.feedbackTip || undefined;
        } else if (artJson?.success && art && typeof art.total === 'number') {
          finalScore = Math.min(100, Math.max(0, Math.round(art.total)));
          finalGrade = computePhotoGrade(finalScore);
          finalReview = art.oneLineReview || art.feedbackTip || undefined;
        }
      }
      } catch {
        // Offline / API error: leave photoScore undefined instead of fabricating fake scores
      }

    const formattedLocation = liveEnv.district
      ? `${liveEnv.name} (${liveEnv.district})`
      : liveEnv.name || '현재 위치';

    const newObs: Observation = {
      id: `obs-${Date.now()}`,
      date: targetShot.isAlbum ? uploadDate : getFormattedNow().date,
      time: targetShot.isAlbum ? uploadTime : getFormattedNow().time,
      location: formattedLocation,
      weather: targetShot.isAlbum ? '' : liveEnv.weather,
      temperature: targetShot.isAlbum ? '' : liveEnv.temperature,
      photoUrl: targetShot.imageUrl,
      isRepresentative: true,
      seasonLabel: targetShot.isAlbum ? '앨범 기록' : '실시간 포착',
      isCapturedWithLens: !targetShot.isAlbum,
      focusPoint: targetShot.focusPoint,
      focusAfMode: targetShot.focusAfMode,
      photoScore: finalScore,
      photoScoreDetails: finalDetails,
      photoGrade: finalGrade,
      aiOneLineReview: finalReview,
      identificationMeta: targetShot.identificationMeta,
      videoUrl: targetShot.videoUrl,
      videoTrimStart: targetShot.videoTrimStart,
      videoTrimEnd: targetShot.videoTrimEnd,
      videoDuration: targetShot.videoDuration,
      isLiveVideo: Boolean(targetShot.videoUrl),
    };

    const isAnimal = ['birds', 'mammals', 'insects', 'amphibians', 'reptiles', 'fishes'].includes(displayCategory);
    const defaultTax = [isAnimal ? '동물계' : '식물계', displayFamily, displayName];

    const prevObservations = (existingMatch?.observations || []).map((obs) => ({
      ...obs,
      isRepresentative: false,
    }));
    if (existingMatch?.isCollected && existingMatch?.originalImage && prevObservations.length === 0) {
      prevObservations.push({
        id: `obs-origin-${existingMatch.id}`,
        date: getFormattedNow().date,
        time: getFormattedNow().time,
        location: existingMatch.locationCoord?.name || existingMatch.habitatType || '야생 생태 관찰지',
        weather: '',
        temperature: '',
        photoUrl: existingMatch.originalImage,
        isRepresentative: false,
        memo: '기존 관찰 사진',
      });
    }

    const specimenToSave: Specimen = {
      id: existingMatch ? existingMatch.id : `sp-${Date.now()}`,
      number: existingMatch ? existingMatch.number : allocateMonotonicDexNumber(existingSpecimens),
      koreanName: displayName,
      englishName: aiData.englishName || existingMatch?.englishName,
      localizedNames: {
        ...(existingMatch?.localizedNames || {}),
        ...(aiData.localizedNames || {}),
      },
      scientificName: displayScientific,
      category: displayCategory,
      family: displayFamily,
      genus: displayGenus,
      isCollected: true,
      isPending: false,
      isLive: Boolean(targetShot.isLive || targetShot.videoUrl || existingMatch?.isLive),
      confidence: targetShot.confidence || 96,
      stickerImage: targetShot.cutoutUrl || targetShot.imageUrl,
      originalImage: targetShot.imageUrl,
      colorPalette: aiData.colorPalette || ['#4D7C0F', '#EAB308', '#14532D'],
      taxonomyPath: aiData.taxonomyPath || defaultTax,
      traitChips: aiData.traitChips || ['야생 생물'],
      habitatType: aiData.habitatType || liveEnv.name,
      wikiSummary: aiData.wikiSummary || `${displayName} 관찰 기록입니다.`,
      wikiUrl: aiData.wikiUrl || '',
      seasonalTip: aiData.seasonalTip || '',
      observations: existingMatch ? [newObs, ...prevObservations] : [newObs],
      locationCoord: {
        name: liveEnv.name,
        city: liveEnv.city,
        district: liveEnv.district,
        country: liveEnv.country || '대한민국',
        lat: liveCoords?.lat,
        lng: liveCoords?.lng,
        environmentType: 'urban_park',
        x: 52,
        y: 58,
      },
    };

    // Remove from Capture Album once registered into Encyclopedia
    setStoredAlbum((prev) => prev.filter((a) => a.id !== targetShot.id));

    if (isOnboarding && onOnboardingComplete) {
      onOnboardingComplete(specimenToSave, targetShot.imageUrl);
      setCaptureFlow(null);
      return;
    }

    onCollectSpecimen(specimenToSave, newObs, { suppressAttendanceModal: true });
    if (userStats && !isAlbumMissingDate) {
      const regQ = isNewDiscovery
        ? recordDailyQuestProgress('new_species_register', 1, userStats, userAccount, slotSummary.isFull)
        : recordDailyQuestProgress('recapture_existing', 1, userStats, userAccount, slotSummary.isFull);
      const gradeQ =
        finalScore >= 80
          ? recordDailyQuestProgress('grade_a_capture', 1, userStats, userAccount, slotSummary.isFull)
          : { xpGained: 0 };
      const qXp = regQ.xpGained + gradeQ.xpGained;
      if (qXp > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('moalog_xp_earned', { detail: { xp: qXp } }));
      }
    }
    const beforeLvl = getLevelFromXp(prevExp);
    const afterLvl = getLevelFromXp(nextExp);
    setCaptureResultMeta({
      wasNewDiscovery: isNewDiscovery,
      gainedXp,
      obsCount: specimenToSave.observations?.length || 1,
      leveledUp: afterLvl > beforeLvl,
    });
    setRegisteredSpecimen(specimenToSave);
    setXpAnimationState({ beforeExp: prevExp, afterExp: nextExp, animateToAfter: false });
    setResultStage('done');
    sounds.playChime();
    if (finalGrade === 'S' || finalGrade === 'A' || isNewDiscovery) {
      try {
        confetti({
          particleCount: finalGrade === 'S' ? 48 : 30,
          spread: finalGrade === 'S' ? 68 : 54,
          origin: { y: 0.68 },
        });
      } catch {}
    }

    // P15: Show slot completion celebration (no paywall on completion species!)
    if (!isProUser && isNewDiscovery && collectedCount + 1 === slotSummary.totalFreeSlots) {
      setTimeout(() => {
        try {
          confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
        } catch {}
        setIsTenSlotsCelebrationOpen(true);
      }, 450);
    }

    setTimeout(() => {
      setXpAnimationState((prev) => ({ ...prev, animateToAfter: true }));
    }, 320);
  };

  // Share capture card
  const handleShareResult = async () => {
    const targetSp = registeredSpecimen;
    const name = targetSp?.koreanName || activeShot?.species.name || '자연 생물';
    const text = `[모아로그] '${name}' 생물을 도감에 기록했어요!`;
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: name, text, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setToastMessage('공유 내용을 클립보드에 복사했어요.');
    } catch {
      setToastMessage('공유 준비가 완료되었어요.');
    }
  };

  // Apply candidate choice (B-10e / B-10e5 -> immediate registration or B-10 'ready')
  const handleConfirmCandidate = (candidateIdx?: number, registerImmediately = true) => {
    if (!activeShot || candidateList.length === 0) return;
    const idx = typeof candidateIdx === 'number' ? candidateIdx : selectedCandidateIndex;
    if (idx < 0) return;
    const chosen = candidateList[idx] || candidateList[0];
    setSelectedCandidateIndex(idx);
    const updatedShot: CaptureShot = {
      ...activeShot,
      isManualSelected: false,
      confidence: chosen.percent || activeShot.confidence,
      species: {
        ...activeShot.species,
        name: chosen.koreanName,
        scientific: chosen.scientificName,
        category: chosen.category,
        family: cleanFamilyName(chosen.family),
        genus: chosen.genus || activeShot.species.genus,
        wikiSummary: chosen.keyIdentification || activeShot.species.wikiSummary,
        traitChips: chosen.tags && chosen.tags.length > 0 ? chosen.tags : activeShot.species.traitChips,
      },
    };
    setActiveShot(updatedShot);
    setStoredAlbum((prev) =>
      prev.map((a) =>
        a.id === activeShot.id
          ? {
              ...a,
              speciesName: chosen.koreanName,
              scientificName: chosen.scientificName,
              category: chosen.category,
              family: cleanFamilyName(chosen.family),
              genus: chosen.genus || a.genus,
              confidence: chosen.percent || a.confidence,
            }
          : a
      )
    );
    setRegisteredSpecimen(null);
    setCaptureFlow('result');
    if (registerImmediately) {
      handleRegisterSpecimenFromResult(updatedShot);
    } else {
      setResultStage('ready');
    }
  };

  // Open album item click handler (unregistered captures only)
  const handleAlbumItemClick = (item: StoredAlbumItem) => {
    if (isAlbumSelectMode) {
      setSelectedAlbumIds((prev) =>
        prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
      );
      return;
    }

    // Unregistered photo -> identify if unknown, otherwise open verification sheet
    const matchedSpecies = createEmptySpeciesData({
      name: item.speciesName && item.speciesName !== '미확인' ? item.speciesName : '',
      scientific: item.scientificName || '',
      category: item.category || 'plants',
      family: cleanFamilyName(item.family || ''),
      genus: item.genus || '',
      confidence: item.confidence || 0,
    });
    const albumShotId = item.id;
    setActiveShot({
      id: albumShotId,
      imageUrl: item.imageUrl,
      createdAt: item.createdAt,
      species: matchedSpecies,
      isAlbum: true,
      isLive: item.isLive,
      zoomScale: 1.0,
      focusPoint: { x: 50, y: 50 },
      focusAfMode: 'Auto Multi-AF',
      confidence: item.confidence || 0,
      isRegistered: false,
      videoUrl: item.videoUrl,
      videoTrimStart: item.videoTrimStart,
      videoTrimEnd: item.videoTrimEnd,
      videoDuration: item.videoDuration,
    });
    createSafeCutoutPreview(item.imageUrl).then((cutoutData) => {
      if (!cutoutData.cutoutUrl && !cutoutData.colorPalette) return;
      setActiveShot((prev) =>
        prev && prev.id === albumShotId
          ? {
              ...prev,
              cutoutUrl: cutoutData.cutoutUrl || prev.cutoutUrl,
              species: {
                ...prev.species,
                colorPalette: cutoutData.colorPalette || prev.species.colorPalette,
              },
            }
          : prev
      );
    });
    setCandidateList([]);
    setIsAlbumOpen(false);
    setIsPreviewPlayingVideo(false);

    if (!item.speciesName || item.speciesName === '미확인') {
      runIdentificationPipeline(item.imageUrl, {
        fromAlbum: true,
        existingAlbumId: item.id,
        videoMeta: item.videoUrl
          ? {
              videoUrl: item.videoUrl,
              videoTrimStart: item.videoTrimStart ?? 0,
              videoTrimEnd: item.videoTrimEnd ?? (item.videoDuration || 3.0),
              videoDuration: item.videoDuration || 3.0,
            }
          : undefined,
      });
    } else {
      setResultStage('ready');
      setRegisteredSpecimen(null);
      setCaptureFlow('result');
    }
  };

  // Batch delete selected album items (B-06c)
  const handleDeleteSelectedAlbumItems = () => {
    if (selectedAlbumIds.length === 0) return;
    setStoredAlbum((prev) => prev.filter((item) => !selectedAlbumIds.includes(item.id)));
    setToastMessage(`${selectedAlbumIds.length}장의 사진을 앨범에서 삭제했어요.`);
    setSelectedAlbumIds([]);
    setIsAlbumSelectMode(false);
  };

  const latestThumbUrl = unregisteredAlbumItems[0]?.imageUrl || '';

  return (
    <div
      ref={containerRef}
      id="lens-view-fullscreen"
      onClick={handleViewfinderClick}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`relative w-full ${isOnboarding ? 'h-full' : 'h-[100dvh]'} bg-black text-white overflow-hidden select-none`}
    >
      {/* Hidden photo library picker (supports single or batch import) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => handleFileUpload(e, 'gallery')}
      />

      {/* Hidden direct device camera capture input (fallback when WebRTC stream is unavailable) */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFileUpload(e, 'camera')}
      />

      {/* Hidden PRO video file picker */}
      <input
        ref={videoFileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleVideoFileUpload}
      />

      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-14 left-1/2 -translate-x-1/2 z-[120] bg-[#202320] text-white px-4 py-2.5 rounded-full shadow-lg text-xs font-bold flex items-center gap-2 max-w-[90vw] pointer-events-none"
          >
            <Check className="w-3.5 h-3.5 text-[#c4eb43] shrink-0" />
            <span className="truncate">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-01 LIVE VIEWFINDER BACKGROUND
          ======================================================== */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#0e110e]">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover transition-transform duration-100 ease-out origin-center ${
            hasCameraStream && !customPhotoUrl ? 'block' : 'hidden'
          }`}
          style={{ transform: `scale(${zoomScale})` }}
        />
        {customPhotoUrl ? (
          <img
            src={customPhotoUrl}
            alt="선택된 생물 사진"
            className="w-full h-full object-cover transition-transform duration-100 ease-out origin-center"
            style={{ transform: `scale(${zoomScale})` }}
          />
        ) : !hasCameraStream ? (
          <div className="w-full h-full relative flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_45%,#1a2119_0%,#0e110e_62%,#070807_100%)]">
            {/* Subtle camera rule-of-thirds viewfinder grid */}
            <div className="absolute inset-0 pointer-events-none opacity-15">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
            </div>

            {/* Quiet camera reticle & status (no upload/reconnect utility card) */}
            <div className="relative z-10 flex flex-col items-center gap-3 px-6 text-center pointer-events-auto">
              <Crosshair className="w-7 h-7 text-white/30 stroke-[1.5]" />
              <p className="text-[13px] font-medium text-white/65">
                {cameraStatus === 'starting'
                  ? '카메라를 준비하고 있어요'
                  : cameraStatus === 'denied'
                  ? '카메라 권한이 꺼져 있어요 · 셔터로 촬영할 수 있어요'
                  : '셔터 버튼을 눌러 생물을 바로 촬영하세요'}
              </p>
              {cameraStatus === 'denied' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCameraRetryTick((n) => n + 1);
                  }}
                  className="text-[12px] font-semibold text-[#c4eb43] hover:underline cursor-pointer"
                >
                  카메라 권한 다시 요청
                </button>
              )}
            </div>
          </div>
        ) : null}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none" />
      </div>

      {/* Subtle Corner Viewfinder Brackets (Transforms distinctly when PRO Live is active) */}
      {!isAnalyzing && (
        <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div
            className={`relative w-[76vw] max-w-[300px] aspect-[4/4.3] transition-all duration-200 ${
              isLiveActive ? 'rounded-2xl border border-[#c4eb43]/30 bg-[#c4eb43]/[0.02]' : ''
            }`}
          >
            <div
              className={`absolute top-0 left-0 rounded-tl-xs transition-all duration-200 ${
                isLiveActive
                  ? 'w-6 h-6 border-t-[2.5px] border-l-[2.5px] border-[#c4eb43]'
                  : 'w-4 h-4 border-t-2 border-l-2 border-white/40'
              }`}
            />
            <div
              className={`absolute top-0 right-0 rounded-tr-xs transition-all duration-200 ${
                isLiveActive
                  ? 'w-6 h-6 border-t-[2.5px] border-r-[2.5px] border-[#c4eb43]'
                  : 'w-4 h-4 border-t-2 border-r-2 border-white/40'
              }`}
            />
            <div
              className={`absolute bottom-0 left-0 rounded-bl-xs transition-all duration-200 ${
                isLiveActive
                  ? 'w-6 h-6 border-b-[2.5px] border-l-[2.5px] border-[#c4eb43]'
                  : 'w-4 h-4 border-b-2 border-l-2 border-white/40'
              }`}
            />
            <div
              className={`absolute bottom-0 right-0 rounded-br-xs transition-all duration-200 ${
                isLiveActive
                  ? 'w-6 h-6 border-b-[2.5px] border-r-[2.5px] border-[#c4eb43]'
                  : 'w-4 h-4 border-b-2 border-r-2 border-white/40'
              }`}
            />
            {isLiveActive && (
              <div className="absolute top-2.5 left-3 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-[#c4eb43] drop-shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-[#c4eb43]" />
                <span>{isRecordingLive ? 'CAPTURING 1.5s...' : 'LIVE 1.5s'}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shutter Flash */}
      {isShutterFired && <div className="absolute inset-0 z-40 bg-white/85 pointer-events-none" />}

      {/* Tap Focus Indicator */}
      {focusPoint && (
        <div
          className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-1/2"
          style={{ left: focusPoint.x, top: focusPoint.y }}
        >
          <div className="w-12 h-12 border-2 border-[#c4eb43] rounded-xl flex items-center justify-center">
            <span className="w-1.5 h-1.5 bg-[#c4eb43] rounded-full" />
          </div>
        </div>
      )}

      {/* ========================================================
          B-01 TOP CONTROLS (X left, status pill, Flip + Live + Flash right)
          ======================================================== */}
      {!isAnalyzing && (
        <div className="absolute top-0 left-0 right-0 z-30 px-4 pt-3.5 pointer-events-none">
          <div className="flex items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isOnboarding && onOnboardingBack) onOnboardingBack();
                  else onNavigateToArchive();
                }}
                className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md flex items-center justify-center cursor-pointer active:scale-95"
                aria-label="닫기"
              >
                <X className="w-5 h-5 text-white" />
              </button>

              {customPhotoUrl && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCustomPhotoUrl(null);
                  }}
                  className="min-h-[44px] px-3 rounded-full bg-black/55 hover:bg-black/75 text-white/90 text-[11px] font-semibold flex items-center gap-1 backdrop-blur-md cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>카메라로</span>
                </button>
              )}
            </div>

            {/* Right: Camera Flip (when active) & Flash circles */}
            <div className="flex items-center gap-2.5">
              {hasCameraStream && !customPhotoUrl && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCameraFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
                    if (!isSilentMode) sounds.playTone(720, 0.04);
                  }}
                  className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
                  aria-label="전후면 카메라 전환"
                >
                  <SwitchCamera className="w-5 h-5" />
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const next = flashSetting === 'off' ? 'auto' : flashSetting === 'auto' ? 'on' : 'off';
                  setFlashSetting(next);
                  try {
                    localStorage.setItem('moalog_flash_setting', next);
                  } catch {}
                  if (!isSilentMode) sounds.playTone(660, 0.05);
                }}
                className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
                  flashSetting === 'on'
                    ? 'bg-[#c4eb43] text-[#202320]'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                aria-label="플래시 전환"
              >
                {flashSetting === 'off' ? <ZapOff className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Unmistakable PRO Live Active HUD Banner */}
          {isLiveActive && (
            <div className="flex items-center justify-center gap-2 mt-2.5 pointer-events-auto">
              <div
                className={`px-3.5 py-1.5 rounded-full backdrop-blur-md shadow-lg flex items-center gap-2 transition-colors ${
                  isRecordingLive
                    ? 'bg-[#c4eb43] text-[#141814] border border-[#c4eb43]'
                    : 'bg-black/75 text-white border border-[#c4eb43]/70'
                }`}
              >
                <span className="relative flex items-center justify-center w-3 h-3 shrink-0">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isRecordingLive ? 'bg-[#141814]' : 'bg-[#c4eb43]'
                    }`}
                  />
                  <span
                    className={`absolute inset-0 rounded-full border ${
                      isRecordingLive ? 'border-[#141814]' : 'border-[#c4eb43]/70'
                    }`}
                  />
                </span>
                <span className="text-[12px] font-extrabold tracking-tight whitespace-nowrap">
                  {isRecordingLive ? '3초 모션 촬영 중 (탭하면 완료)' : 'PRO LIVE 3초'}
                </span>
                {!isRecordingLive && (
                  <span className="text-[11px] font-medium text-white/75 border-l border-white/20 pl-2 whitespace-nowrap">
                    구간·대표이미지 편집
                  </span>
                )}
              </div>

              {!isRecordingLive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    videoFileInputRef.current?.click();
                  }}
                  className="px-3 py-1.5 rounded-full bg-black/75 hover:bg-black/90 text-[#c4eb43] border border-[#c4eb43]/40 text-[11.5px] font-bold flex items-center gap-1 shadow-lg cursor-pointer whitespace-nowrap"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>영상 선택</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================
          B-01 BOTTOM CONTROLS (Zoom + Basic/PRO Live Toggle + Shutter Row)
          ======================================================== */}
      {!isAnalyzing && (
        <div className="absolute bottom-7 left-0 right-0 z-20 px-4 flex flex-col items-center pointer-events-none">
          {/* Zoom Strip: 0.5x 1x 3x 5x (shown when live stream or photo active) */}
          {(hasCameraStream || customPhotoUrl) && (
            <div className="flex items-center gap-1.5 bg-black/55 backdrop-blur-md px-2 py-1 rounded-full border border-white/10 mb-3 pointer-events-auto">
              {[
                { label: '0.5x', val: 0.7 },
                { label: '1x', val: 1.0 },
                { label: '3x', val: 3.0 },
                { label: '5x', val: 5.0 },
              ].map((z) => {
                const isActive = Math.abs(zoomScale - z.val) < 0.25;
                return (
                  <button
                    key={z.label}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setZoomScale(z.val);
                    }}
                    className={`px-3 h-7 rounded-full text-[12px] font-bold tabular-nums transition-all cursor-pointer ${
                      isActive ? 'bg-white text-black' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {z.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Camera Tier Switcher: 베이직 vs PRO (Live 3초) */}
          <div
            role="group"
            aria-label="촬영 모드 선택"
            className="inline-flex items-center p-1 rounded-2xl bg-black/75 backdrop-blur-md border border-white/15 shadow-xl mb-4 pointer-events-auto"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsLiveMotionEnabled(false);
                if (!isSilentMode) sounds.playTone(620, 0.04);
              }}
              className={`min-h-[40px] px-4 rounded-xl text-[12.5px] font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                !isLiveActive
                  ? 'bg-white text-[#141814] shadow-sm'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>베이직</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isProUser) {
                  setPendingLiveUnlockAfterPaywall(true);
                  onOpenPaywall('live_photo');
                  return;
                }
                setIsLiveMotionEnabled(true);
                if (!isSilentMode) sounds.playTone(840, 0.06);
              }}
              className={`min-h-[40px] px-4 rounded-xl text-[12.5px] font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                isLiveActive
                  ? 'bg-[#c4eb43] text-[#141814] shadow-[0_0_20px_rgba(196,235,67,0.45)]'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              <Disc
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLiveActive ? 'text-[#141814]' : 'text-[#c4eb43]'
                }`}
              />
              <span>LIVE</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-tight inline-flex items-center gap-0.5 ${
                  isLiveActive
                    ? 'bg-[#141814] text-[#c4eb43]'
                    : 'bg-[#c4eb43]/20 text-[#c4eb43] border border-[#c4eb43]/40'
                }`}
              >
                {!isProUser && <Lock className="w-2.5 h-2.5 shrink-0" />}
                <span>PRO</span>
              </span>
            </button>
          </div>

          {/* Action Row */}
          <div className="w-full max-w-sm flex items-center justify-between px-4 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="w-11 h-11 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer active:scale-95"
              aria-label="사진첩에서 불러오기"
            >
              <ImagePlus className="w-5 h-5 text-white" />
            </button>

            <motion.button
              id="btn-shutter-trigger"
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={(e) => {
                e.stopPropagation();
                handleShutterClick();
              }}
              className={`relative w-[76px] h-[76px] rounded-full border-[3px] p-1 flex items-center justify-center cursor-pointer transition-all ${
                isLiveActive
                  ? 'border-[#c4eb43] shadow-[0_0_24px_rgba(196,235,67,0.4)]'
                  : 'border-white'
              }`}
              aria-label={isLiveActive ? 'PRO Live 3초 모션 촬영 및 식별' : '생물 촬영 및 식별'}
            >
              {isRecordingLive && (
                <svg
                  className="absolute -inset-1.5 w-[82px] h-[82px] -rotate-90 pointer-events-none"
                  viewBox="0 0 82 82"
                >
                  <circle
                    cx="41"
                    cy="41"
                    r="38"
                    fill="none"
                    stroke="#c4eb43"
                    strokeWidth="3"
                    strokeDasharray="239"
                    strokeDashoffset="239"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from="239"
                      to="0"
                      dur="3s"
                      fill="freeze"
                    />
                  </circle>
                </svg>
              )}
              <div
                className={`w-full h-full rounded-full flex items-center justify-center transition-colors ${
                  isLiveActive
                    ? 'bg-[#c4eb43] ring-2 ring-[#141814]/20 ring-inset'
                    : 'bg-white'
                }`}
              >
                {isLiveActive && (
                  <div className="flex flex-col items-center justify-center">
                    <span className="w-5 h-5 rounded-full border-[2.5px] border-[#141814] flex items-center justify-center">
                      <span className="w-2 h-2 rounded-full bg-[#141814]" />
                    </span>
                    <span className="text-[8.5px] font-black tracking-wider text-[#141814] leading-none mt-0.5">
                      LIVE 3s
                    </span>
                  </div>
                )}
              </div>
            </motion.button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isProUser) {
                  setPendingAlbumUnlockAfterPaywall(true);
                  onOpenPaywall('capture_album');
                  return;
                }
                setIsAlbumSelectMode(false);
                setSelectedAlbumIds([]);
                setIsAlbumOpen(true);
              }}
              className={`relative w-11 h-11 rounded-xl border overflow-visible active:scale-95 transition-transform cursor-pointer flex items-center justify-center ${
                isProUser
                  ? 'bg-[#f4f5f4] border-white/25'
                  : 'bg-[#181a18]/85 border-[#c4eb43]/55 backdrop-blur-md'
              }`}
              aria-label={isProUser ? '모아로그 촬영 앨범 열기' : 'PRO 전용 모아로그 촬영 앨범 열기'}
            >
              <div className="w-full h-full rounded-xl overflow-hidden flex items-center justify-center">
                {isProUser && latestThumbUrl ? (
                  <img src={latestThumbUrl} alt="등록 전 최근 촬영" className="w-full h-full object-cover" />
                ) : (
                  <Camera className={`w-5 h-5 ${isProUser ? 'text-[#8c948a]' : 'text-white/70'}`} />
                )}
              </div>
              {isProUser ? (
                unregisteredAlbumCount > 0 && (
                  <span className="absolute -top-2 -right-2 px-1.5 h-5 min-w-[20px] rounded-full bg-[#c4eb43] text-[#141814] border border-black/20 text-[10px] font-extrabold flex items-center justify-center shadow-md tabular-nums whitespace-nowrap">
                    {unregisteredAlbumCount}
                  </span>
                )
              ) : (
                <span className="absolute -top-2 -right-2 px-1.5 h-4.5 rounded-full bg-[#181a18] text-[#c4eb43] border border-[#c4eb43]/70 text-[9px] font-extrabold flex items-center gap-0.5 shadow-md whitespace-nowrap">
                  <Lock className="w-2.5 h-2.5 shrink-0" />
                  <span>PRO</span>
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ========================================================
          B-07a SCANNING OVERLAY ("생물을 찾고 있어요")
          ======================================================== */}
      <AnimatePresence>
        {isAnalyzing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black flex flex-col justify-between select-none"
          >
            <div className="p-4 pt-5">
              <button
                type="button"
                onClick={() => {
                  identifyReqSeqRef.current += 1;
                  setIsAnalyzing(false);
                }}
                className="w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
                aria-label="분석 취소"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative flex-1 flex items-center justify-center overflow-hidden">
              {(scanningPreviewUrl || customPhotoUrl) && (
                <img
                  src={scanningPreviewUrl || customPhotoUrl || ''}
                  alt="스캔 대상"
                  className="w-full h-[68vh] object-cover"
                />
              )}
              {/* 4 Corner White Brackets */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-[72vw] max-w-[270px] aspect-square">
                  <div className="absolute top-0 left-0 w-4 h-4 border-t-[3px] border-l-[3px] border-white" />
                  <div className="absolute top-0 right-0 w-4 h-4 border-t-[3px] border-r-[3px] border-white" />
                  <div className="absolute bottom-0 left-0 w-4 h-4 border-b-[3px] border-l-[3px] border-white" />
                  <div className="absolute bottom-0 right-0 w-4 h-4 border-b-[3px] border-r-[3px] border-white" />
                </div>
              </div>
              <p className="absolute bottom-6 left-0 right-0 text-center text-[17px] font-bold text-white drop-shadow-md px-4">
                {reanalysisStatus === 'reanalyzing'
                  ? '선택한 영역을 다시 분석하고 있어요'
                  : analysisStageText === 'deep_scan'
                  ? '특징을 정밀 분석 중이에요'
                  : '생물을 찾고 있어요'}
              </p>
            </div>

            <div className="h-24 bg-black" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-06 / B-06c / B-06d / B-06e 모아로그 촬영 앨범
          ======================================================== */}
      <AnimatePresence>
        {isProUser && isAlbumOpen && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="fixed inset-0 z-50 bg-[#fbfbfb] text-[#202320] flex flex-col select-none"
          >
            {/* Header */}
            <div className="px-4 pt-4 pb-2 flex items-center justify-between shrink-0">
              <h2 className="text-[19px] font-bold text-[#202320] tracking-tight">
                {isAlbumSelectMode ? `${selectedAlbumIds.length}장 선택됨` : '모아로그 촬영 앨범'}
              </h2>
              <div className="flex items-center gap-2">
                {unregisteredAlbumItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAlbumSelectMode((prev) => !prev);
                      setSelectedAlbumIds([]);
                    }}
                    className="px-3 py-1.5 rounded-full bg-white border border-[#e6e9e5] text-[12px] font-semibold text-[#202320] cursor-pointer"
                  >
                    {isAlbumSelectMode ? '취소' : '선택'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsAlbumOpen(false);
                    setIsAlbumSelectMode(false);
                    setSelectedAlbumIds([]);
                  }}
                  className="w-10 h-10 rounded-full bg-white shadow-sm border border-[#e6e9e5] flex items-center justify-center cursor-pointer"
                  aria-label="앨범 닫기"
                >
                  <X className="w-5 h-5 text-[#202320]" />
                </button>
              </div>
            </div>

            {/* Helper Subtitle + Pending Banner (Filter-free, unregistered items only) */}
            <div className="px-4 pb-3 space-y-3 shrink-0">
              <p className="text-[13px] text-[#8c948a] leading-relaxed">
                {isAlbumSelectMode
                  ? '삭제할 사진을 선택하세요.'
                  : '도감에 등록하기 전 사진만 모여 있어요 · 최대 30일 보관'}
              </p>

              {!isAlbumSelectMode && unregisteredAlbumCount > 0 && (
                <div className="rounded-2xl bg-[#f4fbdd] border border-[#c4eb43] px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold text-[#202320] tabular-nums">
                      등록 전 사진 {unregisteredAlbumCount}장
                    </p>
                    <p className="text-[11px] text-[#55614a]">
                      눌러서 바로 도감에 등록해 보세요
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const firstPending = unregisteredAlbumItems[0];
                      if (firstPending) handleAlbumItemClick(firstPending);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#202320] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    바로 등록
                  </button>
                </div>
              )}
            </div>

            {/* Photo Grid grouped by Date */}
            <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-5 scrollbar-thin">
              {groupedAlbumSections.length === 0 ? (
                <div className="py-20 text-center space-y-3">
                  <Camera className="w-9 h-9 text-[#b5bcb4] mx-auto" />
                  <div className="space-y-1">
                    <p className="text-[14px] font-semibold text-[#626961]">등록 전 사진이 없어요</p>
                    <p className="text-[12px] text-[#8c948a]">
                      카메라로 찍고 아직 도감에 올리지 않은 사진이 여기에 모여요
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsAlbumOpen(false)}
                      className="px-4 py-2.5 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
                    >
                      카메라로 촬영하기
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#e6e9e5] text-[#202320] text-xs font-bold cursor-pointer"
                    >
                      사진첩에서 불러오기
                    </button>
                  </div>
                </div>
              ) : (
                groupedAlbumSections.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <h3 className="text-[14px] font-bold text-[#626961]">
                      {group.label} · {group.items.length}장
                    </h3>
                    <div className="grid grid-cols-3 gap-0.5">
                      {group.items.map((item) => {
                        const isSelected = selectedAlbumIds.includes(item.id);
                        const daysLeft = getDaysRemainingIn30Days(item.createdAt);
                        const isUnknown = !item.speciesName || item.speciesName === '미확인';
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onPointerDown={() => {
                              if (isAlbumSelectMode) return;
                              longPressTimerRef.current = window.setTimeout(() => {
                                setIsAlbumSelectMode(true);
                                setSelectedAlbumIds([item.id]);
                              }, 450);
                            }}
                            onPointerUp={() => {
                              if (longPressTimerRef.current) {
                                clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                            }}
                            onPointerLeave={() => {
                              if (longPressTimerRef.current) {
                                clearTimeout(longPressTimerRef.current);
                                longPressTimerRef.current = null;
                              }
                            }}
                            onClick={() => handleAlbumItemClick(item)}
                            className={`aspect-square relative bg-[#f4f5f4] overflow-hidden cursor-pointer text-left ${
                              isSelected ? 'ring-2 ring-black z-10' : ''
                            }`}
                          >
                            <img
                              src={item.imageUrl}
                              alt={item.speciesName || '미확인 사진'}
                              className="w-full h-full object-cover"
                            />

                            {/* Live ▶ badge */}
                            {item.isLive && (
                              <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-white text-[#202320] text-[10px] font-bold flex items-center gap-0.5 shadow-xs">
                                <span>Live</span>
                                <Play className="w-2.5 h-2.5 fill-[#91bf18] text-[#91bf18]" />
                              </div>
                            )}

                            {/* Selection check or D-N badge */}
                            {isAlbumSelectMode ? (
                              <div
                                className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center ${
                                  isSelected
                                    ? 'bg-[#202320] text-white'
                                    : 'bg-black/30 border border-white/60 text-transparent'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              </div>
                            ) : (
                              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-[#c4eb43] text-[#141814] text-[9px] font-extrabold shadow-xs tabular-nums">
                                {daysLeft <= 10 ? `D-${daysLeft}` : '등록 전'}
                              </span>
                            )}

                            {/* Bottom-left species label */}
                            <div className="absolute bottom-1.5 left-1.5 right-1.5 flex">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold truncate max-w-full ${
                                  isUnknown
                                    ? 'bg-[#202320]/90 text-[#c4eb43]'
                                    : 'bg-[#202320]/90 text-white'
                                }`}
                              >
                                {isUnknown ? '미확인 · 확인하기' : `${item.speciesName} · 등록 전`}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Bottom Delete Bar + Quota Footer */}
            <div className="px-4 pt-2 pb-5 bg-[#fbfbfb] shrink-0 space-y-3">
              {isAlbumSelectMode && (
                <button
                  type="button"
                  onClick={handleDeleteSelectedAlbumItems}
                  disabled={selectedAlbumIds.length === 0}
                  className="w-full h-14 rounded-2xl bg-black disabled:bg-[#e6e9e5] text-white disabled:text-[#a0a79e] font-bold text-[15px] cursor-pointer"
                >
                  {selectedAlbumIds.length}장 삭제
                </button>
              )}
              <p className="text-center text-[13px] text-[#8c948a] tabular-nums">
                {isProUser ? `Pro 도감 ${collectedCount}종` : `무료 도감 ${collectedCount} / ${slotSummary.totalFreeSlots}칸`}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-09 OFFLINE & B-08b NOT FOUND FULLSCREEN STATES
          ======================================================== */}
      <AnimatePresence>
        {(captureFlow === 'not_found' || captureFlow === 'offline' || captureFlow === 'low_confidence') && activeShot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="fixed inset-0 z-[65] bg-white text-[#202320] flex flex-col justify-between p-5 pb-8 select-none"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setCaptureFlow(null)}
                className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center justify-center cursor-pointer"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5 text-[#202320]" />
              </button>
              <div className="w-10" />
            </div>

            {/* Center Content */}
            {captureFlow === 'offline' && (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-3 space-y-6">
                <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-full overflow-hidden bg-[#f4f5f4]">
                  <img
                    src={activeShot.imageUrl}
                    alt="보관된 사진"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-2.5">
                  <h2 className="text-[22px] font-bold text-[#202320] tracking-tight">
                    {offlineReason === 'timeout'
                      ? '판별 시간이 조금 길어졌어요'
                      : offlineReason === 'server'
                      ? '잠시 생물 판별이 어려워요'
                      : '지금은 확인할 수 없어요'}
                  </h2>
                  <p className="text-[14px] text-[#8c948a] leading-relaxed whitespace-pre-line">
                    {offlineDetailText ||
                      (offlineReason === 'timeout'
                        ? '응답이 지연되어 분석을 마쳤어요.\n사진은 보관함에 담아 뒀으니 다시 시도해 주세요.'
                        : offlineReason === 'server'
                        ? '일시적인 판별 오류가 발생했어요.\n사진은 보관함에 안전하게 담아 뒀어요.'
                        : '연결이 불안정해요.\n사진은 보관함에 담아 뒀어요')}
                  </p>
                </div>
              </div>
            )}

            {captureFlow === 'not_found' && (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-2 space-y-5">
                <div className="w-52 h-52 rounded-full overflow-hidden bg-[#f4f5f4]">
                  <img
                    src={activeShot.imageUrl}
                    alt="감지된 사진"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-[21px] font-bold text-[#202320]">생물을 찾지 못했어요</h2>
                  <p className="text-[13px] text-[#8c948a]">
                    사진에서 대상을 다시 고르거나 직접 종을 찾아 주세요
                  </p>
                </div>

                <div className="w-full max-w-sm bg-[#f4f5f4] rounded-[20px] p-4 text-left space-y-3">
                  <button
                    type="button"
                    onClick={() => setIsTipsExpanded((prev) => !prev)}
                    className="w-full flex items-center justify-between cursor-pointer"
                  >
                    <span className="text-[14px] font-bold text-[#202320]">이렇게 찍어 보세요</span>
                    {isTipsExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#626961]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#626961]" />
                    )}
                  </button>
                  {isTipsExpanded && (
                    <div className="space-y-2 text-[13px] text-[#454a44]">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-xs shrink-0">🎯</span>
                        <span>생물이 화면 가운데에 크게 담기</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-xs shrink-0">⏱️</span>
                        <span>초점이 맞을 때까지 잠깐 멈추기</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-xs shrink-0">⛅</span>
                        <span>해를 등지고 밝은 곳에서 찍기</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {captureFlow === 'low_confidence' && (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-3 space-y-5">
                <div className="w-52 h-52 rounded-full overflow-hidden bg-[#f4f5f4]">
                  <img
                    src={activeShot.imageUrl}
                    alt={activeShot.species.name || '촬영된 사진'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-[22px] font-bold text-[#202320]">{activeShot.species.name || '미확인 생물'}</h2>
                  <p className="text-[13px] text-[#8c948a]">일치도가 낮아 한 번 더 확인해 주세요</p>
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="max-w-md w-full mx-auto space-y-2.5">
              {captureFlow === 'offline' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCaptureFlow(null);
                      runIdentificationPipeline(activeShot.imageUrl, {
                        fromAlbum: activeShot.isAlbum,
                        existingAlbumId: activeShot.id,
                      });
                    }}
                    className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                  >
                    다시 확인하기
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCaptureFlow(null);
                      if (!isProUser) {
                        setPendingAlbumUnlockAfterPaywall(true);
                        onOpenPaywall('capture_album');
                        return;
                      }
                      setIsAlbumOpen(true);
                    }}
                    className="w-full h-14 rounded-2xl bg-white border border-[#d9ded7] text-[#202320] font-bold text-[15px] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {!isProUser && <Lock className="w-4 h-4 text-[#526b07] shrink-0" />}
                    <span>
                      {isProUser ? '나중에 촬영 앨범에서 확인하기' : 'PRO · 촬영 앨범에 보관하기'}
                    </span>
                  </button>
                </>
              )}

              {captureFlow === 'not_found' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectEditTarget({ x: 50, y: 50 });
                      setIsDirectEditSheetOpen(true);
                    }}
                    className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                  >
                    사진에서 다시 고르기
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingManualOption(null);
                        setIsManualSpeciesPickerOpen(true);
                      }}
                      className="h-12 rounded-2xl bg-white border border-[#d9ded7] text-[#202320] font-bold text-[13px] cursor-pointer"
                    >
                      직접 종 고르기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCaptureFlow(null);
                        setCustomPhotoUrl(null);
                      }}
                      className="h-12 rounded-2xl bg-white border border-[#d9ded7] text-[#202320] font-bold text-[13px] cursor-pointer"
                    >
                      다시 찍기
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMissingSpeciesDraftName(activeShot?.species.name || '');
                      setMissingSpeciesDraftNote('');
                      setIsMissingSpeciesMailOpen(true);
                    }}
                    className="w-full py-2.5 text-[12.5px] font-semibold text-[#626961] hover:text-[#202320] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>찾는 종이 없나요? 메일로 추가 요청하기</span>
                  </button>
                </>
              )}

              {captureFlow === 'low_confidence' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setResultStage('ready');
                      setRegisteredSpecimen(null);
                      setCaptureFlow('result');
                    }}
                    className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                  >
                    이 생물이 맞아요
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDirectEditTarget({ x: 50, y: 50 });
                      setIsDirectEditSheetOpen(true);
                    }}
                    className="w-full h-14 rounded-2xl bg-white border border-[#d9ded7] text-[#202320] font-bold text-[15px] cursor-pointer"
                  >
                    사진에서 다시 고르기
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-07b SUBJECT PICKER SHEET ("대상 고르기")
          ======================================================== */}
      <AnimatePresence>
        {isDirectEditSheetOpen && activeShot && (
          <div
            className="fixed inset-0 z-[78] bg-black/50 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => setIsDirectEditSheetOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] overflow-hidden text-[#202320] shadow-2xl max-h-[93vh] flex flex-col"
            >
              <div className="pt-2.5 pb-3 px-4 shrink-0">
                <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto mb-3" />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setIsDirectEditSheetOpen(false)}
                    className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                    aria-label="닫기"
                  >
                    <X className="w-4 h-4 text-[#626961]" />
                  </button>
                  <h3 className="text-[16px] font-bold text-[#202320]">대상 고르기</h3>
                  <div className="w-9" />
                </div>
              </div>

              {/* Upper Full Photo with Tap-to-pick target */}
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                  const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                  setDirectEditTarget({
                    x: Math.max(10, Math.min(90, x)),
                    y: Math.max(10, Math.min(90, y)),
                  });
                }}
                className="relative w-full h-64 sm:h-72 bg-[#141814] overflow-hidden cursor-crosshair shrink-0"
              >
                <img
                  src={activeShot.imageUrl}
                  alt="대상 고르기"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute w-16 h-16 -translate-x-1/2 -translate-y-1/2 border-2 border-[#c4eb43] rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.22)] flex items-center justify-center pointer-events-none transition-all duration-150"
                  style={{ left: `${directEditTarget.x}%`, top: `${directEditTarget.y}%` }}
                >
                  <span className="w-2 h-2 rounded-full bg-[#c4eb43]" />
                </div>
              </div>

              {/* Centered Instruction Divider */}
              <div className="pt-3 pb-1 bg-white text-center text-[13px] font-semibold text-[#454a44] flex items-center justify-center gap-1 shrink-0">
                <span>탭해서 대상을 골라 주세요</span>
                <ChevronUp className="w-4 h-4 text-[#202320]" />
              </div>

              {/* Isolated Cutout Preview */}
              <div className="h-40 sm:h-44 flex items-center justify-center bg-white px-6 py-2 overflow-hidden">
                <img
                  src={b07bPreviewUrl || activeShot.cutoutUrl || activeShot.imageUrl}
                  alt="선택된 대상 미리보기"
                  className="max-h-full max-w-full object-contain rounded-xl"
                />
              </div>

              {/* Bottom CTA */}
              <div className="px-5 pt-2 pb-7 bg-white shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    setIsDirectEditSheetOpen(false);
                    const focusCropNote = `사용자가 사진 내 (${directEditTarget.x}%, ${directEditTarget.y}%) 영역의 대상을 직접 선택했습니다.`;
                    const croppedUrl = await cropImageAtFocus(activeShot.imageUrl, directEditTarget, 0.56);
                    setLastReanalysisArgs({
                      croppedUrl,
                      isAlbum: activeShot.isAlbum,
                      existingAlbumId: activeShot.id,
                      focusCropNote,
                    });
                    runIdentificationPipeline(croppedUrl, {
                      fromAlbum: activeShot.isAlbum,
                      existingAlbumId: activeShot.id,
                      isReanalysis: true,
                      useRecheckSheet: true,
                      deepVerify: true,
                      focusCropNote,
                    });
                  }}
                  className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                >
                  이 대상으로 확인
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-10e0 RECHECKING SHEET ("한 번 더 확인하고 있어요")
          ======================================================== */}
      <AnimatePresence>
        {captureFlow === 'rechecking' && activeShot && (
          <div
            className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => {
              identifyReqSeqRef.current += 1;
              setCaptureFlow(null);
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] px-5 pt-3 pb-7 text-[#202320] shadow-2xl space-y-5 max-h-[93vh] overflow-y-auto flex flex-col"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto shrink-0" />
              <div className="relative flex items-center justify-between min-h-[36px] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    identifyReqSeqRef.current += 1;
                    setCaptureFlow(null);
                  }}
                  className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4 text-[#626961]" />
                </button>
                <h3 className="text-[16px] font-bold text-[#202320] absolute left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap">
                  포착 결과
                </h3>
                <div className="w-9 shrink-0" />
              </div>

              <div className="h-44 flex items-center justify-center py-2">
                <img
                  src={activeShot.cutoutUrl || activeShot.imageUrl}
                  alt="분석 중인 생물"
                  className="max-h-full max-w-[220px] object-contain rounded-2xl"
                />
              </div>

              <div className="text-center space-y-1.5">
                <h2 className="text-[22px] font-bold text-[#202320] tracking-tight">한 번 더 확인하고 있어요</h2>
                <p className="text-[13px] text-[#8c948a]">
                  사진이 흐리거나 확실하지 않아 AI가 다시 분석해요
                </p>
              </div>

              {/* 3 Skeleton Candidate Rows */}
              <div className="space-y-3 py-1 animate-pulse">
                {[0, 1, 2].map((rowIdx) => (
                  <div key={rowIdx} className="flex items-center gap-3.5 px-1">
                    <div className="w-12 h-12 rounded-xl bg-[#eaede9] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 rounded-full bg-[#eaede9] w-3/4" />
                      <div className="h-3 rounded-full bg-[#eaede9] w-1/2" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  disabled
                  className="w-full h-14 rounded-2xl bg-[#eaede9] text-[#a0a79e] font-bold text-[15px]"
                >
                  이 종으로 등록하기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    identifyReqSeqRef.current += 1;
                    setCaptureFlow(null);
                    setCustomPhotoUrl(null);
                  }}
                  className="w-full py-2.5 text-[14px] font-semibold text-[#626961] hover:text-[#202320] cursor-pointer"
                >
                  다시 찍기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-10e & B-10e5 CANDIDATE SHEET ("이 생물이 맞나요?" / "OO 같아요")
          ======================================================== */}
      <AnimatePresence>
        {captureFlow === 'candidates' && activeShot && (
          <div
            className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => setCaptureFlow(null)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] px-5 pt-3 pb-6 text-[#202320] shadow-2xl space-y-4 max-h-[93vh] overflow-y-auto flex flex-col"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto shrink-0" />
              <div className="relative flex items-center justify-between min-h-[36px] shrink-0">
                <button
                  type="button"
                  onClick={() => setCaptureFlow(null)}
                  className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4 text-[#626961]" />
                </button>
                <h3 className="text-[16px] font-bold text-[#202320] absolute left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap">
                  포착 결과
                </h3>
                <div className="w-9 shrink-0" />
              </div>

              {/* Left Confidence Badge + Centered Cutout */}
              <div className="relative pt-1">
                <div className="flex justify-start mb-1">
                  {confidenceTier === 'very_low' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f2f3f2] text-[12px] font-bold text-[#202320] whitespace-nowrap">
                      <span className="w-4 h-4 rounded-full bg-[#b91c1c] text-white text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
                        !
                      </span>
                      <span>신뢰도 매우낮음</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f2f3f2] text-[12px] font-bold text-[#202320] whitespace-nowrap">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#a16207] fill-[#eab308]/25 shrink-0" />
                      <span>신뢰도 낮음</span>
                    </span>
                  )}
                </div>

                <div className="h-36 sm:h-40 flex items-center justify-center">
                  <img
                    src={activeShot.cutoutUrl || activeShot.imageUrl}
                    alt="후보 대상"
                    className="max-h-full max-w-[200px] object-contain rounded-2xl"
                  />
                </div>
              </div>

              <div className="text-center space-y-1">
                {confidenceTier === 'very_low' ? (
                  <>
                    <h2 className="text-[22px] font-bold text-[#202320] tracking-tight">
                      {(() => {
                        const fam = cleanFamilyName(activeShot.species.family);
                        const catLabel = getSpeciesTaxonomyCategoryLabel(activeShot.species.category);
                        return fam ? `${fam} ${catLabel} 같아요` : `${catLabel} 같아요`;
                      })()}
                    </h2>
                    <p className="text-[13px] text-[#8c948a]">
                      종이 명확하지 않아요 · 유사한 후보를 선택하거나 직접 검색해 주세요
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="text-[22px] font-bold text-[#202320] tracking-tight">이 생물이 맞나요?</h2>
                    <p className="text-[13px] text-[#8c948a]">
                      AI가 분석한 추천 후보입니다 · 알맞은 종을 골라 주세요
                    </p>
                  </>
                )}
              </div>

              <div className="space-y-2.5">
                {candidateList.map((cand, idx) => {
                  const selected = selectedCandidateIndex === idx;
                  const cleanFam = cleanFamilyName(cand.family);
                  return (
                    <button
                      key={`${cand.koreanName}-${idx}`}
                      type="button"
                      onClick={() => setSelectedCandidateIndex(idx)}
                      className={`w-full p-4 rounded-2xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-2 border-[#c4eb43] bg-white shadow-2xs'
                          : 'border border-[#e6e9e5] bg-white hover:bg-[#fbfbfb]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            selected ? 'border-2 border-black' : 'border-2 border-[#b5bcb4]'
                          }`}
                        >
                          {selected && <div className="w-2.5 h-2.5 rounded-full bg-black" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-bold text-[#202320] truncate">{cand.koreanName}</p>
                          <p className="text-[12px] text-[#8c948a] truncate">
                            {[cand.scientificName, cleanFam].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </div>
                      <span className="text-[14px] font-bold text-[#202320] tabular-nums shrink-0">
                        {cand.percent}%
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  disabled={selectedCandidateIndex < 0 || !candidateList[selectedCandidateIndex]}
                  onClick={() => handleConfirmCandidate(selectedCandidateIndex, true)}
                  className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] disabled:bg-[#eaede9] text-white disabled:text-[#a0a79e] font-bold text-[15px] cursor-pointer transition-colors"
                >
                  이 종으로 등록하기
                </button>
                <button
                  type="button"
                  onClick={() => setIsOtherSpeciesSheetOpen(true)}
                  className="w-full py-2.5 text-[14px] font-semibold text-[#626961] hover:text-[#202320] cursor-pointer"
                >
                  다른 생물인가요?
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-10 RESULT SHEET ('ready' -> 'manual_confirm' -> 'analyzing' -> 'done')
          ======================================================== */}
      <AnimatePresence>
        {captureFlow === 'result' && activeShot && (
          <div
            className="fixed inset-0 z-[65] bg-black/55 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => {
              if (resultStage !== 'analyzing') closeCaptureResultSheet();
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] px-5 pt-3 pb-7 text-[#202320] shadow-2xl max-h-[93vh] overflow-y-auto flex flex-col"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto mb-3 shrink-0" />

              {/* Sheet Top Bar */}
              <div className="relative flex items-center justify-between min-h-[36px] mb-3 shrink-0">
                <button
                  type="button"
                  disabled={resultStage === 'analyzing'}
                  onClick={() => closeCaptureResultSheet()}
                  className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4 text-[#626961]" />
                </button>
                <h3 className="text-[16px] font-bold text-[#202320] absolute left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap">
                  포착 결과
                </h3>
                <div className="w-9 shrink-0" />
              </div>

              {/* STAGE: Ready (B-10 ①), Manual Confirm (B-10e4), Analyzing (B-10 ①-2) */}
              {resultStage !== 'done' && (() => {
                const isNewDiscovery = !existingSpecimens.some(
                  (s) =>
                    s.isCollected &&
                    !s.isPending &&
                    isSameSpecimenIdentity(
                      { koreanName: s.koreanName, scientificName: s.scientificName },
                      { koreanName: activeShot.species.name, scientificName: activeShot.species.scientific }
                    )
                );
                const localizedShotName = getSpeciesPrimaryName(
                  {
                    koreanName: activeShot.species.name,
                    scientificName: activeShot.species.scientific,
                    englishName: activeShot.species.englishName,
                    localizedNames: activeShot.species.localizedNames,
                  },
                  userStats?.language
                );
                const categoryLabel = getSpeciesTaxonomyCategoryLabel(activeShot.species.category);
                const cleanFam = cleanFamilyName(activeShot.species.family);
                const subtitleLine = [categoryLabel, cleanFam, activeShot.species.scientific]
                  .filter(Boolean)
                  .join(' · ');

                if (resultStage === 'analyzing') {
                  return (
                    <div className="flex-1 flex flex-col justify-between space-y-6 pt-1">
                      <div>
                        <div className="flex justify-start mb-1">
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#c4eb43] text-[#141814] text-[12px] font-bold whitespace-nowrap">
                            <span>✦</span>
                            <span>{isNewDiscovery ? '처음 만난 생물' : '다시 만난 생물'}</span>
                          </span>
                        </div>

                        <div className="h-44 sm:h-48 flex items-center justify-center my-2">
                          <img
                            src={activeShot.cutoutUrl || activeShot.imageUrl}
                            alt={localizedShotName || '포착 생물'}
                            className="max-h-full max-w-[220px] object-contain rounded-2xl"
                          />
                        </div>

                        <div className="text-center space-y-1.5 pt-2">
                          <h2 className="text-[26px] font-bold text-[#202320] tracking-tight">
                            {localizedShotName || '자연 생물'}
                          </h2>
                          {subtitleLine && (
                            <p className="text-[13px] text-[#8c948a]">{subtitleLine}</p>
                          )}
                          <div className="flex items-center justify-center gap-2 pt-3 text-[13px] font-medium text-[#454a44]">
                            <span className="w-4 h-4 rounded-full border-2 border-[#d2d7d1] border-t-[#202320] animate-spin inline-block shrink-0" />
                            <span>AI가 등급과 한줄평을 분석하고 있어요</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4">
                        <button
                          type="button"
                          disabled
                          className="w-full h-14 rounded-2xl bg-[#eaede9] text-[#a0a79e] font-bold text-[15px]"
                        >
                          분석하는 중이에요
                        </button>
                      </div>
                    </div>
                  );
                }

                if (resultStage === 'manual_confirm') {
                  return (
                    <div className="flex-1 flex flex-col justify-between space-y-5 pt-1">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f2f3f2] text-[12px] font-bold text-[#202320] whitespace-nowrap">
                            <Pencil className="w-3.5 h-3.5 text-[#454a44]" />
                            <span>직접 선택했어요</span>
                          </span>
                          {activeShot.videoUrl && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4fbdd] border border-[#c4eb43] text-[#526b07] text-[11px] font-extrabold whitespace-nowrap">
                              <Video className="w-3 h-3" />
                              <span>PRO 영상</span>
                            </span>
                          )}
                        </div>

                        <div className="relative h-40 sm:h-44 flex items-center justify-center">
                          {activeShot.videoUrl && isPreviewPlayingVideo ? (
                            <video
                              src={activeShot.videoUrl}
                              playsInline
                              muted
                              autoPlay
                              onTimeUpdate={(e) => {
                                const vid = e.currentTarget;
                                const start = activeShot.videoTrimStart ?? 0;
                                const end = activeShot.videoTrimEnd;
                                if (typeof end === 'number' && end > start + 0.2 && vid.currentTime >= end) {
                                  vid.currentTime = start;
                                }
                              }}
                              className="w-40 h-40 object-cover rounded-2xl border border-[#e6e9e5]"
                            />
                          ) : (
                            <img
                              src={activeShot.cutoutUrl || activeShot.imageUrl}
                              alt={activeShot.species.name || '직접 선택한 생물'}
                              className="max-h-full max-w-[200px] object-contain rounded-2xl"
                            />
                          )}
                          {activeShot.videoUrl && (
                            <div className="absolute bottom-1 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setIsPreviewPlayingVideo((p) => !p)}
                                className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Play className="w-3 h-3 fill-white" />
                                <span>{isPreviewPlayingVideo ? '이미지 보기' : '영상 재생'}</span>
                              </button>
                              {isProUser && (
                                <button
                                  type="button"
                                  onClick={() => setIsVideoEditorOpen(true)}
                                  className="px-2.5 py-1 rounded-full bg-[#c4eb43] text-[#141814] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                                >
                                  <Scissors className="w-3 h-3" />
                                  <span>영상 수정 · 대표</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="text-center space-y-1">
                          <h2 className="text-[22px] font-bold text-[#202320] tracking-tight">
                            이 종으로 등록할까요?
                          </h2>
                          <p className="text-[13px] text-[#8c948a]">
                            직접 고른 종이에요 · 수집할 때만 종을 바꿀 수 있어요
                          </p>
                        </div>

                        <div className="w-full p-4 rounded-2xl border-2 border-[#c4eb43] bg-white flex items-center justify-between gap-3">
                          <div className="min-w-0 text-left">
                            <p className="text-[15px] font-bold text-[#202320] truncate">
                              {localizedShotName || '자연 생물'}
                            </p>
                            <p className="text-[12px] text-[#8c948a] truncate">
                              {[activeShot.species.scientific, cleanFam].filter(Boolean).join(' · ') || categoryLabel}
                            </p>
                          </div>
                          <span className="text-[13px] font-bold text-[#626961] shrink-0">직접</span>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleRegisterSpecimenFromResult()}
                          className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                        >
                          이 종으로 등록하기
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingManualOption({
                              id: `current-${activeShot.id}`,
                              koreanName: activeShot.species.name,
                              scientificName: activeShot.species.scientific,
                              category: activeShot.species.category,
                              family: cleanFam,
                            });
                            setIsManualSpeciesPickerOpen(true);
                          }}
                          className="w-full py-2.5 text-[14px] font-semibold text-[#626961] hover:text-[#202320] cursor-pointer"
                        >
                          다시 고르기
                        </button>
                      </div>
                    </div>
                  );
                }

                // Stage 'ready' (B-10 ① 확실할 때)
                return (
                  <div className="flex-1 flex flex-col justify-between space-y-5 pt-1">
                    <div className="space-y-4 text-center">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f2f3f2] text-[12px] font-bold text-[#202320] whitespace-nowrap">
                          <span className="w-4 h-4 rounded-full bg-[#0e8345] text-white inline-flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                          <span>신뢰도 높음</span>
                        </span>
                        {activeShot.isLive && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4fbdd] border border-[#c4eb43] text-[#526b07] text-[11px] font-extrabold whitespace-nowrap">
                            {activeShot.videoUrl ? <Video className="w-3 h-3" /> : <Disc className="w-3 h-3" />}
                            <span>{activeShot.videoUrl ? 'PRO 3초 영상' : 'LIVE 3초'}</span>
                          </span>
                        )}
                      </div>

                      <div className="relative h-44 sm:h-48 flex items-center justify-center">
                        {activeShot.videoUrl && isPreviewPlayingVideo ? (
                          <video
                            src={activeShot.videoUrl}
                            playsInline
                            muted
                            autoPlay
                            onLoadedMetadata={(e) => {
                              const vid = e.currentTarget;
                              const start = activeShot.videoTrimStart ?? 0;
                              if (start > 0) {
                                try {
                                  vid.currentTime = start;
                                } catch {}
                              }
                            }}
                            onTimeUpdate={(e) => {
                              const vid = e.currentTarget;
                              const start = activeShot.videoTrimStart ?? 0;
                              const end = activeShot.videoTrimEnd;
                              if (typeof end === 'number' && end > start + 0.2 && vid.currentTime >= end) {
                                vid.currentTime = start;
                              }
                            }}
                            className="w-44 h-44 object-cover rounded-2xl border border-[#e6e9e5]"
                          />
                        ) : (
                          <img
                            src={activeShot.cutoutUrl || activeShot.imageUrl}
                            alt={localizedShotName || '포착 생물'}
                            className="max-h-full max-w-[220px] object-contain rounded-2xl"
                          />
                        )}
                      </div>

                      {activeShot.videoUrl && (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsPreviewPlayingVideo((p) => !p)}
                            className="px-3 py-1.5 rounded-full bg-[#f2f3f2] hover:bg-[#e6e9e5] text-[#202320] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{isPreviewPlayingVideo ? '대표이미지 보기' : '동영상 미리보기'}</span>
                          </button>
                          {isProUser && (
                            <button
                              type="button"
                              onClick={() => setIsVideoEditorOpen(true)}
                              className="px-3 py-1.5 rounded-full bg-[#181a18] hover:bg-black text-[#c4eb43] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Scissors className="w-3.5 h-3.5" />
                              <span>동영상 수정 · 대표이미지 지정</span>
                            </button>
                          )}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <h2 className="text-[26px] font-bold text-[#202320] tracking-tight">
                          {localizedShotName || '자연 생물'}
                        </h2>
                        {subtitleLine && (
                          <p className="text-[13px] text-[#8c948a]">{subtitleLine}</p>
                        )}
                      </div>

                      <p className="text-[13px] font-semibold text-[#454a44] pt-1">
                        등록하면 AI가 등급과 한줄평을 분석해요
                      </p>
                    </div>

                    <div className="space-y-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleRegisterSpecimenFromResult()}
                        className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                      >
                        도감에 등록하기
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const focusCropNote = '사용자가 결과 화면에서 AI 정밀 재판별을 요청했습니다.';
                            setLastReanalysisArgs({
                              croppedUrl: activeShot.imageUrl,
                              isAlbum: activeShot.isAlbum,
                              existingAlbumId: activeShot.id,
                              focusCropNote,
                            });
                            runIdentificationPipeline(activeShot.imageUrl, {
                              fromAlbum: activeShot.isAlbum,
                              existingAlbumId: activeShot.id,
                              isReanalysis: true,
                              useRecheckSheet: true,
                              deepVerify: true,
                              focusCropNote,
                            });
                          }}
                          className="py-2.5 px-3 rounded-xl bg-[#f4f5f4] hover:bg-[#eaede9] text-[12.5px] font-bold text-[#202320] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#5eb300] shrink-0" />
                          <span className="truncate">
                            AI 정밀 재판별
                            {(() => {
                              const q = getDailyPrecisionQuota(isProUser);
                              return q.isUnlimited ? ' · PRO' : ` (${q.remaining}/${q.limit})`;
                            })()}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsOtherSpeciesSheetOpen(true)}
                          className="py-2.5 px-3 rounded-xl bg-[#f4f5f4] hover:bg-[#eaede9] text-[12.5px] font-semibold text-[#626961] hover:text-[#202320] cursor-pointer transition-colors"
                        >
                          다른 생물인가요?
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* STAGE 3: Done (B-10 ② / ③ XP 차오름) */}
              {resultStage === 'done' && (() => {
                const sp = registeredSpecimen;
                const name = sp
                  ? getSpeciesPrimaryName(sp, userStats?.language)
                  : getSpeciesPrimaryName(
                      {
                        koreanName: activeShot.species.name,
                        scientificName: activeShot.species.scientific,
                        englishName: activeShot.species.englishName,
                        localizedNames: activeShot.species.localizedNames,
                      },
                      userStats?.language
                    );
                const sci = sp?.scientificName || activeShot.species.scientific;
                const fam = cleanFamilyName(sp?.family || activeShot.species.family || '자연생물과');
                const catLabel = getSpeciesTaxonomyCategoryLabel(sp?.category || activeShot.species.category);
                const latestObs = sp?.observations?.[0];
                const obsScore = typeof latestObs?.photoScore === 'number' ? latestObs.photoScore : null;
                const obsGrade =
                  latestObs?.photoGrade || (obsScore !== null ? computePhotoGrade(obsScore) : '-');
                const reviewText =
                  latestObs?.aiOneLineReview ||
                  'AI 사진 분석이 아직 완료되지 않았어요. 도감 상세 화면에서 다시 분석할 수 있어요.';

                const displayedExp = xpAnimationState.animateToAfter
                  ? xpAnimationState.afterExp
                  : xpAnimationState.beforeExp;
                const levelProg = getLevelProgress(displayedExp);
                const titleInfo = getExplorerTitleInfo(
                  existingSpecimens,
                  { ...(userStats || { freeScans: 10, isProUser, streakDays: 0, exploredHabitats: [], totalScans: 1 }), exp: displayedExp },
                  userAccount
                );
                const remainingXp = Math.max(0, levelProg.requiredXp - levelProg.currentXp);
                const userHandle = userAccount?.isLoggedIn
                  ? `@${(userAccount.email || 'explorer').split('@')[0]}`
                  : '@moa_explorer';
                const lastDistrictToken = (liveEnv.district || liveEnv.name || '').split(' ').slice(-1)[0] || '';
                const shortDistrict =
                  lastDistrictToken.trim().length > 1 && !/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(lastDistrictToken.trim())
                    ? lastDistrictToken
                    : liveEnv.name;
                const subtitleLine = [catLabel, fam, sci].filter(Boolean).join(' · ');

                return (
                  <div className="space-y-4">
                    {/* Title + Grade */}
                    <div className="text-center space-y-1.5">
                      <h2 className="text-[25px] font-bold text-[#202320] tracking-tight">{name}</h2>
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {subtitleLine && (
                          <p className="text-[12px] text-[#8c948a]">{subtitleLine}</p>
                        )}
                        {activeShot.isManualSelected && (
                          <span className="px-2 py-0.5 rounded-full bg-[#f2f3f2] text-[10px] font-bold text-[#454a44]">
                            직접 선택
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-2 pt-1.5">
                        <HexGradeBadge grade={obsGrade} size="md" />
                        <span className="text-[18px] font-extrabold text-[#202320] tabular-nums">
                          {obsScore !== null ? `${obsScore}점` : 'AI 분석 대기'}
                        </span>
                      </div>
                    </div>

                    {/* Collectible Card Showcase + Share button */}
                    <div className="bg-[#f4f5f4] rounded-[22px] p-4 relative flex justify-center">
                      {activeShot.isLive && (
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#c4eb43] text-[#141814] text-[10.5px] font-extrabold flex items-center gap-1 shadow-2xs">
                          <Disc className="w-3 h-3" />
                          <span>LIVE 3초</span>
                        </span>
                      )}
                      {showShare && (
                        <button
                          type="button"
                          onClick={handleShareResult}
                          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white border border-[#e6e9e5] shadow-2xs flex items-center justify-center cursor-pointer"
                          aria-label="포착 카드 공유"
                        >
                          <Share2 className="w-4 h-4 text-[#202320]" />
                        </button>
                      )}

                      <motion.div
                        initial={{ scale: 0.92, y: 12, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        transition={{ type: 'spring', damping: 20, stiffness: 280 }}
                        className="w-[178px] rounded-xl bg-[#5eb300] p-2.5 text-white shadow-lg flex flex-col items-center"
                      >
                        <span className="text-[10px] font-extrabold text-[#111906] tracking-tight mb-1.5">
                          Moalog
                        </span>

                        <div className="relative w-full rounded-xl bg-gradient-to-b from-[#2f322f] to-[#171917] p-2.5 space-y-2 border border-white/10 overflow-hidden">
                          <motion.div
                            aria-hidden="true"
                            initial={{ x: -160 }}
                            animate={{ x: 220 }}
                            transition={{ duration: 1.4, delay: 0.2, ease: 'easeInOut' }}
                            className="pointer-events-none absolute -top-6 -left-10 w-36 h-48 -rotate-25 bg-gradient-to-r from-transparent via-white/20 to-transparent"
                          />
                          <div className="flex justify-center">
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[8px] font-semibold text-white/85">
                              {catLabel} · {formatSpecimenNoUpper(sp?.number, 1)}
                            </span>
                          </div>
                          <div className="h-24 flex items-center justify-center overflow-hidden rounded-lg">
                            <img
                              src={activeShot.cutoutUrl || activeShot.imageUrl}
                              alt={name}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="flex items-end justify-between gap-1 pt-1">
                            <div className="min-w-0 text-left">
                              <p className="text-[11px] font-bold text-white truncate">{name}</p>
                              <p className="text-[7px] text-white/60 italic truncate">{sci}</p>
                              <p className="text-[7px] text-white/60 truncate mt-0.5">
                                {shortDistrict} · {getFormattedNow().date}
                              </p>
                            </div>
                            <HexGradeBadge grade={obsGrade} size="sm" />
                          </div>
                        </div>
                        <span className="text-[8px] font-bold text-[#111906] mt-1.5">{userHandle}</span>
                      </motion.div>
                    </div>

                    {/* Inline Badge Unlock Highlight Banner */}
                    {recentCaptureBadges && recentCaptureBadges.length > 0 && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.25 }}
                        onClick={() => onInspectCaptureBadges?.()}
                        className="w-full p-3.5 rounded-[18px] bg-[#f4fbdd] hover:bg-[#ebf6c6] border-2 border-[#c4eb43] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-white border border-[#c4eb43] flex items-center justify-center text-xl shrink-0 shadow-2xs">
                            {recentCaptureBadges[0].icon}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-extrabold text-[#6d8911] tracking-wide">
                              NEW BADGE{recentCaptureBadges.length > 1 ? ` · ${recentCaptureBadges.length}개 해금` : ' 해금'}
                            </p>
                            <p className="text-[13px] font-bold text-[#202320] truncate">
                              {recentCaptureBadges[0].title}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1.5 rounded-xl bg-[#202320] text-[#c4eb43] text-[11px] font-bold shrink-0 whitespace-nowrap">
                          받기 ›
                        </span>
                      </motion.button>
                    )}

                    {/* Explorer Level & Animated XP Progress */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[15px] font-bold text-[#202320] truncate">
                          Lv.{levelProg.level} {titleInfo.activeTitle}
                        </p>
                        {captureResultMeta?.leveledUp && (
                          <span className="px-2 py-0.5 rounded-full bg-[#202320] text-[#c4eb43] text-[10px] font-extrabold shrink-0">
                            LEVEL UP!
                          </span>
                        )}
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#eaede9] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#c4eb43] transition-all duration-700 ease-out"
                          style={{ width: `${Math.max(4, levelProg.percentage)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[12px] tabular-nums">
                        <span>
                          <strong className="text-[#202320] font-bold">{levelProg.currentXp}</strong>{' '}
                          <span className="text-[#8c948a]">/ {levelProg.requiredXp} XP</span>
                        </span>
                        <span className="font-bold text-[#202320]">
                          다음 레벨까지 {remainingXp} XP
                        </span>
                      </div>
                    </div>

                    {/* AI One-line Review */}
                    <div className="rounded-[18px] bg-white border border-[#c4eb43] p-3.5 space-y-1">
                      <div className="flex items-center gap-1.5 text-[12px] font-bold text-[#626961]">
                        <Sparkles className="w-3.5 h-3.5 text-[#06b6d4]" />
                        <span>AI 한줄평</span>
                      </div>
                      <p className="text-[13px] text-[#202320] leading-relaxed">{reviewText}</p>
                    </div>

                    {/* Bottom CTA: 도감에서 보기 */}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          closeCaptureResultSheet();
                          if (registeredSpecimen && onSelectSpecimen) {
                            onSelectSpecimen(registeredSpecimen);
                          } else {
                            onNavigateToArchive();
                          }
                        }}
                        className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                      >
                        도감에서 보기
                      </button>
                    </div>
                  </div>
                );
              })()}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-10e6 ACTION SHEET ("다른 생물인가요?")
          ======================================================== */}
      <AnimatePresence>
        {isOtherSpeciesSheetOpen && activeShot && (
          <div
            className="fixed inset-0 z-[75] bg-black/45 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => setIsOtherSpeciesSheetOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] px-5 pt-3 pb-8 text-[#202320] shadow-2xl space-y-4"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto" />

              <div className="space-y-1 pt-1">
                <h3 className="text-[19px] font-bold text-[#202320] tracking-tight">다른 생물인가요?</h3>
                <p className="text-[13px] text-[#8c948a]">
                  맞는 이름을 찾거나 사진에서 다시 골라 주세요
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsOtherSpeciesSheetOpen(false);
                    setPendingManualOption(null);
                    setIsManualSpeciesPickerOpen(true);
                  }}
                  className="w-full p-4 rounded-2xl bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Search className="w-5 h-5 text-[#202320] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#202320]">이름으로 찾기</p>
                      <p className="text-[12px] text-[#8c948a] truncate">한국 생물 목록에서 직접 골라요</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOtherSpeciesSheetOpen(false);
                    setDirectEditTarget(activeShot.focusPoint || { x: 50, y: 50 });
                    setIsDirectEditSheetOpen(true);
                  }}
                  className="w-full p-4 rounded-2xl bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ScanSearch className="w-5 h-5 text-[#202320] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#202320]">사진에서 다시 고르기</p>
                      <p className="text-[12px] text-[#8c948a] truncate">사진 속 다른 대상을 분석해요</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOtherSpeciesSheetOpen(false);
                    const focusCropNote = '사용자가 2차 정밀 AI 재확인을 요청했습니다.';
                    setLastReanalysisArgs({
                      croppedUrl: activeShot.imageUrl,
                      isAlbum: activeShot.isAlbum,
                      existingAlbumId: activeShot.id,
                      focusCropNote,
                    });
                    runIdentificationPipeline(activeShot.imageUrl, {
                      fromAlbum: activeShot.isAlbum,
                      existingAlbumId: activeShot.id,
                      isReanalysis: true,
                      useRecheckSheet: true,
                      deepVerify: true,
                      focusCropNote,
                    });
                  }}
                  className="w-full p-4 rounded-2xl bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <RotateCw className="w-5 h-5 text-[#202320] shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[14px] font-bold text-[#202320]">AI에게 한 번 더 확인하기</p>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-[#dfe2dd] text-[10.5px] font-bold text-[#4c544b] shrink-0">
                          {(() => {
                            const q = getDailyPrecisionQuota(isProUser);
                            return q.isUnlimited ? 'PRO 무제한' : `오늘 ${q.remaining}/${q.limit}회`;
                          })()}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#8c948a] truncate">
                        품종·해외종까지 2차 정밀 판별을 실행해요
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-10e3 MANUAL SPECIES PICKER ("종 직접 고르기")
          ======================================================== */}
      <AnimatePresence>
        {isManualSpeciesPickerOpen && (() => {
          const trimmedQ = manualSearchQuery.trim();
          const lowerQ = trimmedQ.toLowerCase();

          const matchesManualCat = (cat?: string) =>
            manualCategory === 'all' || cat === manualCategory;

          const collectedMatches: ManualSpeciesChoice[] = existingSpecimens
            .filter((s) => !s.isDeleted && matchesManualCat(s.category))
            .filter(
              (s) =>
                !lowerQ ||
                (s.koreanName || '').toLowerCase().includes(lowerQ) ||
                (s.scientificName || '').toLowerCase().includes(lowerQ) ||
                cleanFamilyName(s.family || '').toLowerCase().includes(lowerQ)
            )
            .map((s) => ({
              id: `existing-${s.id}`,
              koreanName: s.koreanName,
              scientificName: s.scientificName || '',
              category: s.category,
              family: cleanFamilyName(s.family || ''),
              genus: s.genus || '',
              keyIdentification: s.wikiSummary || '',
              tags: s.traitChips || [],
              thumbnailUrl: s.stickerImage || s.originalImage || undefined,
            }));

          const encyclopediaMatches: ManualSpeciesChoice[] = SPECIES_ECOLOGY_ENCYCLOPEDIA
            .filter((item) => matchesManualCat(item.category))
            .filter(
              (item) =>
                !lowerQ ||
                item.koreanName.toLowerCase().includes(lowerQ) ||
                item.scientificName.toLowerCase().includes(lowerQ) ||
                cleanFamilyName(item.family).toLowerCase().includes(lowerQ)
            )
            .map((item) => {
              const matchedSp = existingSpecimens.find((s) => s.koreanName === item.koreanName);
              return {
                id: item.id,
                koreanName: item.koreanName,
                scientificName: item.scientificName,
                category: item.category as Specimen['category'],
                family: cleanFamilyName(item.family),
                genus: item.order || cleanFamilyName(item.family),
                keyIdentification: item.keyIdentification,
                tags: item.tags || [],
                thumbnailUrl: matchedSp?.stickerImage || matchedSp?.originalImage || undefined,
              };
            });

          const listChoices: ManualSpeciesChoice[] = [];
          const seenKeys = new Set<string>();
          const pushUnique = (choice: ManualSpeciesChoice) => {
            const key = `${choice.koreanName.trim().toLowerCase()}|${(choice.scientificName || '').trim().toLowerCase()}`;
            if (!choice.koreanName || seenKeys.has(key)) return;
            seenKeys.add(key);
            listChoices.push(choice);
          };

          if (trimmedQ) {
            remoteTaxaChoices.filter((c) => matchesManualCat(c.category)).forEach(pushUnique);
            collectedMatches.forEach(pushUnique);
            encyclopediaMatches.forEach(pushUnique);
          } else {
            collectedMatches.forEach(pushUnique);
            encyclopediaMatches.forEach(pushUnique);
          }

          const hasExactMatch = trimmedQ.length > 0 && listChoices.some((c) => c.koreanName === trimmedQ);
          if (trimmedQ.length > 0 && !hasExactMatch) {
            listChoices.unshift({
              id: `custom-${trimmedQ}`,
              koreanName: trimmedQ,
              scientificName: '',
              category: (manualCategory === 'all' ? (activeShot?.species.category || 'plants') : manualCategory) as Specimen['category'],
              family: '',
              isCustom: true,
            });
          }

          return (
            <div
              className="fixed inset-0 z-[82] bg-black/50 backdrop-blur-xs flex items-end justify-center select-none"
              onClick={() => setIsManualSpeciesPickerOpen(false)}
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 32, stiffness: 340 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white text-[#202320] rounded-t-[28px] max-w-md w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
              >
                <div className="pt-2.5 px-5 pb-3 shrink-0 space-y-3">
                  <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <h3 className="text-[19px] font-bold text-[#202320] tracking-tight">종 직접 고르기</h3>
                      <p className="text-[12px] text-[#8c948a] tabular-nums">
                        {activeShot?.species.name
                          ? `AI 추정 · ${activeShot.species.name} ${activeShot.confidence}%`
                          : '전 세계 생물·품종을 검색하거나 직접 입력해 주세요'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsManualSpeciesPickerOpen(false)}
                      className="w-8 h-8 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="닫기"
                    >
                      <X className="w-4 h-4 text-[#626961]" />
                    </button>
                  </div>

                  {/* Search Box */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#8c948a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={manualSearchQuery}
                      onChange={(e) => setManualSearchQuery(e.target.value)}
                      placeholder="생물·품종 검색 (예: 진돗개, 골든 리트리버, 참새, 몬스테라)"
                      className="w-full h-11 bg-white border border-[#d9ded7] rounded-xl pl-10 pr-8 text-[14px] text-[#202320] placeholder:text-[#a0a79e] focus:outline-none focus:border-black"
                    />
                    {manualSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setManualSearchQuery('')}
                        className="w-6 h-6 rounded-full bg-[#f4f5f4] flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                        aria-label="검색어 지우기"
                      >
                        <X className="w-3 h-3 text-[#626961]" />
                      </button>
                    )}
                  </div>

                  {/* Category filter row */}
                  <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                    {[
                      { key: 'all', label: '전체' },
                      { key: 'plants', label: '식물' },
                      { key: 'insects', label: '곤충' },
                      { key: 'birds', label: '조류' },
                      { key: 'mammals', label: '포유류' },
                      { key: 'fishes', label: '어류' },
                      { key: 'fungi', label: '균류' },
                    ].map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setManualCategory(cat.key)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          manualCategory === cat.key
                            ? 'bg-[#202320] text-white'
                            : 'bg-[#f4f5f4] text-[#626961] hover:text-[#202320]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Count Header & Radio List */}
                <div className="px-5 flex-1 min-h-[200px] overflow-y-auto space-y-2 pb-4">
                  <p className="text-[12px] font-semibold text-[#8c948a] tabular-nums pb-1">
                    {isSearchingRemoteTaxa
                      ? `'${trimmedQ}' 생물·품종을 실시간으로 찾는 중...`
                      : trimmedQ
                      ? `실시간·도감 검색 결과 · '${trimmedQ}' ${listChoices.length}건`
                      : `추천 생물 목록 · ${listChoices.length}종 (검색 시 전 세계 종 조회)`}
                  </p>

                  {listChoices.map((choice) => {
                    const isSelected = pendingManualOption?.id === choice.id;
                    const catLabel = getSpeciesTaxonomyCategoryLabel(choice.category);
                    const subText = choice.isCustom
                      ? `${catLabel} · 목록 외 직접 입력`
                      : [catLabel, choice.family].filter(Boolean).join(' · ');

                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => setPendingManualOption(choice)}
                        className="w-full py-2 px-1 rounded-xl hover:bg-[#f8f9f8] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-11 h-11 rounded-xl shrink-0 overflow-hidden border border-[#eaede9] flex items-center justify-center"
                            style={
                              choice.thumbnailUrl
                                ? undefined
                                : {
                                    backgroundColor: '#f5f6f5',
                                    backgroundImage:
                                      'linear-gradient(45deg, #eceeec 25%, transparent 25%), linear-gradient(-45deg, #eceeec 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #eceeec 75%), linear-gradient(-45deg, transparent 75%, #eceeec 75%)',
                                    backgroundSize: '12px 12px',
                                    backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                                  }
                            }
                          >
                            {choice.thumbnailUrl && (
                              <img
                                src={choice.thumbnailUrl}
                                alt={choice.koreanName}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold text-[#202320] truncate">
                              {choice.isCustom ? `‘${choice.koreanName}’ 직접 입력` : choice.koreanName}
                            </p>
                            <p className="text-[12px] text-[#8c948a] truncate">{subText}</p>
                          </div>
                        </div>

                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-2 border-black' : 'border-2 border-[#c8cec6]'
                          }`}
                        >
                          {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-black" />}
                        </div>
                      </button>
                    );
                  })}

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMissingSpeciesDraftName(trimmedQ || activeShot?.species.name || '');
                        setMissingSpeciesDraftNote('');
                        setIsMissingSpeciesMailOpen(true);
                      }}
                      className="w-full p-3 rounded-2xl bg-[#f4f5f4] hover:bg-[#eaede9] border border-[#e6e9e5] flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-white border border-[#e6e9e5] flex items-center justify-center shrink-0">
                          <Mail className="w-4 h-4 text-[#202320]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-bold text-[#202320] truncate">
                            찾는 생물 종이 목록에 없나요?
                          </p>
                          <p className="text-[11px] text-[#626961] truncate">
                            위에서 직접 입력해 바로 수집하거나 메일로 추가 요청하세요
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-[#526b07] shrink-0 whitespace-nowrap">
                        메일 보내기
                      </span>
                    </button>
                  </div>
                </div>

                {/* Bottom Confirm CTA + Caption */}
                <div className="px-5 pt-3 pb-7 bg-white border-t border-[#f0f1f0] shrink-0 space-y-2">
                  <button
                    type="button"
                    disabled={!pendingManualOption}
                    onClick={() => {
                      if (!pendingManualOption) return;
                      const baseImg = activeShot?.imageUrl || customPhotoUrl || '';
                      const shotId = activeShot?.id || `alb-${Date.now()}`;
                      const updatedSpecies = createEmptySpeciesData({
                        name: pendingManualOption.koreanName,
                        scientific: pendingManualOption.scientificName,
                        category: pendingManualOption.category,
                        family: pendingManualOption.family,
                        genus: pendingManualOption.genus || pendingManualOption.family,
                        confidence: 100,
                        colorPalette: activeShot?.species.colorPalette,
                        wikiSummary: pendingManualOption.keyIdentification || '',
                        traitChips: pendingManualOption.tags || [],
                      });
                      setActiveShot({
                        id: shotId,
                        imageUrl: baseImg,
                        cutoutUrl: activeShot?.cutoutUrl,
                        isManualSelected: true,
                        createdAt: activeShot?.createdAt || Date.now(),
                        species: updatedSpecies,
                        isAlbum: Boolean(activeShot?.isAlbum),
                        isLive: Boolean(activeShot?.isLive),
                        zoomScale: activeShot?.zoomScale || 1.0,
                        focusPoint: activeShot?.focusPoint || { x: 50, y: 50 },
                        focusAfMode: activeShot?.focusAfMode || 'Auto Multi-AF',
                        confidence: 100,
                        videoUrl: activeShot?.videoUrl,
                        videoTrimStart: activeShot?.videoTrimStart,
                        videoTrimEnd: activeShot?.videoTrimEnd,
                        videoDuration: activeShot?.videoDuration,
                      });
                      setStoredAlbum((prev) =>
                        prev.map((a) =>
                          a.id === shotId
                            ? {
                                ...a,
                                speciesName: pendingManualOption.koreanName,
                                scientificName: pendingManualOption.scientificName,
                                category: pendingManualOption.category,
                                family: pendingManualOption.family,
                                confidence: 100,
                              }
                            : a
                        )
                      );
                      setIsManualSpeciesPickerOpen(false);
                      setManualSearchQuery('');
                      setResultStage('manual_confirm');
                      setRegisteredSpecimen(null);
                      setCaptureFlow('result');
                      sounds.playChime();
                    }}
                    className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] disabled:bg-[#eaede9] text-white disabled:text-[#a0a79e] font-bold text-[15px] cursor-pointer transition-colors"
                  >
                    {pendingManualOption ? `${appendEuro(pendingManualOption.koreanName)} 고르기` : '종을 골라 주세요'}
                  </button>
                  <p className="text-center text-[11px] text-[#8c948a]">
                    수집 시에만 종을 고를 수 있으며 등록 후에는 변경할 수 없어요
                  </p>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* ========================================================
          10-SLOT LIMIT PAYWALL SHEET (Light-Mode Collector Slot Unlock)
          ======================================================== */}
      <AnimatePresence>
        {isFlow16LimitModalOpen && registeredSpecimen && (
          <div
            className="fixed inset-0 z-[90] bg-black/45 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => setIsFlow16LimitModalOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 350 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#fbfbfb] rounded-t-[28px] max-h-[90vh] overflow-y-auto p-5 pb-7 text-[#202320] shadow-2xl max-w-md w-full space-y-4 border-t border-[#e6e9e5]"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto" />

              {/* Light Slot Unlock Showcase Card */}
              <div className="rounded-[24px] p-4 bg-gradient-to-br from-[#f6fde8] via-white to-[#eef7f1] border border-[#dce9c6] space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#526b07]">
                    <LockOpen className="w-3.5 h-3.5" />
                    <span>{slotSummary.totalFreeSlots}칸 달성 · 다음 칸 열기</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#c4eb43] text-[#202320] text-[11px] font-bold tabular-nums">
                    NO.{String(slotSummary.totalFreeSlots + 1).padStart(3, '0')}
                  </span>
                </div>

                <div className="flex items-center gap-3.5 bg-white rounded-2xl p-3 border border-[#e6ece1]">
                  <div className="w-16 h-16 rounded-xl bg-[#f7faf4] border border-[#dce8cd] overflow-hidden shrink-0 flex items-center justify-center">
                    {(registeredSpecimen.stickerImage || registeredSpecimen.observations?.[0]?.photoUrl) ? (
                      <img
                        src={registeredSpecimen.stickerImage || registeredSpecimen.observations?.[0]?.photoUrl}
                        alt={registeredSpecimen.koreanName}
                        className="w-full h-full object-contain p-1"
                      />
                    ) : (
                      <Sparkles className="w-5 h-5 text-[#6d8911]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[18px] font-bold text-[#202320] truncate">
                      {registeredSpecimen.koreanName}
                    </h3>
                    <p className="text-[12px] text-[#626961] mt-0.5 break-keep leading-snug">
                      {slotSummary.totalFreeSlots}칸을 모두 채웠어요. 제한을 풀면 이 생물을 지금 바로 도감에 담을 수 있어요.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-center">
                  {['도감 칸 무제한', 'Live 3초·영상 편집', '촬영 앨범 30일 보관', '척척박사 무제한'].map((item) => (
                    <div
                      key={item}
                      className="py-1.5 px-2 rounded-xl bg-white/90 border border-[#e6ece1] text-[11px] font-semibold text-[#202320] whitespace-nowrap truncate"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                {!isUnder14 && slotSummary.canEarnMoreInvites && onOpenInviteEvent && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsFlow16LimitModalOpen(false);
                      onOpenInviteEvent();
                    }}
                    className="w-full min-h-[50px] py-2.5 px-4 bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#202320] font-bold text-sm rounded-2xl cursor-pointer tabular-nums break-keep flex items-center justify-center gap-1.5"
                  >
                    <span>
                      {getAppFeatureFlags(userAccount).friendInviteActive
                        ? `친구 초대하고 무료 +1칸 받기 (${slotSummary.remainingInvites}명 남음)`
                        : '친구 초대하고 무료 +1칸 받기'}
                    </span>
                    {!getAppFeatureFlags(userAccount).friendInviteActive && (
                      <span className="px-1.5 py-0.5 rounded-full bg-white text-[#526b07] text-[10px] font-bold border border-[#c4eb43]">
                        곧 열려요
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsFlow16LimitModalOpen(false);
                    onOpenPaywall('slot_limit', registeredSpecimen);
                  }}
                  className="w-full h-14 bg-black hover:bg-[#202320] text-white font-bold text-sm rounded-2xl cursor-pointer transition-colors"
                >
                  칸 제한 풀고 바로 등록하기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (registeredSpecimen.observations?.[0]) {
                      onCollectSpecimen(registeredSpecimen, registeredSpecimen.observations[0], {
                        suppressAttendanceModal: true,
                      });
                    }
                    setIsFlow16LimitModalOpen(false);
                    setCaptureFlow(null);
                  }}
                  className="w-full py-2 text-[#8c948a] hover:text-[#202320] font-semibold text-xs text-center cursor-pointer"
                >
                  나중에 · 최근 촬영에 보관해요
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-10e1 REANALYSIS FAILED SHEET ("분석을 끝내지 못했어요")
          ======================================================== */}
      <AnimatePresence>
        {captureFlow === 'reanalysis_failed' && activeShot && (
          <div
            className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={() => setCaptureFlow(null)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] px-5 pt-3 pb-7 text-[#202320] shadow-2xl space-y-5 max-h-[93vh] overflow-y-auto flex flex-col"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto shrink-0" />
              <div className="relative flex items-center justify-between min-h-[36px] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setReanalysisStatus('idle');
                    setCaptureFlow(null);
                  }}
                  className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4 text-[#626961]" />
                </button>
                <h3 className="text-[16px] font-bold text-[#202320] absolute left-1/2 -translate-x-1/2 pointer-events-none whitespace-nowrap">
                  포착 결과
                </h3>
                <div className="w-9 shrink-0" />
              </div>

              <div className="h-44 flex items-center justify-center py-2">
                <img
                  src={activeShot.cutoutUrl || activeShot.imageUrl}
                  alt="보관된 촬영 사진"
                  className="max-h-full max-w-[220px] object-contain rounded-2xl"
                />
              </div>

              <div className="text-center space-y-2">
                <h3 className="text-[22px] font-bold text-[#202320] tracking-tight">분석을 끝내지 못했어요</h3>
                <p className="text-[13px] text-[#8c948a] leading-relaxed whitespace-pre-line">
                  {'연결이 불안정했어요.\n다시 분석하거나 직접 종을 골라 주세요'}
                </p>
              </div>

              <div className="space-y-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    const args = lastReanalysisArgs;
                    runIdentificationPipeline(args?.croppedUrl || activeShot.imageUrl, {
                      fromAlbum: args?.isAlbum ?? activeShot.isAlbum,
                      existingAlbumId: args?.existingAlbumId || activeShot.id,
                      isReanalysis: true,
                      useRecheckSheet: true,
                      deepVerify: true,
                      focusCropNote: args?.focusCropNote,
                    });
                  }}
                  className="w-full h-14 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
                >
                  다시 분석하기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingManualOption(null);
                    setIsManualSpeciesPickerOpen(true);
                  }}
                  className="w-full py-2.5 text-[14px] font-semibold text-[#626961] hover:text-[#202320] cursor-pointer"
                >
                  직접 종 고르기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          P15 10-SLOT COMPLETION CELEBRATION MODAL (구독 유도 없음 · 확인 1버튼)
          ======================================================== */}
      <AnimatePresence>
        {isTenSlotsCelebrationOpen && (
          <div
            className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-xs flex items-center justify-center p-5 select-none"
            onClick={() => setIsTenSlotsCelebrationOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: 'spring', damping: 24, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-[28px] p-6 text-center text-[#202320] shadow-2xl space-y-5"
            >
              <div className="grid grid-cols-5 gap-2 p-3 rounded-2xl bg-[#f4fbdd] border border-[#c4eb43]">
                {Array.from({ length: Math.min(15, Math.max(1, slotSummary.totalFreeSlots)) }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-square rounded-xl bg-white border border-[#c4eb43] flex items-center justify-center text-sm font-extrabold text-[#6d8911] shadow-2xs"
                  >
                    <Check className="w-4 h-4 stroke-[2.75]" />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-[21px] font-bold text-[#202320] tracking-tight tabular-nums">
                  무료 도감 {slotSummary.totalFreeSlots}칸 완주!
                </h3>
                <p className="text-[13px] text-[#626961] leading-relaxed tabular-nums">
                  내 도감의 소중한 자연 기록은 언제든 다시 꺼내볼 수 있어요.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsTenSlotsCelebrationOpen(false)}
                className="w-full h-13 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
              >
                확인
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          B-01n FIRST-RUN CAMERA STORAGE NOTICE SHEET
          ======================================================== */}
      <AnimatePresence>
        {showStorageNotice && (
          <div
            className="fixed inset-0 z-[105] bg-black/50 backdrop-blur-xs flex items-end justify-center select-none"
            onClick={(e) => {
              e.stopPropagation();
              try {
                localStorage.setItem('moalog_seen_storage_notice', 'true');
              } catch {}
              setShowStorageNotice(false);
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white rounded-t-[28px] px-5 pt-3 pb-7 text-[#202320] shadow-2xl space-y-4"
            >
              <div className="w-9 h-1 rounded-full bg-[#d2d7d1] mx-auto" />
              <div className="space-y-1">
                <h3 className="text-[19px] font-bold text-[#202320] tracking-tight">
                  사진 보관 안내
                </h3>
                <p className="text-[13px] text-[#626961]">
                  촬영한 사진은 먼저 앱 안에 안전하게 보관돼요
                </p>
              </div>
              <div className="bg-[#f5f6f5] rounded-2xl p-4 space-y-2.5 text-[13px] text-[#202320] font-medium">
                <p className="flex items-start gap-2">
                  <span className="text-[#6d8911] font-bold">•</span>
                  <span>도감에 못 올린 사진은 앨범에 보관돼요</span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="text-[#6d8911] font-bold">•</span>
                  <span>필요한 사진은 &apos;저장&apos;으로 사진첩에 보관할 수 있어요</span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="text-[#6d8911] font-bold">•</span>
                  <span>앱을 지우면 앱 안의 사진도 함께 사라져요</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem('moalog_seen_storage_notice', 'true');
                  } catch {}
                  setShowStorageNotice(false);
                }}
                className="w-full h-13 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[15px] cursor-pointer"
              >
                알겠어요
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 1:1 Album Photo Crop Modal */}
      <SquareCropModal
        isOpen={Boolean(pendingGalleryCrop)}
        imageUrl={pendingGalleryCrop?.imageUrl || null}
        subtitle="앨범 사진을 도감 규격인 1:1 정사각형으로 맞춰 주세요"
        confirmLabel="1:1로 맞추고 생물 찾기"
        onCancel={() => setPendingGalleryCrop(null)}
        onConfirm={(croppedUrl) => {
          setPendingGalleryCrop(null);
          setCustomPhotoUrl(croppedUrl);
          runIdentificationPipeline(croppedUrl, { fromAlbum: true });
        }}
      />

      {/* PRO Video Clip Editor & Representative Frame Modal */}
      <VideoClipEditorModal
        isOpen={isVideoEditorOpen}
        videoUrl={activeShot?.videoUrl || null}
        initialTrimStart={activeShot?.videoTrimStart}
        initialTrimEnd={activeShot?.videoTrimEnd}
        initialDuration={activeShot?.videoDuration}
        initialCoverImage={activeShot?.imageUrl || ''}
        allowToggleRepresentative={false}
        onCancel={() => setIsVideoEditorOpen(false)}
        onSave={(payload: VideoEditSavePayload) => {
          setIsVideoEditorOpen(false);
          if (!activeShot) return;
          const nextImg = payload.coverImageUrl || activeShot.imageUrl;
          setActiveShot((prev) =>
            prev
              ? {
                  ...prev,
                  imageUrl: nextImg,
                  cutoutUrl: undefined,
                  videoTrimStart: payload.trimStart,
                  videoTrimEnd: payload.trimEnd,
                  videoDuration: payload.duration,
                }
              : prev
          );
          setStoredAlbum((prev) =>
            prev.map((a) =>
              a.id === activeShot.id
                ? {
                    ...a,
                    imageUrl: nextImg,
                    videoTrimStart: payload.trimStart,
                    videoTrimEnd: payload.trimEnd,
                    videoDuration: payload.duration,
                  }
                : a
            )
          );
          createSafeCutoutPreview(nextImg).then((cutoutData) => {
            if (!cutoutData.cutoutUrl && !cutoutData.colorPalette) return;
            setActiveShot((prev) =>
              prev && prev.id === activeShot.id
                ? {
                    ...prev,
                    cutoutUrl: cutoutData.cutoutUrl || prev.cutoutUrl,
                    species: {
                      ...prev.species,
                      colorPalette: cutoutData.colorPalette || prev.species.colorPalette,
                    },
                  }
                : prev
            );
          });
          setToastMessage('동영상 구간과 대표이미지를 적용했어요.');
        }}
      />

      {/* Missing Species Email Request Modal */}
      <AnimatePresence>
        {isMissingSpeciesMailOpen && (() => {
          const recipient = 'pjp1997103@gmail.com';
          const cleanName = missingSpeciesDraftName.trim() || '미등록 생물';
          const subject = encodeURIComponent(`[모아로그 생물 추가 요청] ${cleanName}`);
          const body = encodeURIComponent(
            [
              `요청 생물 이름: ${cleanName}`,
              `발견 지역: ${liveEnv.name}${liveEnv.district ? ` (${liveEnv.district})` : ''}`,
              `참고 메모: ${missingSpeciesDraftNote.trim() || '특징이나 관찰 장소를 적어주세요'}`,
            ].join('\n')
          );
          const mailtoHref = `mailto:${recipient}?subject=${subject}&body=${body}`;
          return (
            <div
              className="fixed inset-0 z-[130] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
              onClick={() => setIsMissingSpeciesMailOpen(false)}
            >
              <motion.div
                initial={{ y: 24, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 24, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white text-[#202320] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[18px] font-bold text-[#202320] flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-[#526b07]" />
                      <span>찾는 생물 추가 요청</span>
                    </h3>
                    <p className="text-[12.5px] text-[#626961] mt-1">
                      목록에 없는 생물은 직접 입력해 수집한 뒤, 아래 메일로 도감 등록을 요청해 주세요.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMissingSpeciesMailOpen(false)}
                    className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label="닫기"
                  >
                    <X className="w-4 h-4 text-[#626961]" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[12px] font-bold text-[#202320] mb-1">
                      생물 이름 (또는 추정 이름)
                    </label>
                    <input
                      type="text"
                      value={missingSpeciesDraftName}
                      onChange={(e) => setMissingSpeciesDraftName(e.target.value)}
                      placeholder="예: 흰목물떼새, 갯버들"
                      className="w-full h-11 px-3.5 rounded-xl bg-[#f8f9f8] border border-[#d9ded7] text-[14px] text-[#202320] focus:outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold text-[#202320] mb-1">
                      특징 · 발견 장소 메모 (선택)
                    </label>
                    <textarea
                      rows={3}
                      value={missingSpeciesDraftNote}
                      onChange={(e) => setMissingSpeciesDraftNote(e.target.value)}
                      placeholder="생김새, 색깔, 발견한 지역을 적어 주시면 더 빠르게 도감에 반영할게요."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#f8f9f8] border border-[#d9ded7] text-[13px] text-[#202320] focus:outline-none focus:border-black resize-none"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <a
                    href={mailtoHref}
                    onClick={() => {
                      setTimeout(() => setIsMissingSpeciesMailOpen(false), 300);
                    }}
                    className="w-full h-13 rounded-2xl bg-black hover:bg-[#202320] text-white font-bold text-[14.5px] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-[#c4eb43]" />
                    <span>메일 보내기 ({recipient})</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(recipient).catch(() => {});
                      setToastMessage('요청 메일 주소를 복사했어요.');
                    }}
                    className="w-full py-2 text-[12px] font-semibold text-[#626961] hover:text-[#202320] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>메일 앱이 열리지 않으면 주소 복사하기</span>
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Apple App Review 5.1.2(i) Just-in-time Explicit Third-Party AI Consent Modal */}
      <AnimatePresence>
        {pendingAiIdentify && (
          <div
            className="fixed inset-0 z-[140] bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
            onClick={() => {
              setPendingAiIdentify(null);
              setToastMessage('AI 전송에 동의하지 않아 분석을 시작하지 않았어요.');
            }}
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
                  생물 식별을 위해 AI에 사진을 보낼까요?
                </h3>
                <p className="text-[13.5px] text-[#535952] leading-[1.6] break-keep">
                  생물 판별과 AI 한줄평 분석을 위해{' '}
                  <strong className="text-[#202320]">촬영·선택한 사진(EXIF 위치 정보 제거)과 관찰 텍스트</strong>가
                  외부 제3자 AI 서비스인 <strong className="text-[#202320]">Anthropic (Claude 상업용 API)</strong>으로 전송됩니다.
                </p>
                <p className="text-[12.5px] text-[#626961] leading-[1.55] bg-[#f8f9f8] border border-[#e6e9e5] rounded-2xl px-3.5 py-2.5 break-keep">
                  Anthropic 상업용 API 정책상 전송된 데이터는 AI 모델 학습에 사용되지 않으며, 만 14세 미만은 위치·개인정보를 전송하지 않습니다.
                </p>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPendingAiIdentify(null);
                    setToastMessage('AI 전송에 동의하지 않아 분석을 시작하지 않았어요.');
                  }}
                  className="flex-1 h-12 rounded-xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320] text-[14px] font-bold cursor-pointer transition-colors"
                >
                  동의하지 않음
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const queued = pendingAiIdentify;
                    persistAiDataConsent();
                    onUpdateStats?.({
                      aiDataConsentAccepted: true,
                      aiChatConsentAccepted: true,
                      aiAssistantEnabled: true,
                    });
                    setPendingAiIdentify(null);
                    void runIdentificationPipelineInner(queued.targetImageUrl, queued.options);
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
    </div>
  );
};

import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Specimen,
  UserStats,
  NaturalistPersona,
  UserAccount,
  CommunityMemo,
  ExplorerProfile,
  MapNotification,
  MemoReportReason,
} from '../types';
import {
  Camera,
  Crosshair,
  X,
  Search,
  Bookmark,
  Heart,
  PenSquare,
  Layers,
  AlertTriangle,
  Menu,
  Plus,
  Minus,
  RotateCcw,
  MapPin,
  ArrowUpDown,
  Lock,
  WifiOff,
  Copy,
  Map as MapIcon,
  ChevronLeft,
  ChevronRight,
  Compass,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Clock,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import {
  classifySearchIntent,
  detectRegionContext,
  formatDistanceForUser,
  isExplicitOverseasQuery,
  isMemoInKorea,
  isPlaceInKorea,
  isSpecimenInKorea,
  matchesRegionOrText,
} from '../utils/mapSearchSmart';
import L from 'leaflet';
import { NATURALIST_PERSONAS } from '../data/personas';
import {
  BioBlitzCenter,
  DEFAULT_NEUTRAL_CENTER,
  INITIAL_EXPLORER_PROFILES,
  MAP_COMMUNITY_STORAGE_KEYS,
  buildDynamicExplorePlaces,
  isSpecimenProtected,
  loadInitialMapNotifications,
  loadUserMemosMigrated,
  markMemoIdsDeleted,
} from '../data/communityMapData';
import { obfuscateCoordinates, getProtectedRegionLabel } from '../utils/imagePrivacy';
import {
  type ClusterAreaGroup,
  recordRecentViewedSpecies,
  appendStoredReportHistory,
} from '../utils/mapCommunityStorage';

const MapSearchPlacesModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.MapSearchPlacesModal }))
);
const MemoDetailModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.MemoDetailModal }))
);
const WriteMemoModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.WriteMemoModal }))
);
const ExplorerProfileModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.ExplorerProfileModal }))
);
const FavoritesModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.FavoritesModal }))
);
const LikedMemosModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.LikedMemosModal }))
);
const ManageMemosModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.ManageMemosModal }))
);
const NotificationsModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.NotificationsModal }))
);
const ReportHistoryModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.ReportHistoryModal }))
);
const ExplorerRulesModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.ExplorerRulesModal }))
);
const MapSettingsModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.MapSettingsModal }))
);
const ExplorerRankingModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.ExplorerRankingModal }))
);
const MapMenuDrawerModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.MapMenuDrawerModal }))
);
const ClusterRecordsModal = React.lazy(() =>
  import('./MapCommunityModals').then((m) => ({ default: m.ClusterRecordsModal }))
);
import { getAppFeatureFlags, SOON_OPEN_CONTENT, SoonOpenFeatureKey } from '../utils/launchPolicy';
import { getExplorerTitleInfo } from '../utils/explorerTitles';
import { getSpeciesTaxonomyCategoryLabel } from '../utils/speciesNameHelper';

interface FieldMapViewProps {
  specimens: Specimen[];
  userStats?: UserStats;
  userAccount?: UserAccount;
  onUpdatePersona?: (persona: NaturalistPersona) => void;
  onUpdateStats?: (patch: Partial<UserStats>) => void;
  onUpdateMapSettings?: (patch: NonNullable<UserStats['mapSettings']>) => void;
  onTogglePushDiscoveryAlerts?: () => void;
  onOpenAttendanceModal?: () => void;
  onSelectSpecimen: (specimen: Specimen) => void;
  onOpenLens?: () => void;
  onOpenExportCard?: (specimen?: Specimen) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  isProUser?: boolean;
  onOpenPaywall?: () => void;
  onOpenLoginModal?: () => void;
  onOpenMyPage?: () => void;
  onUpdateAccount?: (patch: Partial<UserAccount>) => void;
  onOpenNotificationSettings?: () => void;
  openMapSettingsNonce?: number;
  onConsumeOpenMapSettings?: () => void;
  pendingHotspotToFocus?: BioBlitzCenter | null;
  onConsumePendingHotspot?: () => void;
  onShowToast?: (msg: string) => void;
}

interface ViewportBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

function isCoordInBounds(lat: number, lng: number, bounds: ViewportBounds | null): boolean {
  if (!bounds) return true;
  if (lat < bounds.south || lat > bounds.north) return false;
  if (bounds.west <= bounds.east) {
    return lng >= bounds.west && lng <= bounds.east;
  }
  return lng >= bounds.west || lng <= bounds.east;
}

type MapLayerType = 'eco' | 'satellite' | 'terrain';
type SourceTabType = 'all' | 'mine' | 'others' | 'favorites';
type RecordTypeFilter = 'all' | 'specimens' | 'memos' | 'private';
type PeriodFilter = 'all' | 'today' | 'week' | 'month' | 'year';
type MapCategoryFilter =
  | 'all'
  | 'plants'
  | 'insects'
  | 'birds'
  | 'mammals'
  | 'herptiles'
  | 'fishes'
  | 'fungi';

const personaToMapCat: Record<string, MapCategoryFilter> = {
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
};

const BASE_MAP_CATEGORY_FILTERS: Array<{
  id: MapCategoryFilter;
  label: string;
  emoji: string;
  color: string;
}> = [
  { id: 'all', label: '전체', emoji: '', color: '#202320' },
  { id: 'plants', label: '식물', emoji: '🌿', color: '#4d9a2a' },
  { id: 'insects', label: '곤충', emoji: '🐝', color: '#e0a800' },
  { id: 'birds', label: '조류', emoji: '🐦', color: '#5b8cc8' },
  { id: 'mammals', label: '포유류', emoji: '🐿️', color: '#b8682b' },
  { id: 'herptiles', label: '양서·파충류', emoji: '🦎', color: '#1b9e77' },
  { id: 'fishes', label: '어류', emoji: '🐟', color: '#2b5cc8' },
  { id: 'fungi', label: '균류', emoji: '🍄', color: '#8b4c39' },
];

const TILE_SERVERS: Record<MapLayerType, { url: string; maxZoom: number; label: string }> = {
  eco: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    maxZoom: 19,
    label: '일반',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 18,
    label: '위성',
  },
  terrain: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    maxZoom: 18,
    label: '지형',
  },
};

function matchesMapCategory(category: Specimen['category'] | undefined, filter: MapCategoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'herptiles') return category === 'reptiles' || category === 'amphibians';
  return category === filter;
}

function getCategoryPinStyle(category: Specimen['category'] | undefined): { emoji: string; border: string } {
  switch (category) {
    case 'plants':
      return { emoji: '🌿', border: '#4d9a2a' };
    case 'insects':
      return { emoji: '🐝', border: '#e0a800' };
    case 'birds':
      return { emoji: '🐦', border: '#5b8cc8' };
    case 'mammals':
      return { emoji: '🐿️', border: '#b8682b' };
    case 'reptiles':
    case 'amphibians':
      return { emoji: '🦎', border: '#1b9e77' };
    case 'fishes':
      return { emoji: '🐟', border: '#2b5cc8' };
    case 'fungi':
      return { emoji: '🍄', border: '#8b4c39' };
    default:
      return { emoji: '🧭', border: '#6d8911' };
  }
}

function getCategoryBadgeMeta(category: Specimen['category'] | undefined): {
  emoji: string;
  label: string;
  className: string;
} {
  const label = getSpeciesTaxonomyCategoryLabel(category);
  switch (category) {
    case 'plants':
      return { emoji: '🌿', label, className: 'bg-[#eef7e6] text-[#286314] border-[#c5e3ae]' };
    case 'insects':
      return { emoji: '🐝', label, className: 'bg-[#fff7dc] text-[#8a5d00] border-[#f4d87c]' };
    case 'birds':
      return { emoji: '🐦', label, className: 'bg-[#eaf2fc] text-[#1c5696] border-[#b8d4f4]' };
    case 'mammals':
      return { emoji: '🐿️', label, className: 'bg-[#fbf0e8] text-[#8c4112] border-[#ecc7ae]' };
    case 'reptiles':
    case 'amphibians':
      return { emoji: '🦎', label, className: 'bg-[#e7f8f1] text-[#10664e] border-[#ace3ce]' };
    case 'fishes':
      return { emoji: '🐟', label, className: 'bg-[#ebf0fc] text-[#204599] border-[#c0cdf6]' };
    case 'fungi':
      return { emoji: '🍄', label, className: 'bg-[#f6edea] text-[#6b3524] border-[#e0c2b8]' };
    default:
      return { emoji: '🧭', label, className: 'bg-[#f4f5f4] text-[#454a44] border-[#dfe2de]' };
  }
}

function getHaversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistLabel(km: number, unitSystem: 'metric' | 'imperial' = 'metric'): string {
  return formatDistanceForUser(km, unitSystem);
}

function parseRelativeDays(dateStr?: string): number | null {
  if (!dateStr) return null;
  const s = dateStr.trim();
  if (!s) return null;
  if (s.includes('방금') || s.includes('분 전') || s.includes('시간 전') || s === '오늘') return 0;
  if (s === '어제') return 1;
  const dayMatch = s.match(/(\d+)\s*일\s*전/);
  if (dayMatch) return parseInt(dayMatch[1], 10);
  const weekMatch = s.match(/(\d+)\s*주\s*전/);
  if (weekMatch) return parseInt(weekMatch[1], 10) * 7;
  const monthMatch = s.match(/(\d+)\s*개?월\s*전/);
  if (monthMatch) return parseInt(monthMatch[1], 10) * 30;
  const isoMatch = s.match(/(\d{4})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})/);
  if (isoMatch) {
    const parsed = new Date(
      parseInt(isoMatch[1], 10),
      parseInt(isoMatch[2], 10) - 1,
      parseInt(isoMatch[3], 10)
    );
    if (!Number.isNaN(parsed.getTime())) {
      const diffMs = Date.now() - parsed.getTime();
      return Math.max(0, Math.floor(diffMs / 86400000));
    }
  }
  const mdMatch = s.match(/(\d{1,2})월\s*(\d{1,2})일/);
  if (mdMatch) {
    const now = new Date();
    const parsed = new Date(now.getFullYear(), parseInt(mdMatch[1], 10) - 1, parseInt(mdMatch[2], 10));
    if (parsed > now) parsed.setFullYear(now.getFullYear() - 1);
    return Math.max(0, Math.floor((now.getTime() - parsed.getTime()) / 86400000));
  }
  return null;
}

function matchesPeriodFilter(dateStr: string | undefined, period: PeriodFilter): boolean {
  if (period === 'all') return true;
  const days = parseRelativeDays(dateStr);
  if (days === null) {
    if (period === 'year') {
      return !dateStr || dateStr.includes(String(new Date().getFullYear()));
    }
    return false;
  }
  if (period === 'today') return days <= 0;
  if (period === 'week') return days <= 7;
  if (period === 'month') return days <= 30;
  if (period === 'year') return days <= 365;
  return true;
}

function buildThumbnailPinHtml(opts: {
  photoUrl: string;
  fallbackEmoji: string;
  isSelected: boolean;
  isProtected: boolean;
  isOtherExplorer: boolean;
  isPrivate: boolean;
  isBookmarked?: boolean;
}): string {
  const { photoUrl, fallbackEmoji, isSelected, isProtected, isOtherExplorer, isPrivate, isBookmarked } = opts;
  const shapeClass = 'rounded-[12px]';
  const frameBorder = isSelected
    ? 'border-[2.5px] border-[#181a18] ring-2 ring-[#84cc16]/60'
    : isOtherExplorer
    ? 'border-[2px] border-[#181a18] ring-1 ring-black/15'
    : 'border-[2px] border-white ring-1 ring-black/15';
  const tailColor = isSelected || isOtherExplorer ? 'border-t-[#181a18]' : 'border-t-white';
  const imgContent = photoUrl
    ? `<img src="${photoUrl}" alt="" referrerpolicy="no-referrer" class="w-full h-full object-cover" />`
    : `<div class="w-full h-full bg-[#eef0ec] flex items-center justify-center text-[18px]">${fallbackEmoji}</div>`;
  const badgeIcon = isPrivate ? '🔒' : isProtected ? '🛡️' : fallbackEmoji;
  const singleBadge = `<span class="absolute -bottom-1 -right-1 w-[18px] h-[18px] rounded-full bg-white shadow-sm border border-black/10 flex items-center justify-center text-[10px] leading-none">${badgeIcon}</span>`;
  const bookmarkBadge = isBookmarked
    ? `<span class="absolute top-1 right-1 w-[14px] h-[14px] rounded-[4px] bg-black/55 backdrop-blur-xs flex items-center justify-center text-white text-[9px] leading-none">🔖</span>`
    : '';

  return `
    <div class="relative flex flex-col items-center cursor-pointer transition-transform duration-150 ${
      isSelected ? 'scale-110 z-50' : 'hover:scale-105 z-20'
    }">
      <div class="relative w-[44px] h-[44px]">
        <div class="w-full h-full ${shapeClass} overflow-hidden bg-white shadow-[0_3px_12px_rgba(0,0,0,0.24)] ${frameBorder}">
          ${imgContent}
          ${bookmarkBadge}
        </div>
        ${singleBadge}
      </div>
      <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] ${tailColor} -mt-[1px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]"></div>
    </div>
  `;
}

function getSpecimenGpsCoord(sp: Specimen): { lat: number; lng: number; regionTag: string } | null {
  if (typeof sp.locationCoord?.lat === 'number' && typeof sp.locationCoord?.lng === 'number') {
    return {
      lat: sp.locationCoord.lat,
      lng: sp.locationCoord.lng,
      regionTag: sp.locationCoord.name || sp.locationCoord.city || '지정 위치',
    };
  }
  return null;
}

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function isInvalidRegionName(name?: string | null): boolean {
  if (!name) return true;
  const trimmed = name.trim();
  if (trimmed.length <= 1) return true;
  if (/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(trimmed)) return true;
  return false;
}

function resolveInitialMapCenter(
  pendingHotspot: BioBlitzCenter | null | undefined,
  specimens: Specimen[]
): BioBlitzCenter {
  if (pendingHotspot) return pendingHotspot;
  const lastCenter = readStoredJson<BioBlitzCenter | null>(MAP_COMMUNITY_STORAGE_KEYS.LAST_CENTER, null);
  if (
    lastCenter &&
    typeof lastCenter.lat === 'number' &&
    typeof lastCenter.lng === 'number' &&
    lastCenter.id !== 'user-current-gps' &&
    !isInvalidRegionName(lastCenter.name)
  ) {
    return lastCenter;
  }
  const spWithCoord = specimens.find(
    (s) =>
      s.isCollected &&
      !s.isPending &&
      !s.isDeleted &&
      typeof s.locationCoord?.lat === 'number' &&
      typeof s.locationCoord?.lng === 'number' &&
      !isInvalidRegionName(s.locationCoord?.name || s.locationCoord?.city)
  );
  if (spWithCoord && spWithCoord.locationCoord?.lat != null && spWithCoord.locationCoord?.lng != null) {
    const rawPlaceName = spWithCoord.locationCoord.name || spWithCoord.locationCoord.city || spWithCoord.koreanName;
    return {
      id: `sp-init-${spWithCoord.id}`,
      name: isInvalidRegionName(rawPlaceName) ? '현재 지도 주변' : rawPlaceName,
      description: '내 도감 관찰지',
      lat: spWithCoord.locationCoord.lat,
      lng: spWithCoord.locationCoord.lng,
      habitatType: spWithCoord.habitatType || '자유 탐사',
    };
  }
  return DEFAULT_NEUTRAL_CENTER;
}

export const FieldMapView: React.FC<FieldMapViewProps> = ({
  specimens,
  userStats,
  userAccount,
  onUpdatePersona,
  onUpdateStats,
  onUpdateMapSettings,
  onTogglePushDiscoveryAlerts,
  onOpenAttendanceModal,
  onSelectSpecimen,
  onOpenLens,
  searchQuery = '',
  onSearchChange,
  onOpenLoginModal,
  onOpenMyPage,
  onUpdateAccount,
  onOpenNotificationSettings,
  openMapSettingsNonce = 0,
  onConsumeOpenMapSettings,
  pendingHotspotToFocus = null,
  onConsumePendingHotspot,
  onShowToast,
}) => {
  const collectedSpecimens = useMemo(() => {
    return specimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted);
  }, [specimens]);

  // Leaflet map references
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);
  const communityGroupRef = useRef<L.LayerGroup | null>(null);
  const radarGroupRef = useRef<L.LayerGroup | null>(null);

  // Desktop / Fullscreen split mode (Side-by-side map + record list)
  const [isDesktopSplit, setIsDesktopSplit] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState<boolean>(true);
  const isDesktopSplitRef = useRef(isDesktopSplit);
  const isDesktopSidebarOpenRef = useRef(isDesktopSidebarOpen);
  isDesktopSplitRef.current = isDesktopSplit;
  isDesktopSidebarOpenRef.current = isDesktopSidebarOpen;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setIsDesktopSplit(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      mapInstanceRef.current?.invalidateSize({ pan: false });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isDesktopSplit, isDesktopSidebarOpen]);

  // Map UI states
  const [mapLayer, setMapLayer] = useState<MapLayerType>('eco');
  const [isLayerSheetOpen, setIsLayerSheetOpen] = useState(false);
  const [mapZoom, setMapZoom] = useState<number>(14);
  const [lastSearchedZoom, setLastSearchedZoom] = useState<number>(14);
  const [scopedBounds, setScopedBounds] = useState<ViewportBounds | null>(null);
  const pendingBoundsSyncRef = useRef<boolean>(false);
  const hasInitializedBoundsRef = useRef<boolean>(false);
  const boundsFallbackTimerRef = useRef<number | null>(null);
  const [selectedMapCategory, setSelectedMapCategory] = useState<MapCategoryFilter>('all');
  const [radarCenter, setRadarCenter] = useState<BioBlitzCenter>(() =>
    resolveInitialMapCenter(pendingHotspotToFocus, specimens)
  );
  const [viewportCenter, setViewportCenter] = useState<{ lat: number; lng: number }>(() => {
    const init = resolveInitialMapCenter(pendingHotspotToFocus, specimens);
    return { lat: init.lat, lng: init.lng };
  });

  const [isLocatingUser, setIsLocatingUser] = useState(false);
  const [locationPermissionDenied, setLocationPermissionDenied] = useState(false);
  const [isLocationBannerDismissed, setIsLocationBannerDismissed] = useState(false);
  const [isLocationPromptOpen, setIsLocationPromptOpen] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const [mapTileError, setMapTileError] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const hasTileLoadedRef = useRef<boolean>(false);
  const tileErrorCountRef = useRef<number>(0);

  const captureBoundsFromMap = (map: L.Map | null): ViewportBounds | null => {
    if (!map) return null;
    const b = map.getBounds().pad(0.04);
    return {
      south: b.getSouth(),
      west: b.getWest(),
      north: b.getNorth(),
      east: b.getEast(),
    };
  };

  const syncScopedBoundsFromMap = (map: L.Map | null) => {
    const nextBounds = captureBoundsFromMap(map);
    if (!map || !nextBounds) return null;
    setScopedBounds(nextBounds);
    setLastSearchedZoom(map.getZoom());
    return nextBounds;
  };

  const scheduleBoundsSyncAfterFlight = (map: L.Map | null) => {
    if (!map) return;
    pendingBoundsSyncRef.current = true;
    if (boundsFallbackTimerRef.current) {
      window.clearTimeout(boundsFallbackTimerRef.current);
    }
    boundsFallbackTimerRef.current = window.setTimeout(() => {
      boundsFallbackTimerRef.current = null;
      if (pendingBoundsSyncRef.current) {
        pendingBoundsSyncRef.current = false;
        syncScopedBoundsFromMap(map);
      }
    }, 1150);
  };

  // Selected Map Pin Inspector States (I-02)
  const [selectedPinSpecimen, setSelectedPinSpecimen] = useState<Specimen | null>(null);
  const [selectedPinMemo, setSelectedPinMemo] = useState<CommunityMemo | null>(null);
  const [overlappingGroup, setOverlappingGroup] = useState<ClusterAreaGroup | null>(null);

  // Bottom Drawer State ('collapsed': tabs only, 'half': half list, 'full': seamless expanded list)
  const [sheetMode, setSheetMode] = useState<'collapsed' | 'half' | 'full'>('half');
  const [sheetSortMode, setSheetSortMode] = useState<'distance' | 'latest'>('distance');
  const [sheetViewMode, setSheetViewMode] = useState<'list' | 'grid'>(() => {
    try {
      const saved = localStorage.getItem('moalog_map_sheet_view_mode_v1');
      return saved === 'grid' ? 'grid' : 'list';
    } catch {
      return 'list';
    }
  });
  const [fullSheetScrollTop, setFullSheetScrollTop] = useState(0);
  const [sheetDragOffset, setSheetDragOffset] = useState(0);
  const [isSheetDragging, setIsSheetDragging] = useState(false);
  const [mapViewportHeight, setMapViewportHeight] = useState<number>(680);
  const previousSheetModeRef = useRef<'collapsed' | 'half' | 'full'>('half');
  const sheetListScrollRef = useRef<HTMLDivElement | null>(null);
  const sheetDragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    currentY: number;
    startTime: number;
    moved: boolean;
    fromList: boolean;
  }>({ active: false, startX: 0, startY: 0, currentY: 0, startTime: 0, moved: false, fromList: false });
  const suppressSheetClickRef = useRef(false);
  const [sourceTab, setSourceTab] = useState<SourceTabType>('all');
  const [recordTypeFilter, setRecordTypeFilter] = useState<RecordTypeFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [draftRecordTypeFilter, setDraftRecordTypeFilter] = useState<RecordTypeFilter>('all');
  const [draftPeriodFilter, setDraftPeriodFilter] = useState<PeriodFilter>('all');
  const showMySpecimenPins =
    (sourceTab === 'all' || sourceTab === 'mine') &&
    recordTypeFilter !== 'memos' &&
    recordTypeFilter !== 'private';
  const showCommunityMemos = true;
  const recordViewFilter: 'all' | 'mine' | 'others' =
    sourceTab === 'mine' ? 'mine' : sourceTab === 'others' ? 'others' : 'all';

  // Community Modals States
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [activeClusterArea, setActiveClusterArea] = useState<ClusterAreaGroup | null>(null);
  const [clusterAnchorPoint, setClusterAnchorPoint] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [activeMemoDetailId, setActiveMemoDetailId] = useState<string | null>(null);
  const [isWriteMemoOpen, setIsWriteMemoOpen] = useState(false);
  const [writeMemoInitialSpecimenId, setWriteMemoInitialSpecimenId] = useState<string | undefined>(undefined);
  const [editingMemo, setEditingMemo] = useState<CommunityMemo | null>(null);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [activeProfileInitialTab, setActiveProfileInitialTab] = useState<'memos' | 'badges'>('memos');
  const [activeModal, setActiveModal] = useState<
    | 'none'
    | 'menu'
    | 'favorites'
    | 'liked_memos'
    | 'ranking'
    | 'manage_memos'
    | 'notifications'
    | 'reports'
    | 'rules'
    | 'settings'
  >('none');
  const [favoritesInitialTab, setFavoritesInitialTab] = useState<'memo' | 'place'>('memo');
  const [soonOpenFeature, setSoonOpenFeature] = useState<SoonOpenFeatureKey | null>(null);

  const [stage2Tick, setStage2Tick] = useState(0);
  useEffect(() => {
    const handleToggle = () => setStage2Tick((n) => n + 1);
    window.addEventListener('moalog:stage2-toggled', handleToggle);
    return () => window.removeEventListener('moalog:stage2-toggled', handleToggle);
  }, []);

  const { under14, communityActive, rankingActive } = useMemo(
    () => getAppFeatureFlags(userAccount),
    [userAccount, stage2Tick]
  );

  useEffect(() => {
    try {
      localStorage.setItem('moalog_map_sheet_view_mode_v1', sheetViewMode);
    } catch {}
  }, [sheetViewMode]);

  useEffect(() => {
    if (!communityActive && sourceTab === 'others') {
      setSourceTab('all');
    }
    if (under14 && sourceTab !== 'all' && sourceTab !== 'mine') {
      setSourceTab('all');
    }
  }, [communityActive, under14, sourceTab]);

  // Community Persistent States (no hardcoded fake defaults)
  const [communityMemos, setCommunityMemos] = useState<CommunityMemo[]>(loadUserMemosMigrated);
  const [bookmarkedMemoIds, setBookmarkedMemoIds] = useState<string[]>(() =>
    readStoredJson(MAP_COMMUNITY_STORAGE_KEYS.BOOKMARKS, [])
  );
  const [bookmarkedPlaceIds, setBookmarkedPlaceIds] = useState<string[]>(() =>
    readStoredJson(MAP_COMMUNITY_STORAGE_KEYS.BOOKMARKED_PLACES, [])
  );
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>(() =>
    readStoredJson(MAP_COMMUNITY_STORAGE_KEYS.BLOCKED_USERS, [])
  );
  const [hideProtectedLocations, setHideProtectedLocations] = useState<boolean>(() =>
    userStats?.mapSettings?.hideExactLocation ??
    readStoredJson(MAP_COMMUNITY_STORAGE_KEYS.HIDE_PROTECTED, true)
  );
  const [notifications, setNotifications] = useState<MapNotification[]>(loadInitialMapNotifications);

  useEffect(() => {
    if (
      radarCenter.id !== 'user-current-gps' &&
      radarCenter.id !== 'neutral-center' &&
      !isInvalidRegionName(radarCenter.name)
    ) {
      try {
        localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.LAST_CENTER, JSON.stringify(radarCenter));
      } catch {}
    }
  }, [radarCenter]);

  // Open 탐험맵 설정 when bridged from global 설정
  useEffect(() => {
    if (openMapSettingsNonce > 0) {
      setActiveModal('settings');
      onConsumeOpenMapSettings?.();
    }
  }, [openMapSettingsNonce, onConsumeOpenMapSettings]);

  // Check geolocation permission on mount (for 03 location permission banner)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((res) => {
          setLocationPermissionDenied(res.state === 'denied');
          res.onchange = () => setLocationPermissionDenied(res.state === 'denied');
        })
        .catch(() => {});
    }
  }, []);

  // Sync persistent state
  useEffect(() => {
    try {
      localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.MEMOS, JSON.stringify(communityMemos));
      window.dispatchEvent(new CustomEvent('moalog:check-badges'));
    } catch {}
  }, [communityMemos]);

  // Keep own community memos aligned when linked specimen location/species changes
  useEffect(() => {
    setCommunityMemos((prev) => {
      let anyChanged = false;
      const next = prev.map((m) => {
        if (m.authorId !== 'me' || !m.specimenId) return m;
        const sp = specimens.find((s) => s.id === m.specimenId);
        if (!sp) return m;
        const targetPlace = sp.locationCoord?.name || m.placeName;
        const isProtected = m.isProtectedSpecies || isSpecimenProtected(sp);
        const safeRegionLabel = isProtected
          ? getProtectedRegionLabel(targetPlace, sp.locationCoord?.city, sp.locationCoord?.district)
          : targetPlace;
        const hasCoord = typeof sp.locationCoord?.lat === 'number' && typeof sp.locationCoord?.lng === 'number';
        const movedFar =
          hasCoord &&
          getHaversineDistanceKm(m.lat, m.lng, sp.locationCoord!.lat!, sp.locationCoord!.lng!) > 0.35;
        const metaChanged =
          m.placeName !== targetPlace ||
          m.regionLabel !== safeRegionLabel ||
          m.speciesKoreanName !== sp.koreanName ||
          m.speciesScientificName !== sp.scientificName ||
          m.isProtectedSpecies !== isProtected;
        if (!movedFar && !metaChanged) return m;

        anyChanged = true;
        let nextLat = m.lat;
        let nextLng = m.lng;
        if (movedFar || m.placeName !== targetPlace || (!m.isProtectedSpecies && isProtected)) {
          if (hasCoord) {
            const masked = obfuscateCoordinates(sp.locationCoord!.lat!, sp.locationCoord!.lng!, isProtected);
            nextLat = masked.lat;
            nextLng = masked.lng;
          } else if (isProtected) {
            const masked = obfuscateCoordinates(m.lat, m.lng, true);
            nextLat = masked.lat;
            nextLng = masked.lng;
          }
        }
        return {
          ...m,
          speciesKoreanName: sp.koreanName,
          speciesScientificName: sp.scientificName,
          category: sp.category || m.category,
          placeName: targetPlace,
          regionLabel: safeRegionLabel,
          lat: nextLat,
          lng: nextLng,
          isProtectedSpecies: isProtected,
        };
      });
      return anyChanged ? next : prev;
    });
  }, [specimens]);

  useEffect(() => {
    try {
      localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.BOOKMARKS, JSON.stringify(bookmarkedMemoIds));
    } catch {}
  }, [bookmarkedMemoIds]);

  useEffect(() => {
    try {
      localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.BOOKMARKED_PLACES, JSON.stringify(bookmarkedPlaceIds));
    } catch {}
  }, [bookmarkedPlaceIds]);

  useEffect(() => {
    try {
      localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.BLOCKED_USERS, JSON.stringify(blockedUserIds));
    } catch {}
  }, [blockedUserIds]);

  useEffect(() => {
    if (typeof userStats?.mapSettings?.hideExactLocation === 'boolean') {
      setHideProtectedLocations(userStats.mapSettings.hideExactLocation);
    }
  }, [userStats?.mapSettings?.hideExactLocation]);

  useEffect(() => {
    try {
      localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.HIDE_PROTECTED, JSON.stringify(hideProtectedLocations));
    } catch {}
  }, [hideProtectedLocations]);

  useEffect(() => {
    try {
      localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifications));
    } catch {}
  }, [notifications]);

  const effectiveQuery = onSearchChange ? searchQuery : localSearchQuery;
  const handleQueryChange = (q: string) => {
    setLocalSearchQuery(q);
    onSearchChange?.(q);
  };

  // Persona & Real Title
  const activePersonaKey = userStats?.persona || 'general';
  const currentPersona = NATURALIST_PERSONAS[activePersonaKey] || NATURALIST_PERSONAS.general;
  const primaryMapCatId = personaToMapCat[activePersonaKey] || null;

  const orderedMapCategories = useMemo(() => {
    const nonAll = BASE_MAP_CATEGORY_FILTERS.filter((c) => c.id !== 'all');
    let sorted = [...nonAll];
    if (primaryMapCatId) {
      const idx = sorted.findIndex((c) => c.id === primaryMapCatId);
      if (idx > -1) {
        const [matched] = sorted.splice(idx, 1);
        sorted.unshift(matched);
      }
    }
    return [
      BASE_MAP_CATEGORY_FILTERS[0], // 'all' (전체)
      ...sorted,
    ];
  }, [primaryMapCatId]);

  const titleInfo = useMemo(
    () => getExplorerTitleInfo(specimens, userStats, userAccount),
    [specimens, userStats, userAccount]
  );

  const unitSystem = userStats?.unitSystem || 'metric';
  const activeRegion = useMemo(
    () => detectRegionContext(viewportCenter.lat, viewportCenter.lng),
    [viewportCenter.lat, viewportCenter.lng]
  );

  // Unblocked & filtered Community Memos
  const visibleMemos = useMemo(() => {
    if (!showCommunityMemos) return [];
    if (recordTypeFilter === 'specimens') return [];
    const q = effectiveQuery.trim();
    const allowOverseas = isExplicitOverseasQuery(q) || !activeRegion.isKorea;
    return communityMemos
      .filter((m) => !blockedUserIds.includes(m.authorId))
      .filter((m) => communityActive || m.authorId === 'me')
      .filter((m) => {
        if (sourceTab === 'favorites') return bookmarkedMemoIds.includes(m.id);
        if (recordViewFilter === 'mine') return m.authorId === 'me';
        if (recordViewFilter === 'others') return m.authorId !== 'me';
        return true;
      })
      .filter((m) => {
        if (recordTypeFilter === 'memos') return m.authorId === 'me';
        if (recordTypeFilter === 'private') return m.authorId === 'me' && m.visibility === 'private';
        return true;
      })
      .filter((m) => m.authorId === 'me' || (m.visibility !== 'private' && m.visibility !== 'unlisted'))
      .filter((m) => matchesMapCategory(m.category, selectedMapCategory))
      .filter((m) => matchesPeriodFilter(m.createdAt, periodFilter))
      .filter((m) => {
        if (!q) return true;
        if (!allowOverseas && !isMemoInKorea(m)) return false;
        return matchesRegionOrText(
          `${m.speciesKoreanName} ${m.speciesScientificName} ${getSpeciesTaxonomyCategoryLabel(m.category)} ${m.placeName} ${m.regionLabel} ${m.memoText} ${m.authorName}`,
          q
        );
      })
      .map((m) => ({
        ...m,
        comments: m.comments.filter((c) => !blockedUserIds.includes(c.authorId)),
      }));
  }, [
    communityMemos,
    blockedUserIds,
    showCommunityMemos,
    communityActive,
    sourceTab,
    bookmarkedMemoIds,
    recordViewFilter,
    recordTypeFilter,
    periodFilter,
    selectedMapCategory,
    effectiveQuery,
    activeRegion.isKorea,
  ]);

  const allUnblockedMemos = useMemo(
    () =>
      communityMemos
        .filter((m) => !blockedUserIds.includes(m.authorId))
        .filter((m) => communityActive || m.authorId === 'me')
        .filter((m) => m.authorId === 'me' || (m.visibility !== 'private' && m.visibility !== 'unlisted')),
    [communityMemos, blockedUserIds, communityActive]
  );

  const activeMemoDetail = useMemo(() => {
    if (!activeMemoDetailId) return null;
    return (
      communityMemos.find(
        (m) =>
          m.id === activeMemoDetailId &&
          !blockedUserIds.includes(m.authorId) &&
          (communityActive || m.authorId === 'me') &&
          (m.visibility !== 'private' || m.authorId === 'me')
      ) || null
    );
  }, [communityMemos, activeMemoDetailId, blockedUserIds, communityActive]);

  useEffect(() => {
    if (!activeMemoDetail) return;
    recordRecentViewedSpecies({
      id: activeMemoDetail.id,
      kind: 'memo',
      name: activeMemoDetail.speciesKoreanName,
      scientificName: activeMemoDetail.speciesScientificName,
      subtitle: `${activeMemoDetail.isProtectedSpecies ? activeMemoDetail.regionLabel : activeMemoDetail.placeName} · ${activeMemoDetail.authorName}`,
      photoUrl: activeMemoDetail.photoUrl,
    });
  }, [activeMemoDetail]);

  useEffect(() => {
    if (!selectedPinSpecimen) return;
    const thumb =
      selectedPinSpecimen.originalImage ||
      selectedPinSpecimen.stickerImage ||
      selectedPinSpecimen.observations?.[0]?.photoUrl ||
      '';
    const protectedSp = isSpecimenProtected(selectedPinSpecimen);
    const safeSubLoc = protectedSp
      ? getProtectedRegionLabel(
          selectedPinSpecimen.locationCoord?.name,
          selectedPinSpecimen.locationCoord?.city,
          selectedPinSpecimen.locationCoord?.district
        )
      : selectedPinSpecimen.locationCoord?.name || selectedPinSpecimen.habitatType;
    recordRecentViewedSpecies({
      id: selectedPinSpecimen.id,
      kind: 'specimen',
      name: selectedPinSpecimen.koreanName,
      scientificName: selectedPinSpecimen.scientificName,
      subtitle: `${safeSubLoc} · 내 도감`,
      photoUrl: thumb,
    });
  }, [selectedPinSpecimen]);

  // Own explorer profile
  const ownProfile: ExplorerProfile = useMemo(
    () => ({
      id: 'me',
      name: userAccount?.isLoggedIn ? userAccount.name : '둘러보기 탐험가',
      handle: userAccount?.isLoggedIn ? `@${(userAccount.email || 'explorer').split('@')[0]}` : '@guest_explorer',
      titleBadge: titleInfo.activeTitle || currentPersona.title || '생태 탐험가',
      bio: userStats?.profileBio?.trim()
        ? userStats.profileBio.trim()
        : under14
        ? '만 14세 미만 안전 보호 모드가 적용된 탐험가입니다. 도감 기록과 뱃지를 안전하게 모아보세요.'
        : userAccount?.isLoggedIn
        ? '내 주변 자연을 기록하고 보호종 서식지를 함께 지키는 탐험가입니다.'
        : '현재 로그아웃(둘러보기) 상태입니다. 로그인하면 나만의 탐사 기록을 공유할 수 있어요.',
      avatarColor: '#fdf6dc',
      avatarEmoji: under14 ? '🌱' : '🧭',
      memoCount: communityMemos.filter((m) => m.authorId === 'me').length,
      followersCount: 0,
      speciesCount: collectedSpecimens.length,
      favoriteRegion: radarCenter.name,
      joinedAt: '2026년',
    }),
    [userAccount, userStats?.profileBio, under14, titleInfo.activeTitle, currentPersona, communityMemos, collectedSpecimens.length, radarCenter.name]
  );

  const activeProfile: ExplorerProfile | null = useMemo(() => {
    if (!activeProfileId) return null;
    if (activeProfileId === 'me') return ownProfile;
    const seeded = INITIAL_EXPLORER_PROFILES[activeProfileId];
    if (seeded) {
      const actualMemosCount = communityMemos.filter((m) => m.authorId === activeProfileId).length;
      return {
        ...seeded,
        memoCount: Math.max(seeded.memoCount, actualMemosCount),
      };
    }
    const fallbackMemo = communityMemos.find((m) => m.authorId === activeProfileId);
    if (!fallbackMemo) return null;
    return {
      id: activeProfileId,
      name: fallbackMemo.authorName,
      handle: `@${activeProfileId}`,
      titleBadge: fallbackMemo.authorTitle,
      bio: `${fallbackMemo.placeName} 일대를 중심으로 탐사 기록을 남기고 있어요.`,
      avatarColor: '#f4f5f4',
      avatarEmoji: fallbackMemo.authorEmoji || '🧭',
      memoCount: communityMemos.filter((m) => m.authorId === activeProfileId).length,
      followersCount: 18,
      speciesCount: 12,
      favoriteRegion: fallbackMemo.placeName,
      joinedAt: '2026년',
    };
  }, [activeProfileId, ownProfile, communityMemos]);

  const openExplorerProfile = (explorerId: string, tab: 'memos' | 'badges' = 'memos') => {
    setActiveProfileInitialTab(tab);
    setActiveProfileId(explorerId);
  };

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  // Specimen GPS points — only real GPS/location coordinates (no invented fallback coordinates)
  const specimenGpsPoints = useMemo(() => {
    return collectedSpecimens.flatMap((sp) => {
      const rawCoord = getSpecimenGpsCoord(sp);
      if (!rawCoord) return [];
      const isProtected = isSpecimenProtected(sp);
      const maskedCoord = isProtected
        ? obfuscateCoordinates(rawCoord.lat, rawCoord.lng, true)
        : null;
      const lat = maskedCoord ? maskedCoord.lat : rawCoord.lat;
      const lng = maskedCoord ? maskedCoord.lng : rawCoord.lng;
      const regionTag = isProtected
        ? getProtectedRegionLabel(
            sp.locationCoord?.name,
            sp.locationCoord?.city,
            sp.locationCoord?.district
          )
        : rawCoord.regionTag;
      const distFromRadar = getHaversineDistanceKm(radarCenter.lat, radarCenter.lng, lat, lng);
      return [
        {
          specimen: sp,
          lat,
          lng,
          regionTag,
          isProtected,
          distanceKm: distFromRadar,
          isInsideRadar: distFromRadar <= 1.0,
        },
      ];
    });
  }, [collectedSpecimens, radarCenter]);

  const dynamicPlaces = useMemo(
    () => buildDynamicExplorePlaces([], allUnblockedMemos, collectedSpecimens),
    [allUnblockedMemos, collectedSpecimens]
  );

  const filteredPoints = useMemo(() => {
    if (!showMySpecimenPins || recordViewFilter === 'others') return [];
    const q = effectiveQuery.trim();
    const allowOverseas = isExplicitOverseasQuery(q) || !activeRegion.isKorea;
    const myVisibleMemos = visibleMemos.filter((m) => m.authorId === 'me');
    return specimenGpsPoints
      .filter((pt) => matchesMapCategory(pt.specimen.category, selectedMapCategory))
      .filter((pt) => matchesPeriodFilter(pt.specimen.observations?.[0]?.date, periodFilter))
      .filter((pt) => {
        if (!q) return true;
        const sp = pt.specimen;
        if (!allowOverseas && !isSpecimenInKorea(sp, pt.lat, pt.lng)) return false;
        return matchesRegionOrText(
          `${sp.koreanName || ''} ${sp.scientificName || ''} ${getSpeciesTaxonomyCategoryLabel(sp.category)} ${sp.habitatType || ''} ${pt.regionTag || ''} ${sp.locationCoord?.city || ''} ${sp.locationCoord?.district || ''} ${sp.locationCoord?.name || ''}`,
          q
        );
      })
      .filter((pt) => {
        if (recordTypeFilter === 'specimens') return true;
        const coveredByOwnMemo = myVisibleMemos.some(
          (m) =>
            (m.specimenId === pt.specimen.id || m.speciesKoreanName === pt.specimen.koreanName) &&
            getHaversineDistanceKm(m.lat, m.lng, pt.lat, pt.lng) <= 0.15
        );
        return !coveredByOwnMemo;
      });
  }, [
    specimenGpsPoints,
    visibleMemos,
    showMySpecimenPins,
    recordViewFilter,
    recordTypeFilter,
    periodFilter,
    selectedMapCategory,
    effectiveQuery,
    activeRegion.isKorea,
  ]);

  const matchingHotspotsForQuery = useMemo(() => {
    const q = effectiveQuery.trim();
    if (!q) return [];
    if (classifySearchIntent(q, dynamicPlaces) !== 'place') return [];
    const allowOverseas = isExplicitOverseasQuery(q) || !activeRegion.isKorea;
    return dynamicPlaces
      .filter((h) => allowOverseas || isPlaceInKorea(h))
      .filter((h) => matchesRegionOrText(`${h.name} ${h.description} ${h.habitatType}`, q));
  }, [effectiveQuery, activeRegion.isKorea, dynamicPlaces]);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [radarCenter.lat, radarCenter.lng],
      zoom: 14,
      minZoom: 2,
      worldCopyJump: true,
      zoomControl: false,
      attributionControl: false,
      tapTolerance: 16,
      bounceAtZoomLimits: false,
      zoomSnap: 0.5,
    });

    const tileServer = TILE_SERVERS[mapLayer];
    const tileLayer = L.tileLayer(tileServer.url, {
      maxZoom: tileServer.maxZoom,
    }).addTo(map);
    tileLayer.on('tileload', () => {
      hasTileLoadedRef.current = true;
      tileErrorCountRef.current = 0;
      setMapTileError(false);
    });
    tileLayer.on('tileerror', () => {
      tileErrorCountRef.current += 1;
      if (!hasTileLoadedRef.current && (tileErrorCountRef.current >= 4 || !navigator.onLine)) {
        setMapTileError(true);
      }
    });

    const radarGroup = L.layerGroup().addTo(map);
    const communityGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    tileLayerRef.current = tileLayer;
    radarGroupRef.current = radarGroup;
    communityGroupRef.current = communityGroup;
    markersGroupRef.current = markersGroup;

    map.on('zoomend', () => {
      setMapZoom(map.getZoom());
    });

    map.on('moveend', () => {
      const center = map.getCenter();
      setViewportCenter({ lat: center.lat, lng: center.lng });
      if (pendingBoundsSyncRef.current) {
        pendingBoundsSyncRef.current = false;
        if (boundsFallbackTimerRef.current) {
          window.clearTimeout(boundsFallbackTimerRef.current);
          boundsFallbackTimerRef.current = null;
        }
        syncScopedBoundsFromMap(map);
      }
    });

    map.on('click', () => {
      setSelectedPinSpecimen(null);
      setSelectedPinMemo(null);
      setOverlappingGroup(null);
      setActiveClusterArea(null);
    });

    const syncViewportHeight = () => {
      if (mapContainerRef.current && mapContainerRef.current.clientHeight > 0) {
        setMapViewportHeight(mapContainerRef.current.clientHeight);
      }
    };
    syncViewportHeight();

    if (mapContainerRef.current.clientWidth > 0 && mapContainerRef.current.clientHeight > 0) {
      hasInitializedBoundsRef.current = true;
      syncScopedBoundsFromMap(map);
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && mapContainerRef.current
        ? new ResizeObserver(() => {
            syncViewportHeight();
            map.invalidateSize({ pan: false });
            if (
              !hasInitializedBoundsRef.current &&
              mapContainerRef.current &&
              mapContainerRef.current.clientWidth > 0 &&
              mapContainerRef.current.clientHeight > 0
            ) {
              hasInitializedBoundsRef.current = true;
              syncScopedBoundsFromMap(map);
            }
          })
        : null;
    if (resizeObserver && mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    const handleOnline = () => {
      setIsOffline(false);
      setMapTileError(false);
      tileErrorCountRef.current = 0;
      tileLayerRef.current?.redraw();
    };
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (boundsFallbackTimerRef.current) {
        window.clearTimeout(boundsFallbackTimerRef.current);
        boundsFallbackTimerRef.current = null;
      }
      resizeObserver?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Keep cluster popover anchored above its map pin while panning/zooming
  useEffect(() => {
    const map = mapInstanceRef.current;
    const container = mapContainerRef.current;
    if (!map || !container || !activeClusterArea) {
      setClusterAnchorPoint(null);
      return;
    }

    const syncAnchor = () => {
      const pt = map.latLngToContainerPoint([
        activeClusterArea.centerLat,
        activeClusterArea.centerLng,
      ]);
      setClusterAnchorPoint({
        x: pt.x,
        y: pt.y,
        width: container.clientWidth,
        height: container.clientHeight,
      });
    };

    syncAnchor();
    map.on('move', syncAnchor);
    map.on('zoom', syncAnchor);
    return () => {
      map.off('move', syncAnchor);
      map.off('zoom', syncAnchor);
    };
  }, [activeClusterArea]);

  // Update Tile Layer
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
    }
    hasTileLoadedRef.current = false;
    tileErrorCountRef.current = 0;
    setMapTileError(false);
    const tileServer = TILE_SERVERS[mapLayer];
    const newTileLayer = L.tileLayer(tileServer.url, {
      maxZoom: tileServer.maxZoom,
    });
    newTileLayer.on('tileload', () => {
      hasTileLoadedRef.current = true;
      tileErrorCountRef.current = 0;
      setMapTileError(false);
    });
    newTileLayer.on('tileerror', () => {
      tileErrorCountRef.current += 1;
      if (!hasTileLoadedRef.current && (tileErrorCountRef.current >= 4 || !navigator.onLine)) {
        setMapTileError(true);
      }
    });
    newTileLayer.addTo(mapInstanceRef.current);
    tileLayerRef.current = newTileLayer;
  }, [mapLayer]);

  const handleRetryMapTiles = () => {
    setMapTileError(false);
    setIsOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    tileErrorCountRef.current = 0;
    if (tileLayerRef.current) {
      tileLayerRef.current.redraw();
    }
    mapInstanceRef.current?.invalidateSize({ pan: false });
  };

  // Render Center Blue GPS Dot & Soft Ring (I-01t)
  useEffect(() => {
    if (!mapInstanceRef.current || !radarGroupRef.current) return;
    const radarGroup = radarGroupRef.current;
    radarGroup.clearLayers();

    const isGpsActive = radarCenter.id === 'user-current-gps';
    if (isGpsActive) {
      const gpsHaloCircle = L.circle([radarCenter.lat, radarCenter.lng], {
        radius: 900,
        stroke: false,
        fillColor: '#3b82f6',
        fillOpacity: 0.16,
      });
      radarGroup.addLayer(gpsHaloCircle);
    }

    const radarCenterIcon = L.divIcon({
      html: `
        <div class="relative flex items-center justify-center">
          <div class="w-4 h-4 rounded-full bg-[#2563eb] border-[2.5px] border-white shadow-md z-10"></div>
        </div>
      `,
      className: 'custom-radar-center-icon',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const centerMarker = L.marker([radarCenter.lat, radarCenter.lng], {
      icon: radarCenterIcon,
    });
    radarGroup.addLayer(centerMarker);
  }, [radarCenter]);

  const flyToPinVisibleArea = (lat: number, lng: number, minZoom = 15, duration = 0.55) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const zoom = Math.max(minZoom, map.getZoom());
    const container = mapContainerRef.current;
    if (container && container.clientWidth > 0 && container.clientHeight > 0) {
      const pt = map.project([lat, lng], zoom);
      const offsetX =
        isDesktopSplitRef.current && isDesktopSidebarOpenRef.current
          ? -Math.min(200, Math.round(container.clientWidth * 0.16))
          : 0;
      const offsetY = isDesktopSplitRef.current ? 0 : Math.round(container.clientHeight * 0.14);
      const adjusted = map.unproject(L.point(pt.x + offsetX, pt.y + offsetY), zoom);
      scheduleBoundsSyncAfterFlight(map);
      map.flyTo(adjusted, zoom, { duration });
    } else {
      scheduleBoundsSyncAfterFlight(map);
      map.flyTo([lat, lng], zoom, { duration });
    }
  };

  // Render Photo-Thumbnail Pins & Zoom Clusters (I-01, I-01j, I-01p, I-01q, I-02b)
  useEffect(() => {
    if (!mapInstanceRef.current || !communityGroupRef.current || !markersGroupRef.current) return;
    const communityGroup = communityGroupRef.current;
    const markersGroup = markersGroupRef.current;
    communityGroup.clearLayers();
    markersGroup.clearLayers();

    // 1. Protected species subtle habitat circle shown ONLY for the currently selected pin
    if (mapZoom >= 14) {
      if (selectedPinMemo?.isProtectedSpecies) {
        const circle = L.circle([selectedPinMemo.lat, selectedPinMemo.lng], {
          radius: 1000,
          color: '#6d8911',
          weight: 2,
          dashArray: '4, 4',
          fillColor: '#84cc16',
          fillOpacity: 0.14,
        });
        communityGroup.addLayer(circle);
      }

      if (selectedPinSpecimen && isSpecimenProtected(selectedPinSpecimen)) {
        const matchedPt = specimenGpsPoints.find((pt) => pt.specimen.id === selectedPinSpecimen.id);
        if (matchedPt) {
          const circle = L.circle([matchedPt.lat, matchedPt.lng], {
            radius: 1000,
            color: '#6d8911',
            weight: 2,
            dashArray: '4, 4',
            fillColor: '#84cc16',
            fillOpacity: 0.14,
          });
          markersGroup.addLayer(circle);
        }
      }
    }

    // 2. Grid clustering (wide radius when zoomed out <14 -> black circular counts; tight cell when zoomed in >=14 -> overlapping stack or single thumbnail pin)
    const gridSizeDeg =
      mapZoom < 14
        ? mapZoom <= 3
          ? 8
          : mapZoom <= 5
          ? 3
          : mapZoom <= 8
          ? 0.8
          : mapZoom <= 11
          ? 0.1
          : mapZoom <= 12
          ? 0.025
          : 0.012
        : 0.00018;

    const clusterBuckets = new Map<
      string,
      {
        latSum: number;
        lngSum: number;
        count: number;
        memos: CommunityMemo[];
        specimens: Specimen[];
      }
    >();

    visibleMemos.forEach((memo) => {
      const key = `${Math.round(memo.lat / gridSizeDeg)}_${Math.round(memo.lng / gridSizeDeg)}`;
      const existing = clusterBuckets.get(key);
      if (existing) {
        existing.latSum += memo.lat;
        existing.lngSum += memo.lng;
        existing.count += 1;
        existing.memos.push(memo);
      } else {
        clusterBuckets.set(key, {
          latSum: memo.lat,
          lngSum: memo.lng,
          count: 1,
          memos: [memo],
          specimens: [],
        });
      }
    });

    filteredPoints.forEach((pt) => {
      const key = `${Math.round(pt.lat / gridSizeDeg)}_${Math.round(pt.lng / gridSizeDeg)}`;
      const existing = clusterBuckets.get(key);
      if (existing) {
        existing.latSum += pt.lat;
        existing.lngSum += pt.lng;
        existing.count += 1;
        existing.specimens.push(pt.specimen);
      } else {
        clusterBuckets.set(key, {
          latSum: pt.lat,
          lngSum: pt.lng,
          count: 1,
          memos: [],
          specimens: [pt.specimen],
        });
      }
    });

    clusterBuckets.forEach((bucket, bucketKey) => {
      const centerLat = bucket.latSum / bucket.count;
      const centerLng = bucket.lngSum / bucket.count;

      if (bucket.count === 1) {
        if (bucket.memos.length === 1) {
          const memo = bucket.memos[0];
          const isSelected = selectedPinMemo?.id === memo.id;
          const pinStyle = getCategoryPinStyle(memo.category);
          const iconHtml = buildThumbnailPinHtml({
            photoUrl: memo.photoUrl || '',
            fallbackEmoji: pinStyle.emoji,
            isSelected,
            isProtected: memo.isProtectedSpecies,
            isOtherExplorer: !under14 && memo.authorId !== 'me',
            isPrivate: memo.visibility === 'private',
            isBookmarked: bookmarkedMemoIds.includes(memo.id),
          });
          const icon = L.divIcon({
            html: iconHtml,
            className: 'custom-community-memo-pin',
            iconSize: [48, 52],
            iconAnchor: [24, 50],
          });
          const marker = L.marker([memo.lat, memo.lng], {
            icon,
            zIndexOffset: isSelected ? 600 : 120,
          });
          marker.on('click', () => {
            setActiveClusterArea(null);
            setOverlappingGroup(null);
            setSelectedPinSpecimen(null);
            setSelectedPinMemo(memo);
            flyToPinVisibleArea(memo.lat, memo.lng, 15, 0.5);
          });
          communityGroup.addLayer(marker);
          return;
        }

        if (bucket.specimens.length === 1) {
          const sp = bucket.specimens[0];
          const isSelected = selectedPinSpecimen?.id === sp.id;
          const pinStyle = getCategoryPinStyle(sp.category);
          const photo =
            sp.originalImage || sp.stickerImage || sp.observations?.[0]?.photoUrl || '';
          const iconHtml = buildThumbnailPinHtml({
            photoUrl: photo,
            fallbackEmoji: pinStyle.emoji,
            isSelected,
            isProtected: isSpecimenProtected(sp),
            isOtherExplorer: false,
            isPrivate: false,
          });
          const icon = L.divIcon({
            html: iconHtml,
            className: 'custom-specimen-pin',
            iconSize: [48, 52],
            iconAnchor: [24, 50],
          });
          const marker = L.marker([centerLat, centerLng], {
            icon,
            zIndexOffset: isSelected ? 600 : 120,
          });
          marker.on('click', () => {
            setActiveClusterArea(null);
            setOverlappingGroup(null);
            setSelectedPinMemo(null);
            setSelectedPinSpecimen(sp);
            flyToPinVisibleArea(centerLat, centerLng, 15, 0.5);
          });
          markersGroup.addLayer(marker);
          return;
        }
      }

      const primaryMemo = bucket.memos[0];
      const primarySp = bucket.specimens[0];
      const primaryPhoto = primaryMemo
        ? primaryMemo.photoUrl || ''
        : primarySp?.originalImage ||
          primarySp?.stickerImage ||
          primarySp?.observations?.[0]?.photoUrl ||
          '';
      const primaryEmoji = getCategoryPinStyle(
        primaryMemo ? primaryMemo.category : primarySp?.category
      ).emoji;

      // Multiple records in zoomed-out cluster: dark-framed square thumbnail + dark scrim + centered count -> zooms in on click
      if (mapZoom < 14) {
        const clusterIcon = L.divIcon({
          html: `
            <div class="relative w-[42px] h-[42px] rounded-[12px] overflow-hidden bg-[#181a18] border-[2px] border-[#181a18] shadow-[0_4px_12px_rgba(0,0,0,0.28)] cursor-pointer transition-transform duration-150 hover:scale-105 z-30">
              ${
                primaryPhoto
                  ? `<img src="${primaryPhoto}" alt="" referrerpolicy="no-referrer" class="w-full h-full object-cover" />`
                  : `<div class="w-full h-full bg-[#2c302c] flex items-center justify-center text-[17px]">${primaryEmoji}</div>`
              }
              <div class="absolute inset-0 bg-black/48 flex items-center justify-center">
                <span class="text-white text-[14px] font-extrabold leading-none tabular-nums drop-shadow-xs">${bucket.count}</span>
              </div>
            </div>
          `,
          className: 'custom-cluster-pin',
          iconSize: [42, 42],
          iconAnchor: [21, 21],
        });
        const marker = L.marker([centerLat, centerLng], { icon: clusterIcon, zIndexOffset: 240 });
        marker.on('click', () => {
          setActiveClusterArea(null);
          setSelectedPinMemo(null);
          setSelectedPinSpecimen(null);
          setOverlappingGroup(null);
          const nextZoom = Math.min(15, mapZoom + 2);
          scheduleBoundsSyncAfterFlight(mapInstanceRef.current);
          mapInstanceRef.current?.flyTo([centerLat, centerLng], nextZoom, { duration: 0.6 });
        });
        communityGroup.addLayer(marker);
        return;
      }

      // Zoomed-in (>= 14) overlapping records at exact spot: stacked thumbnail pin + count badge + pointer tail -> opens ClusterRecordsModal
      const isAnySelected =
        (selectedPinMemo && bucket.memos.some((m) => m.id === selectedPinMemo.id)) ||
        (selectedPinSpecimen && bucket.specimens.some((s) => s.id === selectedPinSpecimen.id));

      const overlapIcon = L.divIcon({
        html: `
          <div class="relative flex flex-col items-center cursor-pointer transition-transform duration-150 ${
            isAnySelected ? 'scale-110 z-50' : 'hover:scale-105 z-30'
          }">
            <div class="relative w-[46px] h-[46px]">
              <div class="absolute top-1 left-1 w-[42px] h-[42px] rounded-[12px] bg-[#dfe2de] border border-white shadow-xs"></div>
              <div class="relative w-[44px] h-[44px] rounded-[12px] overflow-hidden bg-white shadow-[0_3px_12px_rgba(0,0,0,0.24)] ${
                isAnySelected ? 'border-[2.5px] border-[#181a18]' : 'border-2 border-white ring-1 ring-black/10'
              }">
                ${
                  primaryPhoto
                    ? `<img src="${primaryPhoto}" alt="" referrerpolicy="no-referrer" class="w-full h-full object-cover" />`
                    : `<div class="w-full h-full bg-[#eef0ec] flex items-center justify-center text-[18px]">${primaryEmoji}</div>`
                }
              </div>
              <span class="absolute -top-1.5 -right-1.5 min-w-[21px] h-[21px] px-1 rounded-full bg-[#181a18] text-white border-[1.5px] border-white shadow-sm flex items-center justify-center text-[10.5px] font-bold tabular-nums">${bucket.count}</span>
            </div>
            <div class="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] ${
              isAnySelected ? 'border-t-[#181a18]' : 'border-t-white'
            } -mt-[1px] drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]"></div>
          </div>
        `,
        className: 'custom-overlap-pin',
        iconSize: [50, 54],
        iconAnchor: [25, 52],
      });

      const marker = L.marker([centerLat, centerLng], { icon: overlapIcon, zIndexOffset: 260 });
      marker.on('click', () => {
        setSelectedPinSpecimen(null);
        setSelectedPinMemo(null);
        const map = mapInstanceRef.current;
        const container = mapContainerRef.current;
        if (map && container) {
          const pt = map.latLngToContainerPoint([centerLat, centerLng]);
          setClusterAnchorPoint({
            x: pt.x,
            y: pt.y,
            width: container.clientWidth,
            height: container.clientHeight,
          });
        }
        setActiveClusterArea({
          id: `overlap-${bucketKey}`,
          centerLat,
          centerLng,
          memos: bucket.memos,
          specimens: bucket.specimens,
        });
      });
      communityGroup.addLayer(marker);
    });
  }, [
    visibleMemos,
    filteredPoints,
    selectedPinMemo,
    selectedPinSpecimen,
    bookmarkedMemoIds,
    under14,
    mapZoom,
  ]);

  const flyToSpotVisibleArea = (lat: number, lng: number, targetZoom = 14, duration = 0.85) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const zoom = Math.max(targetZoom, map.getZoom());
    const container = mapContainerRef.current;
    if (
      container &&
      container.clientWidth > 0 &&
      isDesktopSplitRef.current &&
      isDesktopSidebarOpenRef.current
    ) {
      const pt = map.project([lat, lng], zoom);
      const offsetX = -Math.min(180, Math.round(container.clientWidth * 0.14));
      const adjusted = map.unproject(L.point(pt.x + offsetX, pt.y), zoom);
      scheduleBoundsSyncAfterFlight(map);
      map.flyTo(adjusted, zoom, { duration });
    } else {
      scheduleBoundsSyncAfterFlight(map);
      map.flyTo([lat, lng], zoom, { duration });
    }
  };

  const handleSelectHotspot = (hotspot: BioBlitzCenter) => {
    const safeHotspot = isInvalidRegionName(hotspot.name)
      ? { ...hotspot, name: '현재 지도 주변' }
      : hotspot;
    setRadarCenter(safeHotspot);
    setViewportCenter({ lat: safeHotspot.lat, lng: safeHotspot.lng });
    flyToSpotVisibleArea(safeHotspot.lat, safeHotspot.lng, 14, 0.85);
  };

  useEffect(() => {
    if (!pendingHotspotToFocus) return;
    const safeHotspot = isInvalidRegionName(pendingHotspotToFocus.name)
      ? { ...pendingHotspotToFocus, name: '현재 지도 주변' }
      : pendingHotspotToFocus;
    setRadarCenter(safeHotspot);
    setViewportCenter({ lat: safeHotspot.lat, lng: safeHotspot.lng });
    flyToSpotVisibleArea(safeHotspot.lat, safeHotspot.lng, 14, 0.8);
    onConsumePendingHotspot?.();
  }, [pendingHotspotToFocus]);

  const handleApplySearchToMap = (rawQuery: string) => {
    const q = rawQuery.trim();
    handleQueryChange(q);
    setSelectedPinMemo(null);
    setSelectedPinSpecimen(null);
    setActiveClusterArea(null);
    if (!q) {
      if (!isDesktopSplit) setSheetMode('collapsed');
      return;
    }

    const allowOverseas = isExplicitOverseasQuery(q) || !activeRegion.isKorea;
    const isPlaceQuery = classifySearchIntent(q, dynamicPlaces) === 'place';
    const matchedHotspots = isPlaceQuery
      ? dynamicPlaces
          .filter((h) => allowOverseas || isPlaceInKorea(h))
          .filter((h) => matchesRegionOrText(`${h.name} ${h.description} ${h.habitatType}`, q))
      : [];
    const matchedMemos = showCommunityMemos
      ? allUnblockedMemos
          .filter((m) => matchesMapCategory(m.category, selectedMapCategory))
          .filter((m) => allowOverseas || isMemoInKorea(m))
          .filter((m) =>
            matchesRegionOrText(
              `${m.speciesKoreanName} ${m.speciesScientificName} ${getSpeciesTaxonomyCategoryLabel(m.category)} ${m.placeName} ${m.regionLabel} ${m.memoText} ${m.authorName}`,
              q
            )
          )
      : [];
    const matchedSpecimens =
      showMySpecimenPins && recordViewFilter !== 'others'
        ? specimenGpsPoints
            .filter((pt) => matchesMapCategory(pt.specimen.category, selectedMapCategory))
            .filter((pt) => allowOverseas || isSpecimenInKorea(pt.specimen, pt.lat, pt.lng))
            .filter((pt) => {
              const sp = pt.specimen;
              return matchesRegionOrText(
                `${sp.koreanName || ''} ${sp.scientificName || ''} ${getSpeciesTaxonomyCategoryLabel(sp.category)} ${sp.habitatType || ''} ${pt.regionTag || ''} ${sp.locationCoord?.city || ''} ${sp.locationCoord?.district || ''} ${sp.locationCoord?.name || ''}`,
                q
              );
            })
        : [];

    const coords: [number, number][] = [
      ...matchedHotspots.map((h): [number, number] => [h.lat, h.lng]),
      ...matchedMemos.map((m): [number, number] => [m.lat, m.lng]),
      ...matchedSpecimens.map((pt): [number, number] => [pt.lat, pt.lng]),
    ];

    if (coords.length > 0 && mapInstanceRef.current) {
      const bounds = L.latLngBounds(coords);
      const center = bounds.getCenter();
      const fallbackMatchName =
        matchedMemos.find((m) => !isInvalidRegionName(m.regionLabel))?.regionLabel ||
        matchedSpecimens.find((pt) => !isInvalidRegionName(pt.specimen.locationCoord?.name))?.specimen
          .locationCoord?.name ||
        '검색 결과 주변';
      const safeSearchLabel = isInvalidRegionName(q) ? fallbackMatchName : q;
      const primaryHotspot = matchedHotspots[0] || {
        id: `search-${q}`,
        name: safeSearchLabel,
        description: `${q} 검색 결과`,
        lat: center.lat,
        lng: center.lng,
        habitatType: '검색 권역',
      };
      setRadarCenter(
        isInvalidRegionName(primaryHotspot.name)
          ? { ...primaryHotspot, name: fallbackMatchName }
          : primaryHotspot
      );
      setViewportCenter({ lat: center.lat, lng: center.lng });
      scheduleBoundsSyncAfterFlight(mapInstanceRef.current);
      const isTightCluster =
        coords.length === 1 ||
        (Math.abs(bounds.getNorth() - bounds.getSouth()) < 0.01 &&
          Math.abs(bounds.getEast() - bounds.getWest()) < 0.01);
      if (isTightCluster) {
        flyToSpotVisibleArea(center.lat, center.lng, 14, 0.75);
      } else {
        mapInstanceRef.current.fitBounds(bounds, {
          paddingTopLeft: [isDesktopSplit && isDesktopSidebarOpen ? 420 : 48, 56],
          paddingBottomRight: [48, 56],
          maxZoom: 13,
          animate: true,
        });
      }
    }
    if (!isDesktopSplit) setSheetMode('half');
  };

  const handleSearchCurrentViewport = () => {
    const map = mapInstanceRef.current;
    const center = map ? map.getCenter() : viewportCenter;
    let closestHotspot: BioBlitzCenter | null = null;
    let minKm = Infinity;
    dynamicPlaces.forEach((h) => {
      const d = getHaversineDistanceKm(center.lat, center.lng, h.lat, h.lng);
      if (d < minKm) {
        minKm = d;
        closestHotspot = h;
      }
    });
    const region = detectRegionContext(center.lat, center.lng);
    const nearbyLabel =
      closestHotspot && minKm <= 2.5 && !isInvalidRegionName((closestHotspot as BioBlitzCenter).name)
        ? `${(closestHotspot as BioBlitzCenter).name} 주변`
        : `${region.countryLabel} · 현재 영역`;
    const nextCenter: BioBlitzCenter = {
      id: closestHotspot && minKm <= 2.5 ? (closestHotspot as BioBlitzCenter).id : 'map-viewport-center',
      name: nearbyLabel,
      description: `${center.lat.toFixed(4)}°, ${center.lng.toFixed(4)}°`,
      lat: center.lat,
      lng: center.lng,
      habitatType: `${region.countryLabel} · 현재 지도 영역`,
    };
    setRadarCenter(nextCenter);
    setViewportCenter({ lat: center.lat, lng: center.lng });

    const nextBounds = syncScopedBoundsFromMap(map);
    const memoCountInArea = visibleMemos.filter((m) => isCoordInBounds(m.lat, m.lng, nextBounds)).length;
    const specimenCountInArea =
      showMySpecimenPins && recordViewFilter !== 'others'
        ? filteredPoints.filter((pt) => isCoordInBounds(pt.lat, pt.lng, nextBounds)).length
        : 0;
    const nextCount = memoCountInArea + specimenCountInArea;

    if (nextCount > 0) {
      onShowToast?.(`${nearbyLabel}에서 기록 ${nextCount}건을 불러왔어요.`);
    } else {
      onShowToast?.('이 지도 영역에는 아직 기록이 없어요. 지도를 넓히거나 다른 지역을 검색해 보세요.');
    }
  };

  const handleExpandTo3Km = () => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const nextZoom = Math.min(12.5, Math.max(10, map.getZoom() - 2));
    scheduleBoundsSyncAfterFlight(map);
    map.setZoom(nextZoom, { animate: true });
    window.setTimeout(() => {
      syncScopedBoundsFromMap(map);
    }, 320);
  };

  const handleLocateUser = (forceRetry = false) => {
    if (!forceRetry && locationPermissionDenied) {
      setIsLocationPromptOpen(true);
      return;
    }
    if (!navigator.geolocation) {
      setLocationPermissionDenied(true);
      onShowToast?.('이 브라우저에서는 위치 정보를 사용할 수 없어요.');
      return;
    }
    setIsLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocatingUser(false);
        setLocationPermissionDenied(false);
        setIsLocationPromptOpen(false);
        const userLoc: BioBlitzCenter = {
          id: 'user-current-gps',
          name: '내 현재 위치',
          description: `${pos.coords.latitude.toFixed(4)}°, ${pos.coords.longitude.toFixed(4)}°`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          habitatType: '실시간 위치',
        };
        setRadarCenter(userLoc);
        setViewportCenter({ lat: userLoc.lat, lng: userLoc.lng });
        flyToSpotVisibleArea(userLoc.lat, userLoc.lng, 15, 0.9);
      },
      () => {
        setIsLocatingUser(false);
        setLocationPermissionDenied(true);
        onShowToast?.('현재 위치를 불러오지 못했어요. 상단 검색창에서 원하는 지역을 찾아보세요.');
      },
      { timeout: 7000, enableHighAccuracy: true }
    );
  };

  // Community Actions
  const handleToggleLike = (memoId: string) => {
    if (!communityActive) {
      setSoonOpenFeature('community');
      return;
    }
    setCommunityMemos((prev) =>
      prev.map((m) =>
        m.id === memoId
          ? {
              ...m,
              likedByMe: !m.likedByMe,
              likesCount: m.likedByMe ? Math.max(0, m.likesCount - 1) : m.likesCount + 1,
            }
          : m
      )
    );
    if (selectedPinMemo?.id === memoId) {
      setSelectedPinMemo((prev) =>
        prev
          ? {
              ...prev,
              likedByMe: !prev.likedByMe,
              likesCount: prev.likedByMe ? Math.max(0, prev.likesCount - 1) : prev.likesCount + 1,
            }
          : null
      );
    }
  };

  const handleToggleBookmarkMemo = (memoId: string) => {
    const exists = bookmarkedMemoIds.includes(memoId);
    setBookmarkedMemoIds((prev) =>
      prev.includes(memoId) ? prev.filter((id) => id !== memoId) : [memoId, ...prev]
    );
    onShowToast?.(exists ? '메모 즐겨찾기를 해제했어요.' : '탐사 메모를 즐겨찾기에 저장했어요.');
  };

  const handleToggleBookmarkPlace = (placeId: string) => {
    const exists = bookmarkedPlaceIds.includes(placeId);
    setBookmarkedPlaceIds((prev) =>
      prev.includes(placeId) ? prev.filter((id) => id !== placeId) : [placeId, ...prev]
    );
    onShowToast?.(exists ? '장소 즐겨찾기를 해제했어요.' : '장소를 즐겨찾기에 추가했어요.');
  };

  const handleAddComment = (memoId: string, content: string) => {
    const newComment = {
      id: `cmt-${Date.now()}`,
      memoId,
      authorId: 'me',
      authorName: userAccount?.name || '나',
      authorEmoji: '🧭',
      content,
      createdAt: '방금 전',
    };
    setCommunityMemos((prev) =>
      prev.map((m) => (m.id === memoId ? { ...m, comments: [...m.comments, newComment] } : m))
    );
    onShowToast?.('댓글을 등록했어요.');
  };

  const handleAddMemo = (newMemo: CommunityMemo) => {
    setCommunityMemos((prev) => [newMemo, ...prev]);
    setSelectedPinMemo(newMemo);
    flyToPinVisibleArea(newMemo.lat, newMemo.lng, 15, 0.8);
    onShowToast?.('안전하게 EXIF를 제거하고 탐사 메모를 지도에 공유했어요.');
  };

  const handleUpdateMemo = (updatedMemo: CommunityMemo) => {
    setCommunityMemos((prev) =>
      prev.map((m) => (m.id === updatedMemo.id ? updatedMemo : m))
    );
    if (selectedPinMemo?.id === updatedMemo.id) {
      setSelectedPinMemo(updatedMemo);
    }
    onShowToast?.('탐험 메모를 수정했어요.');
  };

  const handleDeleteOwnMemo = (memoId: string) => {
    markMemoIdsDeleted([memoId]);
    setCommunityMemos((prev) => prev.filter((m) => m.id !== memoId));
    if (selectedPinMemo?.id === memoId) setSelectedPinMemo(null);
    onShowToast?.('작성한 탐사 메모를 삭제했어요.');
  };

  const handleReportMemo = (memoId: string, reason: MemoReportReason) => {
    const targetMemo = communityMemos.find((m) => m.id === memoId);
    const today = new Date().toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    appendStoredReportHistory({
      id: `rep-${Date.now()}`,
      targetTitle: targetMemo
        ? `${targetMemo.speciesKoreanName} (${targetMemo.placeName})`
        : '탐험 메모',
      reason,
      date: today,
      status: 'pending',
      statusLabel: '검토 중',
      detail: '신고가 정상 접수되어 안전 검토 대기 중이에요.',
    });
    onShowToast?.(`"${reason}" 사유로 신고가 접수되었어요. 검토 후 안전하게 처리됩니다.`);
  };

  const handleBlockUser = (authorId: string, authorName: string) => {
    if (authorId === 'me') return;
    setBlockedUserIds((prev) => (prev.includes(authorId) ? prev : [...prev, authorId]));
    if (selectedPinMemo?.authorId === authorId) setSelectedPinMemo(null);
    onShowToast?.(`${authorName}님을 차단했어요. 해당 탐험가의 기록은 더 이상 표시되지 않습니다.`);
  };

  const handleUnblockUser = (authorId: string) => {
    setBlockedUserIds((prev) => prev.filter((id) => id !== authorId));
    onShowToast?.('차단을 해제했어요.');
  };

  const handleOpenOwnSpecimenBySpecies = (speciesName: string, specimenId?: string) => {
    const matched = collectedSpecimens.find(
      (s) => (specimenId && s.id === specimenId) || s.koreanName === speciesName
    );
    if (!matched) {
      onShowToast?.('내 도감에 수집된 생물만 상세 도감을 볼 수 있어요.');
      return;
    }
    setActiveMemoDetailId(null);
    onSelectSpecimen(matched);
  };

  const sortedMemos = useMemo(() => {
    const withDist = visibleMemos
      .filter((memo) => sourceTab === 'favorites' || isCoordInBounds(memo.lat, memo.lng, scopedBounds))
      .map((memo) => ({
        memo,
        distanceKm: getHaversineDistanceKm(radarCenter.lat, radarCenter.lng, memo.lat, memo.lng),
      }));
    if (sheetSortMode === 'distance') {
      withDist.sort((a, b) => a.distanceKm - b.distanceKm);
    }
    return withDist;
  }, [visibleMemos, sourceTab, scopedBounds, radarCenter, sheetSortMode]);

  const sortedPoints = useMemo(() => {
    if (!showMySpecimenPins || recordViewFilter === 'others') return [];
    const list = filteredPoints.filter((pt) => isCoordInBounds(pt.lat, pt.lng, scopedBounds));
    if (sheetSortMode === 'distance') {
      list.sort((a, b) => a.distanceKm - b.distanceKm);
    } else {
      list.sort((a, b) => {
        const da = a.specimen.observations?.[0]?.date || '';
        const db = b.specimen.observations?.[0]?.date || '';
        return db.localeCompare(da);
      });
    }
    return list;
  }, [filteredPoints, scopedBounds, showMySpecimenPins, recordViewFilter, sheetSortMode]);

  type PinDeckItem =
    | {
        kind: 'memo';
        key: string;
        memo: CommunityMemo;
        lat: number;
        lng: number;
        distanceKm: number;
        sortDateDays: number;
      }
    | {
        kind: 'specimen';
        key: string;
        specimen: Specimen;
        lat: number;
        lng: number;
        distanceKm: number;
        sortDateDays: number;
      };

  const pinDeck: PinDeckItem[] = useMemo(() => {
    const items: PinDeckItem[] = [];
    sortedMemos.forEach(({ memo, distanceKm }) => {
      const parsedDays = parseRelativeDays(memo.createdAt);
      items.push({
        kind: 'memo',
        key: `memo-${memo.id}`,
        memo,
        lat: memo.lat,
        lng: memo.lng,
        distanceKm,
        sortDateDays: parsedDays ?? 9999,
      });
    });
    sortedPoints.forEach((pt) => {
      const parsedDays = parseRelativeDays(pt.specimen.observations?.[0]?.date);
      items.push({
        kind: 'specimen',
        key: `sp-${pt.specimen.id}`,
        specimen: pt.specimen,
        lat: pt.lat,
        lng: pt.lng,
        distanceKm: pt.distanceKm,
        sortDateDays: parsedDays ?? 9999,
      });
    });
    if (sheetSortMode === 'distance') {
      items.sort((a, b) => a.distanceKm - b.distanceKm);
    } else {
      items.sort((a, b) => a.sortDateDays - b.sortDateDays || a.distanceKm - b.distanceKm);
    }
    return items;
  }, [sortedMemos, sortedPoints, sheetSortMode]);

  const handleSelectPinFromDrawer = (
    target:
      | { kind: 'memo'; memo: CommunityMemo }
      | { kind: 'specimen'; specimen: Specimen; lat: number; lng: number }
  ) => {
    previousSheetModeRef.current = sheetMode === 'full' ? 'half' : sheetMode;
    setOverlappingGroup(null);
    if (!isDesktopSplit && sheetMode === 'full') {
      setSheetMode('half');
    }
    if (target.kind === 'memo') {
      setSelectedPinSpecimen(null);
      setSelectedPinMemo(target.memo);
      flyToPinVisibleArea(target.memo.lat, target.memo.lng, 15, 0.55);
    } else {
      setSelectedPinMemo(null);
      setSelectedPinSpecimen(target.specimen);
      flyToPinVisibleArea(target.lat, target.lng, 15, 0.55);
    }
  };

  const handleClosePinPreview = () => {
    setSelectedPinMemo(null);
    setSelectedPinSpecimen(null);
    setOverlappingGroup(null);
    setSheetMode(previousSheetModeRef.current);
  };

  const handleResetMapFilters = () => {
    setSelectedMapCategory('all');
    setSourceTab('all');
    setRecordTypeFilter('all');
    setPeriodFilter('all');
    handleQueryChange('');
  };

  const openFilterSheet = () => {
    setDraftRecordTypeFilter(recordTypeFilter);
    setDraftPeriodFilter(periodFilter);
    setIsFilterSheetOpen(true);
  };

  const handleSourceTabClick = (nextTab: SourceTabType) => {
    if (nextTab === 'others' && !communityActive) {
      setSoonOpenFeature('community');
      return;
    }
    setSelectedPinMemo(null);
    setSelectedPinSpecimen(null);
    setActiveClusterArea(null);
    setOverlappingGroup(null);
    if (nextTab === 'others' || nextTab === 'favorites') {
      setRecordTypeFilter('all');
    }
    setSourceTab(nextTab);
  };

  const selectedCategoryObj = orderedMapCategories.find((c) => c.id === selectedMapCategory) || orderedMapCategories[0];
  const totalVisibleRecordsCount = sortedMemos.length + sortedPoints.length;
  const unscopedRecordsCount =
    visibleMemos.length +
    (showMySpecimenPins && recordViewFilter !== 'others' ? filteredPoints.length : 0);
  const mapMovedDistKm = getHaversineDistanceKm(
    radarCenter.lat,
    radarCenter.lng,
    viewportCenter.lat,
    viewportCenter.lng
  );
  const zoomChangedFromSearch = Math.abs(mapZoom - lastSearchedZoom) >= 0.5;
  const showSearchHereButton =
    (mapMovedDistKm > 0.35 || zoomChangedFromSearch) &&
    !isLayerSheetOpen &&
    !isFilterSheetOpen &&
    !isSearchModalOpen &&
    !isLocationPromptOpen &&
    activeModal === 'none' &&
    !activeClusterArea &&
    !selectedPinMemo &&
    !selectedPinSpecimen;
  const hasDetailFilter = recordTypeFilter !== 'all' || periodFilter !== 'all';
  const hasActiveFilter =
    selectedMapCategory !== 'all' ||
    effectiveQuery.trim().length > 0 ||
    sourceTab !== 'all' ||
    hasDetailFilter;

  const draftFilterPreviewCount = useMemo(() => {
    if (!isFilterSheetOpen) return totalVisibleRecordsCount;
    const effectiveSource =
      draftRecordTypeFilter !== 'all' && sourceTab === 'others' ? 'mine' : sourceTab;
    const q = effectiveQuery.trim();
    const allowOverseas = isExplicitOverseasQuery(q) || !activeRegion.isKorea;
    const previewMemos =
      draftRecordTypeFilter === 'specimens'
        ? []
        : communityMemos
            .filter((m) => !blockedUserIds.includes(m.authorId))
            .filter((m) => communityActive || m.authorId === 'me')
            .filter((m) => {
              if (effectiveSource === 'favorites') return bookmarkedMemoIds.includes(m.id);
              if (effectiveSource === 'mine') return m.authorId === 'me';
              if (effectiveSource === 'others') return m.authorId !== 'me';
              return true;
            })
            .filter((m) => {
              if (draftRecordTypeFilter === 'memos') return m.authorId === 'me';
              if (draftRecordTypeFilter === 'private')
                return m.authorId === 'me' && m.visibility === 'private';
              return true;
            })
            .filter(
              (m) => m.authorId === 'me' || (m.visibility !== 'private' && m.visibility !== 'unlisted')
            )
            .filter((m) => matchesMapCategory(m.category, selectedMapCategory))
            .filter((m) => matchesPeriodFilter(m.createdAt, draftPeriodFilter))
            .filter((m) => {
              if (!q) return true;
              if (!allowOverseas && !isMemoInKorea(m)) return false;
              return matchesRegionOrText(
                `${m.speciesKoreanName} ${m.speciesScientificName} ${getSpeciesTaxonomyCategoryLabel(m.category)} ${m.placeName} ${m.regionLabel} ${m.memoText} ${m.authorName}`,
                q
              );
            })
            .filter((m) => effectiveSource === 'favorites' || isCoordInBounds(m.lat, m.lng, scopedBounds));

    const previewSpecimens =
      (effectiveSource === 'all' || effectiveSource === 'mine') &&
      draftRecordTypeFilter !== 'memos' &&
      draftRecordTypeFilter !== 'private'
        ? specimenGpsPoints
            .filter((pt) => matchesMapCategory(pt.specimen.category, selectedMapCategory))
            .filter((pt) => matchesPeriodFilter(pt.specimen.observations?.[0]?.date, draftPeriodFilter))
            .filter((pt) => {
              if (!q) return true;
              const sp = pt.specimen;
              if (!allowOverseas && !isSpecimenInKorea(sp, pt.lat, pt.lng)) return false;
              return matchesRegionOrText(
                `${sp.koreanName || ''} ${sp.scientificName || ''} ${getSpeciesTaxonomyCategoryLabel(sp.category)} ${sp.habitatType || ''} ${pt.regionTag || ''} ${sp.locationCoord?.city || ''} ${sp.locationCoord?.district || ''} ${sp.locationCoord?.name || ''}`,
                q
              );
            })
            .filter((pt) => {
              if (draftRecordTypeFilter === 'specimens') return true;
              return !previewMemos.some(
                (m) =>
                  m.authorId === 'me' &&
                  (m.specimenId === pt.specimen.id || m.speciesKoreanName === pt.specimen.koreanName) &&
                  getHaversineDistanceKm(m.lat, m.lng, pt.lat, pt.lng) <= 0.15
              );
            })
            .filter((pt) => isCoordInBounds(pt.lat, pt.lng, scopedBounds))
        : [];

    return previewMemos.length + previewSpecimens.length;
  }, [
    isFilterSheetOpen,
    totalVisibleRecordsCount,
    draftRecordTypeFilter,
    draftPeriodFilter,
    sourceTab,
    effectiveQuery,
    activeRegion.isKorea,
    communityMemos,
    blockedUserIds,
    communityActive,
    bookmarkedMemoIds,
    selectedMapCategory,
    scopedBounds,
    specimenGpsPoints,
  ]);

  const sortLabel =
    sourceTab === 'favorites' && sheetSortMode === 'latest'
      ? '최근 저장'
      : sheetSortMode === 'distance'
      ? '가까운 순'
      : '최신순';

  const collapsedSheetHeight = 62;
  const halfSheetHeight = Math.round(
    Math.max(264, Math.min(mapViewportHeight - 170, mapViewportHeight * 0.43))
  );
  const topChromeAllowance = 112;
  const fullSheetHeight = Math.max(420, mapViewportHeight - topChromeAllowance);
  const currentDetentHeight =
    sheetMode === 'collapsed'
      ? collapsedSheetHeight
      : sheetMode === 'half'
      ? halfSheetHeight
      : fullSheetHeight;
  const animatedSheetHeight = Math.round(
    Math.max(collapsedSheetHeight - 6, Math.min(fullSheetHeight, currentDetentHeight - sheetDragOffset))
  );
  const expandRatio = Math.max(
    0,
    Math.min(1, (animatedSheetHeight - halfSheetHeight) / Math.max(1, fullSheetHeight - halfSheetHeight))
  );
  const isSheetExpandedVisual = expandRatio > 0.65;
  const isSheetCoveringTop = sheetMode === 'full' && expandRatio > 0.88;

  const beginSheetPointerDrag = (clientY: number, clientX = 0, fromList = false) => {
    sheetDragStateRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      currentY: clientY,
      startTime: Date.now(),
      moved: false,
      fromList,
    };
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = sheetDragStateRef.current;
      if (!drag.active) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;

      if (!drag.moved) {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          drag.active = false;
          return;
        }
        if (drag.fromList && dy < -4) {
          drag.active = false;
          return;
        }
        if (Math.abs(dy) > 7 && Math.abs(dy) >= Math.abs(dx)) {
          if (drag.fromList && sheetMode === 'full' && dy <= 0) {
            drag.active = false;
            return;
          }
          drag.moved = true;
          setIsSheetDragging(true);
        } else {
          return;
        }
      }

      drag.currentY = e.clientY;
      if (sheetMode === 'collapsed') {
        setSheetDragOffset(dy < 0 ? Math.max(-(fullSheetHeight - collapsedSheetHeight), dy) : Math.min(18, dy * 0.2));
      } else if (sheetMode === 'half') {
        setSheetDragOffset(
          Math.max(-(fullSheetHeight - halfSheetHeight), Math.min(halfSheetHeight - collapsedSheetHeight + 14, dy))
        );
      } else {
        setSheetDragOffset(dy > 0 ? Math.min(fullSheetHeight - collapsedSheetHeight + 14, dy) : 0);
      }
    };

    const finishDrag = () => {
      const drag = sheetDragStateRef.current;
      if (!drag.active) return;
      const dy = drag.currentY - drag.startY;
      const elapsedMs = Math.max(16, Date.now() - drag.startTime);
      const velocityY = dy / elapsedMs;
      const wasMoved = drag.moved;
      drag.active = false;
      setIsSheetDragging(false);
      setSheetDragOffset(0);

      if (wasMoved) {
        suppressSheetClickRef.current = true;
        window.setTimeout(() => {
          suppressSheetClickRef.current = false;
        }, 120);

        const baseH =
          sheetMode === 'collapsed'
            ? collapsedSheetHeight
            : sheetMode === 'half'
            ? halfSheetHeight
            : fullSheetHeight;
        const projectedH = baseH - dy - velocityY * 145;

        if (velocityY < -0.5) {
          if (sheetMode === 'collapsed' && projectedH > (halfSheetHeight + fullSheetHeight) * 0.55) {
            setSheetMode('full');
          } else {
            setSheetMode(sheetMode === 'collapsed' ? 'half' : 'full');
          }
          return;
        }
        if (velocityY > 0.5) {
          if (sheetMode === 'full' && projectedH < (collapsedSheetHeight + halfSheetHeight) * 0.55) {
            setSheetMode('collapsed');
          } else {
            setSheetMode(sheetMode === 'full' ? 'half' : 'collapsed');
          }
          return;
        }

        const midLow = (collapsedSheetHeight + halfSheetHeight) / 2;
        const midHigh = (halfSheetHeight + fullSheetHeight) / 2;
        if (projectedH < midLow) {
          setSheetMode('collapsed');
        } else if (projectedH < midHigh) {
          setSheetMode('half');
        } else {
          setSheetMode('full');
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [sheetMode, collapsedSheetHeight, halfSheetHeight, fullSheetHeight]);

  const renderSourceTabs = (scopeId: string) => (
    <HorizontalScrollStrip
      className="w-full flex items-center gap-5 h-full overflow-x-auto scrollbar-none"
    >
      {(under14
        ? [{ id: 'all' as const, label: '내 기록' }]
        : [
            { id: 'all' as const, label: '전체' },
            { id: 'mine' as const, label: '내 기록' },
            { id: 'others' as const, label: '다른 탐험가' },
            { id: 'favorites' as const, label: '즐겨찾기' },
          ]
      ).map((tab) => {
        const isActive = sourceTab === tab.id;
        return (
          <button
            key={`${scopeId}-source-${tab.id}`}
            type="button"
            onClick={() => handleSourceTabClick(tab.id)}
            className={`relative h-full flex items-center text-[13.5px] shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
              isActive
                ? 'font-bold text-[#181a18]'
                : 'font-medium text-[#8c948a] hover:text-[#202320]'
            }`}
          >
            <span>{tab.label}</span>
            {isActive && (
              <motion.span
                layoutId={`fieldMapSourceUnderline-${scopeId}`}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#181a18] rounded-full"
              />
            )}
          </button>
        );
      })}
    </HorizontalScrollStrip>
  );

  const activePeriodLabel =
    periodFilter === 'today'
      ? '오늘'
      : periodFilter === 'week'
      ? '최근 1주'
      : periodFilter === 'month'
      ? '최근 1개월'
      : periodFilter === 'year'
      ? '올해'
      : '';

  const showMineSubFilterStrip =
    sourceTab === 'mine' || (under14 && sourceTab === 'all') || hasDetailFilter;

  const renderLocationMetaBar = (_showReturnToMapBtn: boolean) => (
    <div className="bg-[#fafbfa] border-t border-[#f2f3f2] shrink-0">
      <div className="px-4 h-11 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() =>
              setSheetSortMode((prev) => (prev === 'distance' ? 'latest' : 'distance'))
            }
            className="h-8 px-3 rounded-full bg-white border border-[#e3e5e1] text-[12.5px] font-bold text-[#202320] hover:bg-[#f4f5f4] flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors shadow-2xs"
            title="정렬 전환 (가까운 순 / 최신순)"
          >
            <Clock className="w-3.5 h-3.5 text-[#202320]" />
            <span>{sortLabel}</span>
            <ArrowUpDown className="w-3 h-3 text-[#626961]" />
          </button>

          <span className="text-[12px] font-semibold text-[#7a8179] tabular-nums whitespace-nowrap">
            {totalVisibleRecordsCount}개
          </span>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetMapFilters}
              className="text-[11.5px] font-bold text-[#4b680b] hover:text-[#2f4305] underline underline-offset-2 cursor-pointer shrink-0 whitespace-nowrap"
            >
              초기화
            </button>
          )}
        </div>

        <div
          className="h-8 p-0.5 rounded-full bg-[#eef0ec] border border-[#e1e4df] flex items-center shrink-0"
          role="group"
          aria-label="보기 방식"
        >
          <button
            type="button"
            onClick={() => setSheetViewMode('list')}
            aria-label="목록 보기"
            title="목록 보기"
            className={`w-7.5 h-6.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              sheetViewMode === 'list'
                ? 'bg-white text-[#181a18] shadow-2xs'
                : 'text-[#7c827b] hover:text-[#202320]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSheetViewMode('grid')}
            aria-label="격자 보기"
            title="격자 보기"
            className={`w-7.5 h-6.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              sheetViewMode === 'grid'
                ? 'bg-white text-[#181a18] shadow-2xs'
                : 'text-[#7c827b] hover:text-[#202320]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showMineSubFilterStrip && (
        <div className="px-4 pb-2 pt-0.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {(under14
            ? [
                { id: 'all' as const, label: '전체' },
                { id: 'specimens' as const, label: '내 도감' },
              ]
            : [
                { id: 'all' as const, label: '전체' },
                { id: 'specimens' as const, label: '내 도감' },
                { id: 'memos' as const, label: '내 메모' },
                { id: 'private' as const, label: '나만 보기' },
              ]
          ).map((chip) => {
            const active = recordTypeFilter === chip.id;
            return (
              <button
                key={`sub-type-${chip.id}`}
                type="button"
                onClick={() => {
                  setSelectedPinMemo(null);
                  setSelectedPinSpecimen(null);
                  setRecordTypeFilter(chip.id);
                }}
                className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold border transition-colors shrink-0 cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                  active
                    ? 'bg-[#181a18] text-white border-[#181a18]'
                    : 'bg-white text-[#4e544d] border-[#e2e5e0] hover:bg-[#f4f5f4]'
                }`}
              >
                {chip.id === 'private' && <Lock className="w-2.5 h-2.5" />}
                <span>{chip.label}</span>
              </button>
            );
          })}

          {activePeriodLabel && (
            <button
              type="button"
              onClick={() => setPeriodFilter('all')}
              className="h-7 px-2.5 rounded-full text-[11.5px] font-semibold bg-[#f4fbdd] text-[#3d5708] border border-[#c4eb43] flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
              title="기간 필터 해제"
            >
              <span>{activePeriodLabel}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  const renderRecordListContent = () => (
    <>
      {/* Matching Place Strip if searching a region */}
      {matchingHotspotsForQuery.length > 0 && (
        <div className="px-4 py-3 bg-[#fafbfa] border-b border-[#ecefed]">
          <p className="text-[11px] font-bold text-[#626961] mb-2 tabular-nums">
            장소 {matchingHotspotsForQuery.length}곳 · 눌러서 바로 이동
          </p>
          <HorizontalScrollStrip stopPropagationOnPointerDown className="flex items-center gap-2 pb-0.5">
            {matchingHotspotsForQuery.map((spot) => (
              <button
                key={spot.id}
                type="button"
                onClick={() => {
                  handleSelectHotspot(spot);
                  if (!isDesktopSplit) setSheetMode('half');
                }}
                className="shrink-0 min-h-[44px] px-3 py-2 rounded-2xl bg-white border border-[#e6e9e5] hover:border-[#202320] text-left flex items-center gap-2 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#6d8911] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[13px] font-bold text-[#202320] block whitespace-nowrap">
                    {spot.name}
                  </span>
                  <span className="text-[11px] text-[#8c948a] block whitespace-nowrap">
                    {spot.habitatType}
                  </span>
                </div>
              </button>
            ))}
          </HorizontalScrollStrip>
        </div>
      )}

      {isLocatingUser ? (
        <div className="p-4 space-y-4 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={`skel-l-${n}`} className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-[14px] bg-[#eceeed] shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-28 rounded bg-[#eceeed]" />
                <div className="h-3 w-40 rounded bg-[#eceeed]" />
              </div>
            </div>
          ))}
        </div>
      ) : pinDeck.length === 0 ? (
        sourceTab === 'favorites' ? (
          <div className="p-4">
            <div className="p-4 rounded-[20px] bg-[#f7f8f7] flex flex-col gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#e6e8e5] flex items-center justify-center shrink-0 text-[#626961]">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-[14px] font-bold text-[#202320]">
                    저장한 메모가 없어요
                  </h4>
                  <p className="text-[12px] text-[#8c948a] mt-0.5 leading-snug">
                    마음에 드는 메모에서 즐겨찾기를 눌러 보세요
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {bookmarkedPlaceIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setFavoritesInitialTab('place');
                      setActiveModal('favorites');
                    }}
                    className="h-9 px-3 rounded-xl bg-white border border-[#dfe2de] text-[12.5px] font-bold text-[#202320] cursor-pointer whitespace-nowrap"
                  >
                    찜한 장소 {bookmarkedPlaceIds.length}곳
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSourceTab('all')}
                  className="h-9 px-3.5 rounded-xl bg-[#181a18] text-white text-[12.5px] font-bold cursor-pointer whitespace-nowrap"
                >
                  지도 둘러보기
                </button>
              </div>
            </div>
          </div>
        ) : hasActiveFilter ? (
          <div className="p-4">
            <div className="p-4 rounded-[20px] bg-[#f7f8f7] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#e6e8e5] flex items-center justify-center shrink-0 text-[#626961]">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-[14px] font-bold text-[#202320] leading-snug">
                    이 근처엔 아직 {selectedCategoryObj.id === 'all' ? '' : `${selectedCategoryObj.label} `}기록이 없어요
                  </h4>
                  <p className="text-[12px] text-[#8c948a] mt-0.5 leading-snug">
                    범위를 넓히면 더 많은 기록을 볼 수 있어요
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (unscopedRecordsCount > 0 && mapZoom > 12.5) {
                    handleExpandTo3Km();
                  } else {
                    handleResetMapFilters();
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-white border border-[#dfe2de] text-[12.5px] font-bold text-[#202320] shrink-0 cursor-pointer whitespace-nowrap"
              >
                {unscopedRecordsCount > 0 && mapZoom > 12.5 ? '3km로 넓히기' : '전체 보기'}
              </button>
            </div>
          </div>
        ) : (
          <div className="px-6 py-9 flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] flex items-center justify-center text-[#626961] mb-3">
              <MapPin className="w-6 h-6" />
            </div>
            <h4 className="text-[15.5px] font-bold text-[#202320]">
              이 영역엔 아직 기록이 없어요
            </h4>
            <p className="text-[12.5px] text-[#8c948a] mt-1 leading-relaxed">
              지도를 옮겨 주변 기록을 보거나 첫 기록을 남겨 보세요.
            </p>
            <div className="mt-4 w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  if (under14) {
                    onOpenLens?.();
                  } else if (!communityActive) {
                    setSoonOpenFeature('community');
                  } else {
                    setWriteMemoInitialSpecimenId(undefined);
                    setIsWriteMemoOpen(true);
                  }
                }}
                className="w-full h-11 rounded-2xl bg-[#181a18] hover:bg-black text-white text-[14px] font-bold cursor-pointer"
              >
                {under14 ? '도감 기록 추가하기' : '첫 메모 남기기'}
              </button>
              <button
                type="button"
                onClick={() => setIsSearchModalOpen(true)}
                className="w-full h-10 rounded-2xl bg-[#f4f5f4] hover:bg-[#e8ebe7] text-[#202320] text-[13px] font-bold cursor-pointer"
              >
                다른 지역 검색하기
              </button>
            </div>
          </div>
        )
      ) : sheetViewMode === 'grid' ? (
        <div
          className={`grid gap-x-2 gap-y-3 px-3.5 py-3 bg-white ${
            !isDesktopSplit && sheetMode === 'full' ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {pinDeck.map((item) => {
            const cat = item.kind === 'memo' ? item.memo.category : item.specimen.category;
            const catBadge = getCategoryBadgeMeta(cat);
            const title =
              item.kind === 'memo' ? item.memo.speciesKoreanName : item.specimen.koreanName;
            const isItemSelected =
              (item.kind === 'memo' && selectedPinMemo?.id === item.memo.id) ||
              (item.kind === 'specimen' && selectedPinSpecimen?.id === item.specimen.id);
            const fieldPhotos =
              item.kind === 'memo'
                ? Array.from(
                    new Set(
                      [item.memo.photoUrl, ...(item.memo.photoUrls || [])].filter(Boolean) as string[]
                    )
                  )
                : Array.from(
                    new Set(
                      [
                        item.specimen.originalImage,
                        ...(item.specimen.observations?.map((o) => o.photoUrl).filter(Boolean) || []),
                      ].filter(Boolean) as string[]
                    )
                  );
            const photos =
              fieldPhotos.length > 0
                ? fieldPhotos
                : item.kind === 'specimen' && item.specimen.stickerImage
                ? [item.specimen.stickerImage]
                : [];
            const photo = photos[0] || '';
            const isPrivateRecord = item.kind === 'memo' && item.memo.visibility === 'private';

            return (
              <button
                key={`grid-${item.key}`}
                type="button"
                onClick={() => {
                  if (item.kind === 'memo') {
                    handleSelectPinFromDrawer({ kind: 'memo', memo: item.memo });
                  } else {
                    handleSelectPinFromDrawer({
                      kind: 'specimen',
                      specimen: item.specimen,
                      lat: item.lat,
                      lng: item.lng,
                    });
                  }
                }}
                className={`group text-left cursor-pointer rounded-[14px] p-1 -m-1 transition-colors ${
                  isItemSelected ? 'bg-[#f4fbdd]/80 ring-2 ring-[#181a18]' : 'hover:bg-[#fafbfa]'
                }`}
              >
                <div className="relative aspect-square w-full rounded-[12px] bg-[#eef0ec] overflow-hidden">
                  {photo ? (
                    <img
                      src={photo}
                      alt={title}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Camera className="w-5 h-5 text-[#8c948a]" />
                    </div>
                  )}
                  {isPrivateRecord && (
                    <span
                      className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-2xs"
                      aria-label="나만 보기"
                    >
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                  {photos.length > 1 && (
                    <span
                      className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-2xs"
                      aria-label="여러 장의 사진"
                    >
                      <Copy className="w-3 h-3" />
                    </span>
                  )}
                </div>

                <div className="pt-1.5 px-0.5 flex items-center gap-1 min-w-0">
                  <span className="text-[12px] leading-none shrink-0">{catBadge.emoji}</span>
                  <span className="text-[12.5px] font-semibold text-[#202320] truncate leading-tight">
                    {title}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[#f4f5f4] bg-white">
          {pinDeck.map((item) => {
            const cat = item.kind === 'memo' ? item.memo.category : item.specimen.category;
            const catBadge = getCategoryBadgeMeta(cat);
            const title =
              item.kind === 'memo' ? item.memo.speciesKoreanName : item.specimen.koreanName;
            const isItemSelected =
              (item.kind === 'memo' && selectedPinMemo?.id === item.memo.id) ||
              (item.kind === 'specimen' && selectedPinSpecimen?.id === item.specimen.id);
            const fieldPhotos =
              item.kind === 'memo'
                ? Array.from(
                    new Set(
                      [item.memo.photoUrl, ...(item.memo.photoUrls || [])].filter(Boolean) as string[]
                    )
                  )
                : Array.from(
                    new Set(
                      [
                        item.specimen.originalImage,
                        ...(item.specimen.observations?.map((o) => o.photoUrl).filter(Boolean) || []),
                      ].filter(Boolean) as string[]
                    )
                  );
            const photos =
              fieldPhotos.length > 0
                ? fieldPhotos
                : item.kind === 'specimen' && item.specimen.stickerImage
                ? [item.specimen.stickerImage]
                : [];
            const photo = photos[0] || '';
            const isOwnRecord =
              item.kind === 'specimen' || (item.kind === 'memo' && item.memo.authorId === 'me');
            const isPrivateRecord = item.kind === 'memo' && item.memo.visibility === 'private';
            const isUnlistedRecord = item.kind === 'memo' && item.memo.visibility === 'unlisted';
            const isProtectedRecord =
              item.kind === 'memo'
                ? item.memo.isProtectedSpecies
                : isSpecimenProtected(item.specimen);
            const locText =
              item.kind === 'memo'
                ? isProtectedRecord
                  ? item.memo.regionLabel
                  : item.memo.placeName
                : isProtectedRecord
                ? getProtectedRegionLabel(
                    item.specimen.locationCoord?.name,
                    item.specimen.locationCoord?.city,
                    item.specimen.locationCoord?.district
                  )
                : item.specimen.locationCoord?.name || item.specimen.locationCoord?.city || '';
            const distLabel = isProtectedRecord
              ? '보호 위치'
              : formatDistLabel(item.distanceKm, unitSystem);
            const snippetText =
              item.kind === 'memo'
                ? item.memo.memoText
                : item.specimen.observations?.[0]?.memo ||
                  item.specimen.observations?.[0]?.aiOneLineReview ||
                  item.specimen.wikiSummary ||
                  '';
            const showSocialStats =
              !under14 &&
              communityActive &&
              item.kind === 'memo' &&
              !isPrivateRecord &&
              (item.memo.likesCount > 0 || item.memo.comments.length > 0);

            return (
              <button
                key={`list-${item.key}`}
                type="button"
                onClick={() => {
                  if (item.kind === 'memo') {
                    handleSelectPinFromDrawer({ kind: 'memo', memo: item.memo });
                  } else {
                    handleSelectPinFromDrawer({
                      kind: 'specimen',
                      specimen: item.specimen,
                      lat: item.lat,
                      lng: item.lng,
                    });
                  }
                }}
                className={`w-full px-4 py-3 flex items-center gap-3.5 transition-colors cursor-pointer text-left ${
                  isItemSelected ? 'bg-[#f4fbdd]/75' : 'hover:bg-[#fafbfa]'
                }`}
              >
                <div className="relative w-16 h-16 rounded-[14px] bg-[#eef0ec] overflow-hidden shrink-0">
                  {photo ? (
                    <img
                      src={photo}
                      alt={title}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Camera className="w-5 h-5 text-[#8c948a]" />
                    </div>
                  )}
                  {photos.length > 1 && (
                    <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center">
                      <Copy className="w-2.5 h-2.5" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-[15.5px] font-bold text-[#202320] truncate leading-snug">
                      {title}
                    </h4>
                    <span className="text-[11.5px] font-medium text-[#8c948a] shrink-0 tabular-nums">
                      {distLabel}
                    </span>
                  </div>

                  <p className="text-[12px] text-[#8c948a] mt-0.5 flex items-center gap-1 truncate tabular-nums">
                    {isPrivateRecord && (
                      <>
                        <Lock className="w-3 h-3 text-[#626961] shrink-0" />
                        <span className="font-medium text-[#626961] shrink-0">나만 보기 ·</span>
                      </>
                    )}
                    {isUnlistedRecord && (
                      <span className="font-medium text-[#626961] shrink-0">링크 공개 ·</span>
                    )}
                    {!isPrivateRecord && !isUnlistedRecord && isOwnRecord && !under14 && (
                      <span className="font-medium text-[#626961] shrink-0">
                        {item.kind === 'specimen' ? '내 도감 ·' : '내 메모 ·'}
                      </span>
                    )}
                    <span>{catBadge.emoji}</span>
                    <span>{catBadge.label}</span>
                    {!under14 && !isOwnRecord && item.kind === 'memo' && (
                      <>
                        <span>·</span>
                        <span className="truncate">{item.memo.authorName}</span>
                      </>
                    )}
                    {locText && (
                      <>
                        <span>·</span>
                        <span className="truncate">{locText}</span>
                      </>
                    )}
                  </p>

                  {(snippetText || showSocialStats) && (
                    <div className="mt-1 flex items-center justify-between gap-2">
                      {snippetText ? (
                        <p className="text-[12.5px] text-[#4e544d] line-clamp-1 min-w-0 flex-1">
                          {snippetText}
                        </p>
                      ) : (
                        <span />
                      )}
                      {showSocialStats && item.kind === 'memo' && (
                        <span className="text-[11px] font-medium text-[#8c948a] flex items-center gap-1.5 shrink-0 tabular-nums">
                          {item.memo.likesCount > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <Heart className="w-3 h-3" />
                              {item.memo.likesCount}
                            </span>
                          )}
                          {item.memo.comments.length > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <MessageCircle className="w-3 h-3" />
                              {item.memo.comments.length}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <div className="relative w-full h-[calc(100dvh-76px)] bg-[#f4f5f4] overflow-hidden flex flex-col select-none">
      {/* Real Map Canvas */}
      <div
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full z-0"
      />

      {/* Offline / Tile Load Error Overlay */}
      {(mapTileError || (isOffline && !hasTileLoadedRef.current)) && (
        <div className="absolute inset-0 z-10 bg-[#eef0ec] flex flex-col items-center justify-center px-6 text-center pb-24">
          <div className="w-12 h-12 rounded-2xl bg-white/85 flex items-center justify-center text-[#626961] shadow-xs mb-4">
            <WifiOff className="w-6 h-6" />
          </div>
          <h3 className="text-[17px] font-bold text-[#202320] tracking-tight">
            지도를 불러오지 못했어요
          </h3>
          <p className="text-[13px] text-[#8c948a] mt-1.5 leading-relaxed">
            네트워크 연결을 확인한 뒤 다시 시도해 주세요.
          </p>
          <button
            type="button"
            onClick={handleRetryMapTiles}
            className="mt-5 h-10 px-5 rounded-full bg-white border border-[#dfe2de] text-[13.5px] font-bold text-[#202320] hover:bg-[#f4f5f4] active:scale-95 transition-all cursor-pointer shadow-2xs"
          >
            다시 시도
          </button>
        </div>
      )}

      {/* ========================================================
          DESKTOP / FULLSCREEN SPLIT LAYOUT (Left Sidebar + Open Right Map)
          ======================================================== */}
      {isDesktopSplit ? (
        <>
          {/* Left Side Rail (Open) */}
          <AnimatePresence>
            {isDesktopSidebarOpen && (
              <motion.aside
                initial={{ x: -32, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -32, opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="absolute top-3 bottom-3 left-3 z-20 w-[372px] lg:w-[404px] rounded-[24px] bg-white border border-black/[0.07] shadow-[0_12px_36px_rgba(0,0,0,0.12)] flex flex-col overflow-hidden"
              >
                {/* Rail Top Search + Category Filter */}
                <div className="pt-3 px-3 pb-2.5 space-y-2.5 border-b border-[#f0f1ef] shrink-0 bg-white">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0 h-11 rounded-full bg-[#f4f5f4] text-[#626961] flex items-center overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setIsSearchModalOpen(true)}
                        className="flex-1 min-w-0 h-full pl-3.5 pr-2 text-[13.5px] font-medium flex items-center gap-2 cursor-pointer text-left"
                      >
                        <Search className="w-4 h-4 text-[#202320] shrink-0" />
                        <span className={`truncate ${effectiveQuery ? 'text-[#202320] font-semibold' : 'text-[#7c827b]'}`}>
                          {effectiveQuery
                            ? effectiveQuery
                            : under14
                            ? '내 기록 찾기'
                            : '전 세계 지역 · 생물 검색'}
                        </span>
                      </button>
                      {effectiveQuery.trim() && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleQueryChange('');
                          }}
                          aria-label="검색어 지우기"
                          className="w-8 h-8 mr-1 rounded-full flex items-center justify-center text-[#626961] hover:text-[#202320] hover:bg-[#e5e8e4] shrink-0 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveModal('menu')}
                      className="relative w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center justify-center shrink-0 cursor-pointer text-[#202320]"
                      aria-label="탐험 메뉴"
                      title="탐험 메뉴"
                    >
                      <Menu className="w-4.5 h-4.5 text-[#202320]" />
                      {unreadNotificationsCount > 0 && (
                        <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#ff5100] ring-2 ring-white" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsDesktopSidebarOpen(false)}
                      className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center justify-center shrink-0 cursor-pointer text-[#202320]"
                      aria-label="목록 접고 지도 크게 보기"
                      title="목록 접고 지도 크게 보기"
                    >
                      <PanelLeftClose className="w-4.5 h-4.5" />
                    </button>
                  </div>

                  <HorizontalScrollStrip className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={openFilterSheet}
                      aria-label="상세 필터"
                      title="기록 유형 · 기간 필터"
                      className={`relative w-8.5 h-8.5 rounded-full shrink-0 border transition-colors cursor-pointer flex items-center justify-center ${
                        hasDetailFilter
                          ? 'bg-[#181a18] text-white border-[#181a18]'
                          : 'bg-white text-[#202320] border-[#e6e8e5] hover:bg-[#f7f8f7]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {hasDetailFilter && (
                        <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#84cc16]" />
                      )}
                    </button>

                    {orderedMapCategories.map((cat) => {
                      const isActive = selectedMapCategory === cat.id;
                      return (
                        <button
                          key={`desk-cat-${cat.id}`}
                          type="button"
                          onClick={() => {
                            setSelectedMapCategory(cat.id);
                            setSelectedPinMemo(null);
                            setSelectedPinSpecimen(null);
                            setActiveClusterArea(null);
                            setOverlappingGroup(null);
                          }}
                          className={`h-8.5 px-3 rounded-full text-[12.5px] font-semibold shrink-0 border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                            isActive
                              ? 'bg-[#181a18] text-white border-[#181a18]'
                              : 'bg-white text-[#202320] border-[#e6e8e5] hover:bg-[#f7f8f7]'
                          }`}
                        >
                          {cat.emoji && <span className="text-[12.5px] leading-none">{cat.emoji}</span>}
                          <span>{cat.label}</span>
                        </button>
                      );
                    })}
                  </HorizontalScrollStrip>
                </div>

                {/* Source Scope Tabs */}
                <div className="shrink-0 bg-white border-b border-[#efefef]">
                  <div className="px-4 h-10.5">{renderSourceTabs('desktop')}</div>
                  {renderLocationMetaBar(false)}
                </div>

                {/* Scrollable Deck Body */}
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin pb-6 bg-white">
                  {renderRecordListContent()}
                </div>
              </motion.aside>
            )}
          </AnimatePresence>

          {/* Collapsed Sidebar Floating Bar on Desktop */}
          {!isDesktopSidebarOpen && (
            <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[calc(100vw-92px)] pointer-events-none">
              <div className="flex items-center gap-2 pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setIsDesktopSidebarOpen(true)}
                  className="h-11 px-3.5 rounded-full bg-white/96 backdrop-blur-md border border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.08)] flex items-center gap-1.5 text-[13px] font-bold text-[#202320] hover:bg-white cursor-pointer whitespace-nowrap"
                >
                  <PanelLeftOpen className="w-4 h-4 text-[#6d8911]" />
                  <span>목록 {totalVisibleRecordsCount}</span>
                </button>

                <div className="w-[240px] lg:w-[290px] h-11 rounded-full bg-white/96 backdrop-blur-md border border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.08)] flex items-center overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setIsSearchModalOpen(true)}
                    className="flex-1 min-w-0 h-full pl-3.5 pr-2 text-[13px] font-medium flex items-center gap-2 cursor-pointer text-left"
                  >
                    <Search className="w-4 h-4 text-[#202320] shrink-0" />
                    <span className={`truncate ${effectiveQuery ? 'text-[#202320] font-semibold' : 'text-[#7c827b]'}`}>
                      {effectiveQuery || '전 세계 지역 · 생물 검색'}
                    </span>
                  </button>
                  {effectiveQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => handleQueryChange('')}
                      aria-label="검색어 지우기"
                      className="w-8 h-8 mr-1 rounded-full flex items-center justify-center text-[#626961] hover:text-[#202320] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveModal('menu')}
                  className="relative w-11 h-11 rounded-full bg-white/96 backdrop-blur-md border border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.08)] flex items-center justify-center text-[#202320] hover:bg-white cursor-pointer"
                  aria-label="탐험 메뉴"
                >
                  <Menu className="w-5 h-5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#ff5100] ring-2 ring-white" />
                  )}
                </button>
              </div>

              <HorizontalScrollStrip className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={openFilterSheet}
                  aria-label="상세 필터"
                  title="기록 유형 · 기간 필터"
                  className={`relative w-9 h-9 rounded-full shrink-0 border transition-colors cursor-pointer flex items-center justify-center ${
                    hasDetailFilter
                      ? 'bg-[#181a18] text-white border-[#181a18]'
                      : 'bg-white/96 backdrop-blur-md text-[#202320] border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.05)] hover:bg-white'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {hasDetailFilter && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#84cc16]" />
                  )}
                </button>

                {orderedMapCategories.map((cat) => {
                  const isActive = selectedMapCategory === cat.id;
                  return (
                    <button
                      key={`desk-col-cat-${cat.id}`}
                      type="button"
                      onClick={() => {
                        setSelectedMapCategory(cat.id);
                        setSelectedPinMemo(null);
                        setSelectedPinSpecimen(null);
                        setActiveClusterArea(null);
                        setOverlappingGroup(null);
                      }}
                      className={`h-9 px-3 rounded-full text-[12.5px] font-semibold shrink-0 border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#181a18] text-white border-[#181a18]'
                          : 'bg-white/96 backdrop-blur-md text-[#202320] border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.05)] hover:bg-white'
                      }`}
                    >
                      {cat.emoji && <span className="text-[12.5px] leading-none">{cat.emoji}</span>}
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </HorizontalScrollStrip>
            </div>
          )}

          {/* Centered Floating Status/Action Pills inside Open Right Map Area */}
          <div
            style={{ left: isDesktopSidebarOpen ? 416 : 16, right: 72 }}
            className="absolute top-3 z-20 pointer-events-none flex flex-col items-center gap-2"
          >
            {locationPermissionDenied && !isLocationBannerDismissed && (
              <div className="pointer-events-auto rounded-2xl bg-white/95 backdrop-blur-md border border-black/[0.06] pl-3.5 pr-2 py-1.5 flex items-center gap-3 shadow-sm">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#202320]">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                  <span>위치 권한이 꺼져 있어요</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsLocationPromptOpen(true)}
                    className="h-7 px-2.5 rounded-lg bg-[#f4f5f4] hover:bg-[#e8ebe7] text-[12px] font-bold text-[#202320] cursor-pointer"
                  >
                    허용하기
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLocationBannerDismissed(true)}
                    aria-label="닫기"
                    className="w-7 h-7 rounded-full hover:bg-[#f4f5f4] flex items-center justify-center text-[#8c948a] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <AnimatePresence>
              {showSearchHereButton && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.16 }}
                  onClick={handleSearchCurrentViewport}
                  className="pointer-events-auto h-9 px-4 rounded-full bg-white hover:bg-[#fafbfa] border border-black/[0.08] text-[#202320] text-[13px] font-bold shadow-[0_4px_14px_rgba(0,0,0,0.1)] flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#202320]" />
                  <span>이 지역에서 다시 보기</span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* Right Map Controls Stack */}
          <div className="absolute right-3 top-3 z-20 flex flex-col gap-2">
            {!under14 && (
              <button
                type="button"
                onClick={() => setIsLayerSheetOpen(true)}
                className={`w-11 h-11 rounded-full bg-white/96 backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.1)] flex items-center justify-center text-[#202320] hover:bg-white cursor-pointer transition-colors ${
                  mapLayer !== 'eco' ? 'border-2 border-[#181a18]' : 'border border-black/[0.06]'
                }`}
                title="지도 종류"
                aria-label="지도 종류"
              >
                <Layers className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => handleLocateUser(false)}
              disabled={isLocatingUser}
              className={`w-11 h-11 rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.12)] flex items-center justify-center cursor-pointer transition-colors ${
                radarCenter.id === 'user-current-gps'
                  ? 'bg-[#2563eb] text-white border border-[#2563eb]'
                  : 'bg-white/96 backdrop-blur-md border border-black/[0.06] text-[#202320] hover:bg-white'
              }`}
              title="내 위치"
              aria-label="내 위치"
            >
              <Crosshair className={`w-5 h-5 ${isLocatingUser ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Desktop Zoom +/- Pill (inside Open Right Map Area) */}
          <div
            style={{ left: isDesktopSidebarOpen ? 420 : 16 }}
            className="hidden md:flex absolute bottom-4 z-20 w-10 rounded-full bg-white/96 backdrop-blur-md border border-black/[0.06] shadow-[0_4px_14px_rgba(0,0,0,0.1)] overflow-hidden flex-col divide-y divide-black/[0.06]"
          >
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomIn()}
              disabled={mapZoom >= TILE_SERVERS[mapLayer].maxZoom}
              className="w-10 h-10 flex items-center justify-center text-[#202320] hover:bg-black/4 disabled:opacity-35 cursor-pointer"
              title="지도 확대"
              aria-label="지도 확대"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.zoomOut()}
              disabled={mapZoom <= 2}
              className="w-10 h-10 flex items-center justify-center text-[#202320] hover:bg-black/4 disabled:opacity-35 cursor-pointer"
              title="지도 축소"
              aria-label="지도 축소"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          {/* Desktop Map Tile Attribution (OSM ODbL / Esri compliance) */}
          <a
            href={mapLayer === 'eco' ? 'https://www.openstreetmap.org/copyright' : 'https://www.esri.com'}
            target="_blank"
            rel="noreferrer"
            style={{ left: isDesktopSidebarOpen ? 468 : 64 }}
            className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-white/85 backdrop-blur-xs border border-black/[0.06] text-[10px] font-medium text-[#4a5248] hover:text-[#202320] hover:bg-white transition-colors absolute bottom-4 z-10 shadow-2xs"
          >
            {mapLayer === 'eco' ? '© OpenStreetMap' : 'Powered by Esri'}
          </a>

          {/* Bottom-Right Single Action FAB on Desktop */}
          {!selectedPinMemo && !selectedPinSpecimen && !activeClusterArea && (
            !under14 ? (
              <button
                type="button"
                onClick={() => {
                  if (!communityActive) {
                    setSoonOpenFeature('community');
                    return;
                  }
                  setWriteMemoInitialSpecimenId(undefined);
                  setIsWriteMemoOpen(true);
                }}
                className="absolute bottom-4 right-4 z-20 h-12 px-4 rounded-full bg-[#181a18] hover:bg-black text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
                title="메모 쓰기"
              >
                <PenSquare className="w-4.5 h-4.5 text-white" />
                <span className="text-[13.5px] font-bold">메모 쓰기</span>
              </button>
            ) : onOpenLens ? (
              <button
                type="button"
                onClick={onOpenLens}
                className="absolute bottom-4 right-4 z-20 h-12 px-4 rounded-full bg-[#181a18] hover:bg-black text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] flex items-center gap-2 cursor-pointer active:scale-95 transition-transform"
                title="도감 촬영하기"
              >
                <Camera className="w-4.5 h-4.5 text-white" />
                <span className="text-[13.5px] font-bold">촬영하기</span>
              </button>
            ) : null
          )}
        </>
      ) : (
        /* ========================================================
           MOBILE TOP FLOATING BAR + 3-DETENT SHEET
           ======================================================== */
        <>
          <div
            style={{
              backgroundColor: `rgba(255, 255, 255, ${expandRatio})`,
            }}
            className={`absolute top-0 left-0 right-0 z-20 pointer-events-none ${
              isSheetDragging ? '' : 'transition-colors duration-250 ease-out'
            }`}
          >
            <div
              className={`pt-3 px-3 pb-2.5 space-y-2.5 ${
                isSheetCoveringTop ? 'border-b border-[#f0f1ef]' : ''
              }`}
            >
              {/* Row 1: Search Pill + Circular Menu Button */}
              <div className="flex items-center gap-2 pointer-events-auto">
                <div
                  className={`flex-1 min-w-0 h-11 rounded-full text-[#626961] border flex items-center overflow-hidden transition-all duration-250 ease-out ${
                    isSheetExpandedVisual
                      ? 'bg-[#f4f5f4] border-transparent shadow-none'
                      : 'bg-white/96 backdrop-blur-md border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.06)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setIsSearchModalOpen(true)}
                    className="flex-1 min-w-0 h-full pl-3.5 pr-2 text-[13.5px] font-medium flex items-center gap-2.5 cursor-pointer text-left"
                  >
                    <Search className="w-4 h-4 text-[#202320] shrink-0" />
                    <span className={`truncate ${effectiveQuery ? 'text-[#202320] font-semibold' : 'text-[#7c827b]'}`}>
                      {effectiveQuery
                        ? effectiveQuery
                        : under14
                        ? '내 기록 찾기'
                        : '전 세계 지역 · 생물 찾아보기'}
                    </span>
                  </button>
                  {effectiveQuery.trim() && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleQueryChange('');
                      }}
                      aria-label="검색어 지우기"
                      className="w-9 h-9 mr-1 rounded-full flex items-center justify-center text-[#626961] hover:text-[#202320] hover:bg-[#e9ece8] shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveModal('menu')}
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer text-[#202320] active:scale-95 transition-all duration-250 ease-out border ${
                    isSheetExpandedVisual
                      ? 'bg-[#f4f5f4] hover:bg-[#eaede9] border-transparent shadow-none'
                      : 'bg-white/96 backdrop-blur-md hover:bg-white border-black/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.06)]'
                  }`}
                  aria-label="탐험 메뉴"
                  title="탐험 메뉴"
                >
                  <Menu className="w-5 h-5 text-[#202320]" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#ff5100] ring-2 ring-white" />
                  )}
                </button>
              </div>

              {/* Row 2: Filter Button + Species Category Filter Chips */}
              <HorizontalScrollStrip className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={openFilterSheet}
                  aria-label="상세 필터"
                  title="기록 유형 · 기간 필터"
                  className={`relative w-9 h-9 rounded-full shrink-0 border transition-all duration-200 cursor-pointer flex items-center justify-center ${
                    hasDetailFilter
                      ? 'bg-[#181a18] text-white border-[#181a18]'
                      : isSheetExpandedVisual
                      ? 'bg-[#f4f5f4] text-[#202320] border-[#e6e8e5] hover:bg-[#eaede9] shadow-none'
                      : 'bg-white/96 backdrop-blur-md text-[#202320] border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.05)] hover:bg-white'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {hasDetailFilter && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#84cc16]" />
                  )}
                </button>

                {orderedMapCategories.map((cat) => {
                  const isActive = selectedMapCategory === cat.id;
                  return (
                    <button
                      key={`top-cat-${cat.id}`}
                      type="button"
                      onClick={() => {
                        setSelectedMapCategory(cat.id);
                        setSelectedPinMemo(null);
                        setSelectedPinSpecimen(null);
                        setActiveClusterArea(null);
                        setOverlappingGroup(null);
                      }}
                      className={`h-9 px-3.5 rounded-full text-[13px] font-semibold shrink-0 border transition-all duration-200 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#181a18] text-white border-[#181a18] shadow-none'
                          : isSheetExpandedVisual
                          ? 'bg-white text-[#202320] border-[#e6e8e5] hover:bg-[#f7f8f7] shadow-none'
                          : 'bg-white/96 backdrop-blur-md text-[#202320] border-black/[0.06] shadow-[0_2px_8px_rgba(0,0,0,0.05)] hover:bg-white'
                      }`}
                    >
                      {cat.emoji && <span className="text-[13px] leading-none">{cat.emoji}</span>}
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </HorizontalScrollStrip>
            </div>

            {locationPermissionDenied && !isLocationBannerDismissed && (
              <div
                style={{
                  opacity: Math.max(0, 1 - expandRatio * 2.2),
                  transform: `translateY(${Math.round(-expandRatio * 8)}px)`,
                  pointerEvents: expandRatio > 0.25 ? 'none' : 'auto',
                }}
                className="mx-3 mt-0.5 rounded-2xl bg-white/94 backdrop-blur-md border border-black/[0.06] pl-3.5 pr-2 py-2 flex items-center justify-between gap-2 shadow-sm transition-opacity duration-200"
              >
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#202320] min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
                  <span className="truncate">위치 권한이 꺼져 있어요</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsLocationPromptOpen(true)}
                    className="h-7 px-2.5 rounded-lg bg-[#f4f5f4] hover:bg-[#e8ebe7] text-[12px] font-bold text-[#202320] cursor-pointer"
                  >
                    허용하기
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsLocationBannerDismissed(true)}
                    aria-label="위치 안내 닫기"
                    className="w-7 h-7 rounded-full hover:bg-[#f4f5f4] flex items-center justify-center text-[#8c948a] hover:text-[#202320] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Row 3: Centered "이 지역에서 다시 보기" + Right Floating Controls (Layers / GPS) */}
            <div
              style={{
                opacity: Math.max(0, 1 - expandRatio * 2.2),
                transform: `translateY(${Math.round(expandRatio * 10)}px)`,
                pointerEvents: 'none',
              }}
              className="relative px-3 mt-2 flex items-start justify-center"
            >
              <AnimatePresence>
                {showSearchHereButton && expandRatio <= 0.35 && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.16 }}
                    className="pointer-events-auto"
                  >
                    <button
                      type="button"
                      onClick={handleSearchCurrentViewport}
                      className="h-9 px-4 rounded-full bg-white hover:bg-[#fafbfa] border border-black/[0.08] text-[#202320] text-[13px] font-bold shadow-[0_4px_14px_rgba(0,0,0,0.1)] flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#202320]" />
                      <span>이 지역에서 다시 보기</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                className={`absolute right-3 top-0 flex flex-col gap-2 ${
                  expandRatio > 0.25 ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
              >
                {!under14 && (
                  <button
                    type="button"
                    onClick={() => setIsLayerSheetOpen(true)}
                    className={`relative w-11 h-11 rounded-full bg-white/96 backdrop-blur-md shadow-[0_4px_14px_rgba(0,0,0,0.1)] flex items-center justify-center text-[#202320] hover:bg-white cursor-pointer transition-colors ${
                      mapLayer !== 'eco' ? 'border-2 border-[#181a18]' : 'border border-black/[0.06]'
                    }`}
                    title="지도 종류"
                    aria-label="지도 종류"
                  >
                    <Layers className="w-5 h-5" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleLocateUser(false)}
                  disabled={isLocatingUser}
                  className={`w-11 h-11 rounded-full shadow-[0_4px_14px_rgba(0,0,0,0.12)] flex items-center justify-center cursor-pointer transition-colors ${
                    radarCenter.id === 'user-current-gps'
                      ? 'bg-[#2563eb] text-white border border-[#2563eb]'
                      : 'bg-white/96 backdrop-blur-md border border-black/[0.06] text-[#202320] hover:bg-white'
                  }`}
                  title="내 위치"
                  aria-label="내 위치"
                >
                  <Crosshair className={`w-5 h-5 ${isLocatingUser ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Map Tile Attribution (OSM ODbL / Esri compliance) */}
          {!selectedPinMemo && !selectedPinSpecimen && !activeClusterArea && (
            <a
              href={mapLayer === 'eco' ? 'https://www.openstreetmap.org/copyright' : 'https://www.esri.com'}
              target="_blank"
              rel="noreferrer"
              style={{
                bottom: animatedSheetHeight + 10,
                opacity: Math.max(0, 1 - expandRatio * 2.4),
                pointerEvents: expandRatio > 0.25 ? 'none' : 'auto',
              }}
              className="absolute left-3 z-20 px-2 py-0.5 rounded-md bg-white/85 backdrop-blur-xs border border-black/[0.06] text-[10px] font-medium text-[#4a5248] hover:text-[#202320] shadow-2xs"
            >
              {mapLayer === 'eco' ? '© OpenStreetMap' : 'Powered by Esri'}
            </a>
          )}

          {/* Mobile Single Action FAB */}
          {!selectedPinMemo && !selectedPinSpecimen && !activeClusterArea && (
            !under14 ? (
              <button
                type="button"
                style={{
                  bottom: animatedSheetHeight + 14,
                  opacity: Math.max(0, 1 - expandRatio * 2.4),
                  transform: `scale(${1 - expandRatio * 0.08})`,
                  pointerEvents: expandRatio > 0.25 ? 'none' : 'auto',
                }}
                onClick={() => {
                  if (!communityActive) {
                    setSoonOpenFeature('community');
                    return;
                  }
                  setWriteMemoInitialSpecimenId(undefined);
                  setIsWriteMemoOpen(true);
                }}
                className="absolute right-3 z-20 w-12 h-12 rounded-full bg-[#181a18] hover:bg-black text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                title="메모 쓰기"
                aria-label="메모 쓰기"
              >
                <PenSquare className="w-5 h-5 text-white" />
              </button>
            ) : onOpenLens ? (
              <button
                type="button"
                style={{
                  bottom: animatedSheetHeight + 14,
                  opacity: Math.max(0, 1 - expandRatio * 2.4),
                  transform: `scale(${1 - expandRatio * 0.08})`,
                  pointerEvents: expandRatio > 0.25 ? 'none' : 'auto',
                }}
                onClick={onOpenLens}
                className="absolute right-3 z-20 w-12 h-12 rounded-full bg-[#181a18] hover:bg-black text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                title="도감 촬영하기"
                aria-label="도감 촬영하기"
              >
                <Camera className="w-5 h-5 text-white" />
              </button>
            ) : null
          )}

          {/* Mobile 3-Detent Bottom Sheet */}
          {!selectedPinMemo && !selectedPinSpecimen && !activeClusterArea && (
            <motion.div
              initial={false}
              animate={{
                height: animatedSheetHeight,
                borderTopLeftRadius: Math.round(24 * (1 - expandRatio)),
                borderTopRightRadius: Math.round(24 * (1 - expandRatio)),
              }}
              transition={
                isSheetDragging
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 320, damping: 32, mass: 0.85 }
              }
              style={{
                boxShadow:
                  expandRatio >= 0.9
                    ? 'none'
                    : `0 -8px 32px rgba(0, 0, 0, ${(0.09 * (1 - expandRatio)).toFixed(3)})`,
              }}
              className={`absolute bottom-0 left-0 right-0 z-20 bg-white overflow-hidden flex flex-col ${
                isSheetCoveringTop ? '' : 'border-t border-black/[0.06]'
              }`}
            >
              <div
              className={`relative shrink-0 touch-none bg-white border-b border-[#efefef] select-none ${
                sheetMode === 'full' ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
              onPointerDown={(e) => beginSheetPointerDrag(e.clientY, e.clientX, false)}
              onClickCapture={(e) => {
                if (suppressSheetClickRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            >
              {/* Invisible top edge pull handle when expanded so mouse/touch pull-down stays effortless */}
              {sheetMode === 'full' && (
                <div
                  aria-hidden="true"
                  className="absolute -top-1 left-0 right-0 h-5 z-20 cursor-grab active:cursor-grabbing"
                />
              )}

              <div
                style={{
                  height: Math.max(0, Math.round(20 * (1 - Math.min(1, expandRatio * 1.15)))),
                  opacity: Math.max(0, 1 - expandRatio * 1.45),
                }}
                aria-hidden={expandRatio >= 0.75}
                className={`overflow-hidden flex items-center justify-center ${
                  expandRatio >= 0.75 ? 'pointer-events-none' : ''
                }`}
              >
                <button
                  type="button"
                  aria-label="시트 높이 조절"
                  tabIndex={expandRatio >= 0.75 ? -1 : 0}
                  onClick={() => {
                    if (suppressSheetClickRef.current) return;
                    setSheetMode((prev) =>
                      prev === 'collapsed' ? 'half' : prev === 'half' ? 'full' : 'half'
                    );
                  }}
                  className="w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing"
                >
                  <span className="w-9 h-1 rounded-full bg-[#d9ddd8] block" />
                </button>
              </div>

              <div className="px-4 h-11">
                {renderSourceTabs('mobile')}
              </div>

              {sheetMode !== 'collapsed' && renderLocationMetaBar(sheetMode === 'full')}
            </div>

            {sheetMode !== 'collapsed' && (
              <div className="relative flex-1 min-h-0 flex flex-col bg-white overflow-hidden">
                <div
                  ref={sheetListScrollRef}
                  onScroll={(e) => setFullSheetScrollTop(e.currentTarget.scrollTop)}
                  onPointerDown={(e) => {
                    if ((sheetListScrollRef.current?.scrollTop ?? 0) <= 2) {
                      beginSheetPointerDrag(e.clientY, e.clientX, true);
                    }
                  }}
                  onClickCapture={(e) => {
                    if (suppressSheetClickRef.current) {
                      e.preventDefault();
                      e.stopPropagation();
                    }
                  }}
                  className={`flex-1 min-h-0 overflow-y-auto overscroll-contain scrollbar-thin pb-20 bg-white ${
                    isSheetDragging ? 'select-none' : ''
                  }`}
                >
                  {renderRecordListContent()}
                </div>

                  {/* Always-visible thumb-zone "지도 보기" button when in Mobile Fullscreen */}
                  <AnimatePresence>
                    {sheetMode === 'full' && (
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 12 }}
                        transition={{ duration: 0.16 }}
                        onClick={() => {
                          setFullSheetScrollTop(0);
                          setSheetMode('half');
                        }}
                        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 h-11 px-5 rounded-full bg-[#181a18] hover:bg-black text-white text-[13.5px] font-bold shadow-[0_6px_20px_rgba(0,0,0,0.22)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <MapIcon className="w-4 h-4" />
                        <span>지도 보기</span>
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}
        </>
      )}

      {/* ========================================================
          SINGLE PIN PREVIEW CARD (Right corner on Desktop Split, Bottom on Mobile)
          ======================================================== */}
      <AnimatePresence>
        {(selectedPinMemo || selectedPinSpecimen) && (() => {
          const isMemo = Boolean(selectedPinMemo);
          const memo = selectedPinMemo;
          const sp = selectedPinSpecimen;

          const title = isMemo ? memo!.speciesKoreanName : sp!.koreanName;
          const category = isMemo ? memo!.category : sp!.category;
          const catBadge = getCategoryBadgeMeta(category);
          const isOwnRecord = !isMemo || memo!.authorId === 'me';
          const isPrivateRecord = Boolean(isMemo && memo!.visibility === 'private');
          const isProtectedRecord = isMemo ? memo!.isProtectedSpecies : isSpecimenProtected(sp!);

          const lat = isMemo
            ? memo!.lat
            : filteredPoints.find((p) => p.specimen.id === sp!.id)?.lat ?? radarCenter.lat;
          const lng = isMemo
            ? memo!.lng
            : filteredPoints.find((p) => p.specimen.id === sp!.id)?.lng ?? radarCenter.lng;
          const distLabel = formatDistLabel(
            getHaversineDistanceKm(radarCenter.lat, radarCenter.lng, lat, lng),
            unitSystem
          );
          const locationText = isMemo
            ? isProtectedRecord
              ? '대략적인 위치'
              : `${memo!.createdAt} · ${distLabel}`
            : isProtectedRecord
            ? '대략적인 위치'
            : `${sp!.locationCoord?.name || sp!.locationCoord?.city || '관찰 위치'} · ${distLabel}`;

          const fieldPhotos = isMemo
            ? [memo!.photoUrl].filter(Boolean)
            : Array.from(
                new Set(
                  [
                    sp!.originalImage,
                    ...(sp!.observations?.map((o) => o.photoUrl).filter(Boolean) || []),
                  ].filter(Boolean) as string[]
                )
              );
          const rawPhotos: string[] = isMemo
            ? fieldPhotos
            : fieldPhotos.length > 0
            ? fieldPhotos
            : sp!.stickerImage
            ? [sp!.stickerImage]
            : [];

          const memoBody = isMemo
            ? memo!.memoText
            : sp!.observations?.[0]?.memo || sp!.observations?.[0]?.aiOneLineReview || sp!.wikiSummary || '';
          const isBookmarked = Boolean(isMemo && bookmarkedMemoIds.includes(memo!.id));
          const overlapTotal = overlappingGroup
            ? overlappingGroup.memos.length + overlappingGroup.specimens.length
            : 0;

          const activePinKey = isMemo ? `memo-${memo!.id}` : `sp-${sp!.id}`;
          const deckIndex = pinDeck.findIndex((d) => d.key === activePinKey);
          const prevDeckItem = deckIndex > 0 ? pinDeck[deckIndex - 1] : null;
          const nextDeckItem =
            deckIndex >= 0 && deckIndex < pinDeck.length - 1 ? pinDeck[deckIndex + 1] : null;

          const stepToDeckItem = (target: PinDeckItem) => {
            if (target.kind === 'memo') {
              handleSelectPinFromDrawer({ kind: 'memo', memo: target.memo });
            } else {
              handleSelectPinFromDrawer({
                kind: 'specimen',
                specimen: target.specimen,
                lat: target.lat,
                lng: target.lng,
              });
            }
          };

          const handleOpenDetail = () => {
            if (isMemo) {
              setActiveMemoDetailId(memo!.id);
              setSelectedPinMemo(null);
            } else if (sp) {
              onSelectSpecimen(sp);
            }
          };

          return (
            <motion.div
              key={isMemo ? `preview-m-${memo!.id}` : `preview-sp-${sp!.id}`}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
              className={
                isDesktopSplit
                  ? 'absolute bottom-4 right-4 w-[392px] max-w-[calc(100vw-436px)] z-30 pointer-events-none flex flex-col items-start gap-2.5'
                  : 'absolute bottom-3 left-3 right-3 z-30 pointer-events-none flex flex-col items-start gap-2.5'
              }
            >
              {overlappingGroup && overlapTotal > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const savedGroup = overlappingGroup;
                    setSelectedPinMemo(null);
                    setSelectedPinSpecimen(null);
                    setActiveClusterArea(savedGroup);
                  }}
                  className="pointer-events-auto h-9 px-3.5 rounded-full bg-white border border-black/[0.06] shadow-[0_4px_14px_rgba(0,0,0,0.12)] text-[13px] font-bold text-[#202320] flex items-center gap-1 cursor-pointer hover:bg-[#fafbfa]"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>겹친 기록 {overlapTotal}개</span>
                </button>
              )}

              <div className="pointer-events-auto w-full rounded-[24px] bg-white border border-black/[0.06] shadow-[0_12px_36px_rgba(0,0,0,0.16)] px-4 pt-2.5 pb-4">
                <div className="w-9 h-1 rounded-full bg-[#d9ddd8] mx-auto mb-2.5 md:hidden" />

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <h4 className="text-[19px] font-extrabold text-[#202320] leading-tight tracking-tight">
                        {title}
                      </h4>
                      <span className="text-[13px] font-medium text-[#8c948a] shrink-0">
                        {catBadge.label}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#8c948a] mt-1 flex items-center gap-1 tabular-nums">
                      {isPrivateRecord && (
                        <>
                          <Lock className="w-3 h-3 text-[#626961] shrink-0" />
                          <span className="font-semibold text-[#626961]">나만 보기 ·</span>
                        </>
                      )}
                      {!isPrivateRecord && isOwnRecord && (
                        <span className="font-semibold text-[#626961]">
                          {isMemo ? '내 메모 ·' : '내 도감 ·'}
                        </span>
                      )}
                      <span className="truncate">{locationText}</span>
                    </p>
                    {isProtectedRecord && (
                      <p className="text-[11px] text-[#6d8911] font-medium mt-0.5">
                        서식지 보호를 위해 반경 1~2km 범위로 표시해요
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {pinDeck.length > 1 && deckIndex >= 0 && (
                      <div className="flex items-center gap-0.5 mr-0.5 bg-[#f4f5f4] rounded-full p-0.5">
                        <button
                          type="button"
                          disabled={!prevDeckItem}
                          onClick={() => prevDeckItem && stepToDeckItem(prevDeckItem)}
                          aria-label="이전 기록"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[#202320] hover:bg-white disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] font-semibold text-[#626961] px-1 tabular-nums">
                          {deckIndex + 1}/{pinDeck.length}
                        </span>
                        <button
                          type="button"
                          disabled={!nextDeckItem}
                          onClick={() => nextDeckItem && stepToDeckItem(nextDeckItem)}
                          aria-label="다음 기록"
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[#202320] hover:bg-white disabled:opacity-30 cursor-pointer disabled:cursor-default transition-colors"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleClosePinPreview}
                      aria-label="미리보기 닫기"
                      className="w-8 h-8 rounded-full bg-[#f4f5f4] hover:bg-[#e8ebe7] flex items-center justify-center text-[#626961] shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {rawPhotos.length > 1 ? (
                  <div
                    onClick={handleOpenDetail}
                    className="mt-3 flex items-center gap-2 overflow-x-auto scrollbar-none cursor-pointer"
                  >
                    {rawPhotos.slice(0, 3).map((src, idx) => {
                      const extraCount = rawPhotos.length - 3;
                      const showMoreBadge = idx === 2 && extraCount > 0;
                      return (
                        <div
                          key={`${src}-${idx}`}
                          className="relative w-[124px] h-[124px] rounded-[14px] overflow-hidden bg-[#f4f5f4] shrink-0"
                        >
                          <img
                            src={src}
                            alt={title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {showMoreBadge && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white text-[14px] font-bold">
                              +{extraCount}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : rawPhotos.length === 1 ? (
                  <button
                    type="button"
                    onClick={handleOpenDetail}
                    className="mt-3 w-full h-[164px] rounded-[14px] overflow-hidden bg-[#f4f5f4] block cursor-pointer"
                  >
                    <img
                      src={rawPhotos[0]}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ) : null}

                {memoBody && (
                  <p
                    onClick={handleOpenDetail}
                    className="mt-3 text-[13.5px] text-[#353a35] leading-relaxed line-clamp-2 cursor-pointer"
                  >
                    {memoBody}
                  </p>
                )}

                <div className="mt-3.5 flex items-center justify-between gap-2">
                  {isMemo && !under14 ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (memo!.authorId !== 'me') {
                          openExplorerProfile(memo!.authorId, 'memos');
                        } else {
                          handleOpenDetail();
                        }
                      }}
                      className="h-9 px-3 rounded-full bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center gap-1.5 text-[13px] font-semibold text-[#202320] cursor-pointer"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#fdf6dc] flex items-center justify-center text-[11px]">
                        {memo!.authorId === 'me' ? '🧭' : memo!.authorEmoji || '🧭'}
                      </span>
                      <span className="truncate max-w-[120px]">{memo!.authorName}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#8c948a]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenDetail}
                      className="h-9 px-3.5 rounded-full bg-[#f4f5f4] hover:bg-[#eaede9] flex items-center gap-1 text-[13px] font-semibold text-[#202320] cursor-pointer"
                    >
                      <span>{isMemo ? '메모 보기' : '내 도감 보기'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[#8c948a]" />
                    </button>
                  )}

                  {isMemo && !under14 ? (
                    <div className="flex items-center gap-2 shrink-0">
                      {!isPrivateRecord && (
                        <button
                          type="button"
                          onClick={() => handleToggleLike(memo!.id)}
                          className={`h-9 px-3.5 rounded-full border flex items-center gap-1.5 text-[13px] font-bold cursor-pointer transition-colors ${
                            memo!.likedByMe
                              ? 'bg-[#fff2eb] border-[#ffd3bf] text-[#ff5100]'
                              : 'bg-white border-[#e6e9e5] text-[#202320] hover:bg-[#f7f8f7]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${memo!.likedByMe ? 'fill-current' : ''}`} />
                          <span className="tabular-nums">{memo!.likesCount}</span>
                        </button>
                      )}

                      {memo!.authorId !== 'me' && (
                        <button
                          type="button"
                          onClick={() => handleToggleBookmarkMemo(memo!.id)}
                          className={`h-9 px-3.5 rounded-full border flex items-center gap-1.5 text-[13px] font-bold cursor-pointer transition-colors ${
                            isBookmarked
                              ? 'bg-[#181a18] border-[#181a18] text-white'
                              : 'bg-white border-[#e6e9e5] text-[#202320] hover:bg-[#f7f8f7]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
                          <span>즐겨찾기</span>
                        </button>
                      )}
                    </div>
                  ) : !isMemo && !under14 && sp ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (!communityActive) {
                          setSoonOpenFeature('community');
                          return;
                        }
                        setWriteMemoInitialSpecimenId(sp.id);
                        setIsWriteMemoOpen(true);
                      }}
                      className="h-9 px-3.5 rounded-full bg-[#181a18] hover:bg-black text-white flex items-center gap-1.5 text-[12.5px] font-bold cursor-pointer shrink-0"
                    >
                      <PenSquare className="w-3.5 h-3.5" />
                      <span>메모 남기기</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ========================================================
          I-01m 지도 종류 BOTTOM SHEET
          ======================================================== */}
      <AnimatePresence>
        {isLayerSheetOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[1px]"
            onClick={() => setIsLayerSheetOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-t-[28px] px-5 pt-3 pb-7 shadow-2xl space-y-5"
            >
              <div className="w-10 h-1 rounded-full bg-[#d9ddd8] mx-auto" />

              <div>
                <h3 className="text-[20px] font-bold text-[#202320] tracking-tight">지도 종류</h3>
                <p className="text-[13px] text-[#8c948a] mt-1">
                  지도 배경만 바뀌고 보이는 기록은 그대로예요
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    { id: 'eco' as const, label: '일반', previewBg: 'bg-white' },
                    { id: 'satellite' as const, label: '위성', previewBg: 'bg-[#d8ded4]' },
                    { id: 'terrain' as const, label: '지형', previewBg: 'bg-[#ebeae4]' },
                  ]
                ).map((layerOpt) => {
                  const isSelected = mapLayer === layerOpt.id;
                  return (
                    <button
                      key={layerOpt.id}
                      type="button"
                      onClick={() => {
                        setMapLayer(layerOpt.id);
                        setIsLayerSheetOpen(false);
                        onShowToast?.(`${layerOpt.label} 지도로 바꿨어요.`);
                      }}
                      className="flex flex-col items-center gap-2 cursor-pointer"
                    >
                      <div
                        className={`w-full h-[76px] rounded-[18px] ${layerOpt.previewBg} transition-all flex items-center justify-center overflow-hidden ${
                          isSelected
                            ? 'border-2 border-[#181a18] shadow-xs'
                            : 'border border-[#e6e9e5]'
                        }`}
                      >
                        {layerOpt.id === 'eco' && (
                          <div className="w-full h-full opacity-40 relative">
                            <div className="absolute inset-x-0 top-6 h-1.5 bg-[#d9ddd8]" />
                            <div className="absolute inset-y-0 left-8 w-1.5 bg-[#d9ddd8]" />
                          </div>
                        )}
                        {layerOpt.id === 'satellite' && (
                          <div className="w-full h-full bg-gradient-to-br from-[#c9d3c4] via-[#d7ded3] to-[#b8c4b4] opacity-80" />
                        )}
                        {layerOpt.id === 'terrain' && (
                          <div className="w-full h-full bg-gradient-to-tr from-[#e2e7d8] via-[#edf0e4] to-[#d6dfc6]" />
                        )}
                      </div>
                      <span
                        className={`text-[13px] ${
                          isSelected ? 'font-bold text-[#202320]' : 'font-medium text-[#626961]'
                        }`}
                      >
                        {layerOpt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ========================================================
          MODALS
          ======================================================== */}
      {activeClusterArea && (
        <React.Suspense fallback={null}>
          <ClusterRecordsModal
            cluster={activeClusterArea}
            anchorPoint={clusterAnchorPoint}
            userCenter={{ lat: radarCenter.lat, lng: radarCenter.lng }}
            unitSystem={unitSystem}
            under14={under14}
            onClose={() => setActiveClusterArea(null)}
            onSelectMemo={(memo) => {
              const groupSnapshot = activeClusterArea;
              setActiveClusterArea(null);
              previousSheetModeRef.current = sheetMode === 'full' ? 'half' : sheetMode;
              setOverlappingGroup(groupSnapshot);
              setSelectedPinSpecimen(null);
              setSelectedPinMemo(memo);
              flyToPinVisibleArea(memo.lat, memo.lng, 15, 0.55);
            }}
            onSelectSpecimen={(sp) => {
              const groupSnapshot = activeClusterArea;
              setActiveClusterArea(null);
              const pt = specimenGpsPoints.find((p) => p.specimen.id === sp.id);
              if (pt) {
                previousSheetModeRef.current = sheetMode === 'full' ? 'half' : sheetMode;
                setOverlappingGroup(groupSnapshot);
                setSelectedPinMemo(null);
                setSelectedPinSpecimen(sp);
                flyToPinVisibleArea(pt.lat, pt.lng, 15, 0.55);
              } else {
                onSelectSpecimen(sp);
              }
            }}
          />
        </React.Suspense>
      )}

      {isSearchModalOpen && (
        <React.Suspense fallback={null}>
          <MapSearchPlacesModal
            isOpen={isSearchModalOpen}
            onClose={() => setIsSearchModalOpen(false)}
            searchQuery={effectiveQuery}
            onSearchChange={handleQueryChange}
            onApplySearchToMap={handleApplySearchToMap}
            memos={allUnblockedMemos}
            specimens={specimens}
            userCenter={{ lat: radarCenter.lat, lng: radarCenter.lng }}
            userStats={userStats}
            onSelectHotspot={handleSelectHotspot}
            onLocatePlaceOnMap={(place) => {
              setSelectedPinMemo(null);
              setSelectedPinSpecimen(null);
              setActiveClusterArea(null);
              setOverlappingGroup(null);
              handleSelectHotspot(place);
              if (!isDesktopSplit) setSheetMode('half');
            }}
            onOpenPlaceDetail={(place) => {
              setSelectedPinMemo(null);
              setSelectedPinSpecimen(null);
              setActiveClusterArea(null);
              setOverlappingGroup(null);
              handleSelectHotspot(place);
              if (!isDesktopSplit) setSheetMode('half');
            }}
            onSelectMemo={(memo) => {
              const targetZoom = memo.isProtectedSpecies ? 14 : 15;
              setActiveClusterArea(null);
              setOverlappingGroup(null);
              if (sourceTab === 'others' && memo.authorId === 'me') setSourceTab('all');
              if (sourceTab === 'mine' && memo.authorId !== 'me') setSourceTab('all');
              setSelectedPinSpecimen(null);
              setSelectedPinMemo(memo);
              setViewportCenter({ lat: memo.lat, lng: memo.lng });
              const matchedPlace = dynamicPlaces.find(
                (h) =>
                  (!memo.isProtectedSpecies && memo.placeName.includes(h.name.split(' ')[0])) ||
                  getHaversineDistanceKm(memo.lat, memo.lng, h.lat, h.lng) <= 1.5
              );
              if (matchedPlace) {
                setRadarCenter(
                  isInvalidRegionName(matchedPlace.name)
                    ? { ...matchedPlace, name: '현재 지도 주변' }
                    : matchedPlace
                );
              }
              flyToPinVisibleArea(memo.lat, memo.lng, targetZoom, 0.75);
            }}
            onSelectSpecimen={(sp) => {
              setActiveClusterArea(null);
              setOverlappingGroup(null);
              const pt = specimenGpsPoints.find((p) => p.specimen.id === sp.id);
              if (pt) {
                const targetZoom = pt.isProtected ? 14 : 15;
                if (sourceTab === 'others' || sourceTab === 'favorites') {
                  setSourceTab('all');
                }
                setSelectedPinMemo(null);
                setSelectedPinSpecimen(sp);
                setViewportCenter({ lat: pt.lat, lng: pt.lng });
                flyToPinVisibleArea(pt.lat, pt.lng, targetZoom, 0.75);
              } else {
                onSelectSpecimen(sp);
              }
            }}
          />
        </React.Suspense>
      )}

      {activeMemoDetail && (
        <React.Suspense fallback={null}>
          <MemoDetailModal
            memo={activeMemoDetail}
            onClose={() => setActiveMemoDetailId(null)}
            userAccount={userAccount}
            onOpenLoginModal={onOpenLoginModal}
            isBookmarked={activeMemoDetail ? bookmarkedMemoIds.includes(activeMemoDetail.id) : false}
            hideProtectedLocations={hideProtectedLocations}
            hasOwnCollectedSpecimen={
              activeMemoDetail
                ? collectedSpecimens.some(
                    (s) =>
                      (activeMemoDetail.specimenId && s.id === activeMemoDetail.specimenId) ||
                      s.koreanName === activeMemoDetail.speciesKoreanName
                  )
                : false
            }
            onToggleLike={handleToggleLike}
            onToggleBookmark={handleToggleBookmarkMemo}
            onAddComment={handleAddComment}
            onOpenAuthorProfile={(authorId) => {
              setActiveMemoDetailId(null);
              openExplorerProfile(authorId, 'memos');
            }}
            onReportMemo={handleReportMemo}
            onBlockUser={handleBlockUser}
            onEditOwnMemo={(memoToEdit) => {
              setActiveMemoDetailId(null);
              setEditingMemo(memoToEdit);
              setWriteMemoInitialSpecimenId(memoToEdit.specimenId);
              setIsWriteMemoOpen(true);
            }}
            onDeleteOwnMemo={handleDeleteOwnMemo}
            onOpenSpecimenBySpecies={handleOpenOwnSpecimenBySpecies}
            allMemos={allUnblockedMemos}
            bookmarkedPlaceIds={bookmarkedPlaceIds}
            onToggleBookmarkPlace={handleToggleBookmarkPlace}
            onOpenPlaceDetail={(place) => {
              setActiveMemoDetailId(null);
              setSelectedPinMemo(null);
              setSelectedPinSpecimen(null);
              handleSelectHotspot(place);
              if (!isDesktopSplit) setSheetMode('collapsed');
            }}
            onRequireStage2Community={() => setSoonOpenFeature('community')}
            onShowToast={onShowToast}
          />
        </React.Suspense>
      )}

      {isWriteMemoOpen && (
        <React.Suspense fallback={null}>
          <WriteMemoModal
            isOpen={isWriteMemoOpen}
            onClose={() => {
              setIsWriteMemoOpen(false);
              setWriteMemoInitialSpecimenId(undefined);
              setEditingMemo(null);
            }}
            specimens={specimens}
            initialSpecimenId={writeMemoInitialSpecimenId}
            editingMemo={editingMemo}
            currentCenter={radarCenter}
            userAccount={userAccount}
            userStats={userStats}
            onOpenLoginModal={onOpenLoginModal}
            onOpenLens={onOpenLens}
            onShowToast={onShowToast}
            onSubmitMemo={handleAddMemo}
            onUpdateMemo={handleUpdateMemo}
          />
        </React.Suspense>
      )}

      {activeProfile && (
        <React.Suspense fallback={null}>
          <ExplorerProfileModal
            profile={activeProfile}
            isOwnAccount={activeProfileId === 'me'}
            initialTab={activeProfileInitialTab}
            onClose={() => setActiveProfileId(null)}
            userAccount={userAccount}
            userStats={userStats}
            specimens={specimens}
            memos={allUnblockedMemos}
            onBlockUser={handleBlockUser}
            onSelectMemo={(memo) => setActiveMemoDetailId(memo.id)}
            onOpenLoginModal={onOpenLoginModal}
            onOpenMyPage={onOpenMyPage}
            onUpdateStats={onUpdateStats}
            onUpdateAccount={onUpdateAccount}
            onShowToast={onShowToast}
          />
        </React.Suspense>
      )}

      {activeModal === 'menu' && (
        <React.Suspense fallback={null}>
          <MapMenuDrawerModal
            isOpen={activeModal === 'menu'}
            onClose={() => setActiveModal('none')}
            userAccount={userAccount}
            userStats={userStats}
            collectedCount={collectedSpecimens.length}
            unreadNotificationsCount={unreadNotificationsCount}
            ownMemosCount={communityMemos.filter((m) => m.authorId === 'me').length}
            savedItemsCount={bookmarkedMemoIds.length + bookmarkedPlaceIds.length}
            likedMemosCount={allUnblockedMemos.filter((m) => Boolean(m.likedByMe)).length}
            onNavigate={(target) => {
              if (target === 'profile') openExplorerProfile('me', 'memos');
              else if (target === 'favorites') {
                setFavoritesInitialTab('memo');
                setActiveModal('favorites');
              } else if (target === 'liked_memos') {
                if (!communityActive) setSoonOpenFeature('community');
                else setActiveModal('liked_memos');
              } else if (target === 'ranking') {
                if (!rankingActive) setSoonOpenFeature('ranking');
                else setActiveModal('ranking');
              } else if (target === 'manage_memos') setActiveModal('manage_memos');
              else if (target === 'notifications') setActiveModal('notifications');
              else if (target === 'reports') setActiveModal('reports');
              else if (target === 'rules') setActiveModal('rules');
              else if (target === 'settings') setActiveModal('settings');
            }}
          />
        </React.Suspense>
      )}

      {activeModal === 'favorites' && (
        <React.Suspense fallback={null}>
          <FavoritesModal
            isOpen={activeModal === 'favorites'}
            onClose={() => setActiveModal('none')}
            initialTab={favoritesInitialTab}
            memos={allUnblockedMemos}
            bookmarkedMemoIds={bookmarkedMemoIds}
            bookmarkedPlaceIds={bookmarkedPlaceIds}
            onSelectMemo={(memo) => setActiveMemoDetailId(memo.id)}
            onSelectPlace={(place) => {
              setActiveModal('none');
              handleSelectHotspot(place);
              if (!isDesktopSplit) setSheetMode('half');
            }}
            onRemoveBookmarkMemo={handleToggleBookmarkMemo}
            onRemoveBookmarkPlace={handleToggleBookmarkPlace}
            onExploreMap={() => setActiveModal('none')}
          />
        </React.Suspense>
      )}

      {activeModal === 'liked_memos' && (
        <React.Suspense fallback={null}>
          <LikedMemosModal
            isOpen={activeModal === 'liked_memos'}
            onClose={() => setActiveModal('none')}
            memos={allUnblockedMemos}
            onSelectMemo={(memo) => setActiveMemoDetailId(memo.id)}
            onUnlikeMemo={handleToggleLike}
            onExploreMap={() => setActiveModal('none')}
          />
        </React.Suspense>
      )}

      {activeModal === 'ranking' && (
        <React.Suspense fallback={null}>
          <ExplorerRankingModal
            isOpen={activeModal === 'ranking'}
            onClose={() => setActiveModal('none')}
            userAccount={userAccount}
            userStats={userStats}
            collectedCount={collectedSpecimens.length}
            ownMemosCount={communityMemos.filter((m) => m.authorId === 'me').length}
            explorerProfiles={INITIAL_EXPLORER_PROFILES}
            onSelectExplorer={(id) => openExplorerProfile(id, 'memos')}
          />
        </React.Suspense>
      )}

      {activeModal === 'manage_memos' && (
        <React.Suspense fallback={null}>
          <ManageMemosModal
            isOpen={activeModal === 'manage_memos'}
            onClose={() => setActiveModal('none')}
            memos={communityMemos}
            onDeleteMemos={(ids) => {
              markMemoIdsDeleted(ids);
              setCommunityMemos((prev) => prev.filter((m) => !ids.includes(m.id)));
              if (selectedPinMemo && ids.includes(selectedPinMemo.id)) {
                setSelectedPinMemo(null);
              }
              onShowToast?.(`${ids.length}개의 메모를 삭제했어요.`);
            }}
            onSelectMemo={(memo) => setActiveMemoDetailId(memo.id)}
          />
        </React.Suspense>
      )}

      {activeModal === 'notifications' && (
        <React.Suspense fallback={null}>
          <NotificationsModal
            isOpen={activeModal === 'notifications'}
            onClose={() => setActiveModal('none')}
            notifications={notifications}
            onMarkNotificationRead={(notifId) =>
              setNotifications((prev) =>
                prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
              )
            }
            onMarkAllNotificationsRead={() =>
              setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
            }
            onSelectMemoById={(memoId) => {
              const matched = communityMemos.find((m) => m.id === memoId);
              if (matched) {
                setActiveModal('none');
                setActiveMemoDetailId(matched.id);
              } else {
                onShowToast?.('삭제된 항목이에요');
              }
            }}
            onOpenAttendanceModal={onOpenAttendanceModal}
            onOpenReportHistory={() => setActiveModal('reports')}
            onOpenNotificationSettings={onOpenNotificationSettings}
            showCommunity={communityActive}
          />
        </React.Suspense>
      )}

      {activeModal === 'reports' && (
        <React.Suspense fallback={null}>
          <ReportHistoryModal
            isOpen={activeModal === 'reports'}
            onClose={() => setActiveModal('none')}
          />
        </React.Suspense>
      )}

      {activeModal === 'rules' && (
        <React.Suspense fallback={null}>
          <ExplorerRulesModal
            isOpen={activeModal === 'rules'}
            onClose={() => setActiveModal('none')}
          />
        </React.Suspense>
      )}

      {activeModal === 'settings' && (
        <React.Suspense fallback={null}>
          <MapSettingsModal
            isOpen={activeModal === 'settings'}
            onClose={() => setActiveModal('none')}
            userAccount={userAccount}
            userStats={userStats}
            onUpdateStats={onUpdateStats}
            onUpdateMapSettings={onUpdateMapSettings}
            onTogglePushDiscoveryAlerts={onTogglePushDiscoveryAlerts}
            hideProtectedLocations={hideProtectedLocations}
            onToggleHideProtected={() => {
              const next = !hideProtectedLocations;
              setHideProtectedLocations(next);
              onUpdateMapSettings?.({ hideExactLocation: next });
            }}
            blockedUserIds={blockedUserIds}
            onUnblockUser={(uid) => {
              setBlockedUserIds((prev) => prev.filter((id) => id !== uid));
              onShowToast?.('차단을 해제했어요.');
            }}
            locationPermissionDenied={locationPermissionDenied}
            onRequestLocationPermission={() => handleLocateUser(false)}
            onOpenNotificationSettings={onOpenNotificationSettings}
            showCommunity={communityActive}
            onRequireSoonOpen={(key) => setSoonOpenFeature(key)}
            onShowToast={onShowToast}
          />
        </React.Suspense>
      )}

      <AnimatePresence>
        {soonOpenFeature && (
          <div
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/50 backdrop-blur-xs"
            onClick={() => setSoonOpenFeature(null)}
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ type: 'spring', damping: 28, stiffness: 340 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[380px] bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-4 pb-6 shadow-2xl border border-[#e6e9e5] space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#f4fbdd] border border-[#c4eb43] text-[#527012] text-[11px] font-bold">
                  {SOON_OPEN_CONTENT[soonOpenFeature].badgeLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setSoonOpenFeature(null)}
                  aria-label="닫기"
                  className="w-11 h-11 -mt-2 -mr-2 rounded-full text-[#8c948a] hover:text-[#202320] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1.5">
                <h4 className="text-[20px] font-bold text-[#202320] tracking-tight">
                  {SOON_OPEN_CONTENT[soonOpenFeature].title}
                </h4>
                <p className="text-[14px] text-[#626961] leading-relaxed">
                  {SOON_OPEN_CONTENT[soonOpenFeature].description}
                </p>
                <p className="text-[12px] text-[#8c948a] leading-relaxed pt-1">
                  {SOON_OPEN_CONTENT[soonOpenFeature].subNote}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSoonOpenFeature(null)}
                className="w-full h-12 rounded-2xl bg-[#202320] hover:bg-black text-white text-[15px] font-bold cursor-pointer"
              >
                확인
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isLocationPromptOpen && (
          <div
            className="fixed inset-0 z-[75] flex items-end justify-center bg-black/45 backdrop-blur-xs"
            onClick={() => setIsLocationPromptOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-t-[28px] px-6 pt-3 pb-8 shadow-2xl flex flex-col items-center text-center"
            >
              <div className="w-10 h-1 rounded-full bg-[#d9ddd8] mb-6" />
              <div className="w-14 h-14 rounded-full bg-[#eef4ff] flex items-center justify-center text-[#2563eb] mb-4">
                <Crosshair className="w-6 h-6" />
              </div>
              <h3 className="text-[19px] font-bold text-[#202320] leading-snug">
                주변 기록을 보려면 위치 권한이 필요해요
              </h3>
              <p className="text-[13.5px] text-[#8c948a] mt-2 leading-relaxed">
                현재 위치 주변의 생물 기록을 지도에 보여드릴게요.
                <br />
                위치 정보는 기기에서만 사용돼요.
              </p>

              <button
                type="button"
                onClick={() => handleLocateUser(true)}
                className="mt-6 w-full h-12 rounded-2xl bg-[#181a18] hover:bg-black text-white text-[14.5px] font-bold cursor-pointer"
              >
                위치 권한 허용하기
              </button>
              <button
                type="button"
                onClick={() => setIsLocationPromptOpen(false)}
                className="mt-2 h-10 px-4 text-[13.5px] font-semibold text-[#8c948a] hover:text-[#202320] cursor-pointer"
              >
                나중에 할게요
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isFilterSheetOpen && (
          <div
            className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs"
            onClick={() => setIsFilterSheetOpen(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 360 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-7 shadow-2xl border border-[#ecefed]"
            >
              <div className="flex justify-center mb-3">
                <span className="w-10 h-1 rounded-full bg-[#d9ddd8]" />
              </div>

              <div className="flex items-center justify-between mb-5">
                <h3 className="text-[19px] font-bold text-[#181a18] tracking-tight">필터</h3>
                <button
                  type="button"
                  onClick={() => setIsFilterSheetOpen(false)}
                  aria-label="필터 닫기"
                  className="w-9 h-9 -mr-1.5 rounded-full text-[#626961] hover:text-[#181a18] hover:bg-[#f4f5f4] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-6">
                <div>
                  <p className="text-[13px] font-semibold text-[#626961] mb-2.5">기록 유형</p>
                  <div className="flex flex-wrap gap-2">
                    {(under14
                      ? [
                          { id: 'all' as const, label: '전체' },
                          { id: 'specimens' as const, label: '내 도감' },
                        ]
                      : [
                          { id: 'all' as const, label: '전체' },
                          { id: 'specimens' as const, label: '내 도감' },
                          { id: 'memos' as const, label: '내 메모' },
                          { id: 'private' as const, label: '나만 보기' },
                        ]
                    ).map((opt) => {
                      const active = draftRecordTypeFilter === opt.id;
                      return (
                        <button
                          key={`filter-type-${opt.id}`}
                          type="button"
                          onClick={() => setDraftRecordTypeFilter(opt.id)}
                          className={`h-10 px-4 rounded-full text-[13.5px] font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                            active
                              ? 'bg-[#181a18] text-white border-[#181a18]'
                              : 'bg-white text-[#202320] border-[#e2e5e0] hover:bg-[#f7f8f7]'
                          }`}
                        >
                          {opt.id === 'private' && <Lock className="w-3.5 h-3.5" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-[13px] font-semibold text-[#626961] mb-2.5">기간</p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'all', label: '전체' },
                        { id: 'today', label: '오늘' },
                        { id: 'week', label: '최근 1주' },
                        { id: 'month', label: '최근 1개월' },
                        { id: 'year', label: '올해' },
                      ] as const
                    ).map((opt) => {
                      const active = draftPeriodFilter === opt.id;
                      return (
                        <button
                          key={`filter-period-${opt.id}`}
                          type="button"
                          onClick={() => setDraftPeriodFilter(opt.id)}
                          className={`h-10 px-4 rounded-full text-[13.5px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#181a18] text-white border-[#181a18]'
                              : 'bg-white text-[#202320] border-[#e2e5e0] hover:bg-[#f7f8f7]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-7 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDraftRecordTypeFilter('all');
                    setDraftPeriodFilter('all');
                  }}
                  className="h-12 flex-1 rounded-2xl bg-[#f4f5f4] hover:bg-[#e8ebe7] text-[14.5px] font-bold text-[#202320] cursor-pointer"
                >
                  초기화
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPinMemo(null);
                    setSelectedPinSpecimen(null);
                    setRecordTypeFilter(draftRecordTypeFilter);
                    setPeriodFilter(draftPeriodFilter);
                    if (draftRecordTypeFilter !== 'all' && sourceTab === 'others') {
                      setSourceTab('mine');
                    }
                    setIsFilterSheetOpen(false);
                  }}
                  className="h-12 flex-[1.7] rounded-2xl bg-[#181a18] hover:bg-black text-white text-[14.5px] font-bold cursor-pointer tabular-nums"
                >
                  기록 {draftFilterPreviewCount}개 보기
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};


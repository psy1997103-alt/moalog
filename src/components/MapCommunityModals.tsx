import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  CommunityMemo,
  ExplorerProfile,
  MapNotification,
  MemoReportReason,
  MemoVisibility,
  NaturalistPersona,
  PublicSpecimenEntry,
  Specimen,
  UserAccount,
  UserStats,
} from '../types';
import {
  BioBlitzCenter,
  EXPLORER_LEVEL_RANKING_SEED,
  INITIAL_EXPLORER_PROFILES,
  MAP_COMMUNITY_STORAGE_KEYS,
  REPORT_REASONS,
  buildDynamicExplorePlaces,
  detectProtectedSpecies,
  isSpecimenProtected,
} from '../data/communityMapData';
import {
  evaluateExplorerBadges,
  EvaluatedBadge,
} from '../data/badges';
import { obfuscateCoordinates, getProtectedRegionLabel } from '../utils/imagePrivacy';
import {
  getLevelFromXp,
  getRequiredXpForLevel,
  getTitleAdjectiveForLevel,
  NEW_SPECIES_XP_REWARD,
} from '../utils/levelPolicy';
import { getAppFeatureFlags, SoonOpenFeatureKey } from '../utils/launchPolicy';
import { getExplorerTitleInfo } from '../utils/explorerTitles';
import { getSpeciesTaxonomyCategoryLabel } from '../utils/speciesNameHelper';
import { PersonaBadgeIcon } from './PersonaBadgeIcon';
import {
  ClusterAreaGroup,
  RECENT_SPECIES_KEY,
  RecentViewedSpeciesItem,
  ReportHistoryItem,
  recordRecentViewedSpecies,
  loadStoredReportHistory,
  appendStoredReportHistory,
} from '../utils/mapCommunityStorage';
export {
  type ClusterAreaGroup,
  type RecentViewedSpeciesItem,
  type ReportHistoryItem,
  recordRecentViewedSpecies,
  loadStoredReportHistory,
  appendStoredReportHistory,
};
import {
  X,
  Search,
  MapPin,
  Bookmark,
  Heart,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Flag,
  Ban,
  Send,
  Camera,
  Check,
  Bell,
  Settings,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  LogIn,
  Trophy,
  Share2,
  MoreHorizontal,
  Layers,
  Menu,
  Flame,
  Wifi,
  RotateCcw,
  AlertCircle,
  FileText,
  Download,
  Copy,
  BookOpen,
  Lock,
  Info,
  WifiOff,
  Map as MapIcon,
  Image as ImageIcon,
  Pencil,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { HorizontalScrollStrip } from './HorizontalScrollStrip';
import {
  classifySearchIntent,
  formatDistanceForUser,
  matchesRegionOrText,
  searchGlobalPlacesNominatimWithStatus,
} from '../utils/mapSearchSmart';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistanceLabel(km: number, unitSystem: 'metric' | 'imperial' = 'metric'): string {
  return formatDistanceForUser(km, unitSystem);
}

export function resolveMemoPlace(memo: CommunityMemo, allMemos: CommunityMemo[] = []): BioBlitzCenter {
  const firstMatchingMemo = allMemos.find((m) => m.placeName === memo.placeName) || memo;
  return {
    id: `memo-place-${firstMatchingMemo.id}`,
    name: memo.placeName || memo.regionLabel,
    habitatType: '관찰 장소',
    lat: firstMatchingMemo.lat,
    lng: firstMatchingMemo.lng,
    description: '생물 관찰 기록이 남아 있는 장소입니다.',
  };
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

/* ============================================================================
   H-10 장소 상세 모달
   ============================================================================ */
interface PlaceDetailModalProps {
  place: BioBlitzCenter | null;
  onClose: () => void;
  memos: CommunityMemo[];
  isBookmarked: boolean;
  onToggleBookmarkPlace: (placeId: string) => void;
  userCenter: { lat: number; lng: number };
  onSelectMemo: (memo: CommunityMemo) => void;
  onMoveMapToPlace?: (place: BioBlitzCenter) => void;
}

export const PlaceDetailModal: React.FC<PlaceDetailModalProps> = ({
  place,
  onClose,
  memos,
  isBookmarked,
  onToggleBookmarkPlace,
  userCenter,
  onSelectMemo,
  onMoveMapToPlace,
}) => {
  const placeMemos = useMemo(() => {
    if (!place) return [];
    const matched = memos.filter(
      (m) =>
        !m.isProtectedSpecies &&
        (m.placeName.includes(place.name.split(' ')[0]) ||
          haversineKm(place.lat, place.lng, m.lat, m.lng) <= 2.5)
    );
    return matched;
  }, [memos, place]);

  const uniqueExplorers = useMemo(() => {
    const ids = new Set(placeMemos.map((m) => m.authorId));
    return ids.size;
  }, [placeMemos]);

  if (!place) return null;

  const latestRecord = placeMemos[0]?.createdAt || '기록 없음';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/45 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[88vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 pt-3 pb-2 flex items-center justify-between shrink-0 bg-[#fbfbfb]">
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs shrink-0"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320] truncate px-2">{place.name}</h3>
            <button
              type="button"
              onClick={() => onToggleBookmarkPlace(place.id)}
              className={`h-11 px-3.5 rounded-full border flex items-center gap-1.5 text-xs font-bold cursor-pointer shadow-2xs shrink-0 ${
                isBookmarked
                  ? 'bg-[#f4fbdd] border-[#c4eb43] text-[#6d8911]'
                  : 'bg-white border-[#e6e9e5] text-[#202320] hover:bg-[#f4f5f4]'
              }`}
              aria-label={isBookmarked ? '장소 찜 해제' : '장소 찜하기'}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              <span>{isBookmarked ? '찜한 장소' : '장소 찜'}</span>
            </button>
          </div>

          <div className="px-4 pt-2 pb-8 overflow-y-auto overscroll-contain flex-1 space-y-5 scrollbar-none">
            {/* Location Mini-Card */}
            <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-3 flex items-center gap-3.5">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#eef5df] via-[#e2edcf] to-[#d6e6bc] border border-[#dce8c7] flex items-center justify-center relative shrink-0 overflow-hidden">
                <div className="w-10 h-10 rounded-full bg-[#3b82f6]/20 flex items-center justify-center">
                  <div className="w-3.5 h-3.5 rounded-full bg-[#2563eb] border-2 border-white shadow" />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-[16px] font-bold text-[#202320] truncate">{place.name}</h4>
                <p className="text-xs text-[#626961] mt-1 leading-snug">{place.description}</p>
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <p className="text-[11px] text-[#8c948a] tabular-nums truncate">
                    {place.habitatType} · 약 {formatDistanceLabel(haversineKm(userCenter.lat, userCenter.lng, place.lat, place.lng))}
                  </p>
                  {onMoveMapToPlace && (
                    <button
                      type="button"
                      onClick={() => {
                        onMoveMapToPlace(place);
                        onClose();
                      }}
                      className="text-[11px] font-bold text-[#202320] hover:text-[#6d8911] flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>지도에서 보기</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* 3-Stat Bar */}
            <div className="bg-[#f4f5f4] rounded-[20px] grid grid-cols-3 divide-x divide-[#e6e9e5] py-4 text-center">
              <div>
                <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                  {placeMemos.length}개
                </span>
                <span className="text-[11px] font-medium text-[#8c948a]">기록</span>
              </div>
              <div>
                <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                  {uniqueExplorers}명
                </span>
                <span className="text-[11px] font-medium text-[#8c948a]">탐험가</span>
              </div>
              <div>
                <span className="text-[16px] font-bold text-[#202320] truncate block px-1">
                  {latestRecord}
                </span>
                <span className="text-[11px] font-medium text-[#8c948a]">마지막 기록</span>
              </div>
            </div>

            {/* Records List */}
            <div className="space-y-3">
              <div className="flex items-baseline gap-2">
                <h4 className="text-[18px] font-bold text-[#202320]">이 장소의 기록</h4>
                <span className="text-xs font-medium text-[#8c948a]">최신순</span>
              </div>

              {placeMemos.length === 0 ? (
                <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-8 text-center text-xs text-[#8c948a]">
                  이 장소에 아직 등록된 메모가 없어요.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {placeMemos.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectMemo(m);
                      }}
                      className="w-full bg-white rounded-[20px] border border-[#e6e9e5] p-3 flex items-center justify-between gap-3 text-left hover:border-[#d2d7d1] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] overflow-hidden shrink-0">
                          {m.photoUrl ? (
                            <img
                              src={m.photoUrl}
                              alt={m.speciesKoreanName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Camera className="w-4 h-4 text-[#8c948a]" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h5 className="text-[15px] font-bold text-[#202320] truncate">
                            {m.speciesKoreanName}
                          </h5>
                          <p className="text-xs text-[#8c948a] mt-0.5 truncate">
                            {getSpeciesTaxonomyCategoryLabel(m.category)} · {m.authorName}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-[#8c948a] shrink-0 tabular-nums">
                        {m.createdAt}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   구역(클러스터) 기록 모아보기 팝오버 — 핀 위에 작게 펼쳐지는 간결한 목록
   ============================================================================ */
interface ClusterRecordsModalProps {
  cluster: ClusterAreaGroup | null;
  anchorPoint?: { x: number; y: number; width: number; height: number } | null;
  userCenter?: { lat: number; lng: number } | null;
  unitSystem?: 'metric' | 'imperial';
  under14?: boolean;
  onClose: () => void;
  onSelectMemo: (memo: CommunityMemo) => void;
  onSelectSpecimen: (specimen: Specimen) => void;
  onSelectPublicEntry?: (entry: PublicSpecimenEntry) => void;
}

function calcClusterDistKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const ClusterRecordsModal: React.FC<ClusterRecordsModalProps> = ({
  cluster,
  anchorPoint,
  userCenter,
  unitSystem = 'metric',
  under14 = false,
  onClose,
  onSelectMemo,
  onSelectSpecimen,
}) => {
  if (!cluster) return null;

  const popoverWidth = 268;
  const hasAnchor = Boolean(anchorPoint && anchorPoint.width > 0 && anchorPoint.height > 0);
  const placeBelow = hasAnchor ? anchorPoint!.y < 280 : false;
  const boxLeft = hasAnchor
    ? Math.min(
        Math.max(14, anchorPoint!.x - popoverWidth / 2),
        Math.max(14, anchorPoint!.width - popoverWidth - 14)
      )
    : undefined;

  const positionStyle: React.CSSProperties = hasAnchor
    ? {
        width: popoverWidth,
        left: boxLeft,
        ...(placeBelow
          ? { top: Math.min(anchorPoint!.y + 24, Math.max(112, anchorPoint!.height - 230)) }
          : { bottom: Math.max(120, anchorPoint!.height - anchorPoint!.y + 24) }),
      }
    : {
        width: popoverWidth,
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -56%)',
      };

  const formatItemDistance = (lat: number, lng: number, protectedFlag: boolean, regionOrPlace: string) => {
    if (protectedFlag) return regionOrPlace || '대략적인 위치';
    if (userCenter) {
      return formatDistanceForUser(
        calcClusterDistKm(userCenter.lat, userCenter.lng, lat, lng),
        unitSystem === 'imperial' ? 'imperial' : 'metric'
      );
    }
    return regionOrPlace;
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-30 pointer-events-auto" onClick={onClose}>
        <motion.div
          key={cluster.id}
          initial={{ opacity: 0, y: placeBelow ? -6 : 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: placeBelow ? -6 : 6, scale: 0.96 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          style={positionStyle}
          onClick={(e) => e.stopPropagation()}
          className="absolute pointer-events-auto"
        >
          <div className="bg-white rounded-[20px] shadow-[0_12px_32px_rgba(0,0,0,0.16)] border border-black/[0.06] overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#fafbfa] border-b border-[#f0f1ef] flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#202320] tabular-nums">
                이 위치 기록 {cluster.specimens.length + cluster.memos.length}개
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="겹친 기록 닫기"
                className="w-6 h-6 rounded-full hover:bg-[#e8ebe7] flex items-center justify-center text-[#8c948a] hover:text-[#202320] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="max-h-[280px] overflow-y-auto overscroll-contain divide-y divide-[#f2f3f2] scrollbar-thin">
              {cluster.specimens.map((sp) => {
                const obsPhotos = Array.from(
                  new Set(
                    [
                      sp.originalImage,
                      sp.stickerImage,
                      ...(sp.observations?.map((o) => o.photoUrl).filter(Boolean) || []),
                    ].filter(Boolean) as string[]
                  )
                );
                const thumb = obsPhotos[0] || '';
                const hasMultiPhotos = obsPhotos.length > 1;
                const catLabel = getSpeciesTaxonomyCategoryLabel(sp.category);
                const protectedSp = isSpecimenProtected(sp);
                const locLabel =
                  typeof sp.locationCoord?.lat === 'number' && typeof sp.locationCoord?.lng === 'number'
                    ? formatItemDistance(
                        sp.locationCoord.lat,
                        sp.locationCoord.lng,
                        protectedSp,
                        sp.locationCoord?.city || sp.locationCoord?.name || '대략적인 위치'
                      )
                    : sp.locationCoord?.city || sp.locationCoord?.name || '';

                return (
                  <button
                    key={`cluster-sp-${sp.id}`}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectSpecimen(sp);
                    }}
                    className="w-full min-h-[56px] px-3.5 py-2.5 hover:bg-[#fafbfa] flex items-center gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="relative w-11 h-11 rounded-[10px] bg-[#f4f5f4] overflow-hidden shrink-0 flex items-center justify-center">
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
                      {hasMultiPhotos && (
                        <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-black/65 text-white flex items-center justify-center">
                          <Copy className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-bold text-[#202320] truncate leading-tight">
                        {sp.koreanName}
                      </span>
                      <p className="text-[12px] text-[#8c948a] truncate mt-0.5 tabular-nums">
                        {catLabel} · 내 도감{locLabel ? ` · ${locLabel}` : ''}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#b5bab3] shrink-0" />
                  </button>
                );
              })}

              {cluster.memos.map((memo) => {
                const catLabel = memo.category ? getSpeciesTaxonomyCategoryLabel(memo.category) : '생물';
                const isPrivate = memo.visibility === 'private';
                const distOrLoc = formatItemDistance(
                  memo.lat,
                  memo.lng,
                  memo.isProtectedSpecies,
                  memo.isProtectedSpecies ? '대략적인 위치' : memo.placeName
                );
                const subtitle = isPrivate
                  ? `${catLabel}${distOrLoc ? ` · ${distOrLoc}` : ''}`
                  : under14
                  ? `${catLabel} · ${memo.authorId === 'me' ? '내 메모' : '탐험 메모'}${distOrLoc ? ` · ${distOrLoc}` : ''}`
                  : `${catLabel} · ${memo.authorName}${distOrLoc ? ` · ${distOrLoc}` : ''}`;

                return (
                  <button
                    key={`cluster-m-${memo.id}`}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectMemo(memo);
                    }}
                    className="w-full min-h-[56px] px-3.5 py-2.5 hover:bg-[#fafbfa] flex items-center gap-3 text-left cursor-pointer transition-colors"
                  >
                    <div className="relative w-11 h-11 rounded-[10px] bg-[#f4f5f4] overflow-hidden shrink-0 flex items-center justify-center">
                      {memo.photoUrl ? (
                        <img
                          src={memo.photoUrl}
                          alt={memo.speciesKoreanName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Camera className="w-4 h-4 text-[#8c948a]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-bold text-[#202320] truncate leading-tight">
                        {memo.speciesKoreanName}
                      </span>
                      <p className="text-[12px] text-[#8c948a] truncate mt-0.5 flex items-center gap-1 tabular-nums">
                        {isPrivate && (
                          <>
                            <Lock className="w-3 h-3 text-[#626961] shrink-0" />
                            <span className="text-[#626961] font-medium shrink-0">나만 보기 ·</span>
                          </>
                        )}
                        <span className="truncate">{subtitle}</span>
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#b5bab3] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   61 / Ⓘ-2 검색 · 장소 모달 (최근 검색어 · 최근 본 생물 · 분할 탭 & 더보기)
   ============================================================================ */
const RECENT_SEARCHES_KEY = 'moalog_map_recent_searches_v1';

/* ============================================================================
   스마트 검색 로직은 ../utils/mapSearchSmart.ts 공용 유틸 사용
   ============================================================================ */

function getSearchCategoryEmoji(category?: Specimen['category']): string {
  switch (category) {
    case 'birds':
      return '🐦';
    case 'insects':
      return '🐝';
    case 'plants':
      return '🌿';
    case 'fungi':
      return '🍄';
    case 'mammals':
      return '🦊';
    case 'reptiles':
      return '🦎';
    case 'amphibians':
      return '🐸';
    case 'fishes':
      return '🐟';
    case 'mollusks':
      return '🐚';
    case 'crustaceans':
      return '🦀';
    case 'arachnids':
      return '🕷️';
    default:
      return '🌿';
  }
}

function formatSearchMMDD(): string {
  const now = new Date();
  return `${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
}

interface RecentSearchEntry {
  term: string;
  kind: 'place' | 'species';
  category?: Specimen['category'];
  dateLabel: string;
}

function parseMapRecentSearches(raw: string | null): RecentSearchEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item): RecentSearchEntry | null => {
        if (typeof item === 'string' && item.trim()) {
          return { term: item.trim(), kind: 'species', dateLabel: formatSearchMMDD() };
        }
        if (item && typeof item === 'object' && typeof item.term === 'string' && item.term.trim()) {
          return {
            term: item.term.trim(),
            kind: item.kind === 'place' ? 'place' : 'species',
            category: item.category,
            dateLabel: typeof item.dateLabel === 'string' ? item.dateLabel : formatSearchMMDD(),
          };
        }
        return null;
      })
      .filter((x): x is RecentSearchEntry => Boolean(x));
  } catch {
    return [];
  }
}

interface MapSearchPlacesModalProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onApplySearchToMap?: (q: string) => void;
  memos: CommunityMemo[];
  specimens: Specimen[];
  userCenter: { lat: number; lng: number };
  userStats?: UserStats;
  onSelectHotspot: (hotspot: BioBlitzCenter) => void;
  onLocatePlaceOnMap?: (hotspot: BioBlitzCenter) => void;
  onOpenPlaceDetail: (hotspot: BioBlitzCenter) => void;
  onSelectMemo: (memo: CommunityMemo) => void;
  onSelectSpecimen: (specimen: Specimen) => void;
}

export const MapSearchPlacesModal: React.FC<MapSearchPlacesModalProps> = ({
  isOpen,
  onClose,
  searchQuery,
  onSearchChange,
  onApplySearchToMap,
  memos,
  specimens,
  userCenter,
  userStats,
  onSelectHotspot,
  onLocatePlaceOnMap,
  onOpenPlaceDetail,
  onSelectMemo,
  onSelectSpecimen,
}) => {
  const [recentSearches, setRecentSearches] = useState<RecentSearchEntry[]>(() => {
    try {
      return parseMapRecentSearches(localStorage.getItem(RECENT_SEARCHES_KEY));
    } catch {
      return [];
    }
  });
  const [recentSpecies, setRecentSpecies] = useState<RecentViewedSpeciesItem[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_SPECIES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [globalPlaceHits, setGlobalPlaceHits] = useState<BioBlitzCenter[]>([]);
  const [isSearchingGlobal, setIsSearchingGlobal] = useState(false);
  const [globalSearchError, setGlobalSearchError] = useState(false);
  const [searchRetryNonce, setSearchRetryNonce] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    try {
      setRecentSearches(parseMapRecentSearches(localStorage.getItem(RECENT_SEARCHES_KEY)));
      const rawV = localStorage.getItem(RECENT_SPECIES_KEY);
      if (rawV) setRecentSpecies(JSON.parse(rawV));
    } catch {}
  }, [isOpen]);

  const q = searchQuery.trim().toLowerCase();

  const saveRecentSearch = (
    term: string,
    kind: 'place' | 'species' = 'species',
    category?: Specimen['category']
  ) => {
    const clean = term.trim();
    if (!clean || /^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(clean)) return;
    setRecentSearches((prev) => {
      const next: RecentSearchEntry[] = [
        { term: clean, kind, category, dateLabel: formatSearchMMDD() },
        ...prev.filter((t) => t.term !== clean),
      ].slice(0, 8);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((t) => t.term !== term);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {}
  };

  const allPlaces = useMemo(
    () =>
      buildDynamicExplorePlaces([], memos, specimens).filter((p) => {
        const t = (p.name || '').trim();
        return t.length > 1 && !/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(t);
      }),
    [memos, specimens]
  );

  const searchIntent = useMemo(() => classifySearchIntent(q, allPlaces), [q, allPlaces]);

  // Global Nominatim geocoding search fallback for any city/district worldwide
  useEffect(() => {
    if (!isOpen || q.length < 2) {
      setGlobalPlaceHits([]);
      setIsSearchingGlobal(false);
      setGlobalSearchError(false);
      return;
    }
    let cancelled = false;
    setIsSearchingGlobal(true);
    setGlobalSearchError(false);
    const timer = window.setTimeout(async () => {
      const { hits, error } = await searchGlobalPlacesNominatimWithStatus(
        searchQuery.trim(),
        userStats?.language || 'ko'
      );
      if (!cancelled) {
        setGlobalPlaceHits(hits);
        setGlobalSearchError(error);
        setIsSearchingGlobal(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, q, searchQuery, userStats?.language, searchRetryNonce]);

  const localMatchingPlaces = useMemo(() => {
    if (!q || searchIntent !== 'place') return [];
    const list = allPlaces.filter((h) =>
      matchesRegionOrText(`${h.name} ${h.description} ${h.habitatType} ${h.countryLabel || ''}`, q)
    );
    return list
      .map((place) => {
        const distKm = haversineKm(userCenter.lat, userCenter.lng, place.lat, place.lng);
        return { place, distKm };
      })
      .sort((a, b) => a.distKm - b.distKm);
  }, [q, searchIntent, allPlaces, userCenter]);

  const collectedSpecimens = useMemo(
    () =>
      specimens.filter(
        (s) =>
          s.isCollected &&
          !s.isPending &&
          !s.isDeleted &&
          Boolean(s.locationCoord && Number.isFinite(s.locationCoord.lat) && Number.isFinite(s.locationCoord.lng))
      ),
    [specimens]
  );

  const rawMatchedMemos = useMemo(() => {
    if (!q) return [];
    return memos.filter((m) =>
      matchesRegionOrText(
        `${m.speciesKoreanName} ${m.speciesScientificName} ${getSpeciesTaxonomyCategoryLabel(m.category)} ${m.regionLabel} ${
          m.isProtectedSpecies ? '' : m.placeName
        } ${m.memoText}`,
        q
      )
    );
  }, [memos, q]);

  const rawMatchedSpecimens = useMemo(() => {
    if (!q) return [];
    return collectedSpecimens.filter((s) =>
      matchesRegionOrText(
        `${s.koreanName} ${s.scientificName} ${getSpeciesTaxonomyCategoryLabel(s.category)} ${s.locationCoord?.city || ''} ${
          s.locationCoord?.district || ''
        }`,
        q
      )
    );
  }, [collectedSpecimens, q]);

  // Merge Nominatim global region hits when place intent OR no local creature/place hits found
  const matchingPlaces = useMemo(() => {
    if (!q) return [];
    const showGlobal =
      searchIntent === 'place' ||
      (localMatchingPlaces.length === 0 && rawMatchedSpecimens.length === 0 && rawMatchedMemos.length === 0);
    if (!showGlobal) return localMatchingPlaces;

    const merged = [...localMatchingPlaces];
    globalPlaceHits.forEach((hit) => {
      const alreadyClose = merged.some(
        (m) =>
          m.place.name.toLowerCase() === hit.name.toLowerCase() ||
          haversineKm(m.place.lat, m.place.lng, hit.lat, hit.lng) <= 2.0
      );
      if (!alreadyClose) {
        const distKm = haversineKm(userCenter.lat, userCenter.lng, hit.lat, hit.lng);
        merged.push({ place: hit, distKm });
      }
    });
    return merged;
  }, [q, searchIntent, localMatchingPlaces, rawMatchedSpecimens.length, rawMatchedMemos.length, globalPlaceHits, userCenter]);

  // 1-char autocomplete suggestions (I-04g)
  const shortSuggestions = useMemo(() => {
    if (q.length !== 1) return [];
    const items: Array<{
      key: string;
      kind: 'place' | 'species';
      label: string;
      term: string;
      category?: Specimen['category'];
      place?: BioBlitzCenter;
    }> = [];
    const seen = new Set<string>();

    allPlaces.forEach((place) => {
      const fullLabel = place.countryLabel ? `${place.name} · ${place.countryLabel}` : place.name;
      if (place.name.toLowerCase().includes(q) && !seen.has(place.name)) {
        seen.add(place.name);
        items.push({
          key: `sug-p-${place.id}`,
          kind: 'place',
          label: fullLabel,
          term: place.name,
          place,
        });
      }
    });

    collectedSpecimens.forEach((sp) => {
      if (sp.koreanName.toLowerCase().includes(q) && !seen.has(sp.koreanName)) {
        seen.add(sp.koreanName);
        items.push({
          key: `sug-s-${sp.id}`,
          kind: 'species',
          label: sp.koreanName,
          term: sp.koreanName,
          category: sp.category,
        });
      }
    });

    memos.forEach((m) => {
      if (m.speciesKoreanName.toLowerCase().includes(q) && !seen.has(m.speciesKoreanName)) {
        seen.add(m.speciesKoreanName);
        items.push({
          key: `sug-m-${m.id}`,
          kind: 'species',
          label: m.speciesKoreanName,
          term: m.speciesKoreanName,
          category: m.category,
        });
      }
    });

    return items.slice(0, 8);
  }, [q, allPlaces, collectedSpecimens, memos]);

  if (!isOpen) return null;

  const totalResultsCount = matchingPlaces.length + rawMatchedSpecimens.length + rawMatchedMemos.length;

  const handleApplyTermToMap = (
    term: string,
    kind: 'place' | 'species' = searchIntent,
    category?: Specimen['category']
  ) => {
    const clean = term.trim();
    if (!clean) return;
    saveRecentSearch(clean, kind, category);
    onSearchChange(clean);
    if (rawMatchedSpecimens.length === 0 && rawMatchedMemos.length === 0 && matchingPlaces.length > 0 && localMatchingPlaces.length === 0) {
      handleJumpToPlace(matchingPlaces[0].place);
      return;
    }
    onApplySearchToMap?.(clean);
    onClose();
  };

  const handleOpenMemoResult = (memo: CommunityMemo) => {
    if (searchQuery.trim()) saveRecentSearch(searchQuery.trim(), 'species', memo.category);
    const viewed: Omit<RecentViewedSpeciesItem, 'viewedAt'> = {
      id: memo.id,
      kind: 'memo',
      name: memo.speciesKoreanName,
      scientificName: memo.speciesScientificName,
      subtitle: `${getSpeciesTaxonomyCategoryLabel(memo.category)} · ${memo.regionLabel}`,
      photoUrl: memo.photoUrl,
    };
    recordRecentViewedSpecies(viewed);
    onSelectMemo(memo);
    onClose();
  };

  const handleOpenSpecimenResult = (sp: Specimen) => {
    if (searchQuery.trim()) saveRecentSearch(searchQuery.trim(), 'species', sp.category);
    const thumb = sp.originalImage || sp.stickerImage || sp.observations?.[0]?.photoUrl || '';
    const safeRegion = getProtectedRegionLabel(
      isSpecimenProtected(sp) ? undefined : sp.locationCoord?.name,
      sp.locationCoord?.city,
      sp.locationCoord?.district,
      userStats?.language || 'ko'
    );
    recordRecentViewedSpecies({
      id: sp.id,
      kind: 'specimen',
      name: sp.koreanName,
      scientificName: sp.scientificName,
      subtitle: `${getSpeciesTaxonomyCategoryLabel(sp.category)} · ${safeRegion}`,
      photoUrl: thumb,
    });
    onSelectSpecimen(sp);
    onClose();
  };

  const handleOpenRecentViewed = (item: RecentViewedSpeciesItem) => {
    if (item.kind === 'memo') {
      const matchedMemo = memos.find((m) => m.id === item.id);
      if (matchedMemo) {
        handleOpenMemoResult(matchedMemo);
        return;
      }
    } else {
      const matchedSpecimen = specimens.find((s) => s.id === item.id);
      if (matchedSpecimen) {
        handleOpenSpecimenResult(matchedSpecimen);
        return;
      }
    }
    handleApplyTermToMap(item.name, 'species');
  };

  const handleJumpToPlace = (place: BioBlitzCenter) => {
    saveRecentSearch(place.name, 'place');
    if (onLocatePlaceOnMap) {
      onLocatePlaceOnMap(place);
    } else {
      onSelectHotspot(place);
      onOpenPlaceDetail(place);
    }
    onClose();
  };

  const handleViewResultsOnMap = () => {
    if (searchQuery.trim()) {
      saveRecentSearch(searchQuery.trim(), matchingPlaces.length > 0 && rawMatchedMemos.length === 0 ? 'place' : 'species');
    }
    if (matchingPlaces.length > 0 && rawMatchedMemos.length === 0 && rawMatchedSpecimens.length === 0) {
      handleJumpToPlace(matchingPlaces[0].place);
      return;
    }
    onApplySearchToMap?.(searchQuery.trim());
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-white sm:bg-black/45 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="w-full h-full sm:h-auto sm:max-h-[86vh] sm:max-w-lg bg-white sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col relative"
        >
          {/* Search Top Bar (I-04 style) */}
          <div className="px-4 pt-3 pb-3 bg-white shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center text-[#202320] shrink-0 cursor-pointer hover:bg-[#f4f5f4]"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (searchQuery.trim()) {
                    handleApplyTermToMap(searchQuery);
                  }
                }}
                className="flex-1 relative flex items-center"
              >
                <Search className="w-4 h-4 text-[#8c948a] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="지역이나 생물 이름으로 찾아보기"
                  className="w-full h-11 pl-10 pr-10 rounded-full bg-[#f4f5f4] text-[14px] text-[#202320] placeholder:text-[#8c948a] focus:outline-none focus:ring-2 focus:ring-black/10"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="absolute right-2.5 w-6 h-6 rounded-full bg-[#202320] text-white flex items-center justify-center hover:bg-black cursor-pointer"
                    aria-label="검색어 지우기"
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                )}
              </form>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col relative">
            {!q ? (
              recentSearches.length === 0 && recentSpecies.length === 0 ? (
                /* I-04p Completely Empty Initial State */
                <div className="px-4 pt-6 pb-8 space-y-6">
                  <div className="text-center space-y-1.5">
                    <p className="text-[16px] font-bold text-[#202320]">아직 찾아본 기록이 없어요</p>
                    <p className="text-[13px] text-[#8c948a] leading-relaxed">
                      지역이나 생물 이름으로 찾아보면
                      <br />
                      여기에 기록이 남아요
                    </p>
                  </div>
                  <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-[#fbfcfb] border border-[#f2f3f1] px-4 py-3.5 flex items-center gap-3.5"
                      >
                        <div className="w-12 h-12 rounded-full bg-[#f2f3f1] shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 w-40 rounded-full bg-[#f2f3f1]" />
                          <div className="h-2.5 w-24 rounded-full bg-[#f5f6f4]" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="pb-6">
                  {/* 1. 최근 검색어 (I-04 · hidden when empty per I-04b) */}
                  {recentSearches.length > 0 && (
                    <>
                      <div className="px-4 pt-1 pb-3 space-y-1">
                        <div className="flex items-center justify-between pb-1.5">
                          <h4 className="text-[14px] font-bold text-[#202320]">최근 검색어</h4>
                          <button
                            type="button"
                            onClick={clearAllRecentSearches}
                            className="text-[12.5px] font-medium text-[#8c948a] hover:text-[#202320] cursor-pointer"
                          >
                            전체 삭제
                          </button>
                        </div>

                        <div className="space-y-0.5">
                          {recentSearches.map((entry) => (
                            <div
                              key={entry.term}
                              className="flex items-center justify-between gap-2 py-1.5"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyTermToMap(entry.term, entry.kind, entry.category)
                                }
                                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group"
                              >
                                <div className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center shrink-0 text-[15px]">
                                  {entry.kind === 'place' ? (
                                    <MapPin className="w-4 h-4 text-[#626961]" />
                                  ) : (
                                    <span>{getSearchCategoryEmoji(entry.category)}</span>
                                  )}
                                </div>
                                <span className="text-[14px] text-[#202320] group-hover:text-black truncate">
                                  {entry.term}
                                </span>
                              </button>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[12px] text-[#9ea59c] tabular-nums">
                                  {entry.dateLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => removeRecentSearch(entry.term)}
                                  aria-label={`${entry.term} 삭제`}
                                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#8c948a] hover:text-[#202320] hover:bg-[#f4f5f4] cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                      {recentSpecies.length > 0 && (
                        <div className="border-b border-[#efefef] my-2" />
                      )}
                    </>
                  )}

                  {/* 2. 최근에 본 생물 (I-04 / I-04b vertical list) */}
                  {recentSpecies.length > 0 && (
                    <div className="px-4 pt-2 space-y-2.5">
                      <h4 className="text-[14px] font-bold text-[#202320]">최근에 본 생물</h4>
                      <div className="space-y-3">
                        {recentSpecies.map((item) => (
                          <button
                            key={`${item.kind}-${item.id}`}
                            type="button"
                            onClick={() => handleOpenRecentViewed(item)}
                            className="w-full flex items-center gap-3.5 text-left cursor-pointer group"
                          >
                            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#f4f5f4] flex items-center justify-center shrink-0">
                              {item.photoUrl ? (
                                <img
                                  src={item.photoUrl}
                                  alt={item.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                />
                              ) : (
                                <Camera className="w-5 h-5 text-[#8c948a]" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-bold text-[#202320] truncate">
                                {item.name}
                              </p>
                              <p className="text-[12.5px] text-[#8c948a] truncate mt-0.5 tabular-nums">
                                {item.subtitle}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : q.length === 1 ? (
              /* I-04g Short Query Instant Autocomplete Suggestions */
              shortSuggestions.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center space-y-2">
                  <Search className="w-9 h-9 text-[#8c948a] stroke-[1.75]" />
                  <p className="text-[14px] text-[#626961]">
                    지역이나 생물 이름을 조금 더 입력해 주세요.
                  </p>
                </div>
              ) : (
                <div className="px-4 py-1 space-y-1">
                  {shortSuggestions.map((sug) => (
                    <button
                      key={sug.key}
                      type="button"
                      onClick={() => {
                        if (sug.place) {
                          handleJumpToPlace(sug.place);
                        } else {
                          saveRecentSearch(sug.term, 'species', sug.category);
                          onSearchChange(sug.term);
                        }
                      }}
                      className="w-full py-2 flex items-center gap-3 text-left cursor-pointer hover:bg-[#fafbfa] rounded-xl px-1 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center shrink-0 text-[15px]">
                        {sug.kind === 'place' ? (
                          <MapPin className="w-4 h-4 text-[#626961]" />
                        ) : (
                          <span>{getSearchCategoryEmoji(sug.category)}</span>
                        )}
                      </div>
                      <span className="text-[14.5px] text-[#202320] truncate">{sug.label}</span>
                    </button>
                  ))}
                </div>
              )
            ) : isSearchingGlobal && totalResultsCount === 0 ? (
              /* I-04h Skeleton Loading Rows */
              <div className="px-4 py-2 space-y-4">
                {Array.from({ length: 7 }).map((_, idx) => (
                  <div key={idx} className="flex items-center gap-3.5 animate-pulse">
                    <div className="w-11 h-11 rounded-full bg-[#e9ebe8] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-3/4 rounded-full bg-[#e9ebe8]" />
                      <div className="h-3 w-1/2 rounded-full bg-[#eef0ed]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : globalSearchError && totalResultsCount === 0 ? (
              /* I-04o Offline / Search Error State */
              <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center space-y-3">
                <WifiOff className="w-10 h-10 text-[#6e756d] stroke-[1.75]" />
                <div className="space-y-1">
                  <p className="text-[16px] font-bold text-[#202320]">검색하지 못했어요</p>
                  <p className="text-[13px] text-[#8c948a]">연결을 확인하고 다시 시도해 주세요</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchRetryNonce((n) => n + 1)}
                  className="mt-2 h-10 px-5 rounded-xl bg-white border border-[#e0e3df] text-[13px] font-semibold text-[#202320] hover:bg-[#f4f5f4] cursor-pointer"
                >
                  다시 시도
                </button>
              </div>
            ) : totalResultsCount === 0 ? (
              /* I-04n Empty Results State */
              <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center space-y-3">
                <Search className="w-10 h-10 text-[#6e756d] stroke-[1.75]" />
                <div className="space-y-1">
                  <p className="text-[16px] font-bold text-[#202320]">
                    ‘{searchQuery.trim()}’ 결과가 없어요
                  </p>
                  <p className="text-[13px] text-[#8c948a] leading-relaxed">
                    이름을 다시 확인하거나
                    <br />
                    다른 지역이나 생물로 찾아보세요
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="mt-2 h-10 px-4 rounded-xl bg-white border border-[#e0e3df] text-[13px] font-semibold text-[#202320] hover:bg-[#f4f5f4] cursor-pointer"
                >
                  검색어 지우기
                </button>
              </div>
            ) : (
              /* I-04c & I-04d Results */
              <div className="px-4 py-1 space-y-5 pb-24">
                {matchingPlaces.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[13px] font-semibold text-[#8c948a]">지역</h4>
                    <div className="divide-y divide-[#f2f3f1]">
                      {matchingPlaces.slice(0, 6).map(({ place }) => (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() => handleJumpToPlace(place)}
                          className="w-full py-2.5 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#fafbfa] transition-colors"
                        >
                          <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] flex items-center justify-center shrink-0">
                            <MapPin className="w-5 h-5 text-[#202320]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[15px] font-bold text-[#202320] block truncate">
                              {place.name}
                            </span>
                            <span className="text-[12.5px] text-[#8c948a] block truncate mt-0.5">
                              {place.habitatType}
                              {place.countryLabel ? ` · ${place.countryLabel}` : ''}
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#b8beb6] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {rawMatchedSpecimens.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[13px] font-semibold text-[#8c948a]">생물 위치</h4>
                    <div className="divide-y divide-[#f2f3f1]">
                      {rawMatchedSpecimens.map((sp) => {
                        const thumb = sp.originalImage || sp.stickerImage || sp.observations?.[0]?.photoUrl;
                        const safeRegion = getProtectedRegionLabel(
                          isSpecimenProtected(sp) ? undefined : sp.locationCoord?.name,
                          sp.locationCoord?.city,
                          sp.locationCoord?.district,
                          userStats?.language || 'ko'
                        );
                        return (
                          <button
                            key={`s-${sp.id}`}
                            type="button"
                            onClick={() => handleOpenSpecimenResult(sp)}
                            className="w-full py-2.5 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#fafbfa] transition-colors"
                          >
                            <div className="w-14 h-14 rounded-2xl bg-[#f4f5f4] overflow-hidden shrink-0 flex items-center justify-center">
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
                            <div className="min-w-0 flex-1">
                              <span className="text-[15px] font-bold text-[#202320] block truncate">
                                {sp.koreanName}
                              </span>
                              <div className="text-[12.5px] text-[#8c948a] truncate mt-0.5 flex items-center gap-1">
                                <span>{getSearchCategoryEmoji(sp.category)}</span>
                                <span className="truncate">
                                  {getSpeciesTaxonomyCategoryLabel(sp.category)} · {safeRegion}
                                </span>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#b8beb6] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {rawMatchedMemos.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[13px] font-semibold text-[#8c948a] tabular-nums">
                      탐험맵 기록에서 ‘{searchQuery.trim()}’ {rawMatchedMemos.length}건
                    </h4>
                    <div className="divide-y divide-[#f2f3f1]">
                      {rawMatchedMemos.map((memo) => (
                        <button
                          key={`m-${memo.id}`}
                          type="button"
                          onClick={() => handleOpenMemoResult(memo)}
                          className="w-full py-2.5 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#fafbfa] transition-colors"
                        >
                          <div className="w-14 h-14 rounded-2xl bg-[#f4f5f4] overflow-hidden shrink-0 flex items-center justify-center">
                            {memo.photoUrl ? (
                              <img
                                src={memo.photoUrl}
                                alt={memo.speciesKoreanName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Camera className="w-4 h-4 text-[#8c948a]" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="text-[15px] font-bold text-[#202320] block truncate">
                              {memo.speciesKoreanName}
                            </span>
                            <div className="text-[12.5px] text-[#8c948a] truncate mt-0.5 flex items-center gap-1">
                              <span>{getSearchCategoryEmoji(memo.category)}</span>
                              <span className="truncate">
                                {getSpeciesTaxonomyCategoryLabel(memo.category)} · {memo.regionLabel} · {memo.authorName} · {memo.createdAt}
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#b8beb6] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Floating "지도에서 보기" Pill CTA (I-04d) */}
            {q.length >= 2 && totalResultsCount > 0 && (
              <div className="sticky bottom-5 flex justify-center pointer-events-none px-4 pb-1">
                <button
                  type="button"
                  onClick={handleViewResultsOnMap}
                  className="pointer-events-auto h-11 px-5 rounded-full bg-[#181a18] hover:bg-black text-white text-[13.5px] font-bold shadow-lg flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
                >
                  <MapIcon className="w-4 h-4" />
                  <span>지도에서 보기</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   62 / Ⓘ-3 메모 상세 · 댓글 · 신고/차단 모달
   ============================================================================ */
interface MemoDetailModalProps {
  memo: CommunityMemo | null;
  allMemos?: CommunityMemo[];
  onClose: () => void;
  userAccount?: UserAccount;
  onOpenLoginModal?: () => void;
  isBookmarked: boolean;
  bookmarkedPlaceIds?: string[];
  hideProtectedLocations: boolean;
  onToggleLike: (memoId: string) => void;
  onToggleBookmark: (memoId: string) => void;
  onToggleBookmarkPlace?: (placeId: string) => void;
  onOpenPlaceDetail?: (place: BioBlitzCenter) => void;
  onAddComment: (memoId: string, content: string) => void;
  onOpenAuthorProfile: (authorId: string) => void;
  onReportMemo: (memoId: string, reason: MemoReportReason) => void;
  onBlockUser: (authorId: string, authorName: string) => void;
  onEditOwnMemo?: (memo: CommunityMemo) => void;
  onDeleteOwnMemo?: (memoId: string) => void;
  hasOwnCollectedSpecimen?: boolean;
  onOpenSpecimenBySpecies?: (speciesName: string, specimenId?: string) => void;
  onRequireStage2Community?: () => void;
  onShowToast?: (msg: string) => void;
}

export const MemoDetailModal: React.FC<MemoDetailModalProps> = ({
  memo,
  allMemos = [],
  onClose,
  userAccount,
  onOpenLoginModal,
  isBookmarked,
  bookmarkedPlaceIds = [],
  hideProtectedLocations,
  onToggleLike,
  onToggleBookmark,
  onToggleBookmarkPlace,
  onOpenPlaceDetail,
  onAddComment,
  onOpenAuthorProfile,
  onReportMemo,
  onBlockUser,
  onEditOwnMemo,
  onDeleteOwnMemo,
  hasOwnCollectedSpecimen = false,
  onOpenSpecimenBySpecies,
  onRequireStage2Community,
  onShowToast,
}) => {
  const [commentText, setCommentText] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReportPanelOpen, setIsReportPanelOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<MemoReportReason>('스팸 · 광고');
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);
  const [isExportingShareCard, setIsExportingShareCard] = useState(false);
  const [sharePhotoIndex, setSharePhotoIndex] = useState(0);
  const [includePhotoLogoAndName, setIncludePhotoLogoAndName] = useState(true);
  const [isCreatingShareLink, setIsCreatingShareLink] = useState(false);

  const memoPhotos = useMemo(() => {
    if (!memo) return [];
    const list: string[] = [];
    if (Array.isArray(memo.photoUrls)) {
      for (const u of memo.photoUrls) {
        if (u && !list.includes(u)) list.push(u);
        if (list.length >= 5) break;
      }
    }
    if (memo.photoUrl && !list.includes(memo.photoUrl) && list.length < 5) {
      list.unshift(memo.photoUrl);
    }
    return list.slice(0, 5);
  }, [memo]);

  useEffect(() => {
    setIsShareSheetOpen(false);
    setSharePhotoIndex(0);
    setIncludePhotoLogoAndName(true);
  }, [memo?.id]);

  if (!memo) return null;

  const { under14, communityActive, showShare } = getAppFeatureFlags(userAccount);
  const isOwnMemo = memo.authorId === 'me';
  const isLoggedIn = !!userAccount?.isLoggedIn;
  const safeShareAreaLabel = memo.isProtectedSpecies
    ? memo.regionLabel
    : memo.regionLabel || `${memo.placeName.split(' ').slice(0, 2).join(' ')} 일대`;

  const visibilityText =
    memo.visibility === 'private'
      ? '나만 보기'
      : memo.visibility === 'unlisted'
      ? '링크 있는 사람만'
      : '전체 공개';

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (under14) return;
    if (!communityActive) {
      onRequireStage2Community?.();
      return;
    }
    if (!isLoggedIn) {
      onOpenLoginModal?.();
      return;
    }
    const trimmed = commentText.trim();
    if (!trimmed) return;
    onAddComment(memo.id, trimmed);
    setCommentText('');
  };

  const activeSharePhotoUrl = memoPhotos[sharePhotoIndex] || memoPhotos[0] || memo.photoUrl || '';

  const handleShareMemoLink = async () => {
    if (under14 || !showShare) {
      onShowToast?.('만 14세 미만 회원은 기기에 사진 저장만 이용할 수 있어요.');
      return;
    }
    setIsCreatingShareLink(true);
    let shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://moalog.app';
    try {
      const res = await fetch('/api/memos/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          speciesKoreanName: memo.speciesKoreanName,
          speciesScientificName: memo.speciesScientificName,
          category: memo.category,
          memoText: memo.memoText,
          photoUrls: memoPhotos.slice(0, 5),
          regionLabel: safeShareAreaLabel,
          isProtectedSpecies: memo.isProtectedSpecies,
          authorName: memo.authorName,
          authorTitle: memo.authorTitle,
          authorEmoji: memo.authorEmoji,
          createdAt: memo.createdAt,
          isUnder14: under14,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json.data?.path && typeof window !== 'undefined') {
          shareUrl = `${window.location.origin}${json.data.path}`;
        }
      }
    } catch {
      // Fallback to origin if network share creation fails
    } finally {
      setIsCreatingShareLink(false);
    }

    const title = `Moalog · ${memo.speciesKoreanName}`;
    const body = `[모아로그 탐험 메모] ${safeShareAreaLabel}에서 만난 ${memo.speciesKoreanName}\n"${memo.memoText}"\n\n${shareUrl}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: body, url: shareUrl });
        return;
      } catch {
        // User cancelled or share unsupported, fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(body);
      onShowToast?.('익명 공유 링크와 문구를 복사했어요.');
    } catch {
      onShowToast?.('공유할 준비가 완료되었어요.');
    }
  };

  const handleDownloadSharePhoto = async () => {
    setIsExportingShareCard(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#f4f5f4';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (activeSharePhotoUrl) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            const x = (canvas.width - w) / 2;
            const y = (canvas.height - h) / 2;
            ctx.drawImage(img, x, y, w, h);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = activeSharePhotoUrl;
        });
      }

      if (includePhotoLogoAndName) {
        const grad = ctx.createLinearGradient(0, canvas.height - 260, 0, canvas.height);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.45, 'rgba(0,0,0,0.45)');
        grad.addColorStop(1, 'rgba(0,0,0,0.82)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, canvas.height - 260, canvas.width, 260);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 44px sans-serif';
        ctx.fillText(memo.speciesKoreanName, 48, canvas.height - 102);

        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = 'italic 26px sans-serif';
        ctx.fillText(memo.speciesScientificName || '', 48, canvas.height - 56);

        ctx.fillStyle = '#c4eb43';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('Moalog', canvas.width - 48, canvas.height - 56);
        ctx.textAlign = 'left';
      }

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `moalog-${memo.speciesKoreanName}-photo.png`;
      a.click();
      onShowToast?.('이미지를 기기에 저장했어요.');
    } catch {
      onShowToast?.('사진을 저장하는 중 문제가 발생했어요.');
    } finally {
      setIsExportingShareCard(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-white sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-white sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col relative"
        >
          {/* 15 / 62 Header */}
          <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-2 shrink-0 bg-white relative">
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white border border-[#efefef] shadow-2xs hover:bg-[#f4f5f4] flex items-center justify-center text-[#202320] cursor-pointer shrink-0"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <h3 className="text-[16px] font-bold text-[#202320]">기록</h3>

            <div className="flex items-center gap-1.5 relative">
              {showShare && (
                <button
                  type="button"
                  onClick={() => setIsShareSheetOpen(true)}
                  className="w-11 h-11 rounded-full bg-white border border-[#efefef] shadow-2xs hover:bg-[#f4f5f4] flex items-center justify-center text-[#202320] cursor-pointer"
                  aria-label="탐험 메모 공유"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="w-11 h-11 rounded-full bg-white border border-[#efefef] shadow-2xs hover:bg-[#f4f5f4] flex items-center justify-center text-[#202320] cursor-pointer"
                aria-label="더보기"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {isMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setIsMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-20 w-44 bg-white rounded-2xl border border-[#e6e9e5] shadow-xl py-1.5 text-xs">
                    {showShare && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsMenuOpen(false);
                          setIsShareSheetOpen(true);
                        }}
                        className="w-full px-3.5 py-2.5 text-left font-semibold text-[#202320] hover:bg-[#f4f5f4] flex items-center gap-2 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-[#202320]" />
                        <span>공유하기</span>
                      </button>
                    )}
                    {!isOwnMemo ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsMenuOpen(false);
                            setIsReportPanelOpen(true);
                          }}
                          className="w-full px-3.5 py-2.5 text-left font-semibold text-[#202320] hover:bg-[#f4f5f4] flex items-center gap-2 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5 text-[#ff5100]" />
                          <span>메모 신고하기</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsMenuOpen(false);
                            onBlockUser(memo.authorId, memo.authorName);
                            onClose();
                          }}
                          className="w-full px-3.5 py-2.5 text-left font-semibold text-[#ff5100] hover:bg-[#fff1eb] flex items-center gap-2 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>작성자 차단</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {onEditOwnMemo && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsMenuOpen(false);
                              onEditOwnMemo(memo);
                            }}
                            className="w-full px-3.5 py-2.5 text-left font-semibold text-[#202320] hover:bg-[#f4f5f4] flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#202320]" />
                            <span>내 메모 수정</span>
                          </button>
                        )}
                        {onDeleteOwnMemo && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsMenuOpen(false);
                              onDeleteOwnMemo(memo.id);
                              onClose();
                            }}
                            className="w-full px-3.5 py-2.5 text-left font-semibold text-[#ff5100] hover:bg-[#fff1eb] flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>내 메모 삭제</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="overflow-y-auto flex-1 scrollbar-none">
            {/* Report Drawer */}
            {isReportPanelOpen && !isOwnMemo && (
              <div className="m-4 p-4 rounded-2xl bg-[#fff4ef] border border-[#ff5100]/25 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#202320] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#ff5100]" />
                    안전 신고 및 사용자 차단
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsReportPanelOpen(false)}
                    className="text-xs text-[#626961] hover:underline cursor-pointer"
                  >
                    닫기
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {REPORT_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setSelectedReason(reason)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border text-left cursor-pointer ${
                        selectedReason === reason
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-[#202320] border-[#e6e9e5]'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onReportMemo(memo.id, selectedReason);
                      setIsReportPanelOpen(false);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#ff5100] text-white text-xs font-bold cursor-pointer"
                  >
                    이 메모 신고하기
                  </button>
                </div>
              </div>
            )}

            {/* 1:1 Square Photo */}
            <div className="relative bg-[#f4f5f4] aspect-square w-full overflow-hidden">
              {memo.photoUrl ? (
                <img
                  src={memo.photoUrl}
                  alt={memo.speciesKoreanName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Camera className="w-10 h-10 text-[#8c948a]" />
                </div>
              )}
              <div className="absolute bottom-3 left-3">
                <span className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-xs text-white text-[11px] font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#c4eb43]" />
                  {memo.isProtectedSpecies
                    ? '보호종 위치 보호 · 반경 2km 일대 표시'
                    : '안전 반경 표시 · EXIF 제거됨'}
                </span>
              </div>
            </div>

            <div className="p-4 space-y-5">
              {/* Species Title + Clean Typographic Kicker + Direct Encyclopedia CTA */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap text-[11.5px] leading-none">
                  <span className="font-bold text-[#202320]">
                    {getSpeciesTaxonomyCategoryLabel(memo.category)}
                  </span>
                  {isOwnMemo && (
                    <>
                      <span className="text-[#c8cdc6]" aria-hidden="true">·</span>
                      <span className="font-bold text-[#527012]">내 글</span>
                    </>
                  )}
                  {memo.visibility === 'private' && (
                    <>
                      <span className="text-[#c8cdc6]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[#626961]">🔒 나만 보기</span>
                    </>
                  )}
                  {memo.visibility === 'unlisted' && (
                    <>
                      <span className="text-[#c8cdc6]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[#626961]">🔗 링크 있는 사람만</span>
                    </>
                  )}
                  {memo.isProtectedSpecies && (
                    <>
                      <span className="text-[#c8cdc6]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[#527012]">🛡️ 보호종</span>
                    </>
                  )}
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <h4 className="text-[21px] font-extrabold text-[#202320] leading-snug break-keep min-w-0 flex-1">
                        {memo.speciesKoreanName}
                      </h4>
                      <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#52b8ff] to-[#2563eb] text-white text-[11px] font-black flex items-center justify-center shadow-2xs shrink-0 mt-0.5">
                        S
                      </span>
                    </div>
                    <p className="text-xs text-[#8c948a] mt-1 italic">{memo.speciesScientificName}</p>
                  </div>

                  {onOpenSpecimenBySpecies && hasOwnCollectedSpecimen && (
                    <button
                      type="button"
                      onClick={() => onOpenSpecimenBySpecies(memo.speciesKoreanName, memo.specimenId)}
                      className="h-9 px-3 rounded-xl bg-[#202320] hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#c4eb43]" />
                      <span>내 도감</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Author Card (62) */}
              <button
                type="button"
                onClick={() => onOpenAuthorProfile(memo.authorId)}
                className="w-full p-3.5 rounded-[20px] bg-[#fbfbfb] border border-[#e6e9e5] flex items-center justify-between text-left hover:bg-[#f4f5f4]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#e6e9e5] flex items-center justify-center text-lg shrink-0">
                    {memo.authorEmoji}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[14px] font-bold text-[#202320] block truncate">
                      {memo.authorName}
                    </span>
                    <span className="text-xs text-[#8c948a] block truncate">
                      공개 범위 {visibilityText} · {memo.createdAt}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
              </button>

              {/* Memo Body */}
              <p className="text-[15px] leading-relaxed text-[#202320] whitespace-pre-line">
                {memo.memoText}
              </p>

              {/* Approximate Location / Place Card with direct Place Favorite */}
              {(() => {
                const isProtectedHidden = memo.isProtectedSpecies;
                const resolvedPlace = resolveMemoPlace(memo, allMemos);
                const isPlaceBookmarked = bookmarkedPlaceIds.includes(resolvedPlace.id);
                return (
                  <div className="bg-[#fbfbfb] rounded-[20px] border border-[#e6e9e5] p-3 flex items-center gap-3">
                    <button
                      type="button"
                      disabled={isProtectedHidden || !onOpenPlaceDetail}
                      onClick={() => {
                        if (!isProtectedHidden && onOpenPlaceDetail) {
                          onClose();
                          onOpenPlaceDetail(resolvedPlace);
                        }
                      }}
                      className={`flex items-center gap-3 min-w-0 flex-1 text-left ${
                        !isProtectedHidden && onOpenPlaceDetail ? 'cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#eef5df] via-[#e2edcf] to-[#d6e6bc] border border-[#dce8c7] flex items-center justify-center shrink-0">
                        <div className="w-9 h-9 rounded-full bg-[#3b82f6]/20 border border-[#3b82f6] flex items-center justify-center">
                          <div className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <h5 className="text-[14px] font-bold text-[#202320] truncate">
                            {isProtectedHidden ? `🛡️ ${memo.regionLabel}` : memo.placeName}
                          </h5>
                          {!isProtectedHidden && onOpenPlaceDetail && (
                            <ChevronRight className="w-3.5 h-3.5 text-[#8c948a] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#8c948a] mt-0.5 truncate">
                          {isProtectedHidden
                            ? '보호종 서식지 보호 · 반경 약 2km 일대만 표시돼요'
                            : `${memo.regionLabel} · 지도에서 보기`}
                        </p>
                      </div>
                    </button>
                    {!isProtectedHidden && onToggleBookmarkPlace && (
                      <button
                        type="button"
                        onClick={() => onToggleBookmarkPlace(resolvedPlace.id)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                          isPlaceBookmarked
                            ? 'bg-[#f4fbdd] border-[#c4eb43] text-[#6d8911]'
                            : 'bg-white border-[#e6e9e5] text-[#202320] hover:bg-[#f4f5f4]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isPlaceBookmarked ? 'fill-current' : ''}`} />
                        <span>{isPlaceBookmarked ? '찜됨' : '장소 찜'}</span>
                      </button>
                    )}
                  </div>
                );
              })()}

              {/* Comments Thread */}
              <div className="space-y-3 pt-2 border-t border-[#f4f5f4]">
                <h5 className="text-xs font-bold text-[#8c948a]">탐험가 댓글 {memo.comments.length}</h5>
                {memo.comments.length === 0 ? (
                  <p className="text-xs text-[#8c948a] py-1">
                    {!under14
                      ? communityActive
                        ? '첫 번째 관찰 응원 댓글을 남겨보세요.'
                        : '탐험가 댓글 기능이 곧 열려요.'
                      : '아직 등록된 댓글이 없습니다.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {memo.comments.map((cmt) => (
                      <div
                        key={cmt.id}
                        className="p-3 rounded-2xl bg-[#fbfbfb] border border-[#e6e9e5] flex items-start gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenAuthorProfile(cmt.authorId)}
                          className="w-7 h-7 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-sm shrink-0 cursor-pointer"
                        >
                          {cmt.authorEmoji}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenAuthorProfile(cmt.authorId)}
                              className="text-xs font-bold text-[#202320] hover:underline cursor-pointer"
                            >
                              {cmt.authorName}
                            </button>
                            <span className="text-[10px] text-[#8c948a]">{cmt.createdAt}</span>
                          </div>
                          <p className="text-xs text-[#555c54] mt-0.5 leading-relaxed">{cmt.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sticky Footer: Comment Composer + Bottom Reaction Bar (62) */}
          <div className="border-t border-[#e6e9e5] bg-white shrink-0">
            {!under14 && (
              communityActive ? (
                <form onSubmit={handleSubmitComment} className="px-4 pt-2.5 pb-1.5">
                  {isLoggedIn ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="관찰 응원 댓글 남기기 (개인정보 입력 금지)"
                        maxLength={180}
                        className="flex-1 h-11 px-4 rounded-full bg-[#f4f5f4] text-xs text-[#202320] placeholder:text-[#8c948a] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!commentText.trim()}
                        aria-label="댓글 등록"
                        className="w-11 h-11 rounded-full bg-black disabled:bg-[#d2d7d1] text-white flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 py-0.5">
                      <span className="text-xs text-[#8c948a]">로그인하면 댓글을 쓸 수 있어요.</span>
                      <button
                        type="button"
                        onClick={onOpenLoginModal}
                        className="px-3.5 py-2 rounded-full bg-black text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <LogIn className="w-3 h-3" />
                        <span>로그인</span>
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <div className="px-4 pt-2.5 pb-1">
                  <button
                    type="button"
                    onClick={() => onRequireStage2Community?.()}
                    className="w-full h-11 px-3.5 rounded-full bg-[#f4f5f4] hover:bg-[#eaede9] text-xs text-[#626961] flex items-center justify-between cursor-pointer"
                  >
                    <span>탐험가 댓글을 남기며 소통해보세요</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]">
                      곧 열려요
                    </span>
                  </button>
                </div>
              )
            )}

            <div className="px-4 py-2 pb-4 sm:pb-2.5 flex items-center gap-5 text-xs font-semibold text-[#626961]">
              {!under14 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!communityActive) {
                      onRequireStage2Community?.();
                      return;
                    }
                    if (!isLoggedIn) {
                      onOpenLoginModal?.();
                      return;
                    }
                    onToggleLike(memo.id);
                  }}
                  className={`min-h-[44px] flex items-center gap-1.5 cursor-pointer tabular-nums ${
                    memo.likedByMe ? 'text-[#ff5100] font-bold' : 'text-[#626961] hover:text-[#202320]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${memo.likedByMe ? 'fill-[#ff5100] text-[#ff5100]' : ''}`} />
                  <span>{memo.likesCount}</span>
                </button>
              )}

              <span className="min-h-[44px] flex items-center gap-1.5 tabular-nums">
                <MessageCircle className="w-4 h-4" />
                <span>{memo.comments.length}</span>
              </span>

              <button
                type="button"
                onClick={() => onToggleBookmark(memo.id)}
                className={`min-h-[44px] flex items-center gap-1.5 cursor-pointer ${
                  isBookmarked ? 'text-[#6d8911] font-bold' : 'text-[#626961] hover:text-[#202320]'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                <span>{isBookmarked ? '메모 저장됨' : '메모 저장'}</span>
              </button>

              {showShare && (
                <button
                  type="button"
                  onClick={() => setIsShareSheetOpen(true)}
                  className="ml-auto min-h-[44px] flex items-center gap-1.5 text-[#202320] hover:text-[#6d8911] cursor-pointer font-bold"
                >
                  <Share2 className="w-4 h-4" />
                  <span>메모 공유</span>
                </button>
              )}
            </div>
          </div>

          {/* F-05 통합 사진 공유 바텀시트 (18 제거 후 F-05로 통합) */}
          {isShareSheetOpen && (
            <div
              className="absolute inset-0 z-30 bg-black/50 backdrop-blur-xs flex items-end justify-center p-0 sm:p-4"
              onClick={() => setIsShareSheetOpen(false)}
            >
              <motion.div
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white rounded-t-[30px] sm:rounded-[30px] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-[#e6e9e5]"
              >
                {/* Drag Handle */}
                <div className="w-10 h-1 bg-[#d2d7d1] rounded-full mx-auto mt-3 mb-2 shrink-0" />

                {/* Header */}
                <div className="px-5 pb-3 flex items-center justify-between shrink-0">
                  <h4 className="text-[20px] font-bold tracking-tight text-[#202320]">
                    {showShare ? '공유하기' : '기기에 저장'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsShareSheetOpen(false)}
                    className="w-11 h-11 -mr-1.5 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] transition-colors cursor-pointer"
                    aria-label="닫기"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Body */}
                <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-5 space-y-4 scrollbar-none">
                  {/* 사진 선택 줄 (사진 2장 이상일 때만 표시, 1장이면 숨김) */}
                  {memoPhotos.length > 1 && (
                    <HorizontalScrollStrip className="flex items-center gap-2 py-0.5">
                      {memoPhotos.map((src, idx) => (
                        <button
                          key={`${src}-${idx}`}
                          type="button"
                          onClick={() => setSharePhotoIndex(idx)}
                          className={`w-12 h-12 rounded-[12px] overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                            idx === sharePhotoIndex
                              ? 'border-[#202320] opacity-100'
                              : 'border-transparent opacity-55 hover:opacity-85'
                          }`}
                        >
                          <img
                            src={src}
                            alt={`${memo.speciesKoreanName} 사진 ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </HorizontalScrollStrip>
                  )}

                  {/* F-05 Preview Stage (1:1 Square) */}
                  <div className="bg-[#f4f5f4] rounded-[24px] p-5 flex items-center justify-center">
                    <div className="relative w-full max-w-[260px] aspect-square rounded-[18px] overflow-hidden bg-white shadow-sm">
                      {activeSharePhotoUrl ? (
                        <img
                          src={activeSharePhotoUrl}
                          alt={memo.speciesKoreanName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-[#f4f5f4]">
                          <Camera className="w-8 h-8 text-[#8c948a]" />
                        </div>
                      )}
                      {includePhotoLogoAndName && (
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-3.5 text-white flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[14px] font-bold truncate">{memo.speciesKoreanName}</p>
                            <p className="text-[10px] text-white/80 italic truncate">
                              {memo.speciesScientificName}
                            </p>
                          </div>
                          <span className="text-[11px] font-bold tracking-tight text-[#c4eb43] shrink-0">
                            Moalog
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Toggle: 이름 · 로고 넣기 */}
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

                  {/* Action Buttons */}
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadSharePhoto}
                      disabled={isExportingShareCard}
                      className={`h-12 rounded-[14px] text-[14px] font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                        showShare
                          ? 'flex-1 bg-white border border-[#e6e9e5] hover:bg-[#f4f5f4] text-[#202320]'
                          : 'w-full bg-black hover:bg-[#202320] text-white'
                      }`}
                    >
                      {isExportingShareCard ? '저장 중...' : showShare ? '저장' : '기기에 저장'}
                    </button>
                    {showShare && (
                      <button
                        type="button"
                        onClick={handleShareMemoLink}
                        disabled={isCreatingShareLink}
                        className="flex-1 h-12 rounded-[14px] bg-black hover:bg-[#202320] text-white text-[14px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isCreatingShareLink ? '링크 생성 중...' : '공유하기'}
                      </button>
                    )}
                  </div>

                  <p className="text-center text-[11px] text-[#8c948a]">
                    {showShare
                      ? `공유 링크에는 ${safeShareAreaLabel}만 표시되며 정확한 좌표는 제외돼요`
                      : '만 14세 미만 회원은 기기 저장만 가능하며 닉네임·위치·링크가 제외돼요'}
                  </p>
                </div>
              </motion.div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   15 / Ⓘ-4 메모 쓰기 모달
   ============================================================================ */
interface WriteMemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  specimens: Specimen[];
  initialSpecimenId?: string | null;
  editingMemo?: CommunityMemo | null;
  currentCenter: BioBlitzCenter;
  userAccount?: UserAccount;
  userStats?: UserStats;
  onOpenLoginModal?: () => void;
  onOpenLens?: () => void;
  onShowToast?: (msg: string) => void;
  onSubmitMemo: (newMemo: CommunityMemo) => void;
  onUpdateMemo?: (updatedMemo: CommunityMemo) => void;
}

const MEMO_SESSION_STORAGE_KEY = 'moalog_memo_session_v1';

interface MemoSessionBuffer {
  specimenId?: string;
  memoText: string;
  selectedPhotoUrls?: string[];
  visibility?: MemoVisibility;
  shareLocation?: boolean;
  useCurrentCenterForMissing?: boolean;
  hasCustomEdits?: boolean;
}

function readMemoSessionBuffer(): MemoSessionBuffer | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(MEMO_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      specimenId: typeof parsed.specimenId === 'string' ? parsed.specimenId : undefined,
      memoText: typeof parsed.memoText === 'string' ? parsed.memoText : '',
      selectedPhotoUrls: Array.isArray(parsed.selectedPhotoUrls)
        ? parsed.selectedPhotoUrls.filter((u: unknown): u is string => typeof u === 'string' && u.length > 0)
        : undefined,
      visibility:
        parsed.visibility === 'public' ||
        parsed.visibility === 'unlisted' ||
        parsed.visibility === 'private'
          ? parsed.visibility
          : undefined,
      shareLocation: typeof parsed.shareLocation === 'boolean' ? parsed.shareLocation : undefined,
      useCurrentCenterForMissing:
        typeof parsed.useCurrentCenterForMissing === 'boolean'
          ? parsed.useCurrentCenterForMissing
          : undefined,
      hasCustomEdits: Boolean(parsed.hasCustomEdits),
    };
  } catch {
    return null;
  }
}

function writeMemoSessionBuffer(data: MemoSessionBuffer | null) {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (!data) {
      sessionStorage.removeItem(MEMO_SESSION_STORAGE_KEY);
    } else {
      sessionStorage.setItem(MEMO_SESSION_STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Fail-safe: ignore session storage quota/security restrictions
  }
}

function clearMemoSessionBuffer() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(MEMO_SESSION_STORAGE_KEY);
    }
  } catch {}
}

export const WriteMemoModal: React.FC<WriteMemoModalProps> = ({
  isOpen,
  onClose,
  specimens,
  initialSpecimenId,
  editingMemo,
  currentCenter,
  userAccount,
  userStats,
  onOpenLoginModal,
  onOpenLens,
  onShowToast,
  onSubmitMemo,
  onUpdateMemo,
}) => {
  const collectedSpecimens = useMemo(
    () => specimens.filter((s) => s.isCollected && !s.isPending && !s.isDeleted),
    [specimens]
  );

  const isEditMode = Boolean(editingMemo);

  const [step, setStep] = useState<'select' | 'compose'>(
    editingMemo || initialSpecimenId ? 'compose' : 'select'
  );
  const [openedFromComposeChange, setOpenedFromComposeChange] = useState(false);
  const [selectedSpecimenId, setSelectedSpecimenId] = useState<string>(
    editingMemo?.specimenId || initialSpecimenId || collectedSpecimens[0]?.id || ''
  );
  const [memoText, setMemoText] = useState('');
  const [selectedPhotoUrls, setSelectedPhotoUrls] = useState<string[]>([]);
  const [shareLocation, setShareLocation] = useState(
    userStats?.mapSettings?.shareLocation !== false
  );
  const [useCurrentCenterForMissing, setUseCurrentCenterForMissing] = useState(false);
  const [visibility, setVisibility] = useState<MemoVisibility>(
    userStats?.mapSettings?.defaultVisibility || 'public'
  );
  const [isVisibilitySheetOpen, setIsVisibilitySheetOpen] = useState(false);
  const [draftVisibility, setDraftVisibility] = useState<MemoVisibility>('public');
  const [isPhotoSheetOpen, setIsPhotoSheetOpen] = useState(false);
  const [isLocationSheetOpen, setIsLocationSheetOpen] = useState(false);
  const [draftPhotoUrls, setDraftPhotoUrls] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [draggingPhotoIdx, setDraggingPhotoIdx] = useState<number | null>(null);
  const wasOpenRef = useRef(false);
  const didInitOnOpenRef = useRef(false);
  const hasComposeEditsRef = useRef(false);

  const chosenSpecimen = useMemo(
    () =>
      collectedSpecimens.find(
        (s) =>
          s.id === selectedSpecimenId ||
          (editingMemo && s.koreanName === editingMemo.speciesKoreanName)
      ) || collectedSpecimens[0],
    [collectedSpecimens, selectedSpecimenId, editingMemo]
  );

  const getPhotosForSpecimen = (sp?: Specimen): string[] => {
    if (!sp) return [];
    const urls: string[] = [];
    sp.observations?.forEach((obs) => {
      if (obs.photoUrl && !urls.includes(obs.photoUrl)) urls.push(obs.photoUrl);
    });
    if (sp.originalImage && !urls.includes(sp.originalImage)) {
      urls.push(sp.originalImage);
    }
    if (sp.stickerImage && !urls.includes(sp.stickerImage)) {
      urls.push(sp.stickerImage);
    }
    return urls.slice(0, 8);
  };

  const recordPhotosForChosen = useMemo(() => {
    const base = getPhotosForSpecimen(chosenSpecimen);
    if (editingMemo) {
      const merged = [...base];
      const existing = [
        ...(editingMemo.photoUrls || []),
        ...(editingMemo.photoUrl ? [editingMemo.photoUrl] : []),
      ];
      for (const u of existing) {
        if (u && !merged.includes(u)) merged.push(u);
      }
      return merged.slice(0, 8);
    }
    return base;
  }, [chosenSpecimen, editingMemo]);

  const hasSpecimenLocation = useMemo(() => {
    if (!chosenSpecimen?.locationCoord) return false;
    const coord = chosenSpecimen.locationCoord;
    return Boolean(
      (typeof coord.lat === 'number' && typeof coord.lng === 'number') ||
        (coord.name && coord.name.trim().length > 0)
    );
  }, [chosenSpecimen]);

  const hasEffectiveLocation =
    hasSpecimenLocation ||
    useCurrentCenterForMissing ||
    Boolean(editingMemo && editingMemo.placeName !== '위치 비공개');

  // Auto-sync input state to sessionStorage on change
  useEffect(() => {
    if (!isOpen || isEditMode || !didInitOnOpenRef.current) return;
    const hasText = memoText.trim().length > 0;
    if (hasText || hasComposeEditsRef.current) {
      writeMemoSessionBuffer({
        specimenId: selectedSpecimenId,
        memoText,
        selectedPhotoUrls,
        visibility,
        shareLocation,
        useCurrentCenterForMissing,
        hasCustomEdits: hasComposeEditsRef.current,
      });
    } else {
      clearMemoSessionBuffer();
    }
  }, [
    isOpen,
    isEditMode,
    memoText,
    selectedSpecimenId,
    selectedPhotoUrls,
    visibility,
    shareLocation,
    useCurrentCenterForMissing,
  ]);

  // Initialize state when modal opens: seamless continuation if session input exists
  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      didInitOnOpenRef.current = false;
      hasComposeEditsRef.current = false;
      return;
    }

    if (wasOpenRef.current) return;
    wasOpenRef.current = true;

    setSubmitError(null);
    setIsVisibilitySheetOpen(false);
    setIsPhotoSheetOpen(false);
    setIsLocationSheetOpen(false);
    setOpenedFromComposeChange(false);

    const defaultVis: MemoVisibility = userStats?.mapSettings?.defaultVisibility || 'public';
    const defaultShareLoc = userStats?.mapSettings?.shareLocation !== false;

    // Mode 1: Editing existing memo
    if (editingMemo) {
      const matched =
        collectedSpecimens.find(
          (s) =>
            (editingMemo.specimenId && s.id === editingMemo.specimenId) ||
            s.koreanName === editingMemo.speciesKoreanName
        ) || collectedSpecimens[0];
      const pool = getPhotosForSpecimen(matched);
      const editPhotos = [
        ...(editingMemo.photoUrls || []),
        ...(editingMemo.photoUrl ? [editingMemo.photoUrl] : []),
      ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

      hasComposeEditsRef.current = false;
      setSelectedSpecimenId(matched?.id || editingMemo.specimenId || '');
      setMemoText(editingMemo.memoText || '');
      setVisibility(editingMemo.visibility || 'public');
      setShareLocation(editingMemo.placeName !== '위치 비공개');
      setUseCurrentCenterForMissing(editingMemo.placeName !== '위치 비공개' && !matched?.locationCoord);
      setSelectedPhotoUrls(editPhotos.length > 0 ? editPhotos.slice(0, 5) : pool.slice(0, 5));
      setStep('compose');
      didInitOnOpenRef.current = true;
      return;
    }

    // Mode 2: Check session storage for uninterrupted writing
    const sessionBuffer = readMemoSessionBuffer();
    const validIds = new Set(collectedSpecimens.map((s) => s.id));
    const hasExplicitTarget = Boolean(initialSpecimenId && validIds.has(initialSpecimenId));

    const canResumeSession = Boolean(
      sessionBuffer &&
        (sessionBuffer.memoText.trim().length > 0 || sessionBuffer.hasCustomEdits) &&
        (!hasExplicitTarget || sessionBuffer.specimenId === initialSpecimenId)
    );

    let targetSpecimenId = hasExplicitTarget ? initialSpecimenId! : '';
    if (!targetSpecimenId && canResumeSession && sessionBuffer?.specimenId && validIds.has(sessionBuffer.specimenId)) {
      targetSpecimenId = sessionBuffer.specimenId;
    }
    if (!targetSpecimenId) {
      targetSpecimenId = collectedSpecimens[0]?.id || '';
    }

    const targetSpecimen =
      collectedSpecimens.find((s) => s.id === targetSpecimenId) || collectedSpecimens[0];
    const pool = getPhotosForSpecimen(targetSpecimen);
    const defaultPhotos = pool.slice(0, 5);

    if (canResumeSession && sessionBuffer) {
      // Natural continuation without any disruptive popups
      hasComposeEditsRef.current = Boolean(sessionBuffer.hasCustomEdits);
      setSelectedSpecimenId(targetSpecimenId);
      setMemoText(sessionBuffer.memoText || '');
      setVisibility(sessionBuffer.visibility || defaultVis);
      setShareLocation(sessionBuffer.shareLocation ?? defaultShareLoc);
      setUseCurrentCenterForMissing(Boolean(sessionBuffer.useCurrentCenterForMissing));
      const validPhotos = (sessionBuffer.selectedPhotoUrls || []).filter((u) => pool.includes(u));
      setSelectedPhotoUrls(validPhotos.length > 0 ? validPhotos.slice(0, 5) : defaultPhotos);
      setStep('compose');
      didInitOnOpenRef.current = true;
      return;
    }

    // Mode 3: Clean initial state with zero errors
    hasComposeEditsRef.current = false;
    setSelectedSpecimenId(targetSpecimenId);
    setMemoText('');
    setVisibility(defaultVis);
    setShareLocation(defaultShareLoc);
    setUseCurrentCenterForMissing(false);
    setSelectedPhotoUrls(defaultPhotos);
    setStep(initialSpecimenId ? 'compose' : 'select');
    didInitOnOpenRef.current = true;
  }, [
    isOpen,
    initialSpecimenId,
    editingMemo,
    collectedSpecimens,
    userStats?.mapSettings?.defaultVisibility,
    userStats?.mapSettings?.shareLocation,
  ]);

  const isInvalidPlaceName = (name?: string | null): boolean => {
    if (!name) return true;
    const trimmed = name.trim();
    if (trimmed.length <= 1) return true;
    if (/^[ㄱ-ㅎㅏ-ㅣ\s]+$/.test(trimmed)) return true;
    return false;
  };

  const activeHotspot = useMemo(() => {
    if (chosenSpecimen?.locationCoord) {
      const coord = chosenSpecimen.locationCoord;
      const safeCoordName =
        !isInvalidPlaceName(coord.name) ? coord.name! : '내 관찰 기록 장소';
      if (typeof coord.lat === 'number' && typeof coord.lng === 'number') {
        return {
          id: `specimen-loc-${chosenSpecimen.id}`,
          name: safeCoordName,
          habitatType: chosenSpecimen.habitatType || '자연 관찰지',
          lat: coord.lat,
          lng: coord.lng,
          description: `${chosenSpecimen.koreanName}을(를) 발견한 기록 장소입니다.`,
        };
      }
      return {
        id: `specimen-loc-${chosenSpecimen.id}`,
        name: safeCoordName,
        habitatType: chosenSpecimen.habitatType || '자연 관찰지',
        lat: currentCenter.lat,
        lng: currentCenter.lng,
        description: `${chosenSpecimen.koreanName}을(를) 발견한 기록 장소입니다.`,
      };
    }
    if (editingMemo && editingMemo.placeName !== '위치 비공개') {
      return {
        id: `edit-memo-loc-${editingMemo.id}`,
        name: editingMemo.placeName,
        habitatType: chosenSpecimen?.habitatType || '자연 관찰지',
        lat: editingMemo.lat,
        lng: editingMemo.lng,
        description: '기존 메모 위치',
      };
    }
    const safeCenterName = isInvalidPlaceName(currentCenter.name)
      ? '현재 지도 주변'
      : currentCenter.name;
    return {
      id: 'my-record-loc',
      name: safeCenterName,
      habitatType: chosenSpecimen?.habitatType || '자연 관찰지',
      lat: currentCenter.lat,
      lng: currentCenter.lng,
      description: '현재 탐험맵 중심 위치',
    };
  }, [chosenSpecimen, editingMemo, currentCenter]);

  const { communityActive } = getAppFeatureFlags(userAccount);
  const effectiveSpeciesName = editingMemo?.speciesKoreanName || chosenSpecimen?.koreanName || '내 도감 생물';

  if (!isOpen) return null;

  const hasCollectedSpecimen = Boolean(chosenSpecimen || editingMemo);
  const autoProtected =
    editingMemo?.isProtectedSpecies ||
    isSpecimenProtected(chosenSpecimen) ||
    detectProtectedSpecies(
      effectiveSpeciesName,
      '',
      editingMemo?.speciesScientificName || chosenSpecimen?.scientificName || ''
    );
  const effectiveShareLocation = hasEffectiveLocation && shareLocation;
  const finalProtected = autoProtected || !effectiveShareLocation;
  const maskedRegionLabel = getProtectedRegionLabel(
    activeHotspot.name,
    chosenSpecimen?.locationCoord?.city,
    chosenSpecimen?.locationCoord?.district,
    userStats?.language || 'ko'
  );

  const visibilityLabel =
    visibility === 'private'
      ? '나만 보기'
      : visibility === 'unlisted'
      ? '링크 있는 사람만'
      : '전체 공개';

  const handleReorderPhotos = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    hasComposeEditsRef.current = true;
    setSelectedPhotoUrls((prev) => {
      if (fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleToggleDraftPhoto = (src: string) => {
    setDraftPhotoUrls((prev) => {
      if (prev.includes(src)) {
        return prev.filter((item) => item !== src);
      }
      if (prev.length >= 5) return prev;
      return [...prev, src];
    });
  };

  const submitMemoNow = () => {
    if (!communityActive || !hasCollectedSpecimen) return;
    if (!userAccount?.isLoggedIn) {
      onOpenLoginModal?.();
      return;
    }
    if (!memoText.trim()) return;

    try {
      const masked = obfuscateCoordinates(activeHotspot.lat, activeHotspot.lng, finalProtected);
      const primaryPhoto =
        selectedPhotoUrls[0] || recordPhotosForChosen[0] || editingMemo?.photoUrl || '';

      if (editingMemo && onUpdateMemo) {
        const updatedMemo: CommunityMemo = {
          ...editingMemo,
          photoUrl: primaryPhoto,
          photoUrls: selectedPhotoUrls.slice(0, 5),
          memoText: memoText.trim(),
          placeName: !effectiveShareLocation ? '위치 비공개' : activeHotspot.name,
          regionLabel: !effectiveShareLocation
            ? '위치 비공개'
            : autoProtected
            ? maskedRegionLabel
            : activeHotspot.name,
          lat: masked.lat,
          lng: masked.lng,
          isProtectedSpecies: autoProtected,
          visibility,
        };
        onUpdateMemo(updatedMemo);
        setSubmitError(null);
        onClose();
        return;
      }

      if (!chosenSpecimen) return;

      const newMemo: CommunityMemo = {
        id: `memo-user-${Date.now()}`,
        authorId: 'me',
        authorName: userAccount.name || '내 탐험 기록',
        authorTitle: userStats?.persona === 'birder' ? '조류 탐험가' : '생태 탐험가',
        authorEmoji: '🧭',
        speciesKoreanName: chosenSpecimen.koreanName,
        speciesScientificName: chosenSpecimen.scientificName,
        category: chosenSpecimen.category || 'others',
        specimenId: chosenSpecimen.id,
        photoUrl: primaryPhoto,
        photoUrls: selectedPhotoUrls.slice(0, 5),
        memoText: memoText.trim(),
        placeName: !effectiveShareLocation ? '위치 비공개' : activeHotspot.name,
        regionLabel: !effectiveShareLocation
          ? '위치 비공개'
          : autoProtected
          ? maskedRegionLabel
          : activeHotspot.name,
        lat: masked.lat,
        lng: masked.lng,
        isProtectedSpecies: autoProtected,
        exifStripped: true,
        visibility,
        createdAt: '방금 전',
        likesCount: 0,
        likedByMe: false,
        comments: [],
      };

      onSubmitMemo(newMemo);
      setSubmitError(null);
      hasComposeEditsRef.current = false;
      clearMemoSessionBuffer();
      setMemoText('');
      onClose();
    } catch {
      setSubmitError('사진을 올리지 못했어요');
    }
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    submitMemoNow();
  };

  const handleCloseModal = () => {
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 pt-3 pb-2.5 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => {
                if (step === 'select' && openedFromComposeChange && hasCollectedSpecimen) {
                  setStep('compose');
                  setOpenedFromComposeChange(false);
                } else {
                  handleCloseModal();
                }
              }}
              className="w-11 h-11 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs shrink-0"
              aria-label={step === 'select' ? '뒤로' : '닫기'}
            >
              {step === 'select' ? <ChevronLeft className="w-5 h-5" /> : <X className="w-5 h-5" />}
            </button>
            <h3 className="text-[16px] font-bold text-[#202320]">
              {isEditMode ? '메모 수정' : '메모 쓰기'}
            </h3>
            <div className="w-11" />
          </div>

          {step === 'select' ? (
            /* ================= STEP 1: 생물 선택 (I-10d) ================= */
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="px-4 pt-2 pb-4 overflow-y-auto overscroll-contain space-y-4 flex-1 scrollbar-none">
                <div className="space-y-1 px-0.5">
                  <h4 className="text-[20px] font-bold text-[#202320] tracking-tight">
                    어떤 생물의 메모를 남길까요?
                  </h4>
                  <p className="text-[13px] text-[#8c948a]">
                    내 도감에 있는 생물 중에서 골라 주세요.
                  </p>
                </div>

                {collectedSpecimens.length > 0 ? (
                  <div className="space-y-2.5">
                    {collectedSpecimens.map((sp) => {
                      const isSelected = chosenSpecimen?.id === sp.id;
                      const spPhotos = getPhotosForSpecimen(sp);
                      const thumb = spPhotos[0];
                      const recentDate = sp.observations?.[0]?.date;
                      const catLabel = getSpeciesTaxonomyCategoryLabel(sp.category);

                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setSelectedSpecimenId(sp.id)}
                          className={`w-full p-3.5 rounded-[20px] bg-white flex items-center gap-3.5 text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-2 border-[#202320] shadow-xs'
                              : 'border border-[#e6e9e5] hover:border-[#cfd4cd]'
                          }`}
                        >
                          <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#f4f5f4] relative shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={sp.koreanName}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Camera className="w-5 h-5 text-[#8c948a]" />
                            )}
                            {spPhotos.length > 1 && (
                              <span
                                className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-black/65 text-white flex items-center justify-center"
                                aria-hidden="true"
                              >
                                <Copy className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-[16px] font-bold text-[#202320] truncate">
                              {sp.koreanName}
                            </div>
                            <div className="text-[12px] text-[#8c948a] truncate">
                              {catLabel}
                              {recentDate ? ` · 최근 포착 ${recentDate}` : ' · 수집 완료'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-6 rounded-[20px] bg-white border border-[#e6e9e5] text-center space-y-3">
                    <p className="text-[13.5px] font-medium text-[#626961] leading-relaxed">
                      아직 내 도감에 수집한 생물이 없어요.
                      <br />
                      생물을 먼저 포착하면 탐험 메모를 남길 수 있어요.
                    </p>
                    {onOpenLens && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenLens();
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#181a18] text-white text-xs font-bold cursor-pointer"
                      >
                        생물 촬영하기
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="p-4 pb-6 sm:pb-4 bg-[#fbfbfb] shrink-0">
                <button
                  type="button"
                  disabled={!hasCollectedSpecimen}
                  onClick={() => {
                    if (chosenSpecimen) {
                      setSelectedSpecimenId(chosenSpecimen.id);
                      const pool = getPhotosForSpecimen(chosenSpecimen);
                      const photosBelongToChosen = selectedPhotoUrls.some((u) => pool.includes(u));
                      if (selectedPhotoUrls.length === 0 || openedFromComposeChange || !photosBelongToChosen) {
                        setSelectedPhotoUrls(pool.slice(0, 5));
                      }
                    }
                    setStep('compose');
                    setOpenedFromComposeChange(false);
                  }}
                  className="w-full h-14 bg-[#181a18] hover:bg-black disabled:bg-[#d2d7d1] disabled:cursor-not-allowed text-white text-[15px] font-bold rounded-2xl transition-colors cursor-pointer"
                >
                  다음
                </button>
              </div>
            </div>
          ) : (
            /* ================= STEP 2: 메모 작성 / 수정 ================= */
            <form onSubmit={handlePublish} className="flex-1 flex flex-col overflow-hidden">
              <div className="px-4 pt-1 pb-6 overflow-y-auto overscroll-contain space-y-4 flex-1 scrollbar-none">
                {/* Upload Retry Banner (I-10s) */}
                {submitError && (
                  <div className="px-4 py-2.5 rounded-2xl bg-[#626961] text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[13px] font-semibold">
                      <Info className="w-4 h-4 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={submitMemoNow}
                      className="px-3 py-1.5 rounded-xl bg-white text-[#202320] text-xs font-bold shrink-0 cursor-pointer"
                    >
                      다시 시도
                    </button>
                  </div>
                )}

                {!userAccount?.isLoggedIn && (
                  <div className="p-3.5 rounded-2xl bg-[#fff8e6] border border-[#f5d57a] flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#202320]">
                      로그인하면 내 탐험 이름으로 메모를 등록할 수 있어요.
                    </span>
                    <button
                      type="button"
                      onClick={onOpenLoginModal}
                      className="px-3 py-1.5 rounded-xl bg-black text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      로그인
                    </button>
                  </div>
                )}

                {/* Species Header + 변경 > */}
                {hasCollectedSpecimen && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-bold text-[#202320] truncate">
                        {effectiveSpeciesName} · 도감 사진 {recordPhotosForChosen.length}장
                      </span>
                      {!isEditMode && collectedSpecimens.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenedFromComposeChange(true);
                            setStep('select');
                          }}
                          className="text-[13px] font-semibold text-[#8c948a] hover:text-[#202320] flex items-center gap-0.5 shrink-0 cursor-pointer"
                        >
                          <span>변경</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Photo Strip + Dashed Add Box (only show picker when specimen has 2+ photos) */}
                    <HorizontalScrollStrip className="flex items-center gap-2 pb-0.5">
                      {selectedPhotoUrls.map((src, idx) => (
                        <div
                          key={`${src}-${idx}`}
                          draggable={selectedPhotoUrls.length > 1}
                          onDragStart={() => setDraggingPhotoIdx(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (draggingPhotoIdx !== null) {
                              handleReorderPhotos(draggingPhotoIdx, idx);
                              setDraggingPhotoIdx(null);
                            }
                          }}
                          onDragEnd={() => setDraggingPhotoIdx(null)}
                          onClick={() => {
                            if (recordPhotosForChosen.length > 1) {
                              setDraftPhotoUrls(selectedPhotoUrls);
                              setIsPhotoSheetOpen(true);
                            }
                          }}
                          title={
                            recordPhotosForChosen.length > 1
                              ? '눌러서 사진 선택/순서 변경 또는 드래그해서 순서 변경'
                              : '대표 사진'
                          }
                          className={`w-[72px] h-[72px] rounded-2xl overflow-hidden bg-[#f4f5f4] relative shrink-0 ${
                            recordPhotosForChosen.length > 1 ? 'cursor-pointer' : ''
                          } border ${
                            draggingPhotoIdx === idx
                              ? 'border-[#202320] opacity-60 scale-95'
                              : 'border-[#e6e9e5]'
                          } transition-all`}
                        >
                          <img
                            src={src}
                            alt={`메모 사진 ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {idx === 0 && (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold leading-none">
                              대표
                            </span>
                          )}
                        </div>
                      ))}

                      {recordPhotosForChosen.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftPhotoUrls(selectedPhotoUrls);
                            setIsPhotoSheetOpen(true);
                          }}
                          className="w-[72px] h-[72px] rounded-2xl border-2 border-dashed border-[#d8dcd6] hover:border-[#8c948a] bg-[#fafbfa] flex flex-col items-center justify-center gap-1 text-[#626961] shrink-0 cursor-pointer transition-colors"
                        >
                          <ImageIcon className="w-4 h-4 text-[#202320]" />
                          <span className="text-[11px] font-bold text-[#626961] tabular-nums">
                            {selectedPhotoUrls.length}/5
                          </span>
                        </button>
                      )}
                    </HorizontalScrollStrip>

                    <p className="text-[11.5px] text-[#8c948a]">
                      {recordPhotosForChosen.length <= 1
                        ? '이 생물의 도감 사진 1장이 대표 사진으로 들어가요.'
                        : selectedPhotoUrls.length <= 1
                        ? '사진을 더 넣을 수 있어요. 맨 앞 사진이 대표예요.'
                        : '사진을 눌러 순서를 바꾸거나 드래그해요. 맨 앞 사진이 대표예요.'}
                    </p>
                  </div>
                )}

                {/* Textarea + Counter */}
                <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-2">
                  <textarea
                    value={memoText}
                    onChange={(e) => setMemoText(e.target.value)}
                    rows={4}
                    maxLength={500}
                    disabled={!hasCollectedSpecimen}
                    placeholder={
                      hasCollectedSpecimen
                        ? `${effectiveSpeciesName}을(를) 만났을 때의 날씨나 행동, 관찰 팁을 남겨 보세요.`
                        : '도감에 생물을 먼저 포착한 뒤 메모를 작성할 수 있어요.'
                    }
                    className="w-full text-[14.5px] text-[#202320] placeholder:text-[#8c948a] leading-relaxed focus:outline-none resize-none bg-transparent disabled:opacity-50"
                    required
                  />
                  <div className="text-right text-[12px] font-medium text-[#8c948a] tabular-nums">
                    {memoText.length} / 500
                  </div>
                </div>

                {/* Clean Flat Setting Rows (I-10s / I-10t / I-10o) */}
                <div className="space-y-1 pt-1">
                  {/* 1. 위치 */}
                  {hasSpecimenLocation ? (
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[15px] font-bold text-[#202320] block">위치</span>
                          {autoProtected && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]">
                              보호종 2km 보호
                            </span>
                          )}
                        </div>
                        <span className="text-[12.5px] text-[#8c948a] mt-0.5 block">
                          {autoProtected
                            ? `${maskedRegionLabel} · 보호종 보호를 위해 약 2km 권역으로 표시돼요`
                            : `${activeHotspot.name} · 대표 사진을 찍은 곳이에요`}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsLocationSheetOpen(true)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[15px] font-bold text-[#202320] block">위치</span>
                          {useCurrentCenterForMissing && autoProtected && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]">
                              보호종 2km 보호
                            </span>
                          )}
                        </div>
                        <span className="text-[12.5px] text-[#8c948a] mt-0.5 block">
                          {useCurrentCenterForMissing
                            ? `${autoProtected ? maskedRegionLabel : activeHotspot.name} · 현재 지도 위치를 연결했어요`
                            : '이 사진에는 위치가 없어 지도에는 표시되지 않아요'}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#8c948a] group-hover:text-[#202320] shrink-0" />
                    </button>
                  )}

                  {/* 2. 공개 범위 (opens I-10h / I-10h2 bottom sheet) */}
                  <button
                    type="button"
                    onClick={() => {
                      setDraftVisibility(visibility);
                      setIsVisibilitySheetOpen(true);
                    }}
                    className="w-full py-3 flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-bold text-[#202320]">공개 범위</span>
                    <span className="text-[13.5px] font-medium text-[#626961] flex items-center gap-1">
                      {visibilityLabel}
                      <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                    </span>
                  </button>

                  {/* 3. 위치 공유 */}
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[15px] font-bold text-[#202320] block">위치 공유</span>
                      <span className="text-[12.5px] text-[#8c948a] mt-0.5 block">
                        {!hasEffectiveLocation
                          ? '위치 정보가 없어 지도에 표시되지 않아요'
                          : visibility === 'private'
                          ? '끄면 내 탐험맵에도 장소가 표시되지 않아요'
                          : '끄면 지도와 공유 링크에 장소가 안 보여요'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={!hasEffectiveLocation}
                      onClick={() => {
                        hasComposeEditsRef.current = true;
                        setShareLocation(!shareLocation);
                      }}
                      aria-label="위치 공유"
                      aria-pressed={effectiveShareLocation}
                      className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center shrink-0 ${
                        !hasEffectiveLocation
                          ? 'bg-[#e6e9e5] justify-start opacity-50 cursor-not-allowed'
                          : effectiveShareLocation
                          ? 'bg-[#181a18] justify-end cursor-pointer'
                          : 'bg-[#e6e9e5] justify-start cursor-pointer'
                      }`}
                    >
                      <div className="w-5 h-5 rounded-full bg-white shadow-xs" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 pb-6 sm:pb-4 bg-[#fbfbfb] shrink-0">
                <button
                  type="submit"
                  disabled={!hasCollectedSpecimen || !memoText.trim()}
                  className="w-full h-14 bg-[#181a18] hover:bg-black disabled:bg-[#d2d7d1] disabled:cursor-not-allowed text-white text-[15px] font-bold rounded-2xl transition-colors cursor-pointer"
                >
                  {isEditMode
                    ? '수정 완료'
                    : userAccount?.isLoggedIn
                    ? '등록'
                    : '로그인하고 등록'}
                </button>
              </div>
            </form>
          )}

          {/* ================= Bottom Sheet 1: 공개 범위 (I-10h / I-10h2) ================= */}
          {isVisibilitySheetOpen && (
            <div
              className="fixed inset-0 z-[70] bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setIsVisibilitySheetOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-7 shadow-2xl space-y-5"
              >
                <div className="w-10 h-1 bg-[#e6e9e5] rounded-full mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-[20px] font-bold text-[#202320]">공개 범위</h4>
                  <p className="text-[13px] text-[#626961]">누가 이 메모를 볼 수 있나요?</p>
                </div>

                <div className="space-y-3">
                  {[
                    {
                      id: 'public' as const,
                      title: '전체 공개',
                      desc: '모든 탐험가가 지도와 목록에서 볼 수 있어요',
                    },
                    {
                      id: 'unlisted' as const,
                      title: '링크 있는 사람만',
                      desc: '링크를 받은 사람만 보고, 지도·목록에는 안 나와요',
                    },
                    {
                      id: 'private' as const,
                      title: '나만 보기',
                      desc: '내 탐험맵에서만 보여요',
                    },
                  ].map((opt) => {
                    const selected = draftVisibility === opt.id;
                    return (
                      <div key={opt.id} className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setDraftVisibility(opt.id)}
                          className="w-full py-1.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-[15px] font-bold text-[#202320] block">
                              {opt.title}
                            </span>
                            <span className="text-[12.5px] text-[#626961] mt-0.5 block">
                              {opt.desc}
                            </span>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full shrink-0 transition-colors ${
                              selected
                                ? 'border-[6px] border-[#181a18] bg-white'
                                : 'border-2 border-[#c7ccc5]'
                            }`}
                          />
                        </button>

                        {opt.id === 'unlisted' && selected && (
                          <div className="p-3.5 rounded-2xl bg-[#f4f5f4] flex items-start gap-2.5 text-[12px] text-[#626961] leading-relaxed">
                            <Info className="w-4 h-4 text-[#626961] shrink-0 mt-0.5" />
                            <span>
                              링크는 받은 사람이 다시 전달할 수 있어요. 믿을 수 있는 사람에게만 보내 주세요.
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    hasComposeEditsRef.current = true;
                    setVisibility(draftVisibility);
                    setIsVisibilitySheetOpen(false);
                  }}
                  className="w-full h-14 rounded-2xl bg-[#181a18] hover:bg-black text-white text-[15px] font-bold transition-colors cursor-pointer"
                >
                  적용
                </button>
              </div>
            </div>
          )}

          {/* ================= Bottom Sheet 2: 메모에 넣을 사진 (I-10f) ================= */}
          {isPhotoSheetOpen && chosenSpecimen && (
            <div
              className="fixed inset-0 z-[70] bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => {
                if (draftPhotoUrls.length > 0) setSelectedPhotoUrls(draftPhotoUrls);
                setIsPhotoSheetOpen(false);
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-7 shadow-2xl space-y-5"
              >
                <div className="w-10 h-1 bg-[#e6e9e5] rounded-full mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-[20px] font-bold text-[#202320]">메모에 넣을 사진</h4>
                  <p className="text-[13px] text-[#626961]">
                    1번이 대표예요. 도감 대표 사진은 바뀌지 않아요 ({draftPhotoUrls.length}/5)
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-2.5">
                  {recordPhotosForChosen.map((src, idx) => {
                    const orderIdx = draftPhotoUrls.indexOf(src);
                    const isPicked = orderIdx !== -1;
                    return (
                      <button
                        key={`sheet-photo-${idx}`}
                        type="button"
                        onClick={() => handleToggleDraftPhoto(src)}
                        className={`relative aspect-square rounded-2xl overflow-hidden bg-[#f4f5f4] cursor-pointer transition-all ${
                          isPicked
                            ? 'border-2 border-[#181a18] opacity-100'
                            : 'border border-[#e6e9e5] opacity-40'
                        }`}
                      >
                        <img
                          src={src}
                          alt={`${chosenSpecimen.koreanName} 사진 ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {isPicked && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#181a18] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                            {orderIdx + 1}
                          </span>
                        )}
                        {orderIdx === 0 && (
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-bold leading-none">
                            대표
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <p className="text-[12px] text-[#8c948a] leading-relaxed">
                  탭한 순서대로 1번부터 번호가 매겨져요. 1번이 대표 사진이 됩니다.
                </p>

                <button
                  type="button"
                  disabled={draftPhotoUrls.length === 0 && recordPhotosForChosen.length > 0}
                  onClick={() => {
                    hasComposeEditsRef.current = true;
                    setSelectedPhotoUrls(draftPhotoUrls);
                    setIsPhotoSheetOpen(false);
                  }}
                  className="w-full h-13 rounded-2xl bg-[#181a18] hover:bg-black disabled:bg-[#d2d7d1] disabled:cursor-not-allowed text-white text-[15px] font-bold transition-colors cursor-pointer"
                >
                  완료
                </button>
              </div>
            </div>
          )}

          {/* ================= Bottom Sheet 3: 위치 정보 없는 사진 처리 (I-10o) ================= */}
          {isLocationSheetOpen && (
            <div
              className="fixed inset-0 z-[70] bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setIsLocationSheetOpen(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-7 shadow-2xl space-y-4"
              >
                <div className="w-10 h-1 bg-[#e6e9e5] rounded-full mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-[20px] font-bold text-[#202320]">사진에 위치 정보가 없어요</h4>
                  <p className="text-[13px] text-[#626961] leading-relaxed">
                    위치 정보 없이 등록하면 지도에 핀이 뜨지 않아요. 현재 보고 있는 탐험맵 위치를 연결할까요?
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      hasComposeEditsRef.current = true;
                      setUseCurrentCenterForMissing(true);
                      setIsLocationSheetOpen(false);
                    }}
                    className={`w-full p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                      useCurrentCenterForMissing
                        ? 'border-2 border-[#181a18] bg-[#fafbfa]'
                        : 'border-[#e6e9e5] hover:bg-[#fafbfa]'
                    }`}
                  >
                    <span className="text-[14.5px] font-bold text-[#202320] block">
                      {isInvalidPlaceName(currentCenter.name) ? '현재 지도 주변' : currentCenter.name} 연결하기
                    </span>
                    <span className="text-[12px] text-[#626961] mt-0.5 block">
                      현재 탐험맵 중심 위치를 관찰 장소로 사용해요
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      hasComposeEditsRef.current = true;
                      setUseCurrentCenterForMissing(false);
                      setIsLocationSheetOpen(false);
                    }}
                    className={`w-full p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                      !useCurrentCenterForMissing
                        ? 'border-2 border-[#181a18] bg-[#fafbfa]'
                        : 'border-[#e6e9e5] hover:bg-[#fafbfa]'
                    }`}
                  >
                    <span className="text-[14.5px] font-bold text-[#202320] block">
                      위치 없이 남기기
                    </span>
                    <span className="text-[12px] text-[#626961] mt-0.5 block">
                      내 프로필과 목록에서만 볼 수 있어요
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   46 / 42 프로필 모달 (내 프로필 + 다른 탐험가 프로필)
   ============================================================================ */
interface ExplorerProfileModalProps {
  profile: ExplorerProfile | null;
  isOwnAccount: boolean;
  initialTab?: 'memos' | 'encyclopedia' | 'badges';
  onClose: () => void;
  userAccount?: UserAccount;
  userStats?: UserStats;
  specimens?: Specimen[];
  memos: CommunityMemo[];
  onBlockUser: (profileId: string, name: string) => void;
  onSelectMemo: (memo: CommunityMemo) => void;
  onSelectPublicEntry?: (entry: PublicSpecimenEntry) => void;
  onOpenLoginModal?: () => void;
  onOpenMyPage?: () => void;
  onUpdateStats?: (patch: Partial<UserStats>) => void;
  onUpdateAccount?: (patch: Partial<UserAccount>) => void;
  onShowToast?: (msg: string) => void;
}

export const ExplorerProfileModal: React.FC<ExplorerProfileModalProps> = ({
  profile,
  isOwnAccount,
  initialTab = 'memos',
  onClose,
  userAccount,
  userStats,
  specimens = [],
  memos,
  onBlockUser,
  onSelectMemo,
  onOpenLoginModal,
  onOpenMyPage,
  onUpdateStats,
  onUpdateAccount,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'memos' | 'badges'>(
    initialTab === 'badges' ? 'badges' : 'memos'
  );
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [dismissNotice, setDismissNotice] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedBadgeDetail, setSelectedBadgeDetail] = useState<EvaluatedBadge | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');

  useEffect(() => {
    setActiveTab(initialTab === 'badges' ? 'badges' : 'memos');
    setSelectedBadgeDetail(null);
    setIsEditingProfile(false);
  }, [profile?.id, initialTab, isOwnAccount]);

  const safeStats: UserStats = useMemo(
    () =>
      userStats || {
        freeScans: 10,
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
        exp: 0,
        badges: [],
      },
    [userStats]
  );

  const badges = useMemo(() => {
    if (!profile) return [];
    if (isOwnAccount) {
      return evaluateExplorerBadges(specimens, safeStats, userAccount);
    }
    const otherStats: UserStats = {
      ...safeStats,
      streakDays: Math.min(30, Math.max(1, Math.floor(profile.memoCount / 2))),
      totalScans: profile.speciesCount,
      exploredHabitats: [profile.favoriteRegion || '도심 공원'],
      exp: profile.speciesCount * 30,
    };
    return evaluateExplorerBadges([], otherStats, undefined);
  }, [isOwnAccount, specimens, safeStats, userAccount, profile]);

  if (!profile) return null;

  const userMemos = memos.filter((m) => m.authorId === profile.id);
  const totalHeartsReceived = userMemos.reduce((sum, m) => sum + (m.likesCount || 0), 0);
  const isLoggedIn = !!userAccount?.isLoggedIn;

  const unlockedBadges = badges.filter((b) => b.isUnlocked);
  const sortedBadges = [...badges].sort((a, b) => Number(b.isUnlocked) - Number(a.isUnlocked));
  const filteredBadges = !isOwnAccount
    ? unlockedBadges
    : sortedBadges.filter((b) => {
        if (badgeFilter === 'unlocked') return b.isUnlocked;
        if (badgeFilter === 'locked') return !b.isUnlocked;
        return true;
      });

  const ownRecordsHidden = isOwnAccount && userStats?.captureRecordsPublic === false;
  const ownBadgesHidden = isOwnAccount && userStats?.badgeHistoryPublic === false;

  const titleInfo = getExplorerTitleInfo(specimens, safeStats, userAccount);
  const nextTierLevel =
    titleInfo.currentLevel < 5 ? 5 : titleInfo.currentLevel < 10 ? 10 : titleInfo.currentLevel < 20 ? 20 : titleInfo.currentLevel < 30 ? 30 : null;
  const currentTierBaseXp = getRequiredXpForLevel(
    titleInfo.currentLevel >= 30 ? 30 : titleInfo.currentLevel >= 20 ? 20 : titleInfo.currentLevel >= 10 ? 10 : titleInfo.currentLevel >= 5 ? 5 : 1
  );
  const nextTierXp = nextTierLevel ? getRequiredXpForLevel(nextTierLevel) : titleInfo.exp;
  const xpLeft = nextTierLevel ? Math.max(0, nextTierXp - titleInfo.exp) : 0;
  const xpPct = nextTierLevel
    ? Math.min(100, Math.max(6, ((titleInfo.exp - currentTierBaseXp) / Math.max(1, nextTierXp - currentTierBaseXp)) * 100))
    : 100;

  const otherLevel =
    EXPLORER_LEVEL_RANKING_SEED[profile.id] ?? Math.max(1, Math.floor(profile.speciesCount / 3));

  const openInlineEdit = () => {
    setEditName((userAccount?.name || profile.name || '').slice(0, 20));
    setEditBio((userStats?.profileBio ?? profile.bio ?? '').slice(0, 40));
    setIsEditingProfile(true);
  };

  const handleSaveInlineProfile = () => {
    const cleanName = editName.trim() || profile.name;
    onUpdateAccount?.({ name: cleanName });
    onUpdateStats?.({
      profileBio: editBio.trim(),
    });
    setIsEditingProfile(false);
    onShowToast?.('프로필이 저장되었어요.');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 pt-3 pb-2 flex items-center justify-between shrink-0 relative">
            <button
              type="button"
              onClick={() => (isEditingProfile ? setIsEditingProfile(false) : onClose())}
              className="w-11 h-11 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[16px] font-bold text-[#202320]">
              {isEditingProfile ? '프로필 편집' : isOwnAccount ? '내 프로필' : '탐험가 프로필'}
            </h3>
            {isEditingProfile ? (
              <button
                type="button"
                onClick={handleSaveInlineProfile}
                className="min-h-[44px] px-3 rounded-full text-[14px] font-bold text-[#202320] hover:bg-[#f4f5f4] cursor-pointer"
              >
                저장
              </button>
            ) : isOwnAccount ? (
              <div className="w-11" />
            ) : (
              <div className="flex items-center gap-1.5 relative">
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className="w-11 h-11 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
                  aria-label="메뉴"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            )}

            {isMenuOpen && !isOwnAccount && !isEditingProfile && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setIsMenuOpen(false)} />
                <div className="absolute right-4 top-14 z-20 w-44 bg-white rounded-2xl border border-[#e6e9e5] shadow-xl py-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onBlockUser(profile.id, profile.name);
                      onClose();
                    }}
                    className="w-full px-3.5 py-2.5 text-left font-semibold text-[#ff5100] hover:bg-[#fff1eb] flex items-center gap-2 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>탐험가 차단</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {isEditingProfile ? (
            /* 프로필 편집 인라인 화면 (이름 · 소개) */
            <div className="px-4 pt-3 pb-8 overflow-y-auto space-y-5 flex-1 scrollbar-none">
              <div className="flex flex-col items-center pt-1">
                <div className="relative w-20 h-20 rounded-full bg-[#f4f5f4] border border-[#e6e9e5] flex items-center justify-center text-4xl">
                  <span>{profile.avatarEmoji}</span>
                  <PersonaBadgeIcon
                    persona={(safeStats.persona || 'general') as NaturalistPersona}
                    size="sm"
                    className="!rounded-full border-2 border-white shadow-xs absolute -bottom-1 -right-1"
                  />
                </div>
              </div>

              <div className="bg-white rounded-[20px] border border-[#e6e9e5] divide-y divide-[#f2f3f2] overflow-hidden">
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <span className="text-[14px] font-semibold text-[#626961] w-14 shrink-0">이름</span>
                  <input
                    type="text"
                    value={editName}
                    maxLength={20}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="탐험가 이름"
                    className="flex-1 min-w-0 text-[15px] font-bold text-[#202320] bg-transparent focus:outline-none text-right"
                  />
                </div>
                <div className="px-4 py-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold text-[#626961]">소개</span>
                    <span className="text-[11px] text-[#8c948a] tabular-nums">{editBio.length}/40</span>
                  </div>
                  <input
                    type="text"
                    value={editBio}
                    maxLength={40}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="소개글 작성 (40자 이내)"
                    className="w-full text-[14px] text-[#202320] placeholder:text-[#b8beb6] bg-transparent focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
          <div className="px-4 pt-2 pb-6 overflow-y-auto space-y-5 flex-1 scrollbar-none">
            {/* Centered Profile Hero */}
            <div className="flex flex-col items-center text-center space-y-2 pt-1">
              <div className="relative w-16 h-16 rounded-full bg-[#f4f5f4] border border-[#e6e9e5] flex items-center justify-center text-3xl">
                <span>{profile.avatarEmoji}</span>
                {isOwnAccount && (
                  <PersonaBadgeIcon
                    persona={(safeStats.persona || 'general') as NaturalistPersona}
                    size="sm"
                    className="!rounded-full border-2 border-white shadow-xs absolute -bottom-1 -right-1"
                  />
                )}
              </div>
              <div className="px-4">
                <h4 className="text-[20px] font-bold text-[#202320]">{profile.name}</h4>
                <p className="text-xs text-[#8c948a] mt-0.5">
                  {isOwnAccount
                    ? `${profile.joinedAt}부터 탐험 중`
                    : `${profile.titleBadge} · Lv.${otherLevel}`}
                </p>
                {(isOwnAccount ? userStats?.profileBio : profile.bio) && (
                  <p className="text-[13px] text-[#626961] mt-1.5 leading-snug">
                    {isOwnAccount ? userStats?.profileBio : profile.bio}
                  </p>
                )}
              </div>

              {isOwnAccount ? (
                <div className="w-full mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isLoggedIn) {
                        onClose();
                        onOpenLoginModal?.();
                        return;
                      }
                      if (onUpdateStats || onUpdateAccount) {
                        openInlineEdit();
                      } else {
                        onClose();
                        onOpenMyPage?.();
                      }
                    }}
                    className="w-full h-11 rounded-2xl bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[14px] font-bold text-[#202320] transition-colors cursor-pointer"
                  >
                    {isLoggedIn ? '프로필 편집' : '로그인 / 프로필 시작하기'}
                  </button>
                </div>
              ) : null}
            </div>

            {/* Other Profile Notice */}
            {!isOwnAccount && !dismissNotice && (
              <div className="bg-[#f4f5f4] rounded-2xl px-4 py-3 flex items-center justify-between text-xs text-[#626961]">
                <span>탐험가가 지도에 공개한 탐험 메모와 획득 뱃지를 볼 수 있어요.</span>
                <button
                  type="button"
                  onClick={() => setDismissNotice(true)}
                  className="font-semibold text-[#8c948a] hover:text-[#202320] cursor-pointer shrink-0 ml-2"
                >
                  닫기
                </button>
              </div>
            )}

            {/* Own Profile Level Progress Card */}
            {isOwnAccount && (
              <div className="bg-white rounded-[20px] border border-[#e6e9e5] p-4 space-y-2.5">
                <div className="text-[16px] font-bold text-[#202320]">
                  Lv.{titleInfo.currentLevel} {titleInfo.activeTitle}
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#f4f5f4] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#527012] to-[#c4eb43]"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#202320] tabular-nums">
                    {titleInfo.exp} <span className="text-[#8c948a] font-medium">/ {nextTierXp} XP</span>
                  </span>
                  <span className="font-semibold text-[#202320] tabular-nums">
                    {nextTierLevel ? `다음 레벨까지 ${xpLeft} XP` : '최고 등급 구간'}
                  </span>
                </div>
              </div>
            )}

            {/* 3-Stat Bar */}
            <div className="bg-[#f4f5f4] rounded-[20px] grid grid-cols-3 divide-x divide-[#e6e9e5] py-4 text-center">
              <div>
                <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                  {ownRecordsHidden
                    ? '비공개'
                    : isOwnAccount
                    ? userMemos.length
                    : Math.max(profile.memoCount, userMemos.length)}
                </span>
                <span className="text-[11px] font-medium text-[#8c948a]">탐험 메모</span>
              </div>
              <div>
                <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                  {totalHeartsReceived}
                </span>
                <span className="text-[11px] font-medium text-[#8c948a]">받은 하트</span>
              </div>
              <div>
                <span className="text-[18px] font-bold text-[#202320] tabular-nums block">
                  {ownBadgesHidden
                    ? '비공개'
                    : isOwnAccount
                    ? unlockedBadges.length
                    : `${profile.speciesCount}종`}
                </span>
                <span className="text-[11px] font-medium text-[#8c948a]">
                  {isOwnAccount ? '획득 뱃지' : '관찰 생물'}
                </span>
              </div>
            </div>

            {/* Underline Tabs: 탐험 메모 | 뱃지 */}
            <div className="flex border-b border-[#e6e9e5]">
              <button
                type="button"
                onClick={() => setActiveTab('memos')}
                className={`flex-1 py-3 text-[15px] relative cursor-pointer ${
                  activeTab === 'memos' ? 'font-bold text-[#202320]' : 'font-semibold text-[#8c948a]'
                }`}
              >
                <span>탐험 메모</span>
                {activeTab === 'memos' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#202320]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('badges')}
                className={`flex-1 py-3 text-[15px] relative cursor-pointer ${
                  activeTab === 'badges' ? 'font-bold text-[#202320]' : 'font-semibold text-[#8c948a]'
                }`}
              >
                <span>뱃지</span>
                {activeTab === 'badges' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#202320]" />
                )}
              </button>
            </div>

            {/* TAB: 탐험 메모 */}
            {activeTab === 'memos' && (
              <div className="space-y-2.5">
                {ownRecordsHidden && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-[#f4f5f4] flex items-center justify-between gap-2 text-xs text-[#626961]">
                    <span>현재 내 포착 기록이 비공개 상태예요. 탐험맵 설정에서 다시 공개할 수 있어요.</span>
                  </div>
                )}
                {userMemos.length === 0 ? (
                  <div className="p-8 rounded-[20px] bg-white border border-[#e6e9e5] text-center text-xs text-[#8c948a]">
                    아직 지도에 공유한 메모가 없어요.
                  </div>
                ) : (
                  userMemos.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectMemo(m);
                      }}
                      className="w-full p-3 rounded-[20px] bg-white border border-[#e6e9e5] hover:border-[#d2d7d1] flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {m.photoUrl ? (
                          <img
                            src={m.photoUrl}
                            alt={m.speciesKoreanName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-2xl object-cover shrink-0 bg-[#f4f5f4]"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] flex items-center justify-center shrink-0">
                            <Camera className="w-4 h-4 text-[#8c948a]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[15px] font-bold text-[#202320] truncate">
                              {m.speciesKoreanName}
                            </span>
                            {m.isProtectedSpecies && (
                              <span className="text-[11px] font-semibold text-[#6d8911] shrink-0">
                                🛡️ 보호종
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#8c948a] truncate mt-0.5">
                            {getSpeciesTaxonomyCategoryLabel(m.category)} · {m.isProtectedSpecies ? m.regionLabel : m.placeName} · {m.createdAt}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#8c948a] shrink-0">{m.createdAt}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* TAB: 획득 뱃지 (46 / 56) */}
            {activeTab === 'badges' && (
              <div className="space-y-4">
                {ownBadgesHidden && (
                  <div className="px-3.5 py-2.5 rounded-2xl bg-[#f4f5f4] flex items-center justify-between gap-2 text-xs text-[#626961]">
                    <span>현재 획득 뱃지가 비공개 상태예요. 탐험맵 설정에서 다시 공개할 수 있어요.</span>
                  </div>
                )}
                {isOwnAccount && (
                  <div className="flex items-center gap-2">
                    {[
                      { id: 'all' as const, label: `전체 ${badges.length}` },
                      { id: 'unlocked' as const, label: `획득 ${unlockedBadges.length}` },
                      { id: 'locked' as const, label: `미획득 ${badges.length - unlockedBadges.length}` },
                    ].map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setBadgeFilter(pill.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                          badgeFilter === pill.id
                            ? 'bg-black text-white'
                            : 'bg-white border border-[#e6e9e5] text-[#626961]'
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                )}

                {filteredBadges.length === 0 ? (
                  <div className="p-8 rounded-[20px] bg-white border border-[#e6e9e5] text-center text-xs text-[#8c948a]">
                    아직 획득한 뱃지가 없어요.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-x-3 gap-y-4">
                    {filteredBadges.map((b) => {
                      const tierRim = !b.isUnlocked
                        ? 'border-[#e6e9e5] bg-[#f4f5f4]'
                        : b.tier === 'legend'
                        ? 'border-[#7c3aed] bg-[#f5f3ff]'
                        : b.tier === 'gold'
                        ? 'border-[#e0a800] bg-[#fffbeb]'
                        : b.tier === 'silver'
                        ? 'border-[#94a3b8] bg-[#f8fafc]'
                        : 'border-[#b46a34] bg-[#fdf4ec]';
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setSelectedBadgeDetail(b)}
                          className="flex flex-col items-center text-center gap-1.5 cursor-pointer group"
                        >
                          <div className="relative pt-1 pb-1">
                            <div
                              className={`w-18 h-18 rounded-[22px] rounded-b-[32px] flex items-center justify-center text-3xl border-[3px] shadow-2xs transition-transform group-active:scale-95 ${tierRim}`}
                            >
                              <span className={!b.isUnlocked ? 'grayscale opacity-40' : ''}>{b.icon}</span>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-[#202320] truncate w-full">{b.title}</span>
                          {b.isUnlocked ? (
                            <span className="text-[10px] font-semibold text-[#6d8911] tabular-nums">
                              {getTierBadgeLabel(b.tier)}
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-[#8c948a]">
                              미획득
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {/* Inline Badge Detail Modal (47 / 48) - 이진 획득 상태만 표시 */}
          {selectedBadgeDetail && (
            <div
              className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/50 backdrop-blur-xs"
              onClick={() => setSelectedBadgeDetail(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[360px] bg-white rounded-t-[28px] sm:rounded-[28px] px-5 pt-3 pb-6 shadow-2xl border border-[#e6e9e5] space-y-4"
              >
                <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto sm:hidden" />
                <div>
                  <h4 className="text-[20px] font-bold text-[#202320]">{selectedBadgeDetail.title}</h4>
                  <p className="text-xs text-[#626961] mt-0.5 tabular-nums">
                    {getTierBadgeLabel(selectedBadgeDetail.tier)} · {selectedBadgeDetail.category} · +
                    {selectedBadgeDetail.xpReward} XP
                  </p>
                </div>

                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 rounded-[22px] bg-[#f4f5f4] border border-[#e6e9e5] flex items-center justify-center text-4xl shrink-0">
                    <span className={!selectedBadgeDetail.isUnlocked ? 'grayscale opacity-40' : ''}>
                      {selectedBadgeDetail.icon}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-xs text-[#202320] leading-snug">{selectedBadgeDetail.desc}</p>
                    {isOwnAccount && (
                      <div className="pt-0.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            selectedBadgeDetail.isUnlocked
                              ? 'bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]'
                              : 'bg-[#f4f5f4] text-[#8c948a]'
                          }`}
                        >
                          {selectedBadgeDetail.isUnlocked ? '획득 완료' : '미획득'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-[#f4f5f4] rounded-2xl p-3 space-y-1">
                  <span className="text-[11px] font-bold text-[#8c948a] block">TIP</span>
                  <p className="text-xs text-[#202320]">{selectedBadgeDetail.tip}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedBadgeDetail(null)}
                  className="w-full h-13 bg-black text-white rounded-2xl text-[15px] font-bold cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   신고 내역 시드 데이터 & 68c 신고 처리 상세 모달
   ============================================================================ */
export const INITIAL_REPORT_HISTORY_ITEMS: ReportHistoryItem[] = [];

/* ============================================================================
   68c 신고 처리 결과 알림 상세 팝업
   ============================================================================ */
export const ReportOutcomeDetailModal: React.FC<{
  report: ReportHistoryItem | null;
  onClose: () => void;
}> = ({ report, onClose }) => {
  if (!report) return null;

  const isHidden = report.status === 'resolved_hidden';
  const isKept = report.status === 'resolved_kept';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="w-full max-w-sm bg-white rounded-[28px] shadow-2xl border border-[#e6e9e5] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center text-[#202320]">
                <Flag className="w-4 h-4" />
              </div>
              <h3 className="text-[16px] font-bold text-[#202320]">신고 처리 결과</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#f4f5f4] flex items-center justify-center text-[#202320] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-[#fafbfa] border border-[#eff1ee] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#202320]">{report.targetTitle}</span>
              {isHidden ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#ebebeb] text-[#202320] text-[11px] font-bold">
                  숨김 처리
                </span>
              ) : isKept ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#d2f347] text-[#202320] text-[11px] font-bold">
                  유지
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] text-[11px] font-bold">
                  검토 중
                </span>
              )}
            </div>
            <p className="text-[13px] text-[#202320] font-semibold">{report.detail}</p>
            <div className="text-[11px] text-[#8c948a] pt-1">
              신고 사유: {report.reason} · 접수일 {report.date}
            </div>
          </div>

          <p className="text-xs text-[#8c948a] leading-relaxed">
            모아로그는 생물과 모든 탐험가가 안전하게 자연을 관찰할 수 있도록 24시간 커뮤니티 가이드라인을 운영하고 있습니다.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="w-full h-12 rounded-xl bg-black text-white text-[14px] font-bold active:scale-[0.99] cursor-pointer"
          >
            확인
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   39 / 63 즐겨찾기 모달 (39 메모 / 63 장소 / 40 & 63b 빈 상태 / 39c & 63c 재시도)
   ============================================================================ */
export interface FavoritesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'memo' | 'place';
  memos: CommunityMemo[];
  bookmarkedMemoIds: string[];
  bookmarkedPlaceIds: string[];
  onSelectMemo: (memo: CommunityMemo) => void;
  onSelectPlace: (place: BioBlitzCenter) => void;
  onRemoveBookmarkMemo: (memoId: string) => void;
  onRemoveBookmarkPlace: (placeId: string) => void;
  onExploreMap: () => void;
}

export const FavoritesModal: React.FC<FavoritesModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'memo',
  memos,
  bookmarkedMemoIds,
  bookmarkedPlaceIds,
  onSelectMemo,
  onSelectPlace,
  onRemoveBookmarkMemo,
  onRemoveBookmarkPlace,
  onExploreMap,
}) => {
  const [activeTab, setActiveTab] = useState<'memo' | 'place'>(initialTab);
  const [isSimulatedError, setIsSimulatedError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setIsSimulatedError(false);
    }
  }, [isOpen, initialTab]);

  const allKnownPlaces = useMemo(() => {
    return buildDynamicExplorePlaces([], memos, []);
  }, [memos, isOpen]);

  if (!isOpen) return null;

  const savedMemos = memos.filter((m) => bookmarkedMemoIds.includes(m.id));
  const savedPlaces = allKnownPlaces.filter((h) => bookmarkedPlaceIds.includes(h.id));

  const handleRetry = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setIsSimulatedError(false);
    }, 600);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header (39 / 63) */}
          <div className="px-4 pt-3 pb-0 bg-[#fbfbfb] shrink-0 border-b border-[#efefef]">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
                aria-label="뒤로"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h3 className="text-[17px] font-bold text-[#202320]">즐겨찾기</h3>
              <div className="w-10" />
            </div>

            {/* Tabs: 저장한 메모 (39) vs 찜한 탐사지 (63) */}
            <div className="flex border-b border-[#e6e9e5] relative">
              <button
                type="button"
                onClick={() => setActiveTab('memo')}
                className={`flex-1 py-3 text-center text-[15px] font-bold transition-colors cursor-pointer relative ${
                  activeTab === 'memo' ? 'text-[#202320]' : 'text-[#8c948a]'
                }`}
              >
                저장한 메모
                {activeTab === 'memo' && (
                  <motion.div
                    layoutId="fav-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#202320]"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('place')}
                className={`flex-1 py-3 text-center text-[15px] font-bold transition-colors cursor-pointer relative ${
                  activeTab === 'place' ? 'text-[#202320]' : 'text-[#8c948a]'
                }`}
              >
                찜한 장소
                {activeTab === 'place' && (
                  <motion.div
                    layoutId="fav-tab-indicator"
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#202320]"
                  />
                )}
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 scrollbar-none">
            {isLoading ? (
              /* 39d / 63d Skeleton Loading */
              <div className="space-y-4 pt-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="flex items-center gap-3 animate-pulse">
                    <div className="w-12 h-12 rounded-2xl bg-[#eaede9] shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-[#eaede9] rounded w-1/3" />
                      <div className="h-3 bg-[#eaede9] rounded w-2/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : isSimulatedError ? (
              /* 39c / 63c Error State */
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-4 space-y-4">
                <Wifi className="w-12 h-12 text-[#8c948a] stroke-[1.5]" />
                <div>
                  <h4 className="text-[17px] font-bold text-[#202320]">즐겨찾기를 불러오지 못했어요</h4>
                  <p className="text-xs text-[#8c948a] mt-1 whitespace-pre-line leading-relaxed">
                    네트워크 연결을 확인한 뒤{'\n'}다시 시도해 주세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="px-6 py-3 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer active:scale-95"
                >
                  다시 시도
                </button>
              </div>
            ) : activeTab === 'memo' ? (
              savedMemos.length === 0 ? (
                /* 40 Empty State */
                <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-4 space-y-4">
                  <Bookmark className="w-12 h-12 text-[#8c948a] stroke-[1.5] fill-transparent" />
                  <div>
                    <h4 className="text-[17px] font-bold text-[#202320]">아직 즐겨찾기한 메모가 없어요</h4>
                    <p className="text-xs text-[#8c948a] mt-1 whitespace-pre-line leading-relaxed">
                      마음에 드는 메모의 북마크를 눌러{'\n'}여기에 모아 보세요.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onExploreMap();
                    }}
                    className="px-6 py-3.5 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer active:scale-95"
                  >
                    탐험맵 둘러보기
                  </button>
                </div>
              ) : (
                /* 39 Memo List */
                <div className="divide-y divide-[#f4f5f4]">
                  {savedMemos.map((memo) => (
                    <div
                      key={memo.id}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-[#f4f5f4]/50 rounded-2xl px-2 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectMemo(memo);
                        }}
                        className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        {memo.photoUrl ? (
                          <img
                            src={memo.photoUrl}
                            alt={memo.speciesKoreanName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-2xl object-cover shrink-0 bg-[#f4f5f4]"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] border border-[#e6e9e5] flex items-center justify-center shrink-0">
                            <Camera className="w-5 h-5 text-[#8c948a]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="text-[15px] font-bold text-[#202320] truncate">
                            {memo.speciesKoreanName}
                          </h4>
                          <p className="text-xs text-[#8c948a] truncate mt-0.5">
                            {memo.category ? getSpeciesTaxonomyCategoryLabel(memo.category) : '생물'} · {memo.authorName} ·{' '}
                            {memo.isProtectedSpecies ? memo.regionLabel : memo.placeName}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-[#8c948a] tabular-nums">{memo.createdAt}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmarkMemo(memo.id)}
                          className="p-1.5 text-[#8c948a] hover:text-[#ff5100] cursor-pointer"
                          aria-label="즐겨찾기 해제"
                        >
                          <Bookmark className="w-4 h-4 fill-current text-[#202320]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : savedPlaces.length === 0 ? (
              /* 63b Empty State */
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-4 space-y-4">
                <MapPin className="w-12 h-12 text-[#8c948a] stroke-[1.5]" />
                <div>
                  <h4 className="text-[17px] font-bold text-[#202320]">아직 찜한 장소가 없어요</h4>
                  <p className="text-xs text-[#8c948a] mt-1 whitespace-pre-line leading-relaxed">
                    다시 가보고 싶은 다른 탐험가의{'\n'}관찰 장소를 북마크해 모아 보세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExploreMap();
                  }}
                  className="px-6 py-3.5 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer active:scale-95"
                >
                  탐험맵 둘러보기
                </button>
              </div>
            ) : (
              /* 63 Place List */
              <div className="space-y-2.5">
                {savedPlaces.map((place) => {
                  const placeMemosCount = memos.filter(
                    (m) =>
                      !m.isProtectedSpecies &&
                      (m.placeName === place.name ||
                        m.placeName.includes(place.name.split(' ')[0]) ||
                        haversineKm(place.lat, place.lng, m.lat, m.lng) <= 1.5)
                  ).length;
                  return (
                    <div
                      key={place.id}
                      className="p-4 rounded-2xl bg-[#fafbfa] border border-[#eff1ee] flex items-center justify-between gap-3 hover:bg-[#f4f5f4] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectPlace(place);
                        }}
                        className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <MapPin className="w-5 h-5 text-[#202320] shrink-0" />
                        <div className="min-w-0">
                          <h4 className="text-[15px] font-bold text-[#202320] truncate">{place.name}</h4>
                          <p className="text-xs text-[#8c948a] truncate mt-0.5">
                            기록 {placeMemosCount}개 · {place.habitatType}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRemoveBookmarkPlace(place.id)}
                          className="p-1 text-[#8c948a] hover:text-[#ff5100] cursor-pointer"
                          aria-label="장소 즐겨찾기 해제"
                        >
                          <Bookmark className="w-4 h-4 fill-current text-[#202320]" />
                        </button>
                        <ChevronRight className="w-4 h-4 text-[#8c948a]" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   39b / 40b 좋아요한 메모 모달 (즐겨찾기와 별도 · 내가 하트 누른 메모 목록)
   ============================================================================ */
export interface LikedMemosModalProps {
  isOpen: boolean;
  onClose: () => void;
  memos: CommunityMemo[];
  onSelectMemo: (memo: CommunityMemo) => void;
  onUnlikeMemo: (memoId: string) => void;
  onExploreMap: () => void;
}

export const LikedMemosModal: React.FC<LikedMemosModalProps> = ({
  isOpen,
  onClose,
  memos,
  onSelectMemo,
  onUnlikeMemo,
  onExploreMap,
}) => {
  if (!isOpen) return null;

  const likedMemos = memos.filter((m) => Boolean(m.likedByMe));

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 pt-3 pb-3 bg-[#fbfbfb] shrink-0 border-b border-[#efefef] flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320]">좋아요한 메모</h3>
            <div className="w-10" />
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 scrollbar-none">
            {likedMemos.length === 0 ? (
              /* 40b Empty State */
              <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-4 space-y-4">
                <Heart className="w-12 h-12 text-[#8c948a] stroke-[1.5]" />
                <div>
                  <h4 className="text-[17px] font-bold text-[#202320]">아직 좋아요한 메모가 없어요</h4>
                  <p className="text-xs text-[#8c948a] mt-1 whitespace-pre-line leading-relaxed">
                    마음에 드는 탐험 메모에 하트를 눌러{'\n'}여기에 모아 보세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExploreMap();
                  }}
                  className="px-6 py-3.5 rounded-xl bg-black text-white text-[14px] font-bold cursor-pointer active:scale-95"
                >
                  탐험맵 둘러보기
                </button>
              </div>
            ) : (
              /* 39b Liked Memo List */
              <div className="divide-y divide-[#f4f5f4]">
                {likedMemos.map((memo) => (
                  <div
                    key={memo.id}
                    className="py-3 flex items-center justify-between gap-3 hover:bg-[#f4f5f4]/50 rounded-2xl px-2 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectMemo(memo);
                      }}
                      className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      {memo.photoUrl ? (
                        <img
                          src={memo.photoUrl}
                          alt={memo.speciesKoreanName}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-2xl object-cover shrink-0 bg-[#f4f5f4]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] border border-[#e6e9e5] flex items-center justify-center shrink-0">
                          <Camera className="w-5 h-5 text-[#8c948a]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h4 className="text-[15px] font-bold text-[#202320] truncate">
                          {memo.speciesKoreanName}
                        </h4>
                        <p className="text-xs text-[#8c948a] truncate mt-0.5">
                          {memo.category ? getSpeciesTaxonomyCategoryLabel(memo.category) : '생물'} · {memo.authorName} ·{' '}
                          {memo.isProtectedSpecies ? memo.regionLabel : memo.placeName}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-[#8c948a] tabular-nums">{memo.createdAt}</span>
                      <button
                        type="button"
                        onClick={() => onUnlikeMemo(memo.id)}
                        className="p-1.5 text-[#ff5100] hover:opacity-80 cursor-pointer"
                        aria-label="좋아요 취소"
                      >
                        <Heart className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   41 내 메모 관리 모달 (선택 삭제 · 체크박스 · 하단 "N개 삭제하기" 블랙 버튼)
   ============================================================================ */
export interface ManageMemosModalProps {
  isOpen: boolean;
  onClose: () => void;
  memos: CommunityMemo[];
  onDeleteMemos: (memoIds: string[]) => void;
  onSelectMemo?: (memo: CommunityMemo) => void;
}

export const ManageMemosModal: React.FC<ManageMemosModalProps> = ({
  isOpen,
  onClose,
  memos,
  onDeleteMemos,
  onSelectMemo,
}) => {
  const ownMemos = useMemo(() => memos.filter((m) => m.authorId === 'me'), [memos]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen) setSelectedIds(new Set());
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    onDeleteMemos(Array.from(selectedIds));
    setSelectedIds(new Set());
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header (41) */}
          <div className="px-4 pt-3 pb-3 border-b border-[#efefef] bg-[#fbfbfb] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320]">내 메모 관리</h3>
            <div className="w-10" />
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 scrollbar-none divide-y divide-[#f4f5f4]">
            {ownMemos.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center text-[#8c948a] text-xs">
                아직 작성한 탐사 메모가 없어요.
              </div>
            ) : (
              ownMemos.map((memo) => {
                const isSelected = selectedIds.has(memo.id);
                return (
                  <div
                    key={memo.id}
                    onClick={() => toggleSelect(memo.id)}
                    className="py-3.5 flex items-center gap-3.5 cursor-pointer select-none"
                  >
                    {/* Checkbox (41) */}
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-black text-white'
                          : 'border border-[#c4c7c3] bg-white'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <Check className="w-3.5 h-3.5 text-transparent stroke-[2]" />
                      )}
                    </div>

                    {/* Thumbnail */}
                    {memo.photoUrl ? (
                      <img
                        src={memo.photoUrl}
                        alt={memo.speciesKoreanName}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-2xl object-cover shrink-0 bg-[#f4f5f4]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-[#f4f5f4] border border-[#e6e9e5] flex items-center justify-center shrink-0">
                        <Camera className="w-5 h-5 text-[#8c948a]" />
                      </div>
                    )}

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-[15px] font-bold text-[#202320] truncate">
                          {memo.speciesKoreanName}
                        </h4>
                        {memo.isProtectedSpecies && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f4fbdd] text-[#6d8911] shrink-0">
                            🛡️ 위치 보호
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8c948a] truncate mt-0.5">
                        {memo.category ? getSpeciesTaxonomyCategoryLabel(memo.category) : '생물'} ·{' '}
                        {memo.isProtectedSpecies ? memo.regionLabel : memo.placeName} · {memo.createdAt}
                      </p>
                    </div>

                    <span className="text-xs text-[#8c948a] shrink-0 tabular-nums">
                      {memo.createdAt}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Fixed Action Button (41) */}
          <div className="p-4 bg-[#fbfbfb] border-t border-[#efefef] shrink-0">
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={handleDeleteSelected}
              className={`w-full h-13 rounded-2xl font-bold text-[15px] flex items-center justify-center transition-all cursor-pointer ${
                selectedIds.size > 0
                  ? 'bg-black text-white active:scale-[0.99]'
                  : 'bg-[#e6e9e5] text-[#8c948a] cursor-not-allowed'
              }`}
            >
              {selectedIds.size > 0 ? `${selectedIds.size}개 삭제하기` : '삭제할 메모를 선택해 주세요'}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   67 / 68c 알림 모달 (새 알림 · 이전 알림 · 모두 읽음 · 신고 처리 결과 68c 배지)
   ============================================================================ */
export interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: MapNotification[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onSelectMemoById: (memoId: string) => void;
  onOpenAttendanceModal?: () => void;
  onOpenReportHistory?: () => void;
  onOpenNotificationSettings?: () => void;
  showCommunity: boolean;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onSelectMemoById,
  onOpenAttendanceModal,
  onOpenNotificationSettings,
}) => {
  const [selectedReportOutcome, setSelectedReportOutcome] = useState<ReportHistoryItem | null>(null);

  if (!isOpen) return null;

  const unreadNotifs = notifications.filter((n) => !n.isRead);
  const readNotifs = notifications.filter((n) => n.isRead);

  const getNotifIcon = (type: MapNotification['type']) => {
    switch (type) {
      case 'comment':
        return MessageCircle;
      case 'like':
        return Heart;
      case 'nearby':
        return MapPin;
      case 'safety':
        return Flag;
      default:
        return Sparkles;
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header (67) */}
          <div className="px-4 pt-3 pb-3 border-b border-[#efefef] bg-[#fbfbfb] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320]">알림</h3>
            {onOpenNotificationSettings ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNotificationSettings();
                }}
                className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
                aria-label="알림 설정"
              >
                <Settings className="w-4.5 h-4.5" />
              </button>
            ) : (
              <div className="w-10" />
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-none">
            {/* 새 알림 (67) */}
            {unreadNotifs.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-[17px] font-bold text-[#202320]">새 알림</h4>
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="text-xs font-semibold text-[#8c948a] hover:text-[#202320] cursor-pointer"
                  >
                    모두 읽음
                  </button>
                </div>

                <div className="divide-y divide-[#f4f5f4]">
                  {unreadNotifs.map((notif) => {
                    const Icon = getNotifIcon(notif.type);
                    const isReportOutcome = notif.title.includes('신고');
                    const isHidden = notif.body.includes('숨김');

                    return (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          onMarkNotificationRead(notif.id);
                          if (isReportOutcome) {
                            setSelectedReportOutcome({
                              id: notif.id,
                              targetTitle: notif.title,
                              reason: '가이드라인 검토',
                              date: notif.createdAt,
                              status: isHidden ? 'resolved_hidden' : 'resolved_kept',
                              statusLabel: isHidden ? '조치 완료' : '문제 없음으로 판단',
                              detail: notif.body,
                            });
                            return;
                          }
                          if (notif.targetMemoId) {
                            onClose();
                            onSelectMemoById(notif.targetMemoId);
                            return;
                          }
                          if (notif.title.includes('출석')) {
                            onClose();
                            onOpenAttendanceModal?.();
                          }
                        }}
                        className="w-full py-3.5 px-1 flex items-start justify-between gap-3 text-left cursor-pointer hover:bg-[#f4f5f4]/50 rounded-2xl transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#f4f5f4] text-[#202320] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[14px] font-bold text-[#202320]">{notif.title}</span>
                              {isReportOutcome && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isHidden
                                      ? 'bg-[#ebebeb] text-[#202320]'
                                      : 'bg-[#d2f347] text-[#202320]'
                                  }`}
                                >
                                  {isHidden ? '숨김 처리' : '유지'}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#626961] mt-0.5 leading-relaxed">{notif.body}</p>
                            <span className="text-[11px] font-semibold text-[#8c948a] mt-1 block">
                              {notif.createdAt}
                            </span>
                          </div>
                        </div>
                        <span className="w-2 h-2 rounded-full bg-[#ff5100] shrink-0 mt-2" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 이전 알림 (67) */}
            <div className="space-y-3">
              <h4 className="text-[17px] font-bold text-[#202320]">이전 알림</h4>
              {readNotifs.length === 0 ? (
                <p className="text-xs text-[#8c948a] py-4">이전 알림이 없어요.</p>
              ) : (
                <div className="divide-y divide-[#f4f5f4]">
                  {readNotifs.map((notif) => {
                    const Icon = getNotifIcon(notif.type);
                    return (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          if (notif.targetMemoId) {
                            onClose();
                            onSelectMemoById(notif.targetMemoId);
                          }
                        }}
                        className="w-full py-3.5 px-1 flex items-start justify-between gap-3 text-left cursor-pointer hover:bg-[#f4f5f4]/50 rounded-2xl transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#f4f5f4] text-[#202320] flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-[14px] font-bold text-[#202320] block">{notif.title}</span>
                            <p className="text-xs text-[#626961] mt-0.5 leading-relaxed">{notif.body}</p>
                            <span className="text-[11px] font-semibold text-[#8c948a] mt-1 block">
                              {notif.createdAt}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* 68c 신고 결과 팝업 */}
      <ReportOutcomeDetailModal
        report={selectedReportOutcome}
        onClose={() => setSelectedReportOutcome(null)}
      />
    </AnimatePresence>
  );
};

/* ============================================================================
   68 신고 내역 모달 (상태 배지 · 검토 중 / 조치 완료 / 문제 없음 판단)
   ============================================================================ */
export interface ReportHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ReportHistoryModal: React.FC<ReportHistoryModalProps> = ({ isOpen, onClose }) => {
  const [selectedOutcome, setSelectedOutcome] = useState<ReportHistoryItem | null>(null);
  const reportItems = useMemo(() => (isOpen ? loadStoredReportHistory() : []), [isOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header (68) */}
          <div className="px-4 pt-3 pb-3 border-b border-[#efefef] bg-[#fbfbfb] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320]">신고 내역</h3>
            <div className="w-10" />
          </div>

          {/* List of reports (68) */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-none">
            {reportItems.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Flag className="w-9 h-9 text-[#b8beb6] mx-auto stroke-[1.5]" />
                <p className="text-[15px] font-bold text-[#202320]">접수한 신고 내역이 없어요</p>
                <p className="text-xs text-[#8c948a]">
                  커뮤니티 메모나 댓글을 신고하면 이곳에서 처리 현황을 확인할 수 있어요.
                </p>
              </div>
            ) : (
              reportItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedOutcome(item)}
                  className="w-full p-4 rounded-2xl bg-[#fafbfa] border border-[#eff1ee] flex items-center justify-between gap-3 text-left hover:bg-[#f4f5f4] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Flag className="w-5 h-5 text-[#202320] shrink-0" />
                    <div className="min-w-0">
                      <h4 className="text-[15px] font-bold text-[#202320] truncate">{item.targetTitle}</h4>
                      <p className="text-xs text-[#8c948a] truncate mt-0.5">
                        {item.reason} · {item.date} · {item.statusLabel}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#8c948a] shrink-0" />
                </button>
              ))
            )}
          </div>
        </motion.div>
      </div>

      <ReportOutcomeDetailModal
        report={selectedOutcome}
        onClose={() => setSelectedOutcome(null)}
      />
    </AnimatePresence>
  );
};

/* ============================================================================
   69 탐험 수칙 모달 (생물에게도, 다른 탐험가에게도 안전한 기록)
   ============================================================================ */
export const ExplorerRulesModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  const rules = [
    {
      num: 1,
      title: '가까이 가지 말고 멀리서 관찰해요',
      desc: '생물이 놀라지 않도록 거리를 두고 촬영해요.',
    },
    {
      num: 2,
      title: '둥지·번식지는 정확한 위치를 숨겨요',
      desc: '보호가 필요한 곳은 대략적 위치만 공개해요.',
    },
    {
      num: 3,
      title: '채집하거나 옮기지 않아요',
      desc: '식물과 곤충은 있던 자리에 그대로 둬요.',
    },
    {
      num: 4,
      title: '개인정보가 보이지 않게 올려요',
      desc: '얼굴, 집 주소, 차량 번호가 나온 사진은 피해요.',
    },
    {
      num: 5,
      title: '다른 사람의 기록을 존중해요',
      desc: '욕설·비하·홍보 댓글은 신고 대상이에요.',
    },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header (69) */}
          <div className="px-4 pt-3 pb-3 border-b border-[#efefef] bg-[#fbfbfb] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320]">탐험 수칙</h3>
            <div className="w-10" />
          </div>

          <div className="p-5 overflow-y-auto space-y-5 scrollbar-none flex-1">
            <div>
              <h2 className="text-[20px] font-bold text-[#202320] leading-tight">
                생물에게도, 다른 탐험가에게도 안전한 기록
              </h2>
              <p className="text-xs text-[#8c948a] mt-1.5">
                아래 수칙을 지키면 모두가 오래 즐길 수 있어요.
              </p>
            </div>

            <div className="space-y-3">
              {rules.map((rule) => (
                <div
                  key={rule.num}
                  className="p-4 rounded-2xl bg-[#fafbfa] border border-[#eff1ee] flex items-start gap-3.5"
                >
                  <div className="w-7 h-7 rounded-full bg-[#dcf348] text-[#202320] font-bold text-xs flex items-center justify-center shrink-0">
                    {rule.num}
                  </div>
                  <div>
                    <h4 className="text-[15px] font-bold text-[#202320]">{rule.title}</h4>
                    <p className="text-xs text-[#8c948a] mt-0.5 leading-relaxed">{rule.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   58 탐험맵 설정 모달 (공개·프라이버시 / 위치 / 탐험맵 알림 통합)
   ============================================================================ */
export interface MapSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userAccount?: UserAccount;
  userStats?: UserStats;
  onUpdateStats?: (patch: Partial<UserStats>) => void;
  onUpdateMapSettings?: (patch: NonNullable<UserStats['mapSettings']>) => void;
  onTogglePushDiscoveryAlerts?: () => void;
  hideProtectedLocations?: boolean;
  onToggleHideProtected?: () => void;
  blockedUserIds?: string[];
  onUnblockUser?: (userId: string) => void;
  locationPermissionDenied?: boolean;
  onRequestLocationPermission?: () => void;
  onOpenNotificationSettings?: () => void;
  showCommunity: boolean;
  onRequireSoonOpen?: (key: SoonOpenFeatureKey) => void;
  onShowToast?: (msg: string) => void;
}

export const MapSettingsModal: React.FC<MapSettingsModalProps> = ({
  isOpen,
  onClose,
  userAccount,
  userStats,
  onUpdateStats,
  onUpdateMapSettings,
  blockedUserIds = [],
  onUnblockUser,
  showCommunity,
  onRequireSoonOpen,
  onShowToast,
}) => {
  const [subView, setSubView] = useState<'main' | 'visibility' | 'blocked'>('main');

  useEffect(() => {
    if (!isOpen) setSubView('main');
  }, [isOpen]);

  if (!isOpen) return null;

  const { under14 } = getAppFeatureFlags(userAccount);
  const captureRecordsPublicOn = userStats?.captureRecordsPublic !== false;
  const badgeHistoryPublicOn = userStats?.badgeHistoryPublic !== false;
  const hideFromRankingOn = Boolean(userStats?.hideFromRanking);
  const defaultVisibility: MemoVisibility = userStats?.mapSettings?.defaultVisibility || 'public';
  const shareLocationOn = userStats?.mapSettings?.shareLocation !== false;

  const renderToggle = (isOn: boolean, onClick: () => void, ariaLabel: string) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={isOn}
      className="min-h-[44px] flex items-center shrink-0 cursor-pointer"
    >
      <span
        className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center ${
          isOn ? 'bg-[#181a18] justify-end' : 'bg-[#e6e9e5] justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
      </span>
    </button>
  );

  const renderRadioDot = (selected: boolean) => (
    <span
      className={`w-5 h-5 rounded-full shrink-0 transition-colors ${
        selected ? 'border-[6px] border-[#181a18] bg-white' : 'border-2 border-[#c7ccc5]'
      }`}
    />
  );

  const headerTitle =
    subView === 'blocked'
      ? '차단한 탐험가'
      : subView === 'visibility'
      ? '공개 범위'
      : '탐험맵 설정';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/45 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[85vh] sm:max-w-xl bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 pt-3 pb-3 bg-[#fbfbfb] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => (subView !== 'main' ? setSubView('main') : onClose())}
              className="w-10 h-10 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[16px] font-bold text-[#202320]">{headerTitle}</h3>
            <div className="w-10" />
          </div>

          {subView === 'blocked' ? (
            <div className="p-4 overflow-y-auto space-y-2.5 flex-1 scrollbar-none">
              {blockedUserIds.length === 0 ? (
                <div className="py-16 text-center text-[13px] text-[#8c948a]">
                  차단한 탐험가가 없어요.
                </div>
              ) : (
                blockedUserIds.map((uid) => {
                  const blockedProfile = INITIAL_EXPLORER_PROFILES[uid];
                  return (
                    <div
                      key={uid}
                      className="p-4 rounded-2xl bg-white border border-[#e6e9e5] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-full flex items-center justify-center text-base shrink-0"
                          style={{ backgroundColor: blockedProfile?.avatarColor || '#f4f5f4' }}
                        >
                          {blockedProfile?.avatarEmoji || '🧭'}
                        </span>
                        <div className="min-w-0">
                          <span className="text-[14px] font-bold text-[#202320] block truncate">
                            {blockedProfile?.name || uid}
                          </span>
                          {blockedProfile && (
                            <span className="text-[11.5px] text-[#8c948a] block truncate">
                              {blockedProfile.handle} · {blockedProfile.titleBadge}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUnblockUser?.(uid)}
                        className="min-h-[44px] px-4 py-1.5 rounded-xl bg-[#f4f5f4] hover:bg-[#eaede9] text-[12.5px] font-bold text-[#202320] cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        해제
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          ) : subView === 'visibility' ? (
            <div className="px-4 py-3 space-y-4 flex-1 overflow-y-auto scrollbar-none">
              <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                {[
                  {
                    id: 'public' as const,
                    title: '전체 공개',
                    desc: '모든 탐험가가 지도와 목록에서 볼 수 있어요',
                  },
                  {
                    id: 'unlisted' as const,
                    title: '링크 있는 사람만',
                    desc: '링크를 받은 사람만 보고, 지도·목록에는 안 나와요',
                  },
                  {
                    id: 'private' as const,
                    title: '나만 보기',
                    desc: '내 탐험맵에서만 보여요',
                  },
                ].map((opt) => {
                  const selected = defaultVisibility === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onUpdateMapSettings?.({ defaultVisibility: opt.id });
                        onShowToast?.(`새 메모 기본 공개 범위를 '${opt.title}'로 설정했어요`);
                        setSubView('main');
                      }}
                      className="w-full min-h-[64px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#fbfbfb] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="text-[15px] font-medium text-[#202320] block">{opt.title}</span>
                        <span className="text-[12px] text-[#626961] mt-0.5 block">{opt.desc}</span>
                      </div>
                      {renderRadioDot(selected)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="px-4 pt-2 pb-6 overflow-y-auto space-y-6 flex-1 scrollbar-none">
              {/* 1. 새 메모 기본값 (I-20) */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-[#8c948a] px-1">새 메모 기본값</h4>
                <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                  {!under14 && (
                    <button
                      type="button"
                      onClick={() => setSubView('visibility')}
                      className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                    >
                      <span className="text-[15px] font-medium text-[#202320]">공개 범위</span>
                      <span className="text-[13.5px] text-[#626961] flex items-center gap-1 whitespace-nowrap">
                        {defaultVisibility === 'private'
                          ? '나만 보기'
                          : defaultVisibility === 'unlisted'
                          ? '링크 있는 사람만'
                          : '전체 공개'}
                        <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                      </span>
                    </button>
                  )}

                  <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 pr-2">
                      <span className="text-[15px] font-medium text-[#202320] block">위치 공유</span>
                      <span className="text-[12px] text-[#626961] mt-0.5 block">
                        새 메모의 위치를 지도에 보여 줘요
                      </span>
                    </div>
                    {renderToggle(
                      shareLocationOn,
                      () => {
                        const next = !shareLocationOn;
                        onUpdateMapSettings?.({ shareLocation: next });
                        onShowToast?.(next ? '새 메모 위치 공유가 켜졌어요' : '새 메모 위치 공유가 꺼졌어요');
                      },
                      '위치 공유'
                    )}
                  </div>
                </div>
              </div>

              {/* 2. 공개 · 차단 (I-20) */}
              {under14 ? (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#8c948a] px-1">공개 · 차단</h4>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] px-4 py-3.5 space-y-1">
                    <span className="text-[15px] font-medium text-[#202320] block">만 14세 미만 보호 적용 중</span>
                    <span className="text-[12px] text-[#626961] block leading-relaxed">
                      만 14세 미만 계정은 안전 정책상 포착 기록 · 뱃지 · 랭킹이 커뮤니티에 공개되지 않아요.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pb-2">
                  <h4 className="text-xs font-semibold text-[#8c948a] px-1">공개 · 차단</h4>
                  <div className="bg-white rounded-2xl border border-[#e6e9e5] divide-y divide-[#f2f4f0] overflow-hidden">
                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 pr-2">
                        <span className="text-[15px] font-medium text-[#202320] block">포착 기록 공개</span>
                        <span className="text-[12px] text-[#626961] mt-0.5 block">
                          끄면 포착 기록과 수집 종 수를 나만 봐요
                        </span>
                      </div>
                      {renderToggle(
                        captureRecordsPublicOn,
                        () => {
                          const next = !captureRecordsPublicOn;
                          onUpdateStats?.({ captureRecordsPublic: next });
                          onShowToast?.(next ? '포착 기록이 공개되었습니다' : '포착 기록이 비공개로 전환되었습니다');
                        },
                        '포착 기록 공개'
                      )}
                    </div>

                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 pr-2">
                        <span className="text-[15px] font-medium text-[#202320] block">뱃지 이력 공개</span>
                        <span className="text-[12px] text-[#626961] mt-0.5 block">
                          커뮤니티에 내가 얻은 뱃지를 보여 줘요
                        </span>
                      </div>
                      {renderToggle(
                        badgeHistoryPublicOn,
                        () => {
                          const next = !badgeHistoryPublicOn;
                          onUpdateStats?.({ badgeHistoryPublic: next });
                          onShowToast?.(next ? '뱃지 이력이 공개되었습니다' : '뱃지 이력이 비공개로 전환되었습니다');
                        },
                        '뱃지 이력 공개'
                      )}
                    </div>

                    <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 pr-2">
                        <span className="text-[15px] font-medium text-[#202320] block">
                          랭킹에서 숨기기{!showCommunity ? ' · 준비 중' : ''}
                        </span>
                        <span className="text-[12px] text-[#626961] mt-0.5 block">
                          랭킹에 내 이름이 나타나지 않아요
                        </span>
                      </div>
                      {showCommunity ? (
                        renderToggle(
                          hideFromRankingOn,
                          () => {
                            onUpdateStats?.({ hideFromRanking: !hideFromRankingOn });
                            onShowToast?.('설정이 저장되었습니다');
                          },
                          '랭킹에서 숨기기'
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRequireSoonOpen?.('ranking')}
                          className="px-3 py-1.5 rounded-xl bg-[#f4f5f4] text-[12px] font-bold text-[#626961] shrink-0 cursor-pointer"
                        >
                          안내
                        </button>
                      )}
                    </div>

                    {showCommunity && (
                      <button
                        type="button"
                        onClick={() => setSubView('blocked')}
                        className="w-full min-h-[54px] px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fbfbfb] transition-colors cursor-pointer"
                      >
                        <span className="text-[15px] font-medium text-[#202320]">차단한 탐험가</span>
                        <span className="text-[13.5px] text-[#626961] flex items-center gap-1 tabular-nums whitespace-nowrap">
                          {blockedUserIds.length}명
                          <ChevronRight className="w-4 h-4 text-[#9ca39a]" />
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   H-11 탐험 랭킹 모달
   ============================================================================ */
export interface ExplorerRankingModalProps {
  isOpen: boolean;
  onClose: () => void;
  userAccount?: UserAccount;
  userStats?: UserStats;
  collectedCount?: number;
  ownMemosCount: number;
  explorerProfiles: Record<string, ExplorerProfile>;
  onSelectExplorer?: (explorerId: string) => void;
}

export const ExplorerRankingModal: React.FC<ExplorerRankingModalProps> = ({
  isOpen,
  onClose,
  userAccount,
  userStats,
  collectedCount = 0,
  ownMemosCount,
  explorerProfiles,
  onSelectExplorer,
}) => {
  if (!isOpen) return null;

  const { under14, communityActive } = getAppFeatureFlags(userAccount);
  const myExp = Math.max(userStats?.exp || 0, collectedCount * NEW_SPECIES_XP_REWARD);
  const myLevel = getLevelFromXp(myExp);
  const myTitle = getTitleAdjectiveForLevel(myLevel);

  const rankingList = [
    ...(Object.values(explorerProfiles) as ExplorerProfile[]).map((p) => ({
      id: p.id,
      name: p.name,
      avatarEmoji: p.avatarEmoji,
      titleBadge: p.titleBadge,
      speciesCount: p.speciesCount,
      memoCount: p.memoCount,
      level: EXPLORER_LEVEL_RANKING_SEED[p.id] ?? Math.max(1, Math.floor(p.speciesCount / 3)),
      isMe: false,
    })),
    ...(communityActive && !userStats?.hideFromRanking && userAccount?.isLoggedIn
      ? [
          {
            id: 'me',
            name: userAccount.name,
            avatarEmoji: '🧭',
            titleBadge: `${myTitle} 탐험가`,
            speciesCount: collectedCount,
            memoCount: ownMemosCount,
            level: myLevel,
            isMe: true,
          },
        ]
      : []),
  ].sort((a, b) => b.speciesCount - a.speciesCount || b.level - a.level);

  const myRankIndex = rankingList.findIndex((r) => r.isMe);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#fbfbfb] sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-lg bg-[#fbfbfb] sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-4 pt-3 pb-3 border-b border-[#efefef] bg-[#fbfbfb] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-full bg-white border border-[#e6e9e5] flex items-center justify-center text-[#202320] cursor-pointer shadow-2xs"
              aria-label="뒤로"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-[17px] font-bold text-[#202320]">탐험 랭킹</h3>
            <div className="w-11" />
          </div>

          <div className="p-4 overflow-y-auto space-y-3.5 flex-1 scrollbar-none">
            {under14 ? (
              <div className="p-4 rounded-2xl bg-[#f4fbdd] border border-[#c4eb43] text-xs text-[#202320] space-y-1">
                <div className="font-bold text-[#6d8911] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>만 14세 미만 랭킹 읽기 전용 모드</span>
                </div>
                <p className="text-[11px] text-[#555c54] leading-relaxed">
                  다른 탐험가들의 순위를 구경할 수 있으며, 내 순위는 공개 랭킹에 노출되지 않아요.
                </p>
              </div>
            ) : myRankIndex >= 0 ? (
              <div className="p-4 rounded-2xl bg-black text-white flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-white/60 font-medium">내 탐험 랭킹</div>
                  <div className="text-[15px] font-bold mt-0.5 tabular-nums">
                    전체 {myRankIndex + 1}위 · Lv.{myLevel} {myTitle} 탐험가
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[16px] font-bold text-[#c4eb43] tabular-nums">{collectedCount}종</div>
                  <div className="text-[10px] text-white/60">도감 등록</div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-white border border-[#e6e9e5] text-xs text-[#626961]">
                로그인하면 내 도감 순위도 함께 집계돼요. 탐험가를 누르면 공개 메모와 뱃지를 구경할 수 있어요.
              </div>
            )}

            <div className="space-y-2">
              {rankingList.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectExplorer?.(item.id);
                  }}
                  className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    item.isMe
                      ? 'bg-[#f4fbdd] border-[#c4eb43] hover:border-[#a8d82a]'
                      : 'bg-white border-[#e6e9e5] hover:border-[#cfd4ce]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 text-center text-xs font-bold tabular-nums shrink-0 ${
                        idx < 3 ? 'text-[#202320]' : 'text-[#8c948a]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="w-9 h-9 rounded-full bg-[#f4f5f4] flex items-center justify-center text-base shrink-0">
                      {item.avatarEmoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-bold text-[#202320] truncate">
                          {item.name}
                          {item.isMe ? ' (나)' : ''}
                        </span>
                        <span className="text-[10px] font-semibold text-[#626961] tabular-nums shrink-0">
                          Lv.{item.level}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8c948a] truncate">{item.titleBadge}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-bold text-[#202320] tabular-nums">{item.speciesCount}종</div>
                      <div className="text-[10px] text-[#8c948a] tabular-nums">
                        메모 {item.memoCount}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#b8beb6]" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

/* ============================================================================
   MapMenuDrawerModal (상단 햄버거 ☰ 버튼 클릭 시 나타나는 메인 네비게이션 드로어)
   ============================================================================ */
export interface MapMenuDrawerModalProps {
  isOpen: boolean;
  onClose: () => void;
  userAccount?: UserAccount;
  userStats?: UserStats;
  collectedCount?: number;
  unreadNotificationsCount?: number;
  ownMemosCount?: number;
  savedItemsCount?: number;
  likedMemosCount?: number;
  onNavigate: (
    target: 'profile' | 'favorites' | 'liked_memos' | 'ranking' | 'manage_memos' | 'notifications' | 'reports' | 'rules' | 'settings'
  ) => void;
}

export const MapMenuDrawerModal: React.FC<MapMenuDrawerModalProps> = ({
  isOpen,
  onClose,
  userAccount,
  userStats,
  collectedCount = 0,
  unreadNotificationsCount = 0,
  ownMemosCount = 0,
  savedItemsCount = 0,
  likedMemosCount = 0,
  onNavigate,
}) => {
  if (!isOpen) return null;

  const { under14, communityActive, rankingActive } = getAppFeatureFlags(userAccount);
  const myExp = Math.max(userStats?.exp || 0, collectedCount * NEW_SPECIES_XP_REWARD);
  const myLevel = getLevelFromXp(myExp);
  const myTitle = getTitleAdjectiveForLevel(myLevel);

  const personaCategoryIcon =
    userStats?.persona === 'birder'
      ? '🐦'
      : userStats?.persona === 'botanist'
      ? '🌿'
      : userStats?.persona === 'entomologist'
      ? '🐝'
      : '🧭';

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
        <div className="fixed inset-0" onClick={onClose} />
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 280 }}
          className="relative w-full max-w-[328px] h-full bg-[#f7f8f7] shadow-2xl flex flex-col z-10 border-l border-[#e6e9e5]"
        >
          {/* Header */}
          <div className="px-4 pt-5 pb-3 flex items-center justify-between bg-[#f7f8f7]">
            <h3 className="text-[18px] font-bold text-[#202320] tracking-tight">탐험 메뉴</h3>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white hover:bg-[#eff1ee] border border-black/[0.05] shadow-2xs flex items-center justify-center text-[#202320] cursor-pointer"
              aria-label="탐험 메뉴 닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-1 space-y-5 scrollbar-none">
            {/* Clickable User Profile Card (I-01c / Under-14) */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('profile');
              }}
              className="w-full p-4 rounded-[20px] bg-white border border-black/[0.04] shadow-[0_1px_6px_rgba(0,0,0,0.03)] hover:bg-[#fcfdfc] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative w-12 h-12 rounded-full bg-[#fdf6dc] border border-[#e6e9e5] flex items-center justify-center text-lg font-bold text-[#202320] shrink-0">
                  {userAccount?.isLoggedIn && userAccount.name ? userAccount.name.slice(0, 1) : '🧭'}
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#eef0ec] border-2 border-white flex items-center justify-center text-[10px]">
                    {personaCategoryIcon}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[15.5px] font-bold text-[#202320] truncate">
                      {userAccount?.name || '탐험가'}
                    </span>
                    <span className="text-[12px] font-semibold text-[#8c948a] tabular-nums shrink-0">
                      Lv.{myLevel}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#8c948a] truncate mt-0.5">{myTitle} 탐험가</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#b5bab3] shrink-0" />
            </button>

            {under14 ? (
              <>
                {/* Under-14 Group 1: 소식 · 안내 */}
                <div className="space-y-2">
                  <span className="text-[12px] font-bold text-[#202320] px-0.5 block">소식 · 안내</span>
                  <div className="bg-white rounded-[20px] border border-black/[0.04] shadow-[0_1px_6px_rgba(0,0,0,0.03)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('notifications');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Bell className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">알림 내역</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {unreadNotificationsCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#ff5100] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                            {unreadNotificationsCount}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                      </div>
                    </button>
                  </div>
                </div>

                {/* Under-14 Group 2: 안내 · 설정 */}
                <div className="space-y-2 pb-4">
                  <span className="text-[12px] font-bold text-[#202320] px-0.5 block">안내 · 설정</span>
                  <div className="bg-white rounded-[20px] border border-black/[0.04] shadow-[0_1px_6px_rgba(0,0,0,0.03)] divide-y divide-[#f4f5f4] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('rules');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Info className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">탐험 수칙</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('settings');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Settings className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">탐험맵 설정</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Group 1: 탐험 둘러보기 */}
                <div className="space-y-2">
                  <span className="text-[12px] font-bold text-[#202320] px-0.5 block">탐험 둘러보기</span>
                  <div className="bg-white rounded-[20px] border border-black/[0.04] shadow-[0_1px_6px_rgba(0,0,0,0.03)] divide-y divide-[#f4f5f4] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('favorites');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Bookmark className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">즐겨찾기</span>
                      </div>
                      <span className="text-xs text-[#8c948a] flex items-center gap-1 tabular-nums">
                        {savedItemsCount > 0 ? `${savedItemsCount}개` : ''}
                        <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('liked_memos');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Heart className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">좋아요한 메모</span>
                      </div>
                      {communityActive ? (
                        <span className="text-xs text-[#8c948a] flex items-center gap-1 tabular-nums">
                          {likedMemosCount > 0 ? `${likedMemosCount}개` : ''}
                          <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]">
                            곧 열려요
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('ranking');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Trophy className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">탐험 랭킹</span>
                      </div>
                      {rankingActive ? (
                        <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                      ) : (
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]">
                            곧 열려요
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('manage_memos');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">내 메모 관리</span>
                      </div>
                      <span className="text-xs text-[#8c948a] flex items-center gap-1 tabular-nums">
                        {ownMemosCount > 0 ? `${ownMemosCount}개` : ''}
                        <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Group 2: 소식 · 안내 */}
                <div className="space-y-2">
                  <span className="text-[12px] font-bold text-[#202320] px-0.5 block">소식 · 안내</span>
                  <div className="bg-white rounded-[20px] border border-black/[0.04] shadow-[0_1px_6px_rgba(0,0,0,0.03)] divide-y divide-[#f4f5f4] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('notifications');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Bell className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">알림 내역</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {unreadNotificationsCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#ff5100] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                            {unreadNotificationsCount}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('reports');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Flag className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">신고 내역</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                    </button>
                  </div>
                </div>

                {/* Group 3: 안내 · 설정 */}
                <div className="space-y-2 pb-4">
                  <span className="text-[12px] font-bold text-[#202320] px-0.5 block">안내 · 설정</span>
                  <div className="bg-white rounded-[20px] border border-black/[0.04] shadow-[0_1px_6px_rgba(0,0,0,0.03)] divide-y divide-[#f4f5f4] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('rules');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Info className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">탐험 수칙</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate('settings');
                      }}
                      className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-[#fafbfa] cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <Settings className="w-4 h-4 text-[#202320]" />
                        <span className="text-[14px] font-semibold text-[#202320]">탐험맵 설정</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#b5bab3]" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

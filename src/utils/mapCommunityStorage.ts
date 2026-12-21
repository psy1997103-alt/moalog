import { CommunityMemo, Specimen } from '../types';
import { MAP_COMMUNITY_STORAGE_KEYS } from '../data/communityMapData';

export interface ClusterAreaGroup {
  id: string;
  centerLat: number;
  centerLng: number;
  memos: CommunityMemo[];
  specimens: Specimen[];
  publicEntries?: Array<{
    id: string;
    speciesKoreanName: string;
    speciesScientificName: string;
    category: Specimen['category'];
    photoUrl: string;
    lat: number;
    lng: number;
    regionLabel: string;
    isProtectedSpecies?: boolean;
  }>;
}

export interface RecentViewedSpeciesItem {
  id: string;
  kind: 'memo' | 'specimen';
  name: string;
  scientificName: string;
  subtitle: string;
  photoUrl: string;
  viewedAt: number;
}

export interface ReportHistoryItem {
  id: string;
  targetTitle: string;
  reason: string;
  date: string;
  status: 'pending' | 'resolved_hidden' | 'resolved_kept';
  statusLabel: '검토 중' | '조치 완료' | '문제 없음으로 판단';
  detail: string;
}

export const RECENT_SPECIES_KEY = 'moalog_map_recent_species_v1';

export function recordRecentViewedSpecies(item: Omit<RecentViewedSpeciesItem, 'viewedAt'>) {
  try {
    const raw = localStorage.getItem(RECENT_SPECIES_KEY);
    const list: RecentViewedSpeciesItem[] = raw ? JSON.parse(raw) : [];
    const next: RecentViewedSpeciesItem[] = [
      { ...item, viewedAt: Date.now() },
      ...list.filter((entry) => !(entry.id === item.id && entry.kind === item.kind)),
    ].slice(0, 10);
    localStorage.setItem(RECENT_SPECIES_KEY, JSON.stringify(next));
  } catch {}
}

export function loadStoredReportHistory(): ReportHistoryItem[] {
  try {
    const raw = localStorage.getItem(MAP_COMMUNITY_STORAGE_KEYS.REPORT_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendStoredReportHistory(item: ReportHistoryItem) {
  try {
    const prev = loadStoredReportHistory();
    const next = [item, ...prev].slice(0, 50);
    localStorage.setItem(MAP_COMMUNITY_STORAGE_KEYS.REPORT_HISTORY, JSON.stringify(next));
  } catch {}
}

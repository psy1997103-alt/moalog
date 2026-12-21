import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ChevronLeft,
  X,
  Camera,
  ChevronRight,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Specimen } from '../types';
import { getSpeciesTaxonomyCategoryLabel } from '../utils/speciesNameHelper';

function getLatestSpecimenTimestamp(sp: Specimen): number {
  const obs = sp.observations?.[0];
  const rawDate = obs?.date || '';
  if (!rawDate) return 0;
  const normalized = rawDate.replace(/\./g, '-');
  const parsed = Date.parse(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

const RECENT_ARCHIVE_SEARCHES_KEY = 'moalog_archive_recent_searches_v1';
const RECENT_ARCHIVE_VIEWED_KEY = 'moalog_archive_recent_viewed_ids_v1';

function parseRecentSearchTerms(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      const term =
        typeof item === 'string'
          ? item.trim()
          : item && typeof item === 'object' && typeof item.term === 'string'
            ? item.term.trim()
            : '';
      if (term && !seen.has(term)) {
        seen.add(term);
        out.push(term);
      }
    }
    return out.slice(0, 8);
  } catch {
    return [];
  }
}

function parseRecentViewedIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

interface ArchiveSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  specimens: Specimen[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectSpecimen: (specimen: Specimen) => void;
  communityActive?: boolean;
  onOpenExploreMap?: (query: string) => void;
}

export const ArchiveSearchModal: React.FC<ArchiveSearchModalProps> = ({
  isOpen,
  onClose,
  specimens,
  searchQuery,
  onSearchChange,
  onSelectSpecimen,
  communityActive = true,
  onOpenExploreMap,
}) => {
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const [isExpandedList, setIsExpandedList] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return parseRecentSearchTerms(localStorage.getItem(RECENT_ARCHIVE_SEARCHES_KEY));
    } catch {
      return [];
    }
  });
  const [recentViewedIds, setRecentViewedIds] = useState<string[]>(() => {
    try {
      return parseRecentViewedIds(localStorage.getItem(RECENT_ARCHIVE_VIEWED_KEY));
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (isOpen) {
      setLocalQuery(searchQuery);
      setIsExpandedList(false);
      try {
        setRecentSearches(parseRecentSearchTerms(localStorage.getItem(RECENT_ARCHIVE_SEARCHES_KEY)));
        setRecentViewedIds(parseRecentViewedIds(localStorage.getItem(RECENT_ARCHIVE_VIEWED_KEY)));
      } catch {}
    }
  }, [isOpen, searchQuery]);

  // Reset expand state whenever query changes
  useEffect(() => {
    setIsExpandedList(false);
  }, [localQuery]);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((t) => t !== clean)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_ARCHIVE_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((t) => t !== term);
      try {
        localStorage.setItem(RECENT_ARCHIVE_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_ARCHIVE_SEARCHES_KEY);
    } catch {}
  };

  const recordViewedSpecimenId = (id: string) => {
    setRecentViewedIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_ARCHIVE_VIEWED_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const collectedSpecimens = useMemo(() => {
    return specimens
      .filter((s) => s.isCollected && !s.isPending && !s.isDeleted)
      .sort((a, b) => getLatestSpecimenTimestamp(b) - getLatestSpecimenTimestamp(a));
  }, [specimens]);

  // Build recent viewed list: prioritize explicitly viewed IDs, fallback to latest collected up to 3
  const recentViewedSpecimens = useMemo(() => {
    if (collectedSpecimens.length === 0) return [];
    const byId = new Map<string, Specimen>(collectedSpecimens.map((sp) => [sp.id, sp]));
    const ordered: Specimen[] = [];
    const used = new Set<string>();

    recentViewedIds.forEach((id) => {
      const sp = byId.get(id);
      if (sp && !used.has(sp.id)) {
        ordered.push(sp);
        used.add(sp.id);
      }
    });

    for (const sp of collectedSpecimens) {
      if (ordered.length >= 3) break;
      if (!used.has(sp.id)) {
        ordered.push(sp);
        used.add(sp.id);
      }
    }
    return ordered.slice(0, 4);
  }, [collectedSpecimens, recentViewedIds]);

  // Aggregate ecological keywords (traitChips) by unique species count ('N종')
  const allKeywordCounts = useMemo(() => {
    const counts = new Map<string, number>();
    collectedSpecimens.forEach((sp) => {
      const uniqueTraits = new Set<string>(
        (sp.traitChips || []).map((t) => String(t).trim()).filter(Boolean)
      );
      uniqueTraits.forEach((kw) => {
        counts.set(kw, (counts.get(kw) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ko'));
  }, [collectedSpecimens]);

  const q = localQuery.trim().toLowerCase();

  const matchingSpecimens = useMemo(() => {
    if (!q) return [];
    return collectedSpecimens.filter((sp) => {
      const combined = `${sp.koreanName || ''} ${sp.scientificName || ''} ${
        sp.englishName || ''
      } ${sp.category || ''} ${getSpeciesTaxonomyCategoryLabel(sp.category)} ${
        sp.locationCoord?.city || ''
      } ${sp.locationCoord?.district || ''} ${(sp.traitChips || []).join(' ')}`.toLowerCase();
      return combined.includes(q);
    });
  }, [collectedSpecimens, q]);

  // Keywords matching query directly OR related to matched specimens
  const relatedKeywords = useMemo(() => {
    if (!q) return [];
    const directMatches = allKeywordCounts.filter((kw) => kw.label.toLowerCase().includes(q));
    const isExactKeywordOnly =
      directMatches.length === 1 &&
      directMatches[0].label.toLowerCase() === q &&
      matchingSpecimens.length > 0;

    if (isExactKeywordOnly) {
      // C-14e: when user searched exact keyword chip (e.g. '텃새'), show clean specimen list
      return [];
    }

    if (matchingSpecimens.length === 0) {
      // C-14l: partial keyword match even if no species name matched
      return directMatches.slice(0, 6);
    }

    // Collect keywords attached to matched specimens, plus direct keyword hits
    const relatedSet = new Set<string>();
    directMatches.forEach((d) => relatedSet.add(d.label));
    matchingSpecimens.forEach((sp) => {
      (sp.traitChips || []).forEach((chip) => {
        const clean = chip.trim();
        if (clean) relatedSet.add(clean);
      });
    });

    return allKeywordCounts
      .filter((kw) => relatedSet.has(kw.label))
      .slice(0, 6);
  }, [q, allKeywordCounts, matchingSpecimens]);

  if (!isOpen) return null;

  const handleApplyTerm = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    saveRecentSearch(clean);
    setLocalQuery(clean);
    onSearchChange(clean);
  };

  const handleSelectResult = (sp: Specimen) => {
    if (localQuery.trim()) {
      saveRecentSearch(localQuery.trim());
      onSearchChange(localQuery.trim());
    }
    recordViewedSpecimenId(sp.id);
    onSelectSpecimen(sp);
    onClose();
  };

  const visibleSpecimens = isExpandedList ? matchingSpecimens : matchingSpecimens.slice(0, 3);
  const hiddenCount = Math.max(0, matchingSpecimens.length - 3);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-white sm:bg-black/50 sm:backdrop-blur-xs p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="w-full h-full sm:h-auto sm:max-h-[88vh] sm:max-w-lg bg-white sm:rounded-[28px] shadow-2xl sm:border sm:border-[#e6e9e5] overflow-hidden flex flex-col"
        >
          {/* Search Header Bar (C-14 style) */}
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
                  if (localQuery.trim()) {
                    handleApplyTerm(localQuery);
                  }
                }}
                className="flex-1 relative flex items-center"
              >
                <Search className="w-4 h-4 text-[#8c948a] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={localQuery}
                  onChange={(e) => {
                    setLocalQuery(e.target.value);
                    onSearchChange(e.target.value);
                  }}
                  placeholder="생물, 키워드 검색"
                  className="w-full h-11 pl-10 pr-10 rounded-full bg-[#f4f5f4] text-[14px] text-[#202320] placeholder:text-[#8c948a] focus:outline-none focus:ring-2 focus:ring-black/10 transition-all"
                  autoFocus
                />
                {localQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalQuery('');
                      onSearchChange('');
                    }}
                    className="absolute right-2.5 w-6 h-6 rounded-full bg-[#202320] text-white flex items-center justify-center hover:bg-black cursor-pointer"
                    aria-label="검색어 지우기"
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                )}
              </form>
            </div>
          </div>

          {/* Search Body */}
          <div className="flex-1 overflow-y-auto scrollbar-none flex flex-col">
            {!q ? (
              recentSearches.length === 0 && recentViewedSpecimens.length === 0 ? (
                /* C-14d Completely Empty Initial State */
                <div className="px-4 pt-6 pb-8 space-y-6">
                  <div className="text-center space-y-1.5">
                    <p className="text-[16px] font-bold text-[#202320]">아직 찾아본 생물이 없어요</p>
                    <p className="text-[13px] text-[#8c948a]">
                      검색하거나 생물을 둘러보면 여기에 기록이 남아요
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
                /* C-14a / C-14i / C-14j */
                <div className="pb-6">
                  {/* 1. 최근 검색어 (Chip Strip - hidden cleanly when empty per C-14j) */}
                  {recentSearches.length > 0 && (
                    <>
                      <div className="px-4 pt-1 pb-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[14px] font-bold text-[#202320]">최근 검색어</h4>
                          <button
                            type="button"
                            onClick={clearAllRecent}
                            className="text-[12.5px] font-medium text-[#8c948a] hover:text-[#202320] cursor-pointer"
                          >
                            전체 삭제
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {recentSearches.map((term) => (
                            <div
                              key={term}
                              className="inline-flex items-center gap-1 rounded-full bg-[#f6f7f6] border border-[#ebebea] pl-3.5 pr-2 py-1.5"
                            >
                              <button
                                type="button"
                                onClick={() => handleApplyTerm(term)}
                                className="text-[13px] font-medium text-[#202320] hover:text-black cursor-pointer"
                              >
                                {term}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeRecentSearch(term)}
                                aria-label={`${term} 삭제`}
                                className="w-4 h-4 rounded-full flex items-center justify-center text-[#626961] hover:text-[#202320] cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                      {recentViewedSpecimens.length > 0 && (
                        <div className="border-b border-[#efefef] mb-2" />
                      )}
                    </>
                  )}

                  {/* 2. 최근에 본 생물 (C-14a / C-14j - hidden when empty per C-14i) */}
                  {recentViewedSpecimens.length > 0 && (
                    <div className="px-4 pt-2 space-y-3">
                      <h4 className="text-[14px] font-bold text-[#202320]">최근에 본 생물</h4>
                      <div className="space-y-3">
                        {recentViewedSpecimens.map((sp) => {
                          const thumb =
                            sp.originalImage ||
                            sp.stickerImage ||
                            sp.observations?.[0]?.photoUrl ||
                            '';
                          const captureCount = Math.max(1, sp.observations?.length || 1);
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => handleSelectResult(sp)}
                              className="w-full flex items-center gap-3.5 text-left cursor-pointer group"
                            >
                              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#f4f5f4] flex items-center justify-center shrink-0">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={sp.koreanName}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                  />
                                ) : (
                                  <Camera className="w-5 h-5 text-[#8c948a]" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[15px] font-bold text-[#202320] truncate">
                                  {sp.koreanName}
                                </p>
                                <p className="text-[12.5px] text-[#8c948a] truncate mt-0.5 tabular-nums">
                                  {getSpeciesTaxonomyCategoryLabel(sp.category)} · 포착 {captureCount}회
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : q.length === 1 ? (
              /* C-14f 1-Char Instant Autocomplete (생물 + 키워드) */
              matchingSpecimens.length === 0 && relatedKeywords.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center space-y-2">
                  <Search className="w-9 h-9 text-[#8c948a] stroke-[1.75]" />
                  <p className="text-[14px] text-[#626961]">
                    생물 이름이나 키워드를 한 글자 더 입력해 주세요.
                  </p>
                </div>
              ) : (
                <div className="px-4 py-2 space-y-5 pb-8">
                  {matchingSpecimens.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[14px] font-bold text-[#202320]">생물</h4>
                      <div className="rounded-2xl bg-[#f7f8f7] overflow-hidden divide-y divide-[#eceeed]">
                        {matchingSpecimens.slice(0, 3).map((sp) => {
                          const thumb =
                            sp.originalImage ||
                            sp.stickerImage ||
                            sp.observations?.[0]?.photoUrl ||
                            '';
                          const captureCount = Math.max(1, sp.observations?.length || 1);
                          return (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => handleSelectResult(sp)}
                              className="w-full px-3.5 py-3 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#f0f2f0] transition-colors"
                            >
                              <div className="w-13 h-13 rounded-2xl bg-[#eceeed] overflow-hidden shrink-0 flex items-center justify-center">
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
                                <span className="text-[12.5px] text-[#8c948a] block truncate mt-0.5 tabular-nums">
                                  {getSpeciesTaxonomyCategoryLabel(sp.category)} · 포착 {captureCount}회
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {relatedKeywords.length > 0 && (
                    <div className="space-y-2.5">
                      <h4 className="text-[14px] font-bold text-[#202320]">키워드</h4>
                      <div className="flex flex-wrap gap-2">
                        {relatedKeywords.map((kw) => (
                          <button
                            key={kw.label}
                            type="button"
                            onClick={() => handleApplyTerm(kw.label)}
                            className="px-3 py-2 rounded-xl bg-[#f4f5f4] hover:bg-[#eaedeb] text-[13px] text-[#202320] flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums"
                          >
                            <span className="font-semibold">{kw.label}</span>
                            <span className="text-[#8c948a]">{kw.count}회</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : matchingSpecimens.length === 0 && relatedKeywords.length === 0 ? (
              /* C-14c Empty State */
              <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center space-y-3">
                <Search className="w-10 h-10 text-[#6e756d] stroke-[1.75]" />
                <div className="space-y-1">
                  <p className="text-[16px] font-bold text-[#202320]">
                    ‘{localQuery.trim()}’은 아직 도감에 없어요
                  </p>
                  <p className="text-[13px] text-[#8c948a] leading-relaxed">
                    이름을 다시 확인하거나
                    <br />
                    {communityActive
                      ? '탐험맵에서 다른 탐험가의 기록을 찾아보세요'
                      : '다른 생물 이름이나 키워드로 찾아보세요'}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalQuery('');
                      onSearchChange('');
                    }}
                    className="h-10 px-4 rounded-xl bg-[#f4f5f4] hover:bg-[#eaedeb] text-[13px] font-semibold text-[#202320] cursor-pointer"
                  >
                    검색어 지우기
                  </button>
                  {communityActive && onOpenExploreMap && (
                    <button
                      type="button"
                      onClick={() => {
                        const term = localQuery.trim();
                        onClose();
                        onOpenExploreMap(term);
                      }}
                      className="h-10 px-4 rounded-xl bg-[#202320] hover:bg-black text-[13px] font-semibold text-white cursor-pointer"
                    >
                      탐험맵에서 찾기
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* C-14b / C-14e / C-14g / C-14h / C-14k / C-14l Results */
              <div className="px-4 py-2 space-y-5 pb-8">
                {/* 1. 포착한 생물 N종 (or C-14l 포착한 생물이 없어요 card) */}
                {matchingSpecimens.length === 0 ? (
                  <div className="rounded-2xl bg-[#f7f8f7] px-4 py-4 flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-[#eceeed] flex items-center justify-center shrink-0">
                      <Search className="w-4 h-4 text-[#202320]" />
                    </div>
                    <span className="text-[14px] font-bold text-[#202320]">
                      포착한 생물이 없어요
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <h4 className="text-[14px] font-bold text-[#202320] tabular-nums">
                      포착한 생물 {matchingSpecimens.length}종
                    </h4>
                    <div className="rounded-2xl bg-[#f7f8f7] overflow-hidden divide-y divide-[#eceeed]">
                      {visibleSpecimens.map((sp) => {
                        const thumb =
                          sp.originalImage ||
                          sp.stickerImage ||
                          sp.observations?.[0]?.photoUrl ||
                          '';
                        const captureCount = Math.max(1, sp.observations?.length || 1);
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => handleSelectResult(sp)}
                            className="w-full px-3.5 py-3 flex items-center gap-3.5 text-left cursor-pointer hover:bg-[#f0f2f0] transition-colors"
                          >
                            <div className="w-13 h-13 rounded-2xl bg-[#eceeed] overflow-hidden shrink-0 flex items-center justify-center">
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
                              <span className="text-[12.5px] text-[#8c948a] block truncate mt-0.5 tabular-nums">
                                {getSpeciesTaxonomyCategoryLabel(sp.category)} · 포착 {captureCount}회
                              </span>
                            </div>
                          </button>
                        );
                      })}

                      {/* C-14g Expand Row */}
                      {hiddenCount > 0 && !isExpandedList && (
                        <button
                          type="button"
                          onClick={() => setIsExpandedList(true)}
                          className="w-full py-3.5 flex items-center justify-center gap-1 text-[13px] font-semibold text-[#626961] hover:text-[#202320] hover:bg-[#f0f2f0] cursor-pointer transition-colors"
                        >
                          <span className="tabular-nums">{hiddenCount}종 더 보기</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 2. 관련 탐험 키워드 (C-14b / C-14g / C-14l) */}
                {relatedKeywords.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-[14px] font-bold text-[#202320]">관련 탐험 키워드</h4>
                    <div className="flex flex-wrap gap-2">
                      {relatedKeywords.map((kw) => (
                        <button
                          key={kw.label}
                          type="button"
                          onClick={() => handleApplyTerm(kw.label)}
                          className="px-3 py-2 rounded-xl bg-[#f4f5f4] hover:bg-[#eaedeb] text-[13px] text-[#202320] flex items-center gap-1.5 cursor-pointer transition-colors tabular-nums"
                        >
                          <span className="font-semibold">{kw.label}</span>
                          <span className="text-[#8c948a]">{kw.count}회</span>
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
    </AnimatePresence>
  );
};

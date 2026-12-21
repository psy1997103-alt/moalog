import React, { useState, useEffect } from 'react';
import { Search, Settings, X, Crown } from 'lucide-react';
import { UserStats } from '../types';

interface HeaderProps {
  collectedCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onCustomSearchClick?: () => void;
  onOpenSearchModal?: () => void;
  onOpenMyPage: () => void;
  onOpenSubscriptionModal: () => void;
  userStats: UserStats;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  onCustomSearchClick,
  onOpenSearchModal,
  onOpenMyPage,
  onOpenSubscriptionModal,
  userStats,
}) => {
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    if ((onCustomSearchClick || onOpenSearchModal) && isSearchOpen) {
      setIsSearchOpen(false);
    }
  }, [onCustomSearchClick, onOpenSearchModal, isSearchOpen]);

  return (
    <header
      id="app-global-header"
      className="sticky top-0 z-30 bg-[#f8f9f7]/92 backdrop-blur-md border-b border-[#e4e7e2]/70 px-4 pt-3 pb-2.5 transition-all select-none"
    >
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
        {/* Left: Clean Moalog wordmark */}
        <h1
          id="header-main-title"
          translate="no"
          className="notranslate text-[21px] font-extrabold tracking-tight text-[#181a18] whitespace-nowrap shrink-0 leading-none"
        >
          Moalog
        </h1>

        {/* Right: PRO trigger + Search + Settings */}
        <div className="flex items-center gap-2 shrink-0">
          {!userStats.isProUser ? (
            <button
              id="btn-header-upgrade"
              type="button"
              onClick={onOpenSubscriptionModal}
              className="h-10 px-3.5 rounded-full bg-[#181a18] hover:bg-black text-[#c4eb43] text-[12.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_2px_8px_rgba(24,26,24,0.12)]"
              title="모아로그 PRO 이용권"
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span translate="no" className="notranslate">PRO</span>
            </button>
          ) : (
            <button
              id="btn-header-pro-badge"
              type="button"
              onClick={onOpenSubscriptionModal}
              className="h-10 px-3.5 rounded-full bg-[#f4fbdd] hover:bg-[#eaf6c3] border border-[#c4eb43] text-[#181a18] text-[12.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="PRO 이용 중"
            >
              <Crown className="w-3.5 h-3.5 text-[#526b07] fill-[#c4eb43]" />
              <span translate="no" className="notranslate">PRO</span>
            </button>
          )}

          <button
            id="btn-header-search-toggle"
            type="button"
            onClick={() => {
              if (onOpenSearchModal) {
                onOpenSearchModal();
                return;
              }
              if (onCustomSearchClick) {
                onCustomSearchClick();
                return;
              }
              if (isSearchOpen && searchQuery) {
                onSearchChange('');
              }
              setIsSearchOpen(!isSearchOpen);
            }}
            className={`w-10 h-10 flex items-center justify-center rounded-full border transition-colors cursor-pointer shrink-0 ${
              searchQuery
                ? 'bg-[#181a18] text-white border-[#181a18]'
                : 'bg-white text-[#181a18] border-[#e4e7e2] hover:bg-[#f2f4f0]'
            }`}
            aria-label={onOpenSearchModal ? '도감 검색 열기' : onCustomSearchClick ? '리포트 검색 열기' : '생물 검색'}
            title={onOpenSearchModal ? '도감 검색' : onCustomSearchClick ? '리포트 검색' : '생물 검색'}
          >
            {!onOpenSearchModal && !onCustomSearchClick && isSearchOpen ? (
              <X className="w-4 h-4 stroke-[1.9]" />
            ) : (
              <Search className="w-4 h-4 stroke-[1.9]" />
            )}
          </button>

          <button
            id="btn-header-open-settings"
            type="button"
            onClick={onOpenMyPage}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white text-[#181a18] border border-[#e4e7e2] hover:bg-[#f2f4f0] transition-colors cursor-pointer shrink-0"
            title="설정"
            aria-label="설정"
          >
            <Settings className="w-4 h-4 stroke-[1.9]" />
          </button>
        </div>
      </div>

      {/* Expandable Search Bar (Fallback when onOpenSearchModal is not passed) */}
      {!onOpenSearchModal && isSearchOpen && (
        <div className="max-w-4xl mx-auto mt-2.5 animate-fadeIn">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7f877d]" />
            <input
              id="input-specimen-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="생물명, 과, 서식지 검색..."
              className="w-full h-11 pl-10 pr-11 text-[13px] bg-white rounded-xl focus:outline-none text-[#181a18] placeholder:text-[#7f877d] border border-[#e4e7e2] focus:border-[#181a18] transition-colors"
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-[#7f877d] hover:text-[#181a18] hover:bg-[#f2f4f0] cursor-pointer"
                aria-label="검색어 지우기"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

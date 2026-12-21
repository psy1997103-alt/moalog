import React, { useEffect, useState } from 'react';
import { MapPin, ShieldCheck, ArrowRight, Compass, AlertCircle, Camera } from 'lucide-react';
import { getSpeciesTaxonomyCategoryLabel } from '../utils/speciesNameHelper';
import { Specimen } from '../types';

export interface SharedMemoPayload {
  code: string;
  speciesKoreanName: string;
  speciesScientificName: string;
  category: Specimen['category'];
  memoText: string;
  photoUrls: string[];
  regionLabel: string;
  isProtectedSpecies: boolean;
  authorName: string;
  authorTitle?: string;
  authorEmoji?: string;
  createdAt: string;
  sharedAt?: string;
}

interface SharedMemoLandingViewProps {
  shareCode: string;
  onBackToApp: () => void;
}

export const SharedMemoLandingView: React.FC<SharedMemoLandingViewProps> = ({
  shareCode,
  onBackToApp,
}) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SharedMemoPayload | null>(null);
  const [errorState, setErrorState] = useState<'none' | 'not_found'>('none');
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const trimmed = shareCode.trim();
    if (!/^[a-zA-Z0-9_-]{6,16}$/.test(trimmed)) {
      setErrorState('not_found');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorState('none');
    fetch(`/api/memos/share/${encodeURIComponent(trimmed)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('not_found');
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        if (json?.success && json.data) {
          setData(json.data);
          setActivePhotoIndex(0);
        } else {
          setErrorState('not_found');
        }
      })
      .catch(() => {
        if (!cancelled) setErrorState('not_found');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [shareCode]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-[#e6e9e5] p-6 space-y-4 animate-pulse shadow-sm">
          <div className="h-5 w-28 bg-[#eaede9] rounded-full" />
          <div className="aspect-square w-full bg-[#eaede9] rounded-2xl" />
          <div className="h-6 w-1/2 bg-[#eaede9] rounded-lg" />
          <div className="h-4 w-3/4 bg-[#eaede9] rounded-lg" />
        </div>
      </div>
    );
  }

  /* ========================================================
     19-C: Shared memo missing / expired web landing
     ======================================================== */
  if (errorState === 'not_found' || !data) {
    return (
      <div className="min-h-screen bg-[#fbfbfb] flex flex-col items-center justify-center px-5 py-10 text-[#202320]">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-[#e6e9e5] shadow-sm p-7 text-center space-y-5">
          <div className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-tight text-[#626961]">
            <Compass className="w-4 h-4 text-[#7ca90d]" />
            <span>Moalog · 탐험 기록</span>
          </div>

          <div className="w-16 h-16 rounded-full bg-[#f4f5f4] flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8 text-[#8c948a]" />
          </div>

          <div className="space-y-2">
            <h1 className="text-[20px] font-bold text-[#202320]">
              만료되었거나 찾을 수 없는 기록이에요
            </h1>
            <p className="text-[13px] text-[#626961] leading-relaxed">
              작성자가 메모를 삭제했거나 공유 링크 주소가 올바르지 않아요.
              <br />
              모아로그 탐험맵에서 주변 자연 기록을 살펴보세요.
            </p>
          </div>

          <button
            type="button"
            onClick={onBackToApp}
            className="w-full h-13 rounded-2xl bg-black hover:bg-[#202320] text-white text-[14px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>모아로그 탐험맵 둘러보기</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  /* ========================================================
     19-B: Shared memo web landing (Sanitized, no PII / coords / protected placeName)
     ======================================================== */
  const isSafeClientImageUrl = (url: unknown): url is string => {
    if (typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (/^https?:\/\//i.test(trimmed)) return true;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
      return /^\/[a-zA-Z0-9_./%-]+$/.test(trimmed);
    }
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed);
  };

  const photos = Array.isArray(data.photoUrls)
    ? data.photoUrls.filter(isSafeClientImageUrl).slice(0, 5)
    : [];
  const mainPhoto = photos[activePhotoIndex] || photos[0] || '';

  return (
    <div className="min-h-screen bg-[#fbfbfb] text-[#202320] py-6 px-4 flex flex-col items-center">
      <div className="w-full max-w-md space-y-4">
        {/* Top Brand Bar */}
        <header className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={onBackToApp}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-[#202320] text-[#c4eb43] flex items-center justify-center font-extrabold text-sm">
              M
            </div>
            <div>
              <span className="text-[15px] font-extrabold tracking-tight text-[#202320] block leading-none">
                Moalog
              </span>
              <span className="text-[11px] text-[#8c948a]">탐험 메모 공유 기록</span>
            </div>
          </button>
          <button
            type="button"
            onClick={onBackToApp}
            className="px-3.5 py-2 rounded-full bg-black text-white text-xs font-bold cursor-pointer"
          >
            앱에서 보기
          </button>
        </header>

        {/* Main Card */}
        <main className="bg-white rounded-[28px] border border-[#e6e9e5] shadow-sm overflow-hidden">
          {/* Photo Stage */}
          <div className="relative bg-[#f4f5f4] aspect-square w-full overflow-hidden">
            {mainPhoto ? (
              <img
                src={mainPhoto}
                alt={data.speciesKoreanName}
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
                {data.isProtectedSpecies
                  ? '보호종 위치 보호 · 광역 권역만 표시'
                  : '반경 약 300m 권역 · EXIF 제거됨'}
              </span>
            </div>
          </div>

          {/* Multi-photo strip (only when > 1 photo) */}
          {photos.length > 1 && (
            <div className="px-4 pt-3 flex items-center gap-2 overflow-x-auto scrollbar-none">
              {photos.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                    idx === activePhotoIndex
                      ? 'border-[#202320] opacity-100'
                      : 'border-transparent opacity-55 hover:opacity-85'
                  }`}
                >
                  <img
                    src={url}
                    alt={`${data.speciesKoreanName} 사진 ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Body Content */}
          <div className="p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[22px] font-bold text-[#202320] leading-tight">
                  {data.speciesKoreanName}
                </h1>
                {data.isProtectedSpecies && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f4fbdd] text-[#6d8911] border border-[#c4eb43]">
                    보호종
                  </span>
                )}
              </div>
              <p className="text-xs text-[#8c948a]">
                <span className="italic">{data.speciesScientificName}</span> ·{' '}
                {getSpeciesTaxonomyCategoryLabel(data.category)}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 py-2.5 px-3.5 rounded-2xl bg-[#fbfbfb] border border-[#e6e9e5]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#eaede9] flex items-center justify-center text-base shrink-0">
                  {data.authorEmoji || '🧭'}
                </span>
                <div className="min-w-0">
                  <span className="text-[13px] font-bold text-[#202320] block truncate">
                    {data.authorName || '모아로그 탐험가'}
                  </span>
                  <span className="text-[11px] text-[#8c948a] block truncate">
                    {data.createdAt || '최근 기록'}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4fbdd] text-[#536b0a] text-[11px] font-bold shrink-0">
                <MapPin className="w-3 h-3" />
                {data.regionLabel || '안전 권역'}
              </span>
            </div>

            <p className="text-[15px] leading-relaxed text-[#202320] whitespace-pre-line break-keep">
              {data.memoText}
            </p>
          </div>
        </main>

        {/* Bottom Call-to-Action */}
        <div className="bg-white rounded-[24px] border border-[#e6e9e5] p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-[#202320] truncate">
              나만의 자연 도감 기록 시작하기
            </p>
            <p className="text-[11px] text-[#8c948a] truncate mt-0.5">
              우리 동네 식물·새·곤충을 모아로그에 모아 보세요
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToApp}
            className="px-4 py-2.5 rounded-xl bg-black hover:bg-[#202320] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            탐험맵 열기
          </button>
        </div>
      </div>
    </div>
  );
};

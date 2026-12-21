import React, { useState } from 'react';
import { Specimen, UserStats, UserAccount } from '../types';
import { X, Download, Share2, Camera } from 'lucide-react';
import { motion } from 'motion/react';
import { formatSpeciesDisplayName, getSpeciesTaxonomyCategoryLabel } from '../utils/speciesNameHelper';
import { formatSpecimenNoLabel } from '../utils/specimenNumber';
import { isSpecimenProtected } from '../data/communityMapData';
import { getProtectedRegionLabel } from '../utils/imagePrivacy';
import { getUnder14DesignFlags } from '../utils/levelPolicy';

export interface ExportCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  specimen?: Specimen | null;
  specimens?: Specimen[];
  userStats: UserStats;
  userAccount?: UserAccount;
  onShowToast?: (msg: string) => void;
}

export const ExportCardModal: React.FC<ExportCardModalProps> = ({
  isOpen,
  onClose,
  specimen,
  userStats,
  userAccount,
  onShowToast,
}) => {
  const [cutoutMode, setCutoutMode] = useState<'cutout' | 'full'>('cutout');
  const [formatMode, setFormatMode] = useState<'card' | 'photo'>('card');
  const [includeNameLogo, setIncludeNameLogo] = useState(true);

  if (!isOpen) return null;

  const { showShare } = getUnder14DesignFlags(userAccount);

  const defaultPhotoLicense = String((specimen as any)?.default_photo?.license_code || '').toLowerCase();
  const isOpenDefaultPhoto =
    defaultPhotoLicense === 'cc0' ||
    defaultPhotoLicense === 'pd' ||
    (defaultPhotoLicense.startsWith('cc-by') &&
      !defaultPhotoLicense.includes('nc') &&
      !defaultPhotoLicense.includes('nd') &&
      !defaultPhotoLicense.includes('sa'));

  const activeSpecimenImg =
    (cutoutMode === 'cutout' && specimen?.stickerImage) ||
    specimen?.originalImage ||
    specimen?.observations?.[0]?.photoUrl ||
    (isOpenDefaultPhoto ? (specimen as any)?.default_photo?.medium_url : null) ||
    null;

  const displayName = specimen
    ? formatSpeciesDisplayName(specimen, {
        language: userStats.language,
        showEnglishNameWithLocal: userStats.showEnglishNameWithLocal,
      })
    : '자연 표본';

  const safeHandle = userAccount?.isLoggedIn
    ? `@${userAccount.nickname || (userAccount.email ? userAccount.email.split('@')[0] : userAccount.name) || 'explorer'}`
    : '@moalog_explorer';

  const isProtected = isSpecimenProtected(specimen);
  const rawCity = specimen?.locationCoord?.city || userStats.homeCity || '서울';
  const safeCity = isProtected
    ? getProtectedRegionLabel(
        specimen?.locationCoord?.name,
        specimen?.locationCoord?.city,
        specimen?.locationCoord?.district
      )
    : rawCity;
  const safeDate = specimen?.observations?.[0]?.date || new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const categoryKo = specimen ? getSpeciesTaxonomyCategoryLabel(specimen.category) : '생태';

  const obsScore = specimen?.observations?.[0]?.photoScore ?? specimen?.observations?.[0]?.analysisMetadata?.imageClarityScore ?? (specimen?.confidence ? Math.round(specimen.confidence) : 88);
  const gradeLetter = obsScore >= 90 ? 'S' : obsScore >= 80 ? 'A' : obsScore >= 68 ? 'B' : obsScore >= 52 ? 'C' : obsScore >= 38 ? 'D' : 'F';

  const handleSave = () => {
    onShowToast?.(
      isProtected
        ? '보호종 서식지 보호를 위해 정확한 위치를 제외하고 저장했어요.'
        : showShare
        ? '카드가 기기에 안전하게 저장되었어요 (정확한 위치 제외)'
        : '카드 이미지가 기기에 안전하게 저장되었어요.'
    );
    onClose();
  };

  const handleNativeShare = async () => {
    if (!showShare) {
      handleSave();
      return;
    }
    const shareTitle = `${displayName} · 모아로그`;
    const shareText = `${displayName} (${specimen?.scientificName || ''}) · ${safeCity} · ${safeDate}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText });
        onShowToast?.('공유가 완료되었어요.');
        onClose();
        return;
      } catch {
        // User cancelled or unsupported context -> fall back to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareTitle}\n${shareText}`);
      onShowToast?.('공유 텍스트가 클립보드에 복사되었어요.');
    } catch {
      onShowToast?.('공유 카드가 준비되었어요.');
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto select-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white text-[#202320] rounded-t-[28px] sm:rounded-[28px] max-w-md w-full shadow-2xl px-5 pt-3 pb-6 border border-[#e6e9e5] max-h-[92vh] overflow-y-auto scrollbar-none"
      >
        <div className="w-9 h-1 bg-[#d2d7d1] rounded-full mx-auto mb-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[20px] font-bold tracking-tight text-[#202320]">
            {showShare ? '공유하기' : '카드 저장하기'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-[#f4f5f4] hover:bg-[#e6e9e5] flex items-center justify-center text-[#626961] cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ================= SPECIMEN CARD SHARE (F-01b / F-05b) ================= */}
        <div className="space-y-3.5">
            {/* Segmented: 누끼 | 통이미지 */}
            <div className="grid grid-cols-2 bg-[#f4f5f4] p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => setCutoutMode('cutout')}
                className={`py-2 rounded-xl text-[13px] transition-all cursor-pointer ${
                  cutoutMode === 'cutout' ? 'bg-white text-[#202320] font-bold shadow-2xs' : 'text-[#8c948a] font-semibold'
                }`}
              >
                누끼
              </button>
              <button
                type="button"
                onClick={() => setCutoutMode('full')}
                className={`py-2 rounded-xl text-[13px] transition-all cursor-pointer ${
                  cutoutMode === 'full' ? 'bg-white text-[#202320] font-bold shadow-2xs' : 'text-[#8c948a] font-semibold'
                }`}
              >
                통이미지
              </button>
            </div>

            {/* Thumbnail strip */}
            {specimen?.observations && specimen.observations.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {specimen.observations.slice(0, 5).map((obs, idx) => {
                  const thumb = obs.photoUrl || activeSpecimenImg;
                  return (
                    <div
                      key={obs.id || idx}
                      className={`w-13 h-13 rounded-2xl overflow-hidden shrink-0 border-2 ${
                        idx === 0 ? 'border-black' : 'border-transparent opacity-55'
                      }`}
                    >
                      {thumb ? (
                        <img src={thumb} alt={displayName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-[#f4f5f4]" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Format pills: 카드 | 사진 */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormatMode('card')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  formatMode === 'card'
                    ? 'bg-black text-white'
                    : 'bg-white text-[#626961] border border-[#e6e9e5]'
                }`}
              >
                카드
              </button>
              <button
                type="button"
                onClick={() => setFormatMode('photo')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  formatMode === 'photo'
                    ? 'bg-black text-white'
                    : 'bg-white text-[#626961] border border-[#e6e9e5]'
                }`}
              >
                사진
              </button>
            </div>

            {/* Preview Frame */}
            <div className="bg-[#f4f5f4] rounded-[24px] p-5 flex items-center justify-center">
              {formatMode === 'card' ? (
                <div className="w-[232px] rounded-[22px] bg-gradient-to-b from-[#2e3528] via-[#1c2119] to-[#161a14] text-white p-3.5 shadow-xl space-y-2.5">
                  <div className="text-center text-[11px] font-bold tracking-tight text-white/90">Moalog</div>
                  <div className="bg-[#232722] rounded-[18px] p-2.5 border border-white/10 space-y-2">
                    <div className="flex justify-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-black/50 text-[10px] font-semibold text-white/85">
                        {categoryKo} · {formatSpecimenNoLabel(specimen?.number, 1)}
                      </span>
                    </div>
                    <div className="aspect-square rounded-xl overflow-hidden bg-[#181b16] flex items-center justify-center">
                      {activeSpecimenImg ? (
                        <img
                          src={activeSpecimenImg}
                          alt={displayName}
                          className={`w-full h-full ${cutoutMode === 'cutout' ? 'object-contain p-2' : 'object-cover'}`}
                        />
                      ) : (
                        <Camera className="w-8 h-8 text-white/30" />
                      )}
                    </div>
                    <div className="flex items-start justify-between gap-2 pt-0.5">
                      <div className="min-w-0">
                        <h4 className="text-[14px] font-bold text-white truncate">{displayName}</h4>
                        <p className="text-[10px] italic text-white/60 truncate">
                          {specimen?.scientificName || ''}
                        </p>
                        <p className="text-[9px] text-white/55 mt-0.5 tabular-nums">
                          {showShare ? `${safeCity} · ${safeDate}` : safeDate}
                        </p>
                      </div>
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#52b8ff] to-[#2563eb] flex items-center justify-center text-[12px] font-black text-white shadow-sm shrink-0">
                        {gradeLetter}
                      </div>
                    </div>
                  </div>
                  {showShare && (
                    <div className="text-center text-[10px] text-white/55 font-medium">{safeHandle}</div>
                  )}
                </div>
              ) : (
                <div className="w-full max-w-[260px] rounded-[22px] overflow-hidden relative bg-white shadow-md">
                  <div className="aspect-[4/5] w-full bg-[#e6e9e5] relative">
                    {activeSpecimenImg ? (
                      <img
                        src={activeSpecimenImg}
                        alt={displayName}
                        className={`w-full h-full ${cutoutMode === 'cutout' ? 'object-contain p-4 bg-white' : 'object-cover'}`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Camera className="w-8 h-8 text-[#8c948a]" />
                      </div>
                    )}
                    {includeNameLogo && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3.5 text-white flex items-end justify-between">
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold truncate">{displayName}</p>
                          <p className="text-[10px] text-white/75 truncate">
                            {showShare ? `${safeCity} · ${safeDate}` : safeDate}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold tracking-tight shrink-0">Moalog</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Toggle: 이름 · 로고 넣기 */}
            {formatMode === 'photo' && (
              <div className="flex items-center justify-between py-1">
                <div>
                  <p className="text-[14px] font-bold text-[#202320]">이름 · 로고 넣기</p>
                  <p className="text-xs text-[#8c948a] mt-0.5">
                    {includeNameLogo ? '사진 아래에 생물 이름과 로고가 들어가요' : '사진만 그대로 저장돼요'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIncludeNameLogo(!includeNameLogo)}
                  aria-label="이름 · 로고 넣기"
                  aria-pressed={includeNameLogo}
                  className={`w-12 h-7 rounded-full transition-colors p-1 flex items-center cursor-pointer ${
                    includeNameLogo ? 'bg-black justify-end' : 'bg-[#e6e9e5] justify-start'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-white shadow-xs" />
                </button>
              </div>
            )}
        </div>

        {/* Bottom CTA Buttons */}
        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={handleSave}
            className={`h-13 rounded-2xl text-[15px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              showShare
                ? 'bg-[#f4f5f4] hover:bg-[#e6e9e5] text-[#202320]'
                : 'col-span-2 bg-black hover:bg-[#202320] text-white'
            }`}
          >
            {!showShare && <Download className="w-4 h-4" />}
            <span>{showShare ? '저장' : '기기에 저장'}</span>
          </button>

          {showShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="h-13 rounded-2xl bg-black hover:bg-[#202320] text-white text-[15px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>공유하기</span>
            </button>
          )}
        </div>

        <p className="text-center text-[11px] text-[#8c948a] mt-3">
          {showShare
            ? '공유 이미지에는 정확한 위치가 표시되지 않아요'
            : '만 14세 미만 회원은 기기 저장만 가능하며 닉네임과 위치가 제외돼요'}
        </p>
      </motion.div>
    </div>
  );
};

import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, SquarePen } from 'lucide-react';
import { Observation } from '../../types';

interface FullscreenPhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  specimenName: string;
  observations: Observation[];
  selectedIndex: number;
  onChangeIndex: (index: number) => void;
  fallbackPhoto: string;
  onDownload: () => void;
  onEdit: () => void;
}

export const FullscreenPhotoModal: React.FC<FullscreenPhotoModalProps> = ({
  isOpen,
  onClose,
  specimenName,
  observations,
  selectedIndex,
  onChangeIndex,
  fallbackPhoto,
  onDownload,
  onEdit,
}) => {
  const [zoomScale, setZoomScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef(1);
  const swipeStartXRef = useRef<number | null>(null);
  const lastTapTimeRef = useRef(0);

  const activeObs = observations[selectedIndex] || observations[0];
  const photoUrl = activeObs?.photoUrl || fallbackPhoto;
  const totalCount = Math.max(1, observations.length);

  const formattedDateTime = (() => {
    const rawDate = activeObs?.date || '';
    const shortDate = rawDate.replace(/^\d{4}\./, '');
    const timeStr = activeObs?.time || '';
    if (shortDate && timeStr) return `${shortDate} ${timeStr}`;
    return shortDate || timeStr || '관찰 기록';
  })();

  const resetTransform = () => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartScaleRef.current = zoomScale;
    } else if (e.touches.length === 1) {
      swipeStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextScale = Math.min(3.5, Math.max(1, (dist / pinchStartDistRef.current) * pinchStartScaleRef.current));
      setZoomScale(nextScale);
      if (nextScale <= 1.02) {
        setPanOffset({ x: 0, y: 0 });
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (zoomScale <= 1.05 && swipeStartXRef.current !== null && e.changedTouches.length === 1 && totalCount > 1) {
      const deltaX = swipeStartXRef.current - e.changedTouches[0].clientX;
      if (deltaX > 45) {
        onChangeIndex((selectedIndex + 1) % totalCount);
        resetTransform();
      } else if (deltaX < -45) {
        onChangeIndex((selectedIndex - 1 + totalCount) % totalCount);
        resetTransform();
      }
    }
    swipeStartXRef.current = null;
  };

  const handleImageTap = () => {
    const now = Date.now();
    if (now - lastTapTimeRef.current < 260) {
      if (zoomScale > 1.1) {
        resetTransform();
      } else {
        setZoomScale(2);
      }
    }
    lastTapTimeRef.current = now;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[120] bg-black text-white flex flex-col justify-between select-none overflow-hidden"
        >
          {/* Top Action Bar (C-06h) */}
          <div className="px-4 pt-5 pb-3 flex items-center justify-between z-20 shrink-0">
            <button
              type="button"
              onClick={() => {
                resetTransform();
                onClose();
              }}
              className="w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#111311] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
              aria-label="닫기"
            >
              <X className="w-5 h-5 stroke-[2.2]" />
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onDownload}
                className="w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#111311] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                aria-label="사진 저장"
                title="사진 저장"
              >
                <Download className="w-5 h-5 stroke-[2]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  resetTransform();
                  onClose();
                  onEdit();
                }}
                className="w-11 h-11 rounded-full bg-white/90 hover:bg-white text-[#111311] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                aria-label="정보 수정"
                title="정보 수정"
              >
                <SquarePen className="w-5 h-5 stroke-[2]" />
              </button>
            </div>
          </div>

          {/* Center Stage Photo with Pinch & Double-Tap Zoom */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onClick={handleImageTap}
            className="flex-1 flex items-center justify-center overflow-hidden relative"
          >
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={specimenName}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full max-h-[72vh] object-contain transition-transform duration-150 ease-out"
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`,
                }}
              />
            ) : (
              <span className="text-sm text-white/60">사진 없음</span>
            )}
          </div>

          {/* Bottom Caption (C-06h) */}
          <div className="px-4 pb-8 pt-3 text-center shrink-0">
            <p className="text-[14px] font-bold text-white tabular-nums">
              {selectedIndex + 1} / {totalCount} · {formattedDateTime}
            </p>
            <p className="text-[13px] text-white/60 mt-1">
              두 손가락으로 벌려서 확대해요
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

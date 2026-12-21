import React, { useEffect, useRef, useState } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, Check, Crop } from 'lucide-react';
import { motion } from 'motion/react';

export async function cropImageCenterSquareDataUrl(
  srcUrl: string,
  maxDim = 1200,
  quality = 0.9
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(srcUrl);
          return;
        }
        const side = Math.min(w, h);
        const sx = Math.floor((w - side) / 2);
        const sy = Math.floor((h - side) / 2);
        const outSize = Math.min(maxDim, side);

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, outSize);
        canvas.height = Math.max(1, outSize);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(srcUrl);
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outSize, outSize);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(srcUrl);
      }
    };
    img.onerror = () => resolve(srcUrl);
    img.src = srcUrl;
  });
}

interface SquareCropModalProps {
  isOpen: boolean;
  imageUrl: string | null;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

export const SquareCropModal: React.FC<SquareCropModalProps> = ({
  isOpen,
  imageUrl,
  title = '1:1 정사각형 맞추기',
  subtitle = '사진을 드래그하거나 확대해 도감 비율에 맞게 맞춰 주세요',
  confirmLabel = '이 구도로 적용하기',
  onCancel,
  onConfirm,
}) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [frameSize, setFrameSize] = useState<number>(320);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isApplying, setIsApplying] = useState(false);

  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (!isOpen) return;
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize({ w: 0, h: 0 });
    setIsApplying(false);
  }, [isOpen, imageUrl]);

  useEffect(() => {
    if (!isOpen || !frameRef.current) return;
    const measure = () => {
      if (frameRef.current) {
        const w = frameRef.current.clientWidth;
        if (w > 0) setFrameSize(w);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen]);

  if (!isOpen || !imageUrl) return null;

  const baseScale =
    naturalSize.w > 0 && naturalSize.h > 0
      ? Math.max(frameSize / naturalSize.w, frameSize / naturalSize.h)
      : 1;
  const renderedW = naturalSize.w * baseScale * zoom;
  const renderedH = naturalSize.h * baseScale * zoom;
  const maxPanX = Math.max(0, (renderedW - frameSize) / 2);
  const maxPanY = Math.max(0, (renderedH - frameSize) / 2);

  const clampOffset = (nx: number, ny: number, targetZoom = zoom) => {
    const rw = naturalSize.w * baseScale * targetZoom;
    const rh = naturalSize.h * baseScale * targetZoom;
    const mx = Math.max(0, (rw - frameSize) / 2);
    const my = Math.max(0, (rh - frameSize) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, nx)),
      y: Math.max(-my, Math.min(my, ny)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleZoomChange = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3, Math.round(nextZoom * 20) / 20));
    setZoom(clamped);
    setOffset((prev) => clampOffset(prev.x, prev.y, clamped));
  };

  const handleConfirm = async () => {
    if (isApplying) return;
    setIsApplying(true);
    try {
      const img = imgRef.current;
      if (!img || !naturalSize.w || !naturalSize.h) {
        const fallback = await cropImageCenterSquareDataUrl(imageUrl, 1200, 0.92);
        onConfirm(fallback);
        return;
      }

      const effScale = baseScale * zoom;
      const rw = naturalSize.w * effScale;
      const rh = naturalSize.h * effScale;

      const imgLeft = (frameSize - rw) / 2 + offset.x;
      const imgTop = (frameSize - rh) / 2 + offset.y;

      const sx = Math.max(0, (0 - imgLeft) / effScale);
      const sy = Math.max(0, (0 - imgTop) / effScale);
      const sSize = Math.min(
        frameSize / effScale,
        naturalSize.w - sx,
        naturalSize.h - sy
      );

      const outSize = Math.min(1200, Math.max(320, Math.round(sSize)));
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        onConfirm(imageUrl);
        return;
      }
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, outSize, outSize);
      onConfirm(canvas.toDataURL('image/jpeg', 0.92));
    } catch {
      onConfirm(imageUrl);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
      onClick={onCancel}
    >
      <motion.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 30, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#181a18] text-white rounded-t-[28px] sm:rounded-[28px] p-5 border border-white/10 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[17px] font-bold text-white flex items-center gap-1.5">
              <Crop className="w-4 h-4 text-[#c4eb43] shrink-0" />
              <span>{title}</span>
            </h3>
            <p className="text-[12px] text-white/65 mt-0.5 truncate">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="취소"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1:1 Interactive Crop Viewport */}
        <div className="flex justify-center">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-full max-w-[330px] aspect-square rounded-[22px] overflow-hidden bg-black border-2 border-[#c4eb43]/80 touch-none cursor-grab active:cursor-grabbing shadow-inner"
          >
            <img
              ref={imgRef}
              src={imageUrl}
              alt="1:1 자르기 미리보기"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({
                  w: el.naturalWidth || el.width || 1000,
                  h: el.naturalHeight || el.height || 1000,
                });
              }}
              style={{
                width: naturalSize.w ? `${renderedW}px` : '100%',
                height: naturalSize.h ? `${renderedH}px` : '100%',
                left: naturalSize.w ? `${(frameSize - renderedW) / 2 + offset.x}px` : '0px',
                top: naturalSize.h ? `${(frameSize - renderedH) / 2 + offset.y}px` : '0px',
                maxWidth: 'none',
                maxHeight: 'none',
              }}
              className="absolute pointer-events-none select-none object-cover"
            />

            {/* Rule of thirds 1:1 crop guide lines */}
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
              <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />
              <div className="absolute top-1/3 left-0 right-0 h-px bg-white/25" />
              <div className="absolute top-2/3 left-0 right-0 h-px bg-white/25" />
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/65 text-[#c4eb43] text-[10px] font-extrabold tracking-wide">
                1:1
              </span>
            </div>
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="bg-white/5 rounded-2xl px-3.5 py-2.5 border border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11.5px] text-white/75 font-semibold">
            <span>확대 · 위치 조정</span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums text-[#c4eb43]">{zoom.toFixed(2)}x</span>
              {(zoom > 1 || Math.abs(offset.x) > 1 || Math.abs(offset.y) > 1) && (
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>초기화</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleZoomChange(zoom - 0.2)}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
              aria-label="축소"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              className="flex-1 accent-[#c4eb43] cursor-pointer"
              aria-label="확대 비율"
            />
            <button
              type="button"
              onClick={() => handleZoomChange(zoom + 0.2)}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
              aria-label="확대"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
          {maxPanX === 0 && maxPanY === 0 && zoom === 1 && (
            <p className="text-[11px] text-white/50 text-center">
              원본이 1:1 비율이에요 · 확대하면 구도를 더 세밀하게 맞출 수 있어요
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[48px] rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-[14px] cursor-pointer"
          >
            취소
          </button>
          <button
            type="button"
            disabled={isApplying}
            onClick={handleConfirm}
            className="flex-[2] min-h-[48px] rounded-2xl bg-[#c4eb43] hover:bg-[#d3f268] text-[#141814] font-extrabold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>{isApplying ? '적용 중...' : confirmLabel}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

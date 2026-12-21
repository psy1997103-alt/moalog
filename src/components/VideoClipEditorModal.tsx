import React, { useEffect, useRef, useState } from 'react';
import { X, Play, Pause, Scissors, Image as ImageIcon, Check, Crown } from 'lucide-react';
import { motion } from 'motion/react';

export interface VideoEditSavePayload {
  coverImageUrl: string;
  trimStart: number;
  trimEnd: number;
  duration: number;
  setAsRepresentative: boolean;
}

interface VideoClipEditorModalProps {
  isOpen: boolean;
  videoUrl: string | null;
  initialTrimStart?: number;
  initialTrimEnd?: number;
  initialDuration?: number;
  initialCoverImage?: string;
  isRepresentativeAlready?: boolean;
  allowToggleRepresentative?: boolean;
  onCancel: () => void;
  onSave: (payload: VideoEditSavePayload) => void;
}

export async function extractSquareFrameFromVideo(
  video: HTMLVideoElement,
  maxDim = 1080
): Promise<string | null> {
  try {
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return null;
    const side = Math.min(vw, vh);
    const sx = Math.floor((vw - side) / 2);
    const sy = Math.floor((vh - side) / 2);
    const outSize = Math.min(maxDim, side);

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, outSize);
    canvas.height = Math.max(1, outSize);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, sx, sy, side, side, 0, 0, outSize, outSize);
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return null;
  }
}

export const VideoClipEditorModal: React.FC<VideoClipEditorModalProps> = ({
  isOpen,
  videoUrl,
  initialTrimStart = 0,
  initialTrimEnd,
  initialDuration = 3.0,
  initialCoverImage = '',
  isRepresentativeAlready = true,
  allowToggleRepresentative = true,
  onCancel,
  onSave,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState<number>(Math.max(0.8, initialDuration));
  const [trimStart, setTrimStart] = useState<number>(Math.max(0, initialTrimStart));
  const [trimEnd, setTrimEnd] = useState<number>(
    typeof initialTrimEnd === 'number' && initialTrimEnd > 0
      ? initialTrimEnd
      : Math.max(0.8, initialDuration)
  );
  const [coverTime, setCoverTime] = useState<number>(Math.max(0, initialTrimStart));
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string>(initialCoverImage);
  const [currentTime, setCurrentTime] = useState<number>(Math.max(0, initialTrimStart));
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [setAsRepresentative, setSetAsRepresentative] = useState<boolean>(
    isRepresentativeAlready || true
  );

  useEffect(() => {
    if (!isOpen) return;
    const safeDur = Math.max(0.8, initialDuration || 3.0);
    const safeStart = Math.max(0, Math.min(safeDur - 0.4, initialTrimStart || 0));
    const safeEnd =
      typeof initialTrimEnd === 'number' && initialTrimEnd > safeStart + 0.3
        ? Math.min(safeDur, initialTrimEnd)
        : safeDur;
    setDuration(safeDur);
    setTrimStart(Number(safeStart.toFixed(2)));
    setTrimEnd(Number(safeEnd.toFixed(2)));
    setCoverTime(Number(safeStart.toFixed(2)));
    setCurrentTime(Number(safeStart.toFixed(2)));
    setCoverPreviewUrl(initialCoverImage || '');
    setIsPlaying(false);
    setSetAsRepresentative(true);
  }, [isOpen, videoUrl, initialTrimStart, initialTrimEnd, initialDuration, initialCoverImage]);

  if (!isOpen || !videoUrl) return null;

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const rawDur = vid.duration;
    const resolvedDur =
      Number.isFinite(rawDur) && rawDur > 0.3
        ? rawDur
        : Math.max(0.8, initialDuration || 3.0);
    setDuration(Number(resolvedDur.toFixed(2)));
    const nextStart = Math.max(0, Math.min(resolvedDur - 0.4, trimStart));
    const nextEnd =
      typeof initialTrimEnd === 'number' && initialTrimEnd > nextStart + 0.3
        ? Math.min(resolvedDur, initialTrimEnd)
        : resolvedDur;
    setTrimStart(Number(nextStart.toFixed(2)));
    setTrimEnd(Number(nextEnd.toFixed(2)));
    const nextCover = Math.max(nextStart, Math.min(nextEnd, coverTime));
    setCoverTime(Number(nextCover.toFixed(2)));
    try {
      vid.currentTime = nextCover;
    } catch {}
  };

  const captureCurrentVideoFrame = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    const frame = await extractSquareFrameFromVideo(vid, 1080);
    if (frame) setCoverPreviewUrl(frame);
  };

  const handleSeekCoverTime = (nextSec: number) => {
    const clamped = Number(Math.max(trimStart, Math.min(trimEnd, nextSec)).toFixed(2));
    setCoverTime(clamped);
    setCurrentTime(clamped);
    const vid = videoRef.current;
    if (vid) {
      if (isPlaying) {
        vid.pause();
        setIsPlaying(false);
      }
      try {
        vid.currentTime = clamped;
      } catch {}
    }
  };

  const handleTogglePlay = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isPlaying) {
      vid.pause();
      setIsPlaying(false);
      return;
    }
    try {
      if (vid.currentTime < trimStart || vid.currentTime >= trimEnd - 0.05) {
        vid.currentTime = trimStart;
      }
      await vid.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const t = vid.currentTime;
    setCurrentTime(t);
    if (isPlaying && t >= trimEnd) {
      vid.currentTime = trimStart;
    }
  };

  const handleTrimStartChange = (val: number) => {
    const nextStart = Number(Math.max(0, Math.min(trimEnd - 0.4, val)).toFixed(2));
    setTrimStart(nextStart);
    if (coverTime < nextStart) {
      handleSeekCoverTime(nextStart);
    } else if (videoRef.current && !isPlaying) {
      try {
        videoRef.current.currentTime = nextStart;
      } catch {}
    }
  };

  const handleTrimEndChange = (val: number) => {
    const nextEnd = Number(Math.min(duration, Math.max(trimStart + 0.4, val)).toFixed(2));
    setTrimEnd(nextEnd);
    if (coverTime > nextEnd) {
      handleSeekCoverTime(nextEnd);
    } else if (videoRef.current && !isPlaying) {
      try {
        videoRef.current.currentTime = nextEnd;
      } catch {}
    }
  };

  const handleSave = async () => {
    let finalCover = coverPreviewUrl;
    if (!finalCover && videoRef.current) {
      const extracted = await extractSquareFrameFromVideo(videoRef.current, 1080);
      if (extracted) finalCover = extracted;
    }
    onSave({
      coverImageUrl: finalCover || initialCoverImage,
      trimStart,
      trimEnd,
      duration,
      setAsRepresentative,
    });
  };

  const startPct = duration > 0 ? (trimStart / duration) * 100 : 0;
  const endPct = duration > 0 ? (trimEnd / duration) * 100 : 100;
  const coverPct = duration > 0 ? (coverTime / duration) * 100 : 0;
  const playPct = duration > 0 ? (Math.min(duration, currentTime) / duration) * 100 : 0;

  return (
    <div
      className="fixed inset-0 z-[125] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 select-none"
      onClick={onCancel}
    >
      <motion.div
        initial={{ y: 28, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 28, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#181a18] text-white rounded-t-[28px] sm:rounded-[28px] p-5 border border-white/10 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[17px] font-bold text-white flex items-center gap-1.5">
              <Scissors className="w-4 h-4 text-[#c4eb43] shrink-0" />
              <span>PRO 동영상 수정 · 대표이미지</span>
            </h3>
            <p className="text-[12px] text-white/65 mt-0.5">
              재생 구간을 다듬고 1:1 도감 대표이미지를 골라 보세요
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1:1 Video Player */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1 aspect-square rounded-[20px] overflow-hidden bg-black border border-white/15">
            <video
              ref={videoRef}
              src={videoUrl}
              playsInline
              muted
              preload="auto"
              onLoadedMetadata={handleLoadedMetadata}
              onLoadedData={captureCurrentVideoFrame}
              onSeeked={captureCurrentVideoFrame}
              onTimeUpdate={handleTimeUpdate}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={handleTogglePlay}
              className="absolute bottom-2.5 left-2.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-xs text-white text-[12px] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              <span>{isPlaying ? '일시정지' : '구간 재생'}</span>
            </button>
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/65 text-[#c4eb43] text-[10.5px] font-extrabold tabular-nums">
              {(trimEnd - trimStart).toFixed(1)}s
            </span>
          </div>

          {/* Selected 1:1 Representative Cover Preview */}
          <div className="w-[104px] shrink-0 space-y-1.5">
            <div className="aspect-square rounded-[16px] overflow-hidden bg-black/50 border-2 border-[#c4eb43] relative">
              {coverPreviewUrl ? (
                <img src={coverPreviewUrl} alt="대표이미지 미리보기" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white/40">
                  <ImageIcon className="w-5 h-5" />
                </div>
              )}
              <span className="absolute bottom-1 left-1 right-1 text-center py-0.5 rounded bg-black/70 text-[9.5px] font-bold text-[#c4eb43]">
                1:1 대표 썸네일
              </span>
            </div>
            <p className="text-[11px] text-white/60 text-center tabular-nums">
              프레임 {coverTime.toFixed(1)}s
            </p>
          </div>
        </div>

        {/* Visual Range Bar */}
        <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-[12px] font-semibold">
            <span className="text-white/85">재생 구간 자르기</span>
            <span className="text-[#c4eb43] tabular-nums">
              {trimStart.toFixed(1)}s ~ {trimEnd.toFixed(1)}s
            </span>
          </div>

          <div className="relative h-3 rounded-full bg-white/15 overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-[#c4eb43]/75 rounded-full"
              style={{
                left: `${startPct}%`,
                width: `${Math.max(4, endPct - startPct)}%`,
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-1 bg-white shadow"
              style={{ left: `${playPct}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-1 bg-amber-300"
              style={{ left: `${coverPct}%` }}
              title="대표이미지 프레임 위치"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <label className="space-y-1 block">
              <span className="text-white/65 flex justify-between">
                <span>시작</span>
                <span className="tabular-nums text-white">{trimStart.toFixed(1)}s</span>
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0.1, duration - 0.4)}
                step={0.1}
                value={trimStart}
                onChange={(e) => handleTrimStartChange(Number(e.target.value))}
                className="w-full accent-[#c4eb43] cursor-pointer"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-white/65 flex justify-between">
                <span>끝</span>
                <span className="tabular-nums text-white">{trimEnd.toFixed(1)}s</span>
              </span>
              <input
                type="range"
                min={Math.min(duration, trimStart + 0.4)}
                max={duration}
                step={0.1}
                value={trimEnd}
                onChange={(e) => handleTrimEndChange(Number(e.target.value))}
                className="w-full accent-[#c4eb43] cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Cover Frame Picker */}
        <div className="bg-white/5 rounded-2xl p-3.5 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-white/85 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#c4eb43]" />
              <span>대표이미지 장면 선택</span>
            </span>
            <button
              type="button"
              onClick={captureCurrentVideoFrame}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white cursor-pointer"
            >
              현재 장면 캡처
            </button>
          </div>

          <input
            type="range"
            min={trimStart}
            max={trimEnd}
            step={0.05}
            value={coverTime}
            onChange={(e) => handleSeekCoverTime(Number(e.target.value))}
            className="w-full accent-amber-300 cursor-pointer"
            aria-label="대표이미지 시간 선택"
          />

          {allowToggleRepresentative && (
            <button
              type="button"
              onClick={() => setSetAsRepresentative((prev) => !prev)}
              className="w-full pt-1 flex items-center justify-between text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 text-[12.5px] font-semibold text-white/90">
                <Crown className={`w-3.5 h-3.5 ${setAsRepresentative ? 'text-[#c4eb43]' : 'text-white/40'}`} />
                <span>이 장면을 도감 대표이미지로 지정</span>
              </span>
              <span
                className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                  setAsRepresentative
                    ? 'bg-[#c4eb43] border-[#c4eb43] text-[#141814]'
                    : 'border-white/30 bg-transparent text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </button>
          )}
        </div>

        {/* Bottom Actions */}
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
            onClick={handleSave}
            className="flex-[2] min-h-[48px] rounded-2xl bg-[#c4eb43] hover:bg-[#d3f268] text-[#141814] font-extrabold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>저장 · 대표이미지 적용</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

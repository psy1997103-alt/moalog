import React, { useRef } from 'react';

interface HorizontalScrollStripProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  stopPropagationOnPointerDown?: boolean;
}

/**
 * Smooth horizontal scroll container supporting:
 * - Native touch horizontal swipe (`touch-pan-x`)
 * - Trackpad horizontal swipe (`deltaX`)
 * - Mouse vertical wheel converted to horizontal scroll (`deltaY -> scrollLeft`)
 * - Mouse click-and-drag scrolling with click suppression after drag (>5px)
 */
export const HorizontalScrollStrip = React.forwardRef<HTMLDivElement, HorizontalScrollStripProps>(
  ({ children, className = '', onWheel, onPointerDown, onClickCapture, stopPropagationOnPointerDown = false, ...rest }, forwardedRef) => {
    const internalRef = useRef<HTMLDivElement | null>(null);
    const dragStateRef = useRef<{
      active: boolean;
      startX: number;
      startScrollLeft: number;
      dragged: boolean;
    }>({ active: false, startX: 0, startScrollLeft: 0, dragged: false });
    const suppressClickRef = useRef(false);

    const assignRef = (node: HTMLDivElement | null) => {
      internalRef.current = node;
      if (typeof forwardedRef === 'function') {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (stopPropagationOnPointerDown) {
        e.stopPropagation();
      }
      onPointerDown?.(e);
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const el = internalRef.current;
      if (!el || el.scrollWidth <= el.clientWidth + 1) return;

      dragStateRef.current = {
        active: true,
        startX: e.clientX,
        startScrollLeft: el.scrollLeft,
        dragged: false,
      };

      const handleWindowMove = (ev: PointerEvent) => {
        const st = dragStateRef.current;
        if (!st.active || !internalRef.current) return;
        const dx = ev.clientX - st.startX;
        if (!st.dragged && Math.abs(dx) > 5) {
          st.dragged = true;
        }
        if (st.dragged) {
          internalRef.current.scrollLeft = st.startScrollLeft - dx;
        }
      };

      const handleWindowUp = () => {
        const wasDragged = dragStateRef.current.dragged;
        dragStateRef.current.active = false;
        window.removeEventListener('pointermove', handleWindowMove);
        window.removeEventListener('pointerup', handleWindowUp);
        window.removeEventListener('pointercancel', handleWindowUp);
        if (wasDragged) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 80);
        }
      };

      window.addEventListener('pointermove', handleWindowMove, { passive: true });
      window.addEventListener('pointerup', handleWindowUp);
      window.addEventListener('pointercancel', handleWindowUp);
    };

    const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
      onWheel?.(e);
      const el = internalRef.current;
      if (!el || el.scrollWidth <= el.clientWidth + 1) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
        const canForward = e.deltaY > 0 && el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
        const canBackward = e.deltaY < 0 && el.scrollLeft > 1;
        if (canForward || canBackward) {
          el.scrollLeft += e.deltaY;
          e.stopPropagation();
        }
      }
    };

    const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
      if (suppressClickRef.current) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      onClickCapture?.(e);
    };

    return (
      <div
        ref={assignRef}
        onPointerDown={handlePointerDown}
        onWheel={handleWheel}
        onClickCapture={handleClickCapture}
        className={`overflow-x-auto scrollbar-none touch-pan-x ${className}`}
        {...rest}
      >
        {children}
      </div>
    );
  }
);

HorizontalScrollStrip.displayName = 'HorizontalScrollStrip';

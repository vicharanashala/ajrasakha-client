import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapPin } from 'lucide-react';
import type { IFarmerProfile } from 'librechat-data-provider';
import { useAuthContext } from '~/hooks';
import { cn } from '~/utils';

// The version suffix drops positions saved by earlier builds, which could sit over the top bar.
const POSITION_STORAGE_KEY_PREFIX = 'locationMenuPosition:v2';
const EDGE_GAP = 8;
// Lowest top offset while dragging; the pill may now sit over the mobile top bar.
const MIN_TOP = EDGE_GAP;
const DRAG_THRESHOLD = 5;

type Position = { left: number; top: number };

// Reads the saved pill position for a user, ignoring missing or invalid values.
function readSavedPosition(storageKey: string): Position | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    return typeof saved?.left === 'number' && typeof saved?.top === 'number' ? saved : null;
  } catch {
    return null;
  }
}

// Keeps the pill fully inside the viewport.
function clampPosition(position: Position, width: number, height: number): Position {
  return {
    left: Math.min(Math.max(EDGE_GAP, position.left), Math.max(EDGE_GAP, window.innerWidth - width - EDGE_GAP)),
    top: Math.min(Math.max(MIN_TOP, position.top), Math.max(MIN_TOP, window.innerHeight - height - EDGE_GAP)),
  };
}

// Header pill showing the farmer's fixed location. It is read only, so the location cannot be changed here.
export default function LocationMenu({ isSmallScreen }: { isSmallScreen?: boolean }) {
  const { user } = useAuthContext();
  const profile = user?.farmerProfile as IFarmerProfile | undefined;

  const triggerRef = useRef<HTMLDivElement>(null);

  // Dragged position of the pill. While null the pill stays in its normal place in the header.
  // The position is saved per user, so accounts sharing a browser keep their own spot.
  const positionStorageKey = `${POSITION_STORAGE_KEY_PREFIX}:${user?.id ?? 'guest'}`;
  const [dragPosition, setDragPosition] = useState<Position | null>(() =>
    readSavedPosition(positionStorageKey),
  );

  // Loads the saved position again when a different user signs in.
  useEffect(() => {
    setDragPosition(readSavedPosition(positionStorageKey));
  }, [positionStorageKey]);

  const [isDragging, setIsDragging] = useState(false);
  // Dragging is only available on small screens, larger screens always use the default place.
  const activePosition = isSmallScreen ? dragPosition : null;
  const dragRef = useRef({ startX: 0, startY: 0, originLeft: 0, originTop: 0, width: 0, height: 0, moved: false });

  // Starts a drag from the pill. The drag only counts once the pointer moves past a small threshold.
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isSmallScreen || event.button !== 0 || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originLeft: rect.left,
      originTop: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    setIsDragging(true);
  };

  // Follows the pointer while dragging and saves the final position.
  useEffect(() => {
    if (!isDragging) return;
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      setDragPosition(
        clampPosition({ left: drag.originLeft + dx, top: drag.originTop + dy }, drag.width, drag.height),
      );
    };
    const onUp = () => {
      setIsDragging(false);
      if (!dragRef.current.moved) return;
      setDragPosition((position) => {
        try {
          localStorage.setItem(positionStorageKey, JSON.stringify(position));
        } catch {
          // Storage can be unavailable, the position then lasts for this session only.
        }
        return position;
      });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDragging, positionStorageKey]);

  // Keeps a dragged pill on screen when the window is resized.
  useEffect(() => {
    if (!activePosition) return;
    const onResize = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) setDragPosition((position) => position && clampPosition(position, rect.width, rect.height));
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activePosition === null]);

  // Puts the pill back in its default place in the header.
  const resetPosition = () => {
    setDragPosition(null);
    try {
      localStorage.removeItem(positionStorageKey);
    } catch {
      // Nothing to clean up when storage is unavailable.
    }
  };

  if (!profile) return null;

  // Location parts shown in the pill. The first part is emphasised and the rest are muted.
  const parts = (
    isSmallScreen
      ? [profile.district, profile.state]
      : [profile.villageName, profile.blockName, profile.district, profile.state]
  ).filter(Boolean) as string[];
  const [primaryPart, ...otherParts] = parts;
  const fullAddress = [profile.villageName, profile.blockName, profile.district, profile.state]
    .filter(Boolean)
    .join(', ');

  // Read only location pill. On small screens it can still be dragged, and double tapped to reset.
  const locationPill = (
    <div
      ref={triggerRef}
      role="group"
      aria-label={fullAddress ? `Location: ${fullAddress}` : undefined}
      onPointerDown={handlePointerDown}
      onDoubleClick={activePosition ? resetPosition : undefined}
      style={
        activePosition
          ? { left: activePosition.left, top: activePosition.top, touchAction: 'none' }
          : isSmallScreen
            ? { touchAction: 'none' }
            : undefined
      }
      title={
        fullAddress
          ? `${fullAddress} (fixed location)${isSmallScreen ? `. Drag to move${activePosition ? ', double tap to reset' : ''}` : ''}`
          : undefined
      }
      className={cn(
        'flex max-w-[13rem] items-center gap-2 rounded-full border border-border-light bg-surface-primary py-1 pl-1 pr-2.5 text-sm shadow-sm sm:max-w-md sm:pr-3',
        isSmallScreen && 'cursor-grab select-none active:cursor-grabbing',
        activePosition && 'fixed z-40',
        isDragging && 'shadow-lg',
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-green-500/10 text-green-500 dark:text-green-400">
        <MapPin className="size-4" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 items-baseline gap-1.5 capitalize">
        <span className="max-w-full shrink-0 truncate font-semibold text-text-primary sm:max-w-[60%]">
          {primaryPart}
        </span>
        {otherParts.length > 0 && (
          <span className="hidden min-w-0 truncate text-text-secondary sm:inline">
            {otherParts.join(', ')}
          </span>
        )}
      </span>
    </div>
  );

  return (
    <>
      {/* The pill stays in the header until a small screen user drags it elsewhere. */}
      {activePosition ? createPortal(locationPill, document.body) : locationPill}
    </>
  );
}

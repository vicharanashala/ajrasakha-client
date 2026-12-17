import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

/** Start delay (ms) of each landing section's slide-in, so the page fills in from top to bottom. */
export const LANDING_ENTRANCE_DELAYS_MS = {
  weather: 0,
  quickActionsHeading: 80,
  quickActions: 140,
  questionsHeading: 280,
  questions: 340,
} as const;

/** Extra delay (ms) between cards within the same section. */
export const LANDING_ENTRANCE_STEP_MS = 70;

/** Slide-in class for a card by its position: even cards come from the left, odd from the
 *  right, so a two-column row opens out from both sides. */
export function getSlideInClass(index: number): string {
  return index % 2 === 0 ? 'animate-slideInLeft' : 'animate-slideInRight';
}

/** Delay (ms) before content inside a quick action page starts sliding in, so it lands just
 *  after the page itself has slid in. */
export const PAGE_CONTENT_DELAY_MS = 260;

/** How long (ms) a quick action page counts as just opened. Blocks that appear later, such as
 *  results after a search, slide in without the opening delay. */
const PAGE_OPENING_MS = 900;

// Opening delay for blocks on a quick action page: the full delay while the page is opening,
// zero afterwards so later content does not lag behind taps.
export function usePageEntranceBase(): number {
  const [isOpening, setIsOpening] = useState(true);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsOpening(false), PAGE_OPENING_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return isOpening ? PAGE_CONTENT_DELAY_MS : 0;
}

// Inline delay for the nth block on a quick action page. The step is capped so the last items
// of a long list never wait noticeably.
export function getPageEntranceStyle(index: number, baseMs: number): CSSProperties {
  return { animationDelay: `${baseMs + Math.min(index, 8) * LANDING_ENTRANCE_STEP_MS}ms` };
}

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

/** Start delay (ms) of each landing section's slide-in, so the page fills in from top to bottom. */
export const LANDING_ENTRANCE_DELAYS_MS = {
  weather: 0,
  quickActionsHeading: 80,
  quickActions: 140,
  areaGlanceHeading: 240,
  areaGlance: 300,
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

/** Hover for cards on the quick action pages, matching the landing cards: the card lifts a
 *  little, its shadow grows and its border takes the brand green. Add `card-glaze` for the light
 *  sweep. Kept still for people who prefer reduced motion. */
export const CARD_HOVER_CLASS =
  'transition-[background-color,border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:border-green-500/40 hover:shadow-lg dark:hover:border-green-400/40 motion-reduce:transition-none motion-reduce:hover:translate-y-0';

/** Delay (ms) before content inside a quick action page starts sliding in, so it lands just
 *  after the page itself has slid in. */
export const PAGE_CONTENT_DELAY_MS = 420;

/** How long (ms) a quick action page counts as just opened. Blocks that appear later, such as
 *  results after a search, slide in without the opening delay. */
const PAGE_OPENING_MS = 1300;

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

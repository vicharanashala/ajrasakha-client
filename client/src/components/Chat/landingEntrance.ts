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

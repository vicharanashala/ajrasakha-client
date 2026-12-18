export type QuickActionId = 'mandi-prices' | 'forecast';

/** Links the AjraSakha agent puts in a reply to open a quick action page. */
const QUICK_ACTION_LINKS: Record<string, QuickActionId> = {
  '#open-tab-mandi-prices': 'mandi-prices',
  '#open-tab-forecast': 'forecast',
};

export const quickActionFromHref = (href?: string): QuickActionId | null =>
  QUICK_ACTION_LINKS[href ?? ''] ?? null;

/** The page a reply asks to open, from the first quick action markdown link in it. */
export const quickActionFromText = (text?: string): QuickActionId | null =>
  quickActionFromHref(/\]\((#open-tab-[a-z-]+)\)/.exec(text ?? '')?.[1]);

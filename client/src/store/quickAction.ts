import { atom } from 'recoil';
import type { QuickActionId } from '~/utils/quickActionLink';

/** The quick action page that is open (Mandi prices or Forecast), or null. */
export const openQuickActionState = atom<QuickActionId | null>({
  key: 'openQuickAction',
  default: null,
});

/** Locale of the reply that opened the page, or null to use the app's language. */
export const quickActionLocaleState = atom<string | null>({
  key: 'quickActionLocale',
  default: null,
});

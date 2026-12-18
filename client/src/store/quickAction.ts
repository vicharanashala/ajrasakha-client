import { atom } from 'recoil';
import type { QuickActionId } from '~/utils/quickActionLink';

/** The quick action page that is open (Mandi prices or Forecast), or null. */
export const openQuickActionState = atom<QuickActionId | null>({
  key: 'openQuickAction',
  default: null,
});

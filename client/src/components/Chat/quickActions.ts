import { Cloud, CloudSun, Store } from 'lucide-react';
import type { TranslationKeys } from '~/hooks';
import type { QuickActionId } from '~/utils/quickActionLink';

/** One quick action card on the landing screen. */
export interface QuickAction {
  id: QuickActionId;
  labelKey: TranslationKeys;
  icon: React.ComponentType<{ className?: string }>;
  /** Large faded icon drawn in the card's bottom right corner as decoration. */
  backgroundIcon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** True while the action's page is not built yet: the card shows a "Coming soon" badge. */
  comingSoon: boolean;
}

/** Quick actions shown under "What do you want to do?". Each opens its own page. */
export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'mandi-prices',
    labelKey: 'com_ui_landing_action_mandi_prices',
    icon: Store,
    backgroundIcon: Store,
    comingSoon: false,
  },
  {
    id: 'forecast',
    labelKey: 'com_ui_landing_action_forecast',
    icon: CloudSun,
    backgroundIcon: Cloud,
    comingSoon: false,
  },
];

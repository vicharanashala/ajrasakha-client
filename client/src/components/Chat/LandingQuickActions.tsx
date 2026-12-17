import { useCallback, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Cloud, CloudSun, LayoutGrid, Store } from 'lucide-react';
import { OGDialog, OGDialogContent, OGDialogTitle } from '@librechat/client';
import type { TranslationKeys } from '~/hooks';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';
import BrandGlow from '~/components/BrandGlow';
import MandiPricesPage from '~/components/Mandi/MandiPricesPage';
import ForecastPage from '~/components/Weather/ForecastPage';
import LandingSectionHeading from './LandingSectionHeading';
import {
  LANDING_ENTRANCE_DELAYS_MS,
  LANDING_ENTRANCE_STEP_MS,
  getSlideInClass,
} from './landingEntrance';

/** One quick action card on the landing screen. */
interface QuickAction {
  id: string;
  labelKey: TranslationKeys;
  icon: React.ComponentType<{ className?: string }>;
  /** Large faded icon drawn in the card's bottom right corner as decoration. */
  backgroundIcon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  /** True while the action's page is not built yet: the card shows a "Coming soon" badge. */
  comingSoon: boolean;
}

/** Quick actions shown under "What do you want to do?". Each opens its own page. */
const QUICK_ACTIONS: QuickAction[] = [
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

/** Landing section with the quick action cards. Each card opens a full screen page: Mandi
 *  prices shows nearby mandis and their crop prices; Forecast shows the 7 day IMD forecast. */
export default function LandingQuickActions() {
  const localize = useLocalize();
  // The action whose page is open, or null when no page is open.
  const [activeAction, setActiveAction] = useState<QuickAction | null>(null);
  // Whether the action's page is showing. Kept apart from activeAction so the page keeps its
  // content while it slides out.
  const [isPageOpen, setIsPageOpen] = useState(false);

  // Set by a page that handles back itself first, e.g. Mandi prices going from a mandi to the
  // list on phones. Null means the back arrow closes the page.
  const backOverrideRef = useRef<(() => void) | null>(null);
  const setBackOverride = useCallback((handler: (() => void) | null) => {
    backOverrideRef.current = handler;
  }, []);

  // Runs the page's own back step if it has one, otherwise closes the page.
  const handleBack = () => {
    if (backOverrideRef.current) {
      backOverrideRef.current();
      return;
    }
    setIsPageOpen(false);
  };

  // Opens the page for a quick action card.
  const openAction = (action: QuickAction) => {
    setActiveAction(action);
    setIsPageOpen(true);
  };

  return (
    <section className="flex w-full flex-col gap-3">
      <LandingSectionHeading
        icon={LayoutGrid}
        title={localize('com_ui_landing_quick_actions_title')}
        entranceDelayMs={LANDING_ENTRANCE_DELAYS_MS.quickActionsHeading}
      />
      <div className="grid w-full grid-cols-2 gap-3">
        {QUICK_ACTIONS.map((action, index) => {
          const Icon = action.icon;
          const BackgroundIcon = action.backgroundIcon;
          return (
            // Wraps the card so the floating badge can sit over its corner: the card itself
            // clips anything outside its edges. The entrance runs here so both slide in together.
            <div
              key={action.id}
              style={{
                animationDelay: `${LANDING_ENTRANCE_DELAYS_MS.quickActions + index * LANDING_ENTRANCE_STEP_MS}ms`,
              }}
              className={cn(getSlideInClass(index), 'group/card relative')}
            >
              <button
                type="button"
                onClick={() => openAction(action)}
                className={cn(
                  // Right padding leaves room for the hover arrow centred on the right edge.
                  'card-glaze group relative isolate flex h-full min-h-[120px] w-full flex-col items-start justify-between gap-4 rounded-2xl border border-border-light p-4 pr-10 text-start sm:min-h-[140px] sm:p-5 sm:pr-12',
                  'bg-surface-chat shadow-[0_2px_6px_0_rgba(0,0,0,0.09)] dark:bg-surface-secondary dark:shadow-[0_2px_8px_0_rgba(0,0,0,0.45)]',
                  // Hover lifts the card slightly and tints its border with the brand green.
                  'transition-[background-color,border-color,box-shadow,transform] duration-300 ease-out',
                  'hover:-translate-y-0.5 hover:border-green-500/40 hover:bg-surface-tertiary hover:shadow-lg dark:hover:border-green-400/40',
                  'active:translate-y-0 active:scale-[0.99]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-medium',
                  'motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                )}
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-green-500/15 text-green-600 transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 dark:text-green-400 sm:size-12">
                  <Icon className="size-5 sm:size-6" aria-hidden="true" />
                </span>
                <span className="text-base font-semibold text-text-primary sm:text-lg">
                  {localize(action.labelKey)}
                </span>
                {/* Read with the card name; the visible badge floats outside the button. */}
                {action.comingSoon && (
                  <span className="sr-only">{localize('com_ui_landing_coming_soon')}</span>
                )}
                {/* Large faded icon tucked into the bottom right corner, partly cut off by the
                  card edge. Sits behind the content and drifts a little on hover. */}
                <BackgroundIcon
                  aria-hidden="true"
                  strokeWidth={1.25}
                  className="pointer-events-none absolute -bottom-6 -right-5 -z-10 size-28 text-text-primary opacity-[0.06] transition-transform duration-500 ease-out group-hover:-translate-x-1 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0 dark:opacity-[0.07] sm:size-32"
                />
                {/* Decorative arrow, the whole card is the button. Fades in and slides over on hover. */}
                <ArrowRight
                  aria-hidden="true"
                  className="absolute right-4 top-1/2 size-5 -translate-x-1 -translate-y-1/2 text-green-600 opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none dark:text-green-400 sm:right-5 sm:size-6"
                />
              </button>
              {/* Floating badge over the top right corner, marking the page as not built yet. A ring
                in the page colour separates it from the card edge, and it lifts with the card. */}
              {action.comingSoon && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-1.5 -top-2.5 z-10 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold leading-tight text-amber-950 shadow-sm ring-2 ring-presentation transition-transform duration-300 ease-out group-hover/card:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover/card:translate-y-0 sm:text-[11px]"
              >
                {localize('com_ui_landing_coming_soon')}
              </span>
              )}
            </div>
          );
        })}
      </div>

      <OGDialog open={isPageOpen} onOpenChange={setIsPageOpen}>
        {/* Full screen page that slides in from the right like a new screen (keyframes in
            style.css), with the same green glow as the chat screen behind it. */}
        <OGDialogContent
          showCloseButton={false}
          className={cn(
            'left-0 top-0 isolate flex will-change-transform h-[100dvh] max-h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-3 overflow-hidden rounded-none p-4 pb-0 sm:gap-4 sm:p-6 sm:pb-6',
            // Slow, soft ease so the slide glides in and settles gently. Marked important (!) because
            // the dialog's own 150ms zoom (animate-in / animate-out) is not dropped by the class merge
            // and would otherwise override this animation's name and timing.
            'data-[state=open]:!animate-[pageSlideIn_750ms_cubic-bezier(0.22,1,0.36,1)]',
            'data-[state=closed]:!animate-[pageSlideOut_550ms_cubic-bezier(0.65,0,0.35,1)_forwards]',
          )}
        >
          <BrandGlow />
          {activeAction && (
            <>
              {/* Header: back button on the left, then the page icon and title. */}
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label={localize('com_ui_go_back')}
                  title={localize('com_ui_go_back')}
                  className="-ms-2 flex size-11 shrink-0 items-center justify-center rounded-full text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 motion-reduce:transition-none"
                >
                  <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
                </button>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-500/15 text-green-600 dark:text-green-400">
                  <activeAction.icon className="size-5" aria-hidden="true" />
                </span>
                <OGDialogTitle className="min-w-0 truncate text-xl font-semibold text-text-primary">
                  {localize(activeAction.labelKey)}
                </OGDialogTitle>
              </div>
              {activeAction.id === 'mandi-prices' ? (
                <MandiPricesPage onBackOverrideChange={setBackOverride} />
              ) : activeAction.id === 'forecast' ? (
                <ForecastPage />
              ) : (
                <div className="flex flex-1 items-center justify-center text-center text-text-secondary">
                  {localize('com_ui_landing_page_coming_soon')}
                </div>
              )}
            </>
          )}
        </OGDialogContent>
      </OGDialog>
    </section>
  );
}

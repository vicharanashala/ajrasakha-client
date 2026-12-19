import { useSetRecoilState } from 'recoil';
import { ArrowRight, Cloud, CloudSun, LayoutGrid, Store } from 'lucide-react';
import type { TranslationKeys } from '~/hooks';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';
import { openQuickActionState, quickActionLocaleState } from '~/store/quickAction';
import { QUICK_ACTIONS } from './quickActions';
import LandingSectionHeading from './LandingSectionHeading';
import {
  LANDING_ENTRANCE_DELAYS_MS,
  LANDING_ENTRANCE_STEP_MS,
  getSlideInClass,
} from './landingEntrance';

/** Landing section with the quick action cards. Each card opens a full screen page: Mandi
 *  prices shows nearby mandis and their crop prices; Forecast shows the 7 day IMD forecast. */
export default function LandingQuickActions() {
  const localize = useLocalize();
  const setOpenAction = useSetRecoilState(openQuickActionState);
  const setActionLocale = useSetRecoilState(quickActionLocaleState);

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
                onClick={() => {
                  setActionLocale(null);
                  setOpenAction(action.id);
                }}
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
    </section>
  );
}

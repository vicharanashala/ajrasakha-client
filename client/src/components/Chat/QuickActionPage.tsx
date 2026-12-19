import { useCallback, useEffect, useRef, useState } from 'react';
import { useRecoilState, useRecoilValue } from 'recoil';
import { ArrowLeft } from 'lucide-react';
import { OGDialog, OGDialogContent, OGDialogTitle } from '@librechat/client';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';
import BrandGlow from '~/components/BrandGlow';
import MandiPricesPage from '~/components/Mandi/MandiPricesPage';
import ForecastPage from '~/components/Weather/ForecastPage';
import { openQuickActionState, quickActionLocaleState } from '~/store/quickAction';
import store from '~/store';
import { QUICK_ACTIONS } from './quickActions';
import type { QuickAction } from './quickActions';

/** Full screen Mandi prices or Forecast page. Opened by a landing card or a link in a reply. */
export default function QuickActionPage() {
  const localize = useLocalize();
  const [openId, setOpenId] = useRecoilState(openQuickActionState);
  const replyLocale = useRecoilValue(quickActionLocaleState);
  const appLocale = useRecoilValue(store.lang);
  // The mandi page speaks the language the farmer asked in, else the app's language.
  const mandiLocale = replyLocale ?? appLocale;
  // Kept after closing so the page keeps its content while it slides out.
  const [activeAction, setActiveAction] = useState<QuickAction | null>(null);

  useEffect(() => {
    const action = QUICK_ACTIONS.find(({ id }) => id === openId);
    if (action) {
      setActiveAction(action);
    }
  }, [openId]);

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
    setOpenId(null);
  };

  return (
    <OGDialog open={openId !== null} onOpenChange={(open) => !open && setOpenId(null)}>
      {/* Full screen page that slides in from the right like a new screen (keyframes in
          style.css), with the same green glow as the chat screen behind it. */}
      <OGDialogContent
        showCloseButton={false}
        className={cn(
          'left-0 top-0 isolate flex h-[100dvh] max-h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-3 overflow-hidden rounded-none p-4 pb-0 will-change-transform sm:gap-4 sm:p-6 sm:pb-6',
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
                {localize(
                  activeAction.labelKey,
                  activeAction.id === 'mandi-prices' ? { lng: mandiLocale } : undefined,
                )}
              </OGDialogTitle>
            </div>
            {activeAction.id === 'mandi-prices' ? (
              <MandiPricesPage locale={mandiLocale} onBackOverrideChange={setBackOverride} />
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
  );
}

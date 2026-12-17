import { ThemeSelector } from '@librechat/client';
import { Languages, X } from 'lucide-react';
import { cn } from '~/utils';
import { TStartupConfig } from 'librechat-data-provider';
import { ErrorMessage } from '~/components/Auth/ErrorMessage';
import { TranslationKeys, useLocalize } from '~/hooks';
import SocialLoginRender from './SocialLoginRender';
import AuthDemoChat from './AuthDemoChat';
import { BlinkAnimation } from './BlinkAnimation';
import { Banner } from '../Banners';
import Footer from './Footer';
import { useCallback, useState } from 'react';
import { Dialog, DialogPanel, DialogTitle, Transition, TransitionChild } from '@headlessui/react';
import { LangSelector } from '../Nav/SettingsTabs/General/General';
import { LanguageOption } from '~/common';
import Cookies from 'js-cookie';
import { useRecoilState } from 'recoil';
import store from '~/store';

function AuthLayout({
  children,
  header,
  isFetching,
  startupConfig,
  startupConfigError,
  pathname,
  error,
}: {
  children: React.ReactNode;
  header: React.ReactNode;
  isFetching: boolean;
  startupConfig: TStartupConfig | null | undefined;
  startupConfigError: unknown | null | undefined;
  pathname: string;
  error: TranslationKeys | null;
}) {
  const localize = useLocalize();
  /** Login and registration are where someone may not know the product yet; a password-reset
   *  screen does not need the pitch. */
  const isEntryScreen = pathname.includes('login') || pathname.includes('register');
  /** The sample conversation on a phone sits above the form on login only; registration
   *  already fills a phone screen. */
  const showCompactDemo = pathname.includes('login');
  /** Registration lays its fields out two per row from sm up, so its card is wider. */
  const isRegisterScreen = pathname.includes('register');

  const [isLangOpen, setIsLangOpen] = useState(() => {
    return !localStorage.getItem('lang_selected');
  });
  /** True when the dialog was opened from the footer rather than automatically on a first
   *  visit. Dismissing a first-visit prompt falls back to the browser language; dismissing a
   *  deliberate visit must leave the current choice alone. */
  const [isLangOpenedManually, setIsLangOpenedManually] = useState(false);

  const [langcode, setLangcode] = useRecoilState(store.lang);



  const handleLangChange = useCallback(
    (value: string) => {
      let userLang = value;
      if (value === 'auto') {
        userLang =
          (typeof navigator !== 'undefined'
            ? navigator.language || navigator.languages?.[0]
            : null) ?? 'en-US';
      }

      requestAnimationFrame(() => {
        document.documentElement.lang = userLang;
      });

      setLangcode(userLang);
      localStorage.setItem('lang_selected', 'true');
      setIsLangOpen(false);
      Cookies.set('lang', userLang, { expires: 365 });
    },
    [setLangcode],
  );

  /** Dismissing the first-visit prompt falls back to the browser language, since no choice
   *  has been made yet. Dismissing a dialog the user opened themselves must leave their
   *  current language untouched. */
  const closeLangDialog = useCallback(() => {
    if (!isLangOpenedManually) {
      handleLangChange('auto');
    }
    setIsLangOpenedManually(false);
    setIsLangOpen(false);
  }, [handleLangChange, isLangOpenedManually]);

  const hasStartupConfigError = startupConfigError !== null && startupConfigError !== undefined;
  const DisplayError = () => {
    if (hasStartupConfigError) {
      return (
        <div className="mx-auto sm:max-w-sm">
          <ErrorMessage>{localize('com_auth_error_login_server')}</ErrorMessage>
        </div>
      );
    } else if (error === 'com_auth_error_invalid_reset_token') {
      return (
        <div className="mx-auto sm:max-w-sm">
          <ErrorMessage>
            {localize('com_auth_error_invalid_reset_token')}{' '}
            <a className="font-semibold text-green-600 hover:underline" href="/forgot-password">
              {localize('com_auth_click_here')}
            </a>{' '}
            {localize('com_auth_to_try_again')}
          </ErrorMessage>
        </div>
      );
    } else if (error != null && error) {
      return (
        <div className="mx-auto sm:max-w-sm">
          <ErrorMessage>{localize(error)}</ErrorMessage>
        </div>
      );
    }
    return null;
  };

  return (
    // The page itself never scrolls: it is locked to the viewport height and only the main
    // area below the header scrolls when a small screen cannot fit the form.
    <div className="relative isolate flex h-screen flex-col overflow-hidden bg-white dark:bg-gray-900 supports-[height:100svh]:h-svh">
      {/* Decorative brand wash falling from the top of the page, matching the one behind the
          chat column, so signing in looks like the same product. First in the DOM and
          negatively stacked so every later sibling paints over it without its own z-index.

          From sm only. Below that the card has no frame and fills the width, so an opaque
          card over a tinted page reads as a seam rather than as elevation — and the floating
          labels punch opaque chips that cannot match a gradient behind them either. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 hidden h-72 bg-[radial-gradient(120%_100%_at_50%_0%,rgba(25,135,84,0.13),transparent_72%)] dark:bg-[radial-gradient(120%_100%_at_50%_0%,rgba(117,215,178,0.09),transparent_72%)] sm:block"
      />
      <Transition appear show={isLangOpen}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={closeLangDialog}
        >
          {' '}
          {/* Backdrop */}
          <TransitionChild
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-black/40 dark:bg-black/70" />
          </TransitionChild>
          {/* Panel */}
          <TransitionChild
            enter="ease-out duration-200"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-100"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <div className="fixed inset-0 flex items-center justify-center p-4">
              <DialogPanel className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5 dark:bg-gray-900 dark:ring-white/10">
                <DialogTitle as="div" className="flex items-start gap-3 border-b border-gray-200 p-5 sm:p-6 dark:border-gray-800">
                  {/* Icon tile keeps the dialog tied to the language button that opens it. */}
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-green-600/10 text-green-600 dark:bg-green-400/10 dark:text-green-400">
                    <Languages className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <h2 className="text-lg font-semibold leading-tight text-gray-900 dark:text-gray-100">
                      {localize('com_auth_select_language')}
                    </h2>
                    <p className="mt-0.5 text-sm font-normal text-gray-500 dark:text-gray-400">
                      {localize('com_auth_select_language_desc')}
                    </p>
                  </span>
                  <button
                    type="button"
                    onClick={closeLangDialog}
                    className="-mr-1.5 -mt-1 rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
                    aria-label={localize('com_ui_close')}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </DialogTitle>

                <div className="p-5 sm:p-6">
                  <LangSelector langcode={langcode} onChange={handleLangChange} inline />
                </div>
              </DialogPanel>
            </div>
          </TransitionChild>
        </Dialog>
      </Transition>

      {/* In-development notice. The Banner component still renders, but its copy was
          commented out when that notice moved to the chat Footer — and the auth screens have
          no composer for it to sit under, so they carry it here instead. Same string the
          important-notice modal uses, so there is nothing new to translate. */}
      <div
        role="status"
        className="w-full bg-black/[0.04] px-4 py-3 text-center text-sm font-medium text-text-primary dark:bg-white/[0.06] sm:text-base"
      >
        {localize('com_ui_important_notice_p1')}
      </div>
      <Banner />
      <DisplayError />
      {/* Product header. Theme and language sit beside the name: both are things a
          first-time visitor may need to set before they can read the form at all. */}
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Blinks while the startup config loads. */}
          <BlinkAnimation active={isFetching}>
            <img
              src="assets/annam-logo.png"
              className="size-8 shrink-0 object-contain sm:size-9"
              alt={localize('com_ui_logo', { 0: startupConfig?.appTitle ?? 'LibreChat' })}
            />
          </BlinkAnimation>
          <span className="text-lg font-bold text-text-primary sm:text-xl">AjraSakha</span>
          <span className="hidden text-sm text-text-secondary sm:inline">by annam.ai</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <ThemeSelector returnThemeOnly />
          {/* Opens the language dialog this layout already renders on a first visit. */}
          <button
            type="button"
            onClick={() => {
              setIsLangOpenedManually(true);
              setIsLangOpen(true);
            }}
            aria-label={localize('com_nav_language')}
            title={localize('com_nav_language')}
            className={cn(
              'flex size-11 items-center justify-center rounded-full border border-border-light text-text-primary transition-colors',
              'hover:bg-surface-hover',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600',
            )}
          >
            <Languages className="size-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Children centre themselves with my-auto rather than items-center, so when the form is
          taller than the space the top stays reachable instead of being cut off. */}
      <main className="flex min-h-0 flex-grow items-start justify-center gap-16 overflow-y-auto px-4 pb-6 pt-2 sm:py-6">
        {/* Sample conversation beside the form on large screens, entry screens only. */}
        {isEntryScreen && (
          <div className="my-auto hidden lg:block">
            <AuthDemoChat />
          </div>
        )}
        <div className={cn('my-auto w-full', isRegisterScreen ? 'sm:max-w-xl' : 'sm:max-w-md')}>
          {showCompactDemo && (
            <div className="mb-4 lg:hidden">
              <AuthDemoChat compact />
            </div>
          )}
          <div
            className={cn(
              'bg-white px-1 py-2 dark:bg-gray-900',
              // A real container from sm up, so the form has edges instead of floating on
              // the page. Phones get the form full-width with no frame to pay for.
              'sm:rounded-3xl sm:border sm:border-border-light sm:px-7 sm:py-7 dark:sm:border-white/10',
              'sm:shadow-[0_1px_2px_0_rgba(0,0,0,0.04),0_12px_32px_0_rgba(0,0,0,0.06)] dark:sm:shadow-none',
            )}
          >
            {!hasStartupConfigError && !isFetching && header && (
              <h1
                className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl"
                style={{ userSelect: 'none' }}
              >
                {header}
              </h1>
            )}
            {isEntryScreen && (
              <p className="mt-1.5 text-balance text-sm text-text-secondary sm:text-base">
                {localize('com_ui_landing_tagline')}
              </p>
            )}
            {children}
            {!pathname.includes('2fa') && isEntryScreen && (
              <SocialLoginRender startupConfig={startupConfig} />
            )}
          </div>
        </div>
      </main>
      <Footer startupConfig={startupConfig} />
    </div>
  );
}

export default AuthLayout;

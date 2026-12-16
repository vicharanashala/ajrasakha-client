import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useMediaQuery } from '@librechat/client';
import type { ContextType } from '~/common';
import {
  useSearchEnabled,
  useAssistantsMap,
  useAuthContext,
  useAgentsMap,
  useFileMap,
  useWebPush,
} from '~/hooks';
import {
  PromptGroupsProvider,
  AssistantsMapContext,
  AgentsMapContext,
  SetConvoProvider,
  FileMapContext,
} from '~/Providers';
import {
  useUserTermsQuery,
  useGetStartupConfig,
  useHealthCheck,
  useUpdateFarmerPlatformMutation,
} from '~/data-provider';
import { Nav, MobileNav, NAV_WIDTH } from '~/components/Nav';
import { cn } from '~/utils';
import {
  TermsAndConditionsModal,
  ImportantNoticeModal,
  FarmerProfileModal,
  FarmerLocationModal,
  FarmerPlaceModal,
} from '~/components/ui';

export default function Root() {
  // The answer page is a standalone reading view, so the mobile menu bar and top glow are hidden there.
  const { pathname } = useLocation();
  const isAnswerPage = pathname.startsWith('/answer/');
  const [showTerms, setShowTerms] = useState(false);
  const [showTestingNotice, setShowTestingNotice] = useState(false);
  const [showFarmerProfile, setShowFarmerProfile] = useState(false);
  const [showFarmerLocation, setShowFarmerLocation] = useState(false);
  const [showFarmerPlace, setShowFarmerPlace] = useState(false);
  // On mobile the sidebar always starts closed. The closed state is saved so the sidebar's own
  // first-visit logic does not toggle it open again.
  const [navVisible, setNavVisible] = useState(() => {
    if (window.matchMedia('(max-width: 768px)').matches) {
      localStorage.setItem('navVisible', JSON.stringify(false));
      return false;
    }
    const savedNavVisible = localStorage.getItem('navVisible');
    return savedNavVisible !== null ? JSON.parse(savedNavVisible) : true;
  });

  const { isAuthenticated, logout } = useAuthContext();
  const isSmallScreen = useMediaQuery('(max-width: 768px)');

  // Locks the page itself so it never scrolls. Only the chat and sidebar areas scroll, which keeps the
  // header, composer and notice fixed on phones where the address bar changes the viewport height.
  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const previous = {
      rootOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      rootOverscroll: root.style.overscrollBehavior,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';
    body.style.overscrollBehavior = 'none';
    return () => {
      root.style.overflow = previous.rootOverflow;
      body.style.overflow = previous.bodyOverflow;
      root.style.overscrollBehavior = previous.rootOverscroll;
      body.style.overscrollBehavior = previous.bodyOverscroll;
    };
  }, []);

  // Closes the sidebar on mobile when an answer opens, for example from a notification.
  useEffect(() => {
    if (isSmallScreen && isAnswerPage) {
      setNavVisible(false);
    }
  }, [isSmallScreen, isAnswerPage, pathname]);

  // Global health check - runs once per authenticated session
  useHealthCheck(isAuthenticated);

  const assistantsMap = useAssistantsMap({ isAuthenticated });
  const agentsMap = useAgentsMap({ isAuthenticated });
  const fileMap = useFileMap({ isAuthenticated });

  const { data: config } = useGetStartupConfig();
  const { data: termsData } = useUserTermsQuery({
    enabled: isAuthenticated && config?.interface?.termsOfService?.modalAcceptance === true,
  });
  const updateFarmerPlatform = useUpdateFarmerPlatformMutation();

  useSearchEnabled(isAuthenticated);
  useWebPush();

  useEffect(() => {
    if (!termsData) {
      return;
    }
    if (!termsData.termsAccepted) {
      setShowTerms(true);
      return;
    }
    if (!termsData.secondTermsAccepted) {
      setShowTestingNotice(true);
      return;
    }
    if (!termsData.farmerProfileCompleted) {
      setShowFarmerProfile(true);
      return;
    }
    if (!termsData.farmerProfileHasPlatform) {
      const ua = navigator.userAgent;
      let platform = 'Unknown';
      if (/android/i.test(ua)) platform = 'Android';
      else if (/iphone|ipad|ipod/i.test(ua)) platform = 'iOS';
      else if (/windows/i.test(ua)) platform = 'Windows';
      else if (/macintosh|mac os x/i.test(ua)) platform = 'MacOS';
      else if (/linux/i.test(ua)) platform = 'Linux';
      updateFarmerPlatform.mutate(platform);
    }
    if (termsData.farmerNeedsUpdate) {
      setShowFarmerLocation(true);
      return;
    }
    // Profile is complete, but the place details are missing or placeholders.
    // Shown only after the missing-fields modal is out of the way, and once per session.
    if (termsData.locationNeedsUpdate && sessionStorage.getItem('placePopupDismissed') !== '1') {
      setShowFarmerPlace(true);
    }
  }, [termsData]);

  const handleAcceptTerms = () => {
    setShowTerms(false);
  };

  const handleDeclineTerms = () => {
    setShowTerms(false);
    logout('/login?redirect=false');
  };

  // ImportantNoticeModal handles the DB write itself via useAcceptSecondTermsMutation.
  // This callback fires after the mutation succeeds.
  const handleAcceptTestingNotice = () => {
    setShowTestingNotice(false);
    if (!termsData?.farmerProfileCompleted) {
      setShowFarmerProfile(true);
    }
  };

  const handleDeclineTestingNotice = () => {
    setShowTestingNotice(false);
    logout('/login');
  };

  const handleFarmerProfileComplete = () => {
    setShowFarmerProfile(false);
  };

  const handleFarmerLocationComplete = () => {
    setShowFarmerLocation(false);
  };

  const handleDeclineFarmerProfile = () => {
    setShowFarmerProfile(false);
  };

  const handleFarmerPlaceClose = () => {
    sessionStorage.setItem('placePopupDismissed', '1');
    setShowFarmerPlace(false);
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <SetConvoProvider>
      <FileMapContext.Provider value={fileMap}>
        <AssistantsMapContext.Provider value={assistantsMap}>
          <AgentsMapContext.Provider value={agentsMap}>
            <PromptGroupsProvider>
              <div className="flex h-dvh overflow-hidden">
                <div className="relative z-0 flex h-full w-full overflow-hidden">
                  <Nav navVisible={navVisible} setNavVisible={setNavVisible} />
                  <div
                    className="relative isolate flex h-full max-w-full flex-1 flex-col overflow-hidden bg-presentation"
                    style={
                      isSmallScreen
                        ? {
                            transform: navVisible
                              ? `translateX(${NAV_WIDTH.MOBILE}px)`
                              : 'translateX(0)',
                            transition: 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
                          }
                        : undefined
                    }
                  >
                    {!isAnswerPage && (
                      <>
                        {/* Soft brand-green glow washing down from the very top of the app
                            column, behind the mobile nav as well as the chat area. Decorative:
                            `-z-10` puts it under the content and `isolate` on this column keeps
                            that negative index from escaping behind the sidebar. Dark mode uses
                            the lighter brand green at a lower alpha, since the dark green on a
                            near-black page reads as a colour cast rather than light. */}
                        <div
                          aria-hidden="true"
                          className={cn(
                            'pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 sm:h-96',
                            'bg-[radial-gradient(120%_100%_at_50%_0%,rgba(25,135,84,0.16),transparent_72%)]',
                            'dark:bg-[radial-gradient(120%_100%_at_50%_0%,rgba(117,215,178,0.1),transparent_72%)]',
                          )}
                        />
                        {/* Soft green patches scattered across the page, so the tint feels
                            spread here and there rather than only washing down from the top. The
                            lowest ones sit behind the composer's fade; its solid base covers the rest. */}
                        <div
                          aria-hidden="true"
                          className={cn(
                            'pointer-events-none absolute inset-0 -z-10',
                            'bg-[radial-gradient(35%_25%_at_8%_18%,rgba(25,135,84,0.11),transparent_75%),radial-gradient(30%_22%_at_92%_12%,rgba(25,135,84,0.1),transparent_75%),radial-gradient(26%_18%_at_35%_6%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(28%_20%_at_65%_26%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(40%_28%_at_0%_52%,rgba(25,135,84,0.1),transparent_75%),radial-gradient(32%_24%_at_100%_42%,rgba(25,135,84,0.09),transparent_75%),radial-gradient(26%_20%_at_28%_36%,rgba(25,135,84,0.07),transparent_75%),radial-gradient(30%_22%_at_75%_52%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(38%_24%_at_55%_62%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(30%_20%_at_88%_72%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(30%_20%_at_20%_70%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(24%_18%_at_45%_80%,rgba(25,135,84,0.06),transparent_75%)]',
                            'dark:bg-[radial-gradient(35%_25%_at_8%_18%,rgba(117,215,178,0.072),transparent_75%),radial-gradient(30%_22%_at_92%_12%,rgba(117,215,178,0.065),transparent_75%),radial-gradient(26%_18%_at_35%_6%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(28%_20%_at_65%_26%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(40%_28%_at_0%_52%,rgba(117,215,178,0.065),transparent_75%),radial-gradient(32%_24%_at_100%_42%,rgba(117,215,178,0.058),transparent_75%),radial-gradient(26%_20%_at_28%_36%,rgba(117,215,178,0.046),transparent_75%),radial-gradient(30%_22%_at_75%_52%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(38%_24%_at_55%_62%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(30%_20%_at_88%_72%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(30%_20%_at_20%_70%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(24%_18%_at_45%_80%,rgba(117,215,178,0.039),transparent_75%)]',
                          )}
                        />
                        <MobileNav navVisible={navVisible} setNavVisible={setNavVisible} />
                      </>
                    )}
                    <Outlet context={{ navVisible, setNavVisible } satisfies ContextType} />
                  </div>
                </div>
              </div>
            </PromptGroupsProvider>
          </AgentsMapContext.Provider>
          {config?.interface?.termsOfService?.modalAcceptance === true && (
            <TermsAndConditionsModal
              open={showTerms}
              onOpenChange={setShowTerms}
              onAccept={handleAcceptTerms}
              onDecline={handleDeclineTerms}
              title={config.interface.termsOfService.modalTitle}
              modalContent={config.interface.termsOfService.modalContent}
            />
          )}
          <ImportantNoticeModal
            open={showTestingNotice}
            onOpenChange={setShowTestingNotice}
            onAccept={handleAcceptTestingNotice}
            onDecline={handleDeclineTestingNotice}
          />
          <FarmerProfileModal
            open={showFarmerProfile}
            onOpenChange={setShowFarmerProfile}
            onComplete={handleFarmerProfileComplete}
            onDecline={handleDeclineFarmerProfile}
          />
          <FarmerLocationModal
            open={showFarmerLocation}
            onOpenChange={setShowFarmerLocation}
            onComplete={handleFarmerLocationComplete}
            missingFields={termsData?.missingFields || []}
            initialData={termsData?.farmerProfile}
          />
          <FarmerPlaceModal open={showFarmerPlace} onClose={handleFarmerPlaceClose} />
        </AssistantsMapContext.Provider>
      </FileMapContext.Provider>
    </SetConvoProvider>
  );
}

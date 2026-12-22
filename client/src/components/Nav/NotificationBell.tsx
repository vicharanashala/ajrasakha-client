import { useRef, useState, useEffect, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { QueryKeys } from 'librechat-data-provider';
import { useQueryClient } from '@tanstack/react-query';
import {
  TooltipAnchor,
  OGDialog,
  OGDialogContent,
  OGDialogHeader,
  OGDialogTitle,
  OGDialogTemplate,
  Spinner,
} from '@librechat/client';
import {
  Bell,
  BellDot,
  BellOff,
  Check,
  ChevronRight,
  Inbox,
  MessageSquareText,
  TriangleAlert,
} from 'lucide-react';
import type useLocalizeHook from '~/hooks/useLocalize';
import { useLocalize, useNewConvo } from '~/hooks';
import { clearMessagesCache, cn } from '~/utils';
import useNotifications, { AppNotification } from '~/hooks/useNotifications';
import store from '~/store';
import BrandGlow from '~/components/BrandGlow';

type Localize = ReturnType<typeof useLocalizeHook>;

// Filter tabs shown at the top of the notifications dialog.
const NOTIFICATION_TABS = [
  { filter: 'unread', label: 'Unread', Icon: BellDot },
  { filter: 'all', label: 'All', Icon: Inbox },
  { filter: 'alerts', label: 'Alerts', Icon: TriangleAlert },
];

/** "2m ago" / "3h ago" / "Yesterday" / "4d ago", falling back to a plain date once it's more
 *  than a week old — the exact timestamp is always still available via the row's `title`. */
function formatRelativeTime(dateString: string, localize: Localize): string {
  const date = new Date(dateString);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) {
    return localize('com_nav_notifications_time_just_now');
  }
  if (diffMin < 60) {
    return localize('com_nav_notifications_time_minutes_ago', { 0: diffMin });
  }
  if (diffHour < 24) {
    return localize('com_nav_notifications_time_hours_ago', { 0: diffHour });
  }
  if (diffDay === 1) {
    return localize('com_nav_notifications_time_yesterday');
  }
  if (diffDay < 7) {
    return localize('com_nav_notifications_time_days_ago', { 0: diffDay });
  }
  return date.toLocaleDateString();
}

function NotificationRow({
  notification,
  localize,
  onOpen,
}: {
  notification: AppNotification;
  localize: Localize;
  onOpen: (notification: AppNotification) => void;
}) {
  const isNavigable = notification.type !== 'CUSTOM' && (!!notification.originalQuestion || !!notification.messageId);
  const isClickable = true; // All notifications can be clicked (alerts mark as read, questions navigate)
  const displayText = notification.message ?? notification.originalQuestion ?? '';
  const isAlert = notification.type === 'CUSTOM';
  const TypeIcon = isAlert ? TriangleAlert : MessageSquareText;
  const accentTextClass = isAlert ? 'text-amber-500' : 'text-green-600 dark:text-green-400';
  const accentBgClass = isAlert ? 'bg-amber-500/15' : 'bg-green-600/15';
  const accentDotClass = isAlert ? 'bg-amber-500' : 'bg-green-600 dark:bg-green-400';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(notification)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(notification);
        }
      }}
      className={cn(
        'group relative flex items-start gap-3 rounded-xl px-3.5 py-3 transition-colors cursor-pointer hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-green-600',
        !notification.isVisited ? 'bg-surface-tertiary' : '',
      )}
    >
      <span
        className={cn(
          'mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full',
          accentBgClass,
          accentTextClass,
        )}
      >
        <TypeIcon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className={cn('min-w-0 flex-1', isNavigable ? 'pr-5' : '')}>
        <div className="flex items-center gap-1.5">
          <span className={cn('text-[11px] font-bold uppercase tracking-wide', accentTextClass)}>
            {isAlert
              ? localize('com_nav_notifications_type_alert')
              : localize('com_nav_notifications_type_info')}
          </span>
          {!notification.isVisited && (
            <span className={cn('h-1.5 w-1.5 flex-shrink-0 rounded-full', accentDotClass)} />
          )}
        </div>
        <p
          className={cn(
            'line-clamp-2 text-sm',
            !notification.isVisited ? 'font-semibold text-text-primary' : 'text-text-secondary',
          )}
          title={displayText}
        >
          {displayText}
        </p>
        <span
          className="mt-0.5 block text-xs text-text-tertiary"
          title={new Date(notification.createdAt).toLocaleString()}
        >
          {formatRelativeTime(notification.createdAt, localize)}
        </span>
      </div>
      {isNavigable && (
        <ChevronRight
          className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-tertiary opacity-0 transition-opacity group-hover:opacity-100"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function NotificationBell({ collapsed = false }: { collapsed?: boolean }) {
  const localize = useLocalize();
  const [open, setOpen] = useState(false);
  const { notifications, loading, unreadCount, markAsVisited, markAllVisited, refresh, loadMore, hasMore, filter, setFilter, setPage } =
    useNotifications();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { newConversation: newConvo } = useNewConvo();
  const { conversation } = store.useCreateConversationAtom(0);
  // Notification whose message history is missing, shown in the "ask again" modal.
  const [missingHistoryNotification, setMissingHistoryNotification] =
    useState<AppNotification | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [loadMoreTrigger, setLoadMoreTrigger] = useState<HTMLDivElement | null>(null);

  // Loads the next page when the end of the list scrolls into view.
  useEffect(() => {
    if (!loadMoreTrigger || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { root: scrollContainerRef.current, rootMargin: '120px' },
    );
    observer.observe(loadMoreTrigger);
    return () => observer.disconnect();
  }, [loadMoreTrigger, hasMore, loadMore]);

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      refresh();
    }
  };

  const handleOpenNotification = (notification: AppNotification) => {
    // 1. General notifications (CUSTOM): mark as visited, do not redirect to chat
    if (notification.type === 'CUSTOM') {
      markAsVisited(notification._id);
      return;
    }

    markAsVisited(notification._id);
    setOpen(false);

    // Without a messageId there is no history to open, so let the user choose to ask again.
    if (!notification.messageId) {
      setMissingHistoryNotification(notification);
      return;
    }

    // 2. Question-related notifications: redirect directly to the question in the chat!
    if (notification.conversationId) {
      clearMessagesCache(queryClient, notification.conversationId);
      queryClient.invalidateQueries([QueryKeys.messages, notification.conversationId]);

      // If user is already on the target conversation, trigger instantaneous focus
      if (conversation?.conversationId === notification.conversationId) {
        window.dispatchEvent(
          new CustomEvent('focus-chat-message', {
            detail: { messageId: notification.messageId },
          }),
        );
      }

      navigate(`/c/${notification.conversationId}#${notification.messageId}`, {
        state: { focusMessageId: notification.messageId },
      });
      return;
    }

    // Fallback if conversationId is missing (e.g. standalone answer permalink)
    clearMessagesCache(queryClient, conversation?.conversationId);
    queryClient.invalidateQueries([QueryKeys.messages]);
    navigate(`/answer/${notification.messageId}`);
  };

  // Starts a new conversation that re-submits the original question of the missing notification.
  const handleAskAgain = () => {
    const question = missingHistoryNotification?.originalQuestion;
    setMissingHistoryNotification(null);
    if (!question) return;

    clearMessagesCache(queryClient, conversation?.conversationId);
    queryClient.invalidateQueries([QueryKeys.messages]);
    newConvo();
    navigate('/c/new', { state: { autoQuestion: question } });
  };

  const bellIcon = (
    <span className="relative flex h-5 w-5 flex-shrink-0 items-center justify-center">
      <Bell className="h-5 w-5 origin-top text-text-primary transition-transform duration-300 ease-out group-hover:-rotate-12 motion-reduce:transition-none" />
      {collapsed && unreadCount > 0 && (
        <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </span>
  );

  return (
    <div className="flex-shrink-0">
      {collapsed ? (
        <TooltipAnchor
          description={localize('com_nav_notifications')}
          side="right"
          render={
            <button
              type="button"
              ref={buttonRef}
              onClick={() => handleOpenChange(true)}
              className="group flex h-10 w-10 items-center justify-center rounded-xl border-none bg-transparent text-text-primary transition-colors duration-200 ease-out hover:bg-surface-hover"
              aria-label={localize('com_nav_notifications')}
            >
              {bellIcon}
            </button>
          }
        />
      ) : (
        <button
          type="button"
          ref={buttonRef}
          onClick={() => handleOpenChange(true)}
          className="group mb-1 flex w-full items-center gap-3 rounded-xl border-none bg-transparent px-3 py-2 text-left text-sm font-medium text-text-secondary transition-colors duration-200 ease-out hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-primary"
          aria-label={localize('com_nav_notifications')}
        >
          {bellIcon}
          <span className="min-w-0 flex-1 truncate">{localize('com_nav_notifications')}</span>
          {/* Green badge shows the unread notification count. */}
          {unreadCount > 0 && (
            <span
              className="flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full bg-green-600 px-1.5 text-[11px] font-semibold leading-none text-white"
              aria-label={localize('com_nav_notifications_new_count', { 0: unreadCount })}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* OGDialog/OGDialogContent already animate in with Radix's fade + zoom + slide
          (see packages/client/src/components/OriginalDialog.tsx) — the same smooth,
          200ms open transition every other dialog in the app uses, so this modal opens
          consistently with the rest of the UI rather than a bespoke animation. */}
      <OGDialog open={open} onOpenChange={handleOpenChange} triggerRef={buttonRef}>
        <OGDialogContent
          showCloseButton
          className="notification-modal-shell isolate flex flex-col gap-0 overflow-hidden p-0 w-11/12 sm:w-[450px] max-w-lg h-[75vh] sm:h-[600px] max-h-[800px]"
        >
          {/* Faint brand green circles, same as the account menu and its dialogs. */}
          <BrandGlow withTopWash={false} />
          <OGDialogHeader className="flex shrink-0 flex-row items-center justify-between gap-3 space-y-0 border-b border-border-light py-4 pl-5 pr-14 text-left sm:pl-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-green-600/15 text-green-600 dark:text-green-400">
                <Bell className="size-4" aria-hidden="true" />
              </span>
              <OGDialogTitle className="text-base font-semibold text-text-primary sm:text-lg">
                {localize('com_nav_notifications')}
              </OGDialogTitle>
              {unreadCount > 0 && (
                <span className="inline-flex shrink-0 items-center rounded-full bg-green-600/15 px-2.5 py-0.5 text-xs font-semibold text-green-600 dark:text-green-400">
                  {localize('com_nav_notifications_new_count', { 0: unreadCount })}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllVisited}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-medium px-3 py-1.5 text-xs font-semibold text-green-600 transition-colors hover:bg-surface-hover dark:text-green-400"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {localize('com_nav_notifications_mark_all_read')}
              </button>
            )}
          </OGDialogHeader>

          <div className="flex shrink-0 flex-row items-center gap-4 border-b border-border-light px-5 sm:px-6">
            {NOTIFICATION_TABS.map((tab) => (
              <button
                key={tab.filter}
                type="button"
                onClick={() => { setFilter(tab.filter); setPage(1); }}
                className={cn("flex items-center gap-1.5 pb-3 pt-3 text-sm font-medium transition-colors border-b-2", filter === tab.filter ? "border-green-600 text-green-600" : "border-transparent text-text-secondary hover:text-text-primary")}
              >
                <tab.Icon className="size-4" aria-hidden="true" />
                {tab.label}
              </button>
            ))}
          </div>

          <div
            ref={scrollContainerRef}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2 sm:p-3"
          >
            {loading && notifications.length === 0 ? (
              <div
                role="status"
                aria-label="Loading notifications"
                className="flex flex-1 items-center justify-center py-14"
              >
                <Spinner className="size-6 text-green-600 dark:text-green-400" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3.5 px-8 py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-green-600/10 text-green-600 dark:text-green-400">
                  <BellOff className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="flex flex-col items-center gap-1">
                  <p className="text-sm font-semibold text-text-primary">
                    {localize('com_nav_notifications_empty_title')}
                  </p>
                  <p className="max-w-[15rem] text-sm text-text-secondary">
                    {localize('com_nav_notifications_empty_subtitle')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {notifications.map((notification) => (
                  <NotificationRow
                    key={notification._id}
                    notification={notification}
                    localize={localize}
                    onOpen={handleOpenNotification}
                  />
                ))}
                {hasMore && (
                  <div
                    ref={setLoadMoreTrigger}
                    role="status"
                    aria-label="Loading more notifications"
                    className="flex h-10 items-center justify-center"
                  >
                    <Spinner className="size-5 text-green-600 dark:text-green-400" />
                  </div>
                )}
              </div>
            )}
          </div>
        </OGDialogContent>
      </OGDialog>
      <OGDialog
        open={missingHistoryNotification !== null}
        onOpenChange={(isOpen) => !isOpen && setMissingHistoryNotification(null)}
      >
        <OGDialogTemplate
          title={localize('com_nav_notifications_history_not_found')}
          description={localize('com_nav_notifications_history_not_found_description')}
          className="w-11/12 max-w-md"
          main={
            missingHistoryNotification?.originalQuestion ? (
              <p className="break-words rounded-lg bg-surface-secondary p-3 text-sm text-text-primary">
                {missingHistoryNotification.originalQuestion}
              </p>
            ) : undefined
          }
          selection={{
            selectHandler: handleAskAgain,
            selectClasses: 'bg-green-600 text-white hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700',
            selectText: localize('com_nav_notifications_ask_again'),
          }}
        />
      </OGDialog>
    </div>
  );
}

export default memo(NotificationBell);

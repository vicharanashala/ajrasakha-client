import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '~/utils';

/** Colour of a notice: red for errors, amber for warnings, green for success. */
type TNoticeTone = 'error' | 'warning' | 'success';

const TONE_CLASS: Record<TNoticeTone, string> = {
  error: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-200',
  success: 'bg-green-600/10 text-green-700 dark:bg-green-400/10 dark:text-green-300',
};

const TONE_ICON: Record<TNoticeTone, LucideIcon> = {
  error: AlertCircle,
  warning: Clock,
  success: CheckCircle2,
};

// Notice box for the auth screens: an icon, an optional bold title and the message, with
// optional actions below. The icon and title carry the meaning, not the colour alone.
export const AuthNotice = ({
  tone = 'error',
  title,
  icon,
  actions,
  children,
}: {
  tone?: TNoticeTone;
  title?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) => {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <div
      role={tone === 'success' ? 'status' : 'alert'}
      aria-live={tone === 'success' ? 'polite' : 'assertive'}
      className={cn('mt-4 flex gap-3 rounded-2xl px-4 py-3.5 text-sm leading-relaxed', TONE_CLASS[tone])}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <strong className="block text-[15px] font-semibold">{title}</strong>}
        {children}
        {actions && <div className="mt-1 flex flex-wrap gap-x-4">{actions}</div>}
      </div>
    </div>
  );
};

/** Class for a link-style action button inside an AuthNotice; it takes the notice's colour. */
export const AUTH_NOTICE_ACTION_CLASS =
  'inline-flex min-h-10 items-center font-semibold underline underline-offset-2 disabled:opacity-60';

// Error notice, kept under its original name for existing callers.
export const ErrorMessage = ({
  children,
  title,
}: {
  children: React.ReactNode;
  title?: React.ReactNode;
}) => (
  <AuthNotice tone="error" title={title}>
    {children}
  </AuthNotice>
);

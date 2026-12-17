import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '~/utils';

/** Example address shown in every auth email field; an address, so it needs no translation. */
export const EMAIL_PLACEHOLDER = 'abi@email.com';

/** Entrance for each auth field: fades up into place. Skipped under reduced motion. */
export const AUTH_FIELD_ENTER_CLASS =
  'animate-in fade-in-0 slide-in-from-bottom-4 fill-mode-both motion-reduce:animate-none';

// Delay for the field at the given position, so fields appear one after another after the
// form has slid in.
export function authFieldEnterStyle(index: number): React.CSSProperties {
  // Timing is set inline so it always overrides the animation plugin's short default duration.
  return {
    animationDuration: '750ms',
    animationTimingFunction: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
    animationDelay: `${650 + index * 110}ms`,
  };
}

/** Shared look for submit and social buttons on the auth screens: tall, easy to tap. */
export const AUTH_BUTTON_CLASS = 'h-14 w-full rounded-[14px] text-base font-semibold';

// Builds the class list for an auth text input; error state adds a red border and ring.
export function authInputClass(hasError: boolean, hasToggle = false): string {
  return cn(
    'webkit-dark-styles h-[54px] w-full rounded-[14px] border bg-white text-base text-text-primary',
    'transition-[border-color,box-shadow] duration-200 placeholder:text-text-secondary',
    'focus:outline-none focus:ring-4 dark:bg-gray-900',
    hasToggle ? 'pe-12 ps-4' : 'px-4',
    hasError
      ? 'border-red-600 focus:ring-red-600/15 dark:border-red-500'
      : 'border-border-medium focus:border-green-600 focus:ring-green-600/15 dark:focus:border-green-400 dark:focus:ring-green-400/20',
  );
}

// Visible field label with a small leading icon, so the field reads without relying on text alone.
export function AuthLabel({
  htmlFor,
  Icon,
  children,
}: {
  htmlFor: string;
  Icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 flex items-center gap-2 text-sm font-medium text-text-primary"
    >
      <Icon className="size-4 shrink-0 text-green-600 dark:text-green-400" aria-hidden="true" />
      {children}
    </label>
  );
}

// Inline field error with an icon, so the problem is not shown by colour alone.
export function AuthFieldError({ id, message }: { id: string; message?: React.ReactNode }) {
  if (!message) {
    return null;
  }
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-red-600 dark:text-red-500"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

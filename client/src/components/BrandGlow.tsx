import { cn } from '~/utils';

/**
 * Decorative brand-green glow used behind the chat area and the sidebar: a soft wash from
 * the top plus a handful of large, faint scattered patches, so the tint feels spread around
 * rather than flat. Purely cosmetic (`aria-hidden`, `pointer-events-none`); the host element
 * must be `relative`/`isolate` (or similarly positioned) with `overflow-hidden` so these
 * absolutely positioned layers stay clipped to it. Dark mode uses the lighter brand green at a
 * lower alpha, since the dark green on a near-black surface reads as a colour cast rather than
 * light.
 */
export default function BrandGlow({
  className,
  withTopWash = true,
}: {
  className?: string;
  /** False leaves out the wash from the top and keeps only the faint scattered circles, for
   *  menus and dialogs. */
  withTopWash?: boolean;
}) {
  return (
    <>
      {withTopWash && (
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 sm:h-96',
          'bg-[radial-gradient(120%_100%_at_50%_0%,rgba(25,135,84,0.16),transparent_72%)]',
          'dark:bg-[radial-gradient(120%_100%_at_50%_0%,rgba(117,215,178,0.1),transparent_72%)]',
          className,
        )}
      />
      )}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 -z-10',
          'bg-[radial-gradient(55%_40%_at_10%_15%,rgba(25,135,84,0.11),transparent_75%),radial-gradient(50%_38%_at_90%_12%,rgba(25,135,84,0.1),transparent_75%),radial-gradient(60%_42%_at_0%_55%,rgba(25,135,84,0.1),transparent_75%),radial-gradient(52%_40%_at_100%_45%,rgba(25,135,84,0.09),transparent_75%),radial-gradient(58%_38%_at_50%_85%,rgba(25,135,84,0.08),transparent_75%)]',
          'dark:bg-[radial-gradient(55%_40%_at_10%_15%,rgba(117,215,178,0.072),transparent_75%),radial-gradient(50%_38%_at_90%_12%,rgba(117,215,178,0.065),transparent_75%),radial-gradient(60%_42%_at_0%_55%,rgba(117,215,178,0.065),transparent_75%),radial-gradient(52%_40%_at_100%_45%,rgba(117,215,178,0.058),transparent_75%),radial-gradient(58%_38%_at_50%_85%,rgba(117,215,178,0.052),transparent_75%)]',
          className,
        )}
      />
    </>
  );
}

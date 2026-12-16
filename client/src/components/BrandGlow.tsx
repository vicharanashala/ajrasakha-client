import { cn } from '~/utils';

/**
 * Decorative brand-green glow used behind the chat area and the sidebar: a soft wash from
 * the top plus a dozen faint scattered patches, so the tint feels spread around rather than
 * flat. Purely cosmetic (`aria-hidden`, `pointer-events-none`); the host element must be
 * `relative`/`isolate` (or similarly positioned) with `overflow-hidden` so these absolutely
 * positioned layers stay clipped to it. Dark mode uses the lighter brand green at a lower
 * alpha, since the dark green on a near-black surface reads as a colour cast rather than light.
 */
export default function BrandGlow({ className }: { className?: string }) {
  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 sm:h-96',
          'bg-[radial-gradient(120%_100%_at_50%_0%,rgba(25,135,84,0.16),transparent_72%)]',
          'dark:bg-[radial-gradient(120%_100%_at_50%_0%,rgba(117,215,178,0.1),transparent_72%)]',
          className,
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 -z-10',
          'bg-[radial-gradient(35%_25%_at_8%_18%,rgba(25,135,84,0.11),transparent_75%),radial-gradient(30%_22%_at_92%_12%,rgba(25,135,84,0.1),transparent_75%),radial-gradient(26%_18%_at_35%_6%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(28%_20%_at_65%_26%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(40%_28%_at_0%_52%,rgba(25,135,84,0.1),transparent_75%),radial-gradient(32%_24%_at_100%_42%,rgba(25,135,84,0.09),transparent_75%),radial-gradient(26%_20%_at_28%_36%,rgba(25,135,84,0.07),transparent_75%),radial-gradient(30%_22%_at_75%_52%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(38%_24%_at_55%_62%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(30%_20%_at_88%_72%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(30%_20%_at_20%_70%,rgba(25,135,84,0.08),transparent_75%),radial-gradient(24%_18%_at_45%_80%,rgba(25,135,84,0.06),transparent_75%)]',
          'dark:bg-[radial-gradient(35%_25%_at_8%_18%,rgba(117,215,178,0.072),transparent_75%),radial-gradient(30%_22%_at_92%_12%,rgba(117,215,178,0.065),transparent_75%),radial-gradient(26%_18%_at_35%_6%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(28%_20%_at_65%_26%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(40%_28%_at_0%_52%,rgba(117,215,178,0.065),transparent_75%),radial-gradient(32%_24%_at_100%_42%,rgba(117,215,178,0.058),transparent_75%),radial-gradient(26%_20%_at_28%_36%,rgba(117,215,178,0.046),transparent_75%),radial-gradient(30%_22%_at_75%_52%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(38%_24%_at_55%_62%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(30%_20%_at_88%_72%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(30%_20%_at_20%_70%,rgba(117,215,178,0.052),transparent_75%),radial-gradient(24%_18%_at_45%_80%,rgba(117,215,178,0.039),transparent_75%)]',
          className,
        )}
      />
    </>
  );
}

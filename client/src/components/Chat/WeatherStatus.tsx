import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { cn } from '~/utils';

type AnimatedTemperatureProps = {
  value: number;
  suffix?: string;
  // Counts up from zero on first render. Otherwise only later value changes are animated.
  animateOnMount?: boolean;
};

// Temperature that counts smoothly to its new value whenever the reading changes.
export function AnimatedTemperature({
  value,
  suffix = '°',
  animateOnMount = false,
}: AnimatedTemperatureProps) {
  const prefersReducedMotion = useReducedMotion();
  const startValue = animateOnMount && !prefersReducedMotion ? 0 : value;
  const [display, setDisplay] = useState(startValue);
  const previousValueRef = useRef(startValue);

  useEffect(() => {
    const from = previousValueRef.current;
    previousValueRef.current = value;
    if (prefersReducedMotion || from === value) {
      setDisplay(value);
      return;
    }
    const controls = animate(from, value, {
      duration: 0.8,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setDisplay,
    });
    return () => controls.stop();
  }, [value, prefersReducedMotion]);

  return (
    <span className="tabular-nums">
      {Math.round(display)}
      {suffix}
    </span>
  );
}

// Placeholder block with a soft light sweep, shown while weather is loading.
export function Shimmer({ className }: { className?: string }) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <div className={cn('relative overflow-hidden bg-surface-secondary', className)}>
      {!prefersReducedMotion && (
        <motion.span
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent dark:via-white/10"
          initial={{ x: '-100%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 1.4, ease: 'easeInOut', repeat: Infinity }}
        />
      )}
    </div>
  );
}

type ShakeOnMountProps = {
  children: ReactNode;
  className?: string;
  role?: string;
};

// Plays one short horizontal shake when it appears, used to draw attention to an error.
export function ShakeOnMount({ children, className, role }: ShakeOnMountProps) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      animate={prefersReducedMotion ? undefined : { x: [0, -6, 6, -4, 4, -2, 0] }}
      transition={{ duration: 0.5, ease: 'easeInOut' }}
      role={role}
    >
      {children}
    </motion.div>
  );
}

// Slim bar that sweeps along the top edge of a card while its data refreshes.
// The parent needs `relative overflow-hidden` so the bar sits on its edge and follows its corners.
export function RefreshProgressBar({ active }: { active: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="refresh-progress"
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden bg-green-500/15"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          aria-hidden="true"
        >
          {/* The segment is 40% wide, so moving it from -100% to 250% of its own width crosses the card. */}
          <motion.span
            className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-green-500 dark:bg-green-400"
            initial={{ x: prefersReducedMotion ? '75%' : '-100%' }}
            animate={{ x: prefersReducedMotion ? '75%' : '250%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 1.1, ease: 'easeInOut', repeat: Infinity }
            }
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

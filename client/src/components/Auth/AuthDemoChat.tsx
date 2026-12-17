import React, { useEffect, useState } from 'react';
import { Bell, Keyboard, Mic } from 'lucide-react';
import { useLocalize } from '~/hooks';
import { cn } from '~/utils';
import { AUTH_DEMO_CONVERSATIONS } from './authDemoConversations';

/**
 * Demo timeline, one step per tick. It mirrors the real voice flow of the mobile chat:
 * idle, listening, converting, question shown, answer loading, answer shown, then a pause.
 */
const STEP = { IDLE: 0, LISTENING: 1, CONVERTING: 3, QUESTION: 4, TYPING: 5, ANSWER: 6 } as const;
const DEMO_STEP_COUNT = 10;
/** Time each demo step stays on screen, in milliseconds. */
const DEMO_STEP_MS = 1000;
/** Shared entrance motion for each message; skipped when the visitor prefers reduced motion. */
const ENTER_CLASS =
  'duration-300 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none';
/** Bubble looks copied from the chat's MessageRender, so the demo matches the real app. */
const USER_BUBBLE_CLASS =
  'self-end max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm text-text-primary bg-[oklch(0.8348_0.1302_160.908)] dark:bg-[oklch(0.4365_0.1044_156.7556)]';
// The dark fill is gray-800 rather than the chat's gray-900, which matches the demo's screen
// background and would leave the bubble invisible here.
const AGENT_BUBBLE_CLASS =
  'self-start max-w-[90%] rounded-2xl rounded-tl-sm bg-gray-100 px-4 py-2.5 text-sm leading-snug text-text-primary dark:bg-gray-800';
/** Phone-layout bubbles from the design: solid green question, white answer. */
const COMPACT_USER_BUBBLE_CLASS =
  'relative self-end max-w-[84%] rounded-2xl rounded-br-[4px] bg-green-600 px-3 py-2 text-[13px] leading-snug text-white';
const COMPACT_AGENT_BUBBLE_CLASS =
  'relative self-start max-w-[88%] rounded-2xl rounded-bl-[4px] bg-white px-3 py-2 text-[13px] leading-snug text-text-primary dark:bg-gray-800';
/** Resting shape of the phone-layout blob, and the slow morph it plays. */
const BLOB_SHAPE = '42% 58% 60% 40% / 45% 45% 55% 55%';
const BLOB_KEYFRAMES = `@keyframes auth-demo-blob {
  0%, 100% { border-radius: 42% 58% 60% 40% / 45% 45% 55% 55%; }
  50% { border-radius: 58% 42% 40% 60% / 55% 60% 40% 45%; }
}`;
/** Resting heights of the four equalizer bars beside "Voice", as in the chat composer. */
const EQUALIZER_REST = [0.5, 0.9, 0.65, 0.4];
const EQUALIZER_DELAYS = [0, 0.55, 0.25, 0.8];

// Returns true while the visitor's system asks for reduced motion, and follows later changes.
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
  );

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) {
      return;
    }
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

// Small equalizer beside the Voice tab; the bars bounce only while the demo is "listening".
function DemoEqualizer({ isSpeaking }: { isSpeaking: boolean }) {
  return (
    <span className="flex h-4 items-center gap-[2px]">
      {EQUALIZER_REST.map((rest, i) => (
        <span
          key={EQUALIZER_DELAYS[i]}
          className={cn(
            'h-3.5 w-[2px] origin-center rounded-full bg-green-600 dark:bg-green-400',
            isSpeaking && 'animate-sound-bar motion-reduce:animate-none',
          )}
          style={
            isSpeaking
              ? { animationDelay: `${EQUALIZER_DELAYS[i]}s`, animationDuration: '1.6s' }
              : { transform: `scaleY(${rest})` }
          }
        />
      ))}
    </span>
  );
}

// Plays a sample voice question and answer inside a copy of the mobile chat screen, so
// first-time visitors see how AjraSakha works. Decorative only: hidden from assistive tech.
export default function AuthDemoChat({ compact = false }: { compact?: boolean }) {
  const localize = useLocalize();
  const reducedMotion = usePrefersReducedMotion();
  // Counts every demo step since mount; the step and the sample pair are derived from it.
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      return;
    }
    const timer = setInterval(() => setTick((t) => t + 1), DEMO_STEP_MS);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  // With reduced motion the first finished conversation is shown and never changes.
  const current = reducedMotion ? DEMO_STEP_COUNT - 1 : tick % DEMO_STEP_COUNT;
  // Each loop of the timeline plays the next sample pair.
  const pairCount = AUTH_DEMO_CONVERSATIONS.length;
  const pairIndex = reducedMotion ? 0 : Math.floor(tick / DEMO_STEP_COUNT) % pairCount;
  // While the next question is being "recorded", the previous pair stays on screen so the
  // chat is never empty. It is replaced when the new question arrives.
  const isShowingPrevious = !reducedMotion && current < STEP.QUESTION;
  const shownPairIndex = isShowingPrevious ? (pairIndex - 1 + pairCount) % pairCount : pairIndex;
  const conversation = AUTH_DEMO_CONVERSATIONS[shownPairIndex];
  const isListening = current >= STEP.LISTENING && current < STEP.CONVERTING;
  const isConverting = current === STEP.CONVERTING;
  const showQuestion = isShowingPrevious || current >= STEP.QUESTION;
  const showTyping = !isShowingPrevious && current === STEP.TYPING;
  const showAnswer = isShowingPrevious || current >= STEP.ANSWER;

  const micCaption = isListening
    ? localize('com_ui_speech_listening', { duration: `00:0${current}` })
    : isConverting
      ? localize('com_ui_speech_converting')
      : localize('com_ui_speech_tap_to_speak');

  const messages = (
    <>
      {showQuestion && (
        <div
          key={`question-${shownPairIndex}`}
          lang={conversation.lang}
          className={cn(USER_BUBBLE_CLASS, ENTER_CLASS)}
        >
          {conversation.question}
        </div>
      )}
      {showTyping && (
        <div className={cn(AGENT_BUBBLE_CLASS, 'flex gap-1 py-3.5')}>
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-1.5 animate-pulse rounded-full bg-text-secondary"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>
      )}
      {showAnswer && (
        <div
          key={`answer-${shownPairIndex}`}
          lang={conversation.lang}
          className={cn(AGENT_BUBBLE_CLASS, ENTER_CLASS)}
        >
          {conversation.answer}
        </div>
      )}
    </>
  );

  if (compact) {
    // Phone layout, as in the design: the latest two messages over a soft, slowly morphing
    // green blob. With reduced motion the blob keeps its shape.
    const compactItems: React.ReactNode[] = [];
    if (showQuestion) {
      compactItems.push(
        <div
          key={`question-${shownPairIndex}`}
          lang={conversation.lang}
          className={cn(COMPACT_USER_BUBBLE_CLASS, ENTER_CLASS)}
        >
          {conversation.question}
        </div>,
      );
    }
    if (showTyping) {
      compactItems.push(
        <div key="typing" className={cn(COMPACT_AGENT_BUBBLE_CLASS, 'flex gap-1 py-3')}>
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-1.5 animate-pulse rounded-full bg-green-600 dark:bg-green-400"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>,
      );
    }
    if (showAnswer) {
      compactItems.push(
        <div
          key={`answer-${shownPairIndex}`}
          lang={conversation.lang}
          className={cn(COMPACT_AGENT_BUBBLE_CLASS, ENTER_CLASS)}
        >
          {conversation.answer}
        </div>,
      );
    }

    return (
      <div aria-hidden="true" className="relative flex h-40 flex-col justify-end gap-2 p-4">
        <style>{BLOB_KEYFRAMES}</style>
        <div
          className="absolute inset-0 bg-green-600/15 dark:bg-green-400/10"
          style={{
            borderRadius: BLOB_SHAPE,
            animation: reducedMotion ? undefined : 'auth-demo-blob 12s ease-in-out infinite',
          }}
        />
        {compactItems.slice(-2)}
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="relative h-[620px] w-[340px] shrink-0">
      <div className="absolute inset-x-[-24px] inset-y-10 rounded-[45%] bg-green-600/10 dark:bg-green-400/10" />
      <div className="absolute inset-x-2.5 inset-y-0 -rotate-2 rounded-[40px] bg-gray-900 p-3 shadow-2xl dark:bg-black">
        <div className="flex h-full flex-col overflow-hidden rounded-[30px] bg-surface-primary">
          {/* Mobile top bar: sidebar toggle, logo and name, notifications. */}
          <div className="flex min-h-[40px] items-center gap-1 px-2 pt-3 text-text-primary">
            <span className="inline-flex size-10 items-center justify-center">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M3 8C3 7.44772 3.44772 7 4 7H20C20.5523 7 21 7.44772 21 8C21 8.55228 20.5523 9 20 9H4C3.44772 9 3 8.55228 3 8ZM3 16C3 15.4477 3.44772 15 4 15H14C14.5523 15 15 15.4477 15 16C15 16.5523 14.5523 17 14 17H4C3.44772 17 3 16.5523 3 16Z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <img src="/assets/annam-logo.png" alt="" className="size-6 shrink-0 object-contain" />
              <span className="text-sm font-semibold">AjraSakha</span>
            </span>
            {/* Notification bell with a small red dot for unread notifications. */}
            <span className="relative mr-1 inline-flex size-10 items-center justify-center">
              <Bell className="size-5" />
              <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-red-500 ring-2 ring-surface-primary" />
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-end gap-2.5 overflow-hidden px-3 pb-2">
            {messages}
          </div>

          {/* Voice composer, the default input on phones, as in ChatForm. */}
          <div className="flex flex-col items-center gap-1 px-4 pb-5 pt-2 text-center text-text-secondary">
            <div className="flex items-center gap-1 rounded-full border border-green-500/15 bg-green-500/10 p-1 dark:border-green-400/15 dark:bg-green-400/10">
              <span className="flex items-center gap-2 rounded-full border border-border-light bg-surface-primary px-4 py-1.5 text-sm font-medium text-text-primary shadow-sm">
                <Mic className="size-4" />
                {localize('com_ui_input_mode_voice')}
                <DemoEqualizer isSpeaking={isListening} />
              </span>
              <span className="flex items-center gap-2 rounded-full border border-transparent px-4 py-1.5 text-sm font-medium text-green-600 dark:text-green-400">
                <Keyboard className="size-4" />
                {localize('com_ui_input_mode_text')}
              </span>
            </div>
            <div className="relative flex size-24 items-center justify-center">
              {isListening && (
                <span className="absolute size-20 animate-ping rounded-full bg-green-500/30 motion-reduce:animate-none" />
              )}
              <span
                className={cn(
                  'relative flex size-20 items-center justify-center rounded-full text-white transition-colors duration-300',
                  isConverting ? 'bg-emerald-400' : 'bg-green-500',
                )}
                style={{ boxShadow: '0 0 8px 1px rgba(25, 135, 84, 0.3)' }}
              >
                <Mic className="size-7" />
              </span>
            </div>
            <span className="text-xs font-medium">{micCaption}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

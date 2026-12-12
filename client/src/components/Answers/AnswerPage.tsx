import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthContext } from '~/hooks/AuthContext';
import { Calendar, ArrowLeft } from 'lucide-react';
import { useLocalize } from '~/hooks';
import AnswerNotFound from './AnswerNotFound';
import ExpertAnswerCard, { type ExpertAnswerPayload } from './ExpertAnswerCard';

export default function AnswerPage() {
  const { messageId } = useParams<{ messageId: string }>();
  const navigate = useNavigate();
  const { token, user } = useAuthContext();
  const localize = useLocalize();
  
  const [data, setData] = useState<ExpertAnswerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<'idle' | 'not-found' | 'error'>('idle');

  // Loads the answer and distinguishes a missing answer from a failed request.
  const fetchData = useCallback(async () => {
    if (!messageId) {
      setLoading(false);
      setStatus('not-found');
      return;
    }

    try {
      setLoading(true);
      setStatus('idle');
      const res = await fetch(`/api/answers/${messageId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        setStatus(res.status === 404 ? 'not-found' : 'error');
        return;
      }

      const jsonData = await res.json();
      if (!jsonData) {
        setStatus('not-found');
        return;
      }
      setData(jsonData);
    } catch {
      setStatus('error');
    } finally {
      setLoading(false);
    }
  }, [messageId, token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Stops reading aloud when the user leaves this answer, for both browser and external voices.
  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      const audio = document.getElementById(`audio-${messageId}`) as HTMLAudioElement | null;
      audio?.pause();
    };
  }, [messageId]);

  if (loading) {
    return (
      <div
        role="status"
        className="flex h-full w-full items-center justify-center bg-surface-primary"
      >
        <div className="flex items-center gap-3 text-sm text-text-secondary">
          <span
            aria-hidden="true"
            className="size-5 animate-spin rounded-full border-2 border-border-medium border-t-green-500"
          />
          {localize('com_ui_loading')}
        </div>
      </div>
    );
  }

  if (status !== 'idle' || !data) {
    return (
      <AnswerNotFound variant={status === 'error' ? 'error' : 'not-found'} onRetry={fetchData} />
    );
  }

  const localizedTitle = localize('com_ui_your_question_is_answered');
  const displayTitle = localizedTitle === 'com_ui_your_question_is_answered' ? 'Your question is answered' : localizedTitle;
  const userName = user?.name || user?.username || 'You';
  const today = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="h-full w-full overflow-y-auto bg-surface-primary">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-5 sm:gap-8 sm:px-6 sm:py-8 lg:max-w-5xl lg:px-4 lg:py-10 2xl:max-w-6xl">
        <header className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="-ml-2 flex w-fit items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-primary"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {localize('com_ui_back_to_chat')}
          </button>
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-semibold text-text-primary sm:text-3xl">{displayTitle}</h1>
            <p className="flex items-center gap-2 text-sm text-text-tertiary">
              <Calendar className="size-4" aria-hidden="true" />
              {today}
            </p>
          </div>
        </header>

        {/* Question */}
        <section
          aria-label="Your question"
          className="flex items-start gap-3 rounded-2xl border border-border-light bg-surface-secondary p-4 sm:gap-4 sm:p-5"
        >
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-tertiary text-sm font-semibold uppercase text-text-primary"
          >
            {userName.charAt(0)}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium text-text-secondary">{userName}</span>
            <p className="whitespace-pre-wrap break-words text-base text-text-primary sm:text-lg">
              {data.question}
            </p>
          </div>
        </section>

        {/* Answer */}
        <ExpertAnswerCard answerData={data} messageId={messageId} isStandalone={true} />
      </div>
    </div>
  );
}

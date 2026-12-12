import { useQuery } from '@tanstack/react-query';
import { useAuthContext } from './AuthContext';
import type { ExpertAnswerPayload } from '~/components/Answers/ExpertAnswerCard';

export default function useGetExpertAnswer({
  messageId,
  parentMessageId,
  initialAnswer,
  enabled = true,
}: {
  messageId?: string | null;
  parentMessageId?: string | null;
  initialAnswer?: ExpertAnswerPayload | null;
  enabled?: boolean;
}) {
  const { token } = useAuthContext();
  const queryId = messageId || parentMessageId;

  return useQuery<ExpertAnswerPayload | null>(
    ['expertAnswer', queryId],
    async () => {
      if (!queryId || !token) return null;
      try {
        const res = await fetch(`/api/answers/${queryId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 404) return null;
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || !data.answer) return null;
        return {
          question: data.question,
          answer: data.answer,
          metadata: data.metadata || {},
          answeredAt: data.answeredAt,
        };
      } catch (err) {
        console.warn('Failed to fetch expert answer:', err);
        return null;
      }
    },
    {
      initialData: initialAnswer || undefined,
      enabled: Boolean(!initialAnswer && queryId && token && enabled),
      staleTime: 60 * 1000,
      refetchOnWindowFocus: true,
      refetchInterval: (data) => (data ? false : 30 * 1000), // Auto-poll every 30s while waiting for answer
    },
  );
}

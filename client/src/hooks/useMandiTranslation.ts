import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { bodhanCode } from '~/utils/pageLanguage';

/**
 * Puts the English names on the mandi page into the page's language: `words` are translated,
 * `places` (mandi names) transliterated. Returns a function giving the converted name, or the
 * English one while it loads, on failure and for non-Indian languages.
 */
export const useMandiTranslation = (locale: string, words: string[], places: string[]) => {
  const language = bodhanCode(locale);
  const unique = (names: string[]) => [...new Set(names.filter(Boolean))].sort();
  const texts = unique(words);
  const placeNames = unique(places);
  const { data } = useQuery({
    queryKey: ['mandiTranslate', language, texts, placeNames],
    queryFn: async () => {
      const response = await axios.post<{ translations: Record<string, string> }>(
        '/api/mandi/translate',
        { language, texts, places: placeNames },
      );
      return response.data.translations;
    },
    enabled: !!language && texts.length + placeNames.length > 0,
    // Not forever: a name missed to a rate limit is tried again. The server keeps the rest.
    staleTime: 60 * 1000,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
    retry: false,
  });
  return useCallback((name: string) => (language && data?.[name]) || name, [language, data]);
};

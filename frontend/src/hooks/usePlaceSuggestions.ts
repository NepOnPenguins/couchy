import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { geocodingService, type FoundPlace } from '../services/geocodingService';

const DEBOUNCE_MS = 350;
const MIN_QUERY = 2;

interface Answer {
  key: string;
  places: FoundPlace[];
  failed: boolean;
}

export interface PlaceSuggestions {
  status: 'idle' | 'loading' | 'done' | 'error';
  places: FoundPlace[];
}

/**
 * Cities and districts for what the user is typing. Well-known cities are there at once; the
 * rest follow when the place search service answers.
 */
export function usePlaceSuggestions(query: string): PlaceSuggestions {
  const { i18n } = useTranslation();
  const language = i18n.language;
  const trimmed = query.trim();
  const key = `${language}|${trimmed}`;
  const tooShort = trimmed.length < MIN_QUERY;
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (tooShort) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      geocodingService
        .search(trimmed, language, controller.signal)
        .then((places) => {
          if (!controller.signal.aborted) setAnswer({ key, places, failed: false });
        })
        .catch(() => {
          if (!controller.signal.aborted) setAnswer({ key, places: [], failed: true });
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, trimmed, language, tooShort]);

  return useMemo(() => {
    if (tooShort) return { status: 'idle', places: [] };
    if (answer?.key === key) return { status: answer.failed ? 'error' : 'done', places: answer.places };
    return { status: 'loading', places: geocodingService.wellKnown(trimmed, language) };
  }, [tooShort, answer, key, trimmed, language]);
}

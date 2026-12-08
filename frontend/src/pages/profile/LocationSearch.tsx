import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { geocodingService, type Place } from '../../services/geocodingService';

const DEBOUNCE_MS = 350;
const MIN_QUERY = 2;

interface LocationSearchProps {
  onSelect: (place: Place) => void;
  invalid?: boolean;
  describedBy?: string;
}

type Status = 'idle' | 'loading' | 'done' | 'error';

/** "Where do you live?" input with suggestions (a combobox: arrow keys, Enter, Escape). */
export function LocationSearch({ onSelect, invalid = false, describedBy }: LocationSearchProps) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputId = useId();
  const listId = useId();

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < MIN_QUERY) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus('loading');
      geocodingService
        .search(trimmed, i18n.language, controller.signal)
        .then((places) => {
          setResults(places);
          setActive(places.length > 0 ? 0 : -1);
          setStatus('done');
        })
        .catch(() => {
          if (!controller.signal.aborted) setStatus('error');
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, i18n.language]);

  const showList = open && trimmed.length >= MIN_QUERY && status !== 'idle';

  function choose(place: Place) {
    onSelect(place);
    setQuery(place.district ? `${place.district}, ${place.city}` : place.city);
    setOpen(false);
  }

  return (
    <div className="combobox">
      <label htmlFor={inputId} className="field__label">
        {t('createProfile.location.search')}
      </label>
      <div className={`combobox__field${invalid ? ' combobox__field--invalid' : ''}`}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          placeholder={t('createProfile.location.placeholder')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            if (event.target.value.trim().length < MIN_QUERY) setStatus('idle');
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' && results.length) {
              event.preventDefault();
              setOpen(true);
              setActive((index) => (index + 1) % results.length);
            } else if (event.key === 'ArrowUp' && results.length) {
              event.preventDefault();
              setActive((index) => (index - 1 + results.length) % results.length);
            } else if (event.key === 'Enter' && showList && results[active]) {
              event.preventDefault();
              choose(results[active]);
            } else if (event.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
      </div>

      <ul id={listId} role="listbox" className="combobox__list" hidden={!showList}>
        {status === 'loading' && results.length === 0 && <li className="combobox__note">{t('common.loading')}</li>}
        {status === 'error' && <li className="combobox__note">{t('createProfile.location.searchError')}</li>}
        {status === 'done' && results.length === 0 && <li className="combobox__note">{t('createProfile.location.noResults')}</li>}
        {status !== 'error' &&
          results.map((place, index) => (
            <li
              key={place.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? 'combobox__option combobox__option--active' : 'combobox__option'}
              // mousedown, not click: the input's blur would close the list first.
              onMouseDown={(event) => {
                event.preventDefault();
                choose(place);
              }}
              onMouseEnter={() => setActive(index)}
            >
              <span className="combobox__name">{place.name}</span>
              <span className="combobox__detail">{place.detail}</span>
            </li>
          ))}
      </ul>
    </div>
  );
}

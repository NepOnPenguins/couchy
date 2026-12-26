import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlaceOptions } from '../../components/PlaceOptions';
import { usePlaceSuggestions } from '../../hooks/usePlaceSuggestions';
import type { Place } from '../../services/geocodingService';

interface LocationSearchProps {
  onSelect: (place: Place) => void;
  invalid?: boolean;
  describedBy?: string;
}

/** "Where do you live?" input with suggestions (a combobox: arrow keys, Enter, Escape). */
export function LocationSearch({ onSelect, invalid = false, describedBy }: LocationSearchProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { status, places } = usePlaceSuggestions(query);
  const inputId = useId();
  const listId = useId();

  const showList = open && status !== 'idle';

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
          aria-activedescendant={showList && places[active] ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          placeholder={t('createProfile.location.placeholder')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' && places.length) {
              event.preventDefault();
              setOpen(true);
              setActive((index) => (index + 1) % places.length);
            } else if (event.key === 'ArrowUp' && places.length) {
              event.preventDefault();
              setActive((index) => (index - 1 + places.length) % places.length);
            } else if (event.key === 'Enter' && showList && places[active]) {
              event.preventDefault();
              choose(places[active]);
            } else if (event.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
      </div>

      <PlaceOptions
        id={listId}
        label={t('createProfile.location.search')}
        open={showList}
        places={places}
        active={active}
        onActive={setActive}
        onChoose={choose}
      >
        {status === 'loading' && places.length === 0 && <li className="combobox__note">{t('common.loading')}</li>}
        {status === 'error' && <li className="combobox__note">{t('createProfile.location.searchError')}</li>}
        {status === 'done' && places.length === 0 && <li className="combobox__note">{t('createProfile.location.noResults')}</li>}
      </PlaceOptions>
    </div>
  );
}

import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { findBigCity } from '../data/bigCities';
import { usePlaceSuggestions } from '../hooks/usePlaceSuggestions';
import type { FoundPlace } from '../services/geocodingService';
import { formatArea } from '../utils/area';
import { PlaceOptions } from './PlaceOptions';

interface SearchBarProps {
  initialCity?: string;
  /**
   * panel: white field with the orange button, for the green panel on the start page.
   * wide: a large full-width field, for the top of the dashboard.
   */
  variant?: 'panel' | 'regular' | 'wide';
  autoFocus?: boolean;
}

/**
 * City search with suggestions. Submitting goes to /search?city=...; picking a suggestion also adds
 * the area it covers, unless the search page knows the city by its name.
 */
export function SearchBar({ initialCity = '', variant = 'regular', autoFocus = false }: SearchBarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [city, setCity] = useState(initialCity);
  const [showRequired, setShowRequired] = useState(false);
  const inputId = useId();
  const errorId = useId();
  const listId = useId();
  const [open, setOpen] = useState(false);
  // No suggestion is active until the user moves to one, so Enter searches for what they typed.
  const [active, setActive] = useState(-1);
  const { places } = usePlaceSuggestions(open ? city : '');
  const showList = open && places.length > 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = city.trim();
    if (!trimmed) {
      setShowRequired(true);
      return;
    }
    setOpen(false);
    void navigate(`/search?${new URLSearchParams({ city: trimmed }).toString()}`);
  }

  function choose(place: FoundPlace) {
    setCity(place.name);
    setOpen(false);
    const params = new URLSearchParams({ city: place.name });
    const area = formatArea(place.area);
    const known = findBigCity(place.name);
    if (!known || formatArea(known.area) !== area) params.set('area', area);
    void navigate(`/search?${params.toString()}`);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!showList) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % places.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index <= 0 ? places.length : index) - 1);
    } else if (event.key === 'Enter' && places[active]) {
      event.preventDefault();
      choose(places[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <form role="search" className={`search-bar search-bar--${variant}`} onSubmit={handleSubmit} noValidate>
      <label htmlFor={inputId} className="visually-hidden">
        {t('search.label')}
      </label>
      <div className="search-bar__row">
        <svg className="search-bar__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          id={inputId}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && places[active] ? `${listId}-${active}` : undefined}
          className="search-bar__input"
          value={city}
          placeholder={variant === 'regular' ? t('search.placeholder') : t('search.label')}
          autoComplete="off"
          autoFocus={autoFocus}
          aria-invalid={showRequired || undefined}
          aria-describedby={showRequired ? errorId : undefined}
          onChange={(event) => {
            setCity(event.target.value);
            setOpen(true);
            setActive(-1);
            if (showRequired) setShowRequired(false);
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
        <button
          type="submit"
          className={`btn ${variant === 'panel' ? 'btn--accent' : 'btn--primary'} search-bar__button`}
        >
          {t('search.submit')}
        </button>
        <PlaceOptions
          id={listId}
          label={t('search.suggestions')}
          open={showList}
          places={places}
          active={active}
          onActive={setActive}
          onChoose={choose}
        />
      </div>
      {showRequired && (
        <p id={errorId} className="field__error" role="alert">
          {t('search.required')}
        </p>
      )}
    </form>
  );
}

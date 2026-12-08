import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

interface SearchBarProps {
  initialCity?: string;
  /**
   * panel: white field with the orange button, for the green panel on the start page.
   * wide: a large full-width field, for the top of the dashboard.
   */
  variant?: 'panel' | 'regular' | 'wide';
  autoFocus?: boolean;
}

/** City search. Submitting goes to /search?city=... */
export function SearchBar({ initialCity = '', variant = 'regular', autoFocus = false }: SearchBarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [city, setCity] = useState(initialCity);
  const [showRequired, setShowRequired] = useState(false);
  const inputId = useId();
  const errorId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = city.trim();
    if (!trimmed) {
      setShowRequired(true);
      return;
    }
    void navigate(`/search?${new URLSearchParams({ city: trimmed }).toString()}`);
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
          className="search-bar__input"
          value={city}
          placeholder={variant === 'regular' ? t('search.placeholder') : t('search.label')}
          autoComplete="address-level2"
          autoFocus={autoFocus}
          aria-invalid={showRequired || undefined}
          aria-describedby={showRequired ? errorId : undefined}
          onChange={(event) => {
            setCity(event.target.value);
            if (showRequired) setShowRequired(false);
          }}
        />
        <button
          type="submit"
          className={`btn ${variant === 'panel' ? 'btn--accent' : 'btn--primary'} search-bar__button`}
        >
          {t('search.submit')}
        </button>
      </div>
      {showRequired && (
        <p id={errorId} className="field__error" role="alert">
          {t('search.required')}
        </p>
      )}
    </form>
  );
}

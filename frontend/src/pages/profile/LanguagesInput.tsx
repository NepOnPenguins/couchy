import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Suggestions while typing, named in the interface language. They are only suggestions:
 * any language or dialect can be typed and added as it is ("Kurdish (Gorani)").
 */
const SUGGESTED_LANGUAGES = [
  'af', 'am', 'ar', 'ase', 'az', 'bg', 'bn', 'br', 'bs', 'ca', 'ckb', 'cs', 'cy', 'da', 'de', 'el', 'en', 'es', 'et',
  'eu', 'fa', 'fi', 'fr', 'ga', 'gl', 'gsw', 'gu', 'ha', 'he', 'hi', 'hr', 'hu', 'hy', 'id', 'is', 'it', 'ja', 'ka',
  'kk', 'km', 'kn', 'ko', 'ku', 'ky', 'lb', 'lo', 'lt', 'lv', 'mk', 'ml', 'mn', 'mr', 'ms', 'mt', 'my', 'nan', 'ne',
  'nl', 'no', 'pa', 'pl', 'ps', 'pt', 'ro', 'ru', 'sdh', 'si', 'sk', 'sl', 'so', 'sq', 'sr', 'sv', 'sw', 'ta', 'te',
  'th', 'tk', 'tl', 'tr', 'ug', 'uk', 'ur', 'uz', 'vi', 'yo', 'yue', 'zh', 'zu', 'zza',
];

const MAX_LANGUAGES = 10;
const MAX_LANGUAGE_LENGTH = 40;
const MAX_SUGGESTIONS = 6;

function languageNames(uiLanguage: string): string[] {
  try {
    const names = new Intl.DisplayNames([uiLanguage], { type: 'language', fallback: 'none' });
    const list = SUGGESTED_LANGUAGES.map((code) => names.of(code))
      .filter((name): name is string => !!name)
      .map((name) => name.charAt(0).toLocaleUpperCase(uiLanguage) + name.slice(1));
    return [...new Set(list)];
  } catch {
    return [];
  }
}

const sameText = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

interface Option {
  value: string;
  /** Typed by the user, not one of the suggestions. */
  own: boolean;
}

interface LanguagesInputProps {
  label: string;
  value: string[];
  onChange: (languages: string[]) => void;
  error?: string;
}

/**
 * Type a language and press Enter or comma to add it; each one shows as a tag with a remove button.
 * The list under the field suggests known languages and always offers to add exactly what was typed.
 */
export function LanguagesInput({ label, value, onChange, error }: LanguagesInputProps) {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const listId = `${id}-options`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const names = useMemo(() => languageNames(i18n.language), [i18n.language]);

  const typed = draft.trim();
  const full = value.length >= MAX_LANGUAGES;
  const options = useMemo<Option[]>(() => {
    if (!typed) return [];
    const query = typed.toLocaleLowerCase();
    const rank = (name: string) => {
      const lower = name.toLocaleLowerCase();
      return lower === query ? 0 : lower.startsWith(query) ? 1 : 2;
    };
    const suggestions = names
      .filter((name) => name.toLocaleLowerCase().includes(query) && !value.some((added) => sameText(added, name)))
      .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
      .slice(0, MAX_SUGGESTIONS);
    const known = suggestions.some((name) => sameText(name, typed)) || value.some((added) => sameText(added, typed));
    // What Enter adds comes first: the typed text, unless it is exactly a suggestion.
    return [...(known ? [] : [{ value: typed, own: true }]), ...suggestions.map((name) => ({ value: name, own: false }))];
  }, [typed, names, value]);
  const showList = open && !full && options.length > 0;

  function add(raw: string) {
    const added = raw
      .split(',')
      .map((name) => name.trim().slice(0, MAX_LANGUAGE_LENGTH).trim())
      .filter(Boolean);
    if (added.length === 0) return;
    const next = [...value];
    for (const name of added) {
      if (!next.some((existing) => sameText(existing, name)) && next.length < MAX_LANGUAGES) next.push(name);
    }
    onChange(next);
    setDraft('');
    setActive(0);
  }

  return (
    <div className={`field${error ? ' field--invalid' : ''}`}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      <div className="languages-input">
        <div className="tags-input">
          {value.length > 0 && (
            <ul className="tags-input__tags">
              {value.map((language) => (
                <li key={language} className="tag">
                  {language}
                  <button
                    type="button"
                    className="tag__remove"
                    aria-label={t('createProfile.languages.remove', { language })}
                    onClick={() => onChange(value.filter((item) => item !== language))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            id={id}
            type="text"
            role="combobox"
            className="tags-input__input"
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList ? `${listId}-${active}` : undefined}
            autoComplete="off"
            value={draft}
            placeholder={
              full
                ? t('createProfile.languages.full', { max: MAX_LANGUAGES })
                : value.length
                  ? t('createProfile.languages.addMore')
                  : t('createProfile.languages.placeholder')
            }
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : hintId}
            onChange={(event) => {
              const text = event.target.value;
              if (text.includes(',')) add(text);
              else {
                setDraft(text);
                setActive(0);
                setOpen(true);
              }
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && options.length) {
                event.preventDefault();
                setOpen(true);
                setActive((index) => (index + 1) % options.length);
              } else if (event.key === 'ArrowUp' && options.length) {
                event.preventDefault();
                setActive((index) => (index - 1 + options.length) % options.length);
              } else if (event.key === 'Enter') {
                event.preventDefault();
                add(showList && options[active] ? options[active].value : draft);
              } else if (event.key === 'Escape') {
                setOpen(false);
              } else if (event.key === 'Backspace' && !draft && value.length) {
                onChange(value.slice(0, -1));
              }
            }}
            onBlur={() => {
              setOpen(false);
              add(draft);
            }}
          />
        </div>

        <ul id={listId} role="listbox" className="combobox__list" hidden={!showList}>
          {options.map((option, index) => (
            <li
              key={`${option.own ? 'own' : 'known'}-${option.value}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? 'combobox__option combobox__option--active' : 'combobox__option'}
              // mousedown, not click: the input's blur would add the draft and close the list first.
              onMouseDown={(event) => {
                event.preventDefault();
                add(option.value);
              }}
              onMouseEnter={() => setActive(index)}
            >
              {option.own ? (
                <>
                  <span className="combobox__name">{t('createProfile.languages.addOwn', { language: option.value })}</span>
                  <span className="combobox__detail">{t('createProfile.languages.ownDetail')}</span>
                </>
              ) : (
                <span className="combobox__name">{option.value}</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {error ? (
        <p id={errorId} className="field__error">
          {error}
        </p>
      ) : (
        <p id={hintId} className="field__hint">
          {t('createProfile.languages.hint')}
        </p>
      )}
    </div>
  );
}

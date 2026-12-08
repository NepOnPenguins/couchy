import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceGroup, Section } from './ProfileFields';
import {
  ALLOWED,
  AMENITIES,
  MAX_GUESTS,
  MAX_HOUSE_RULES_LENGTH,
  SLEEPING_ARRANGEMENTS,
  type HomeErrors,
  type HomeFormValues,
  type SleepingArrangement,
} from './homeForm';

interface HomeDetailsFieldsProps {
  values: HomeFormValues;
  onChange: <K extends keyof HomeFormValues>(field: K, value: HomeFormValues[K]) => void;
  errors: HomeErrors;
}

/** Guests, where they sleep, what the place has, and the house rules. */
export function HomeDetailsFields({ values, onChange, errors }: HomeDetailsFieldsProps) {
  const { t } = useTranslation();
  const guestsId = useId();
  const rulesId = useId();
  const guestsError = errors.maxGuests ? t(errors.maxGuests, { max: MAX_GUESTS }) : undefined;
  const rulesError = errors.houseRules ? t(errors.houseRules, { max: MAX_HOUSE_RULES_LENGTH }) : undefined;

  const setGuests = (count: number) => onChange('maxGuests', Math.min(MAX_GUESTS, Math.max(1, count)));

  return (
    <Section id="section-home" title={t('homeDetails.title')} text={t('homeDetails.text')}>
      <div className={`field${guestsError ? ' field--invalid' : ''}`}>
        <label htmlFor={guestsId} className="field__label">
          {t('homeDetails.maxGuests')}
        </label>
        <div className="stepper">
          <button
            type="button"
            className="stepper__button"
            aria-label={t('homeDetails.fewer')}
            disabled={values.maxGuests <= 1}
            onClick={() => setGuests(values.maxGuests - 1)}
          >
            −
          </button>
          <input
            id={guestsId}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_GUESTS}
            className="field__input stepper__input"
            value={Number.isNaN(values.maxGuests) ? '' : values.maxGuests}
            aria-invalid={guestsError ? true : undefined}
            aria-describedby={guestsError ? `${guestsId}-error` : undefined}
            onChange={(event) => onChange('maxGuests', event.target.valueAsNumber)}
          />
          <button
            type="button"
            className="stepper__button"
            aria-label={t('homeDetails.more')}
            disabled={values.maxGuests >= MAX_GUESTS}
            onClick={() => setGuests((Number.isNaN(values.maxGuests) ? 0 : values.maxGuests) + 1)}
          >
            +
          </button>
        </div>
        {guestsError && (
          <p id={`${guestsId}-error`} className="field__error">
            {guestsError}
          </p>
        )}
      </div>

      <ChoiceGroup<SleepingArrangement>
        name="sleepingArrangement"
        legend={t('homeDetails.sleeping.legend')}
        value={(SLEEPING_ARRANGEMENTS as readonly string[]).includes(values.sleepingArrangement) ? (values.sleepingArrangement as SleepingArrangement) : ''}
        choices={SLEEPING_ARRANGEMENTS}
        labelKey={(choice) => ({
          title: t(`homeDetails.sleeping.options.${choice}.title`),
          text: t(`homeDetails.sleeping.options.${choice}.text`),
        })}
        onChange={(value) => onChange('sleepingArrangement', value)}
      />

      <fieldset className="check-group">
        <legend className="field__label">{t('homeDetails.amenities.legend')}</legend>
        <div className="check-group__options">
          {AMENITIES.map((amenity) => (
            <label key={amenity} className={values[amenity] ? 'check-chip check-chip--on' : 'check-chip'}>
              <input
                type="checkbox"
                className="check-chip__input"
                checked={values[amenity]}
                onChange={(event) => onChange(amenity, event.target.checked)}
              />
              {t(`homeDetails.amenities.${amenity}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="check-group">
        <legend className="field__label">{t('homeDetails.rules.legend')}</legend>
        <div className="check-group__options">
          {ALLOWED.map((rule) => (
            <label key={rule} className={values[rule] ? 'check-chip check-chip--on' : 'check-chip'}>
              <input
                type="checkbox"
                className="check-chip__input"
                checked={values[rule]}
                onChange={(event) => onChange(rule, event.target.checked)}
              />
              {t(`homeDetails.rules.${rule}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={`field${rulesError ? ' field--invalid' : ''}`}>
        <label htmlFor={rulesId} className="field__label">
          {t('homeDetails.rules.houseRules')}
        </label>
        <textarea
          id={rulesId}
          className="field__input field__textarea"
          rows={4}
          maxLength={MAX_HOUSE_RULES_LENGTH}
          value={values.houseRules}
          placeholder={t('homeDetails.rules.placeholder')}
          aria-invalid={rulesError ? true : undefined}
          aria-describedby={`${rulesId}-count`}
          onChange={(event) => onChange('houseRules', event.target.value)}
        />
        <div className="field__counter" id={`${rulesId}-count`}>
          <span className={rulesError ? 'field__error' : 'field__hint'}>{rulesError ?? t('homeDetails.rules.hint')}</span>
          <span className="field__count">
            {values.houseRules.length} / {MAX_HOUSE_RULES_LENGTH}
          </span>
        </div>
      </div>
    </Section>
  );
}

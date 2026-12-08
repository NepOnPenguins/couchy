import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { geocodingService, type Place } from '../../services/geocodingService';
import type { MapPoint } from './LocationMap';
import type { FormErrors, FormField, ProfileFormValues } from './profileForm';

/**
 * The state of the profile form, shared by the create and edit pages.
 * `onEdit` runs on every change (the pages use it to hide an old error or "Saved" message).
 */
export function useProfileForm(initial: ProfileFormValues, onEdit?: () => void) {
  const { t, i18n } = useTranslation();
  const [values, setValues] = useState<ProfileFormValues>(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [mapNote, setMapNote] = useState<string | null>(null);
  const pickSeq = useRef(0);

  function clear(...fields: FormField[]) {
    setErrors((current) => {
      const next = { ...current };
      for (const field of fields) delete next[field];
      return next;
    });
    onEdit?.();
  }

  function update<K extends keyof ProfileFormValues>(field: K, value: ProfileFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    clear(field as FormField);
  }

  function choosePlace(place: Place) {
    setValues((current) => ({ ...current, place, city: place.city, district: place.district ?? '' }));
    setMapNote(null);
    clear('place', 'city');
  }

  async function pickOnMap(point: MapPoint) {
    const seq = ++pickSeq.current;
    setMapNote(null);
    // Move the circle at once; the names follow when the lookup answers.
    // A new id: this is a new place now, even if the lookup fails.
    setValues((current) => (current.place ? { ...current, place: { ...current.place, ...point, id: 'map-point' } } : current));
    onEdit?.();
    try {
      const place = await geocodingService.reverse(point.latitude, point.longitude, i18n.language);
      if (seq !== pickSeq.current) return;
      if (place) choosePlace(place);
      else setMapNote(t('createProfile.location.noPlaceThere'));
    } catch {
      if (seq === pickSeq.current) setMapNote(t('createProfile.location.searchError'));
    }
  }

  /** The translated problem of a field, if any. */
  const err = (field: FormField) => {
    const key = errors[field];
    return key ? t(key) : undefined;
  };

  return { values, setValues, errors, setErrors, update, choosePlace, pickOnMap, mapNote, err };
}

export type ProfileForm = ReturnType<typeof useProfileForm>;

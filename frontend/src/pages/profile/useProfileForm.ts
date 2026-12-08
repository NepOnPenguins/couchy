import { useEffect, useRef, useState } from 'react';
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

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** A picked photo shown as a preview only (photos are not uploaded yet). */
export function usePhotoPreview() {
  const { t } = useTranslation();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Free the preview when it is replaced or the page closes.
  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  function choosePhoto(file: File | undefined) {
    setPhotoError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError(t('createProfile.photo.notImage'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError(t('createProfile.photo.tooBig'));
      return;
    }
    setPhotoUrl(URL.createObjectURL(file));
  }

  return { photoUrl, photoError, choosePhoto };
}

export type PhotoPreview = ReturnType<typeof usePhotoPreview>;

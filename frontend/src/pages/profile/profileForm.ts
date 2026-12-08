import type { CreateProfileRequest, HostingStatus, MeetingStatus } from '../../api/types';
import type { Place } from '../../services/geocodingService';

// Same limits as the backend (Entities/Profile.cs).
export const MIN_ABOUT_WORDS = 10;
export const MAX_ABOUT_WORDS = 500;
export const MAX_ABOUT_LENGTH = 5000;

/** Stored as these English words (the backend keeps free text); shown translated. */
export const GENDERS = ['Woman', 'Man', 'Non-binary', 'Other'] as const;
export const PRONOUNS = ['she/her', 'he/him', 'they/them'] as const;
/** Chosen in the form, sent as an empty field: the backend stores nothing. */
export const PREFER_NOT_TO_SAY = 'prefer-not';
/** "Write my own": the pronouns typed in the extra field are sent instead (e.g. xe/xem). */
export const CUSTOM_PRONOUNS = 'custom';
export const MAX_PRONOUNS_LENGTH = 30;

export const HOSTING_CHOICES: HostingStatus[] = ['CAN_HOST', 'MAY_HOST', 'CANT_HOST'];
export const MEETING_CHOICES: MeetingStatus[] = ['CAN_MEET', 'MAY_MEET', 'CANT_MEET'];

export interface ProfileFormValues {
  firstName: string;
  lastName: string;
  /** One of GENDERS, PREFER_NOT_TO_SAY, or '' when not chosen yet. */
  gender: string;
  /** One of PRONOUNS, CUSTOM_PRONOUNS, PREFER_NOT_TO_SAY, or ''. */
  pronouns: string;
  /** Used when pronouns is CUSTOM_PRONOUNS. */
  customPronouns: string;
  about: string;
  languages: string[];
  hostingStatus: HostingStatus | '';
  meetingStatus: MeetingStatus | '';
  place: Place | null;
  /** Editable copies of the place's names. */
  city: string;
  district: string;
}

export const EMPTY_FORM: ProfileFormValues = {
  firstName: '',
  lastName: '',
  gender: '',
  pronouns: '',
  customPronouns: '',
  about: '',
  languages: [],
  hostingStatus: '',
  meetingStatus: '',
  place: null,
  city: '',
  district: '',
};

export type FormField =
  | 'firstName'
  | 'lastName'
  | 'gender'
  | 'pronouns'
  | 'customPronouns'
  | 'about'
  | 'languages'
  | 'hostingStatus'
  | 'meetingStatus'
  | 'place'
  | 'city';

export type ErrorKey = `createProfile.errors.${'required' | 'choose' | 'aboutTooShort' | 'aboutTooLong' | 'languages' | 'place'}`;

/** Translation keys of the problems, by field. */
export type FormErrors = Partial<Record<FormField, ErrorKey>>;

/** Words the way the backend counts them: anything between whitespace. */
export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function validateProfile(v: ProfileFormValues): FormErrors {
  const errors: FormErrors = {};
  if (!v.firstName.trim()) errors.firstName = 'createProfile.errors.required';
  if (!v.lastName.trim()) errors.lastName = 'createProfile.errors.required';
  if (!v.gender) errors.gender = 'createProfile.errors.choose';
  if (!v.pronouns) errors.pronouns = 'createProfile.errors.choose';
  else if (v.pronouns === CUSTOM_PRONOUNS && !v.customPronouns.trim()) errors.customPronouns = 'createProfile.errors.required';
  const words = countWords(v.about);
  if (words < MIN_ABOUT_WORDS) errors.about = 'createProfile.errors.aboutTooShort';
  else if (words > MAX_ABOUT_WORDS || v.about.trim().length > MAX_ABOUT_LENGTH) errors.about = 'createProfile.errors.aboutTooLong';
  if (v.languages.length === 0) errors.languages = 'createProfile.errors.languages';
  if (!v.hostingStatus) errors.hostingStatus = 'createProfile.errors.choose';
  if (!v.meetingStatus) errors.meetingStatus = 'createProfile.errors.choose';
  if (!v.place) errors.place = 'createProfile.errors.place';
  else if (!v.city.trim()) errors.city = 'createProfile.errors.required';
  return errors;
}

/** Which of the three sections are complete, for the progress bar. */
export function sectionsDone(v: ProfileFormValues): { about: boolean; hosting: boolean; location: boolean } {
  const errors = validateProfile(v);
  return {
    about: !['firstName', 'lastName', 'gender', 'pronouns', 'customPronouns', 'about', 'languages'].some((f) => f in errors),
    hosting: !errors.hostingStatus && !errors.meetingStatus,
    location: !errors.place && !errors.city,
  };
}

/** The pronouns as they are saved and shown ("xe/xem"), or '' for none / prefer not to say. */
export function chosenPronouns(v: Pick<ProfileFormValues, 'pronouns' | 'customPronouns'>): string {
  if (v.pronouns === CUSTOM_PRONOUNS) return v.customPronouns.trim();
  return v.pronouns === PREFER_NOT_TO_SAY ? '' : v.pronouns;
}

/** The body for POST /api/v1/profiles/me/create. Call only after validateProfile found nothing. */
export function toCreateRequest(v: ProfileFormValues): CreateProfileRequest {
  const place = v.place!;
  const optional = (value: string) => (value && value !== PREFER_NOT_TO_SAY ? value : null);
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    about: v.about.trim(),
    gender: optional(v.gender),
    pronouns: chosenPronouns(v) || null,
    languages: v.languages.join(', '),
    hostingStatus: v.hostingStatus as HostingStatus,
    meetingStatus: v.meetingStatus as MeetingStatus,
    location: {
      country: place.country,
      city: v.city.trim(),
      district: v.district.trim() || null,
      latitude: place.latitude,
      longitude: place.longitude,
    },
  };
}

/** "Turkish, English" → ["Turkish", "English"] */
export function splitLanguages(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(',')
    .map((language) => language.trim())
    .filter(Boolean);
}

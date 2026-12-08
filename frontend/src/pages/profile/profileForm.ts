import type {
  CreateProfileRequest,
  HostingStatus,
  LocationRequest,
  MeetingStatus,
  ProfileResponse,
  UpdateAboutRequest,
} from '../../api/types';
import type { Place } from '../../services/geocodingService';

// Same limits as the backend (Entities/Profile.cs).
export const MIN_ABOUT_WORDS = 10;
export const MAX_ABOUT_WORDS = 500;
export const MAX_ABOUT_LENGTH = 5000;
// Same limits as the backend (Entities/ProfilePhoto.cs).
export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** The image types the backend accepts. */
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Stored as these English words (the backend keeps free text); shown translated. */
export const GENDERS = ['Woman', 'Man', 'Non-binary', 'Other'] as const;
export const PRONOUNS = ['she/her', 'he/him', 'they/them'] as const;
/** Chosen in the form, sent as an empty field: the backend stores nothing. */
export const PREFER_NOT_TO_SAY = 'prefer-not';
/** "Write my own": the pronouns typed in the extra field are sent instead (e.g. xe/xem). */
export const CUSTOM_PRONOUNS = 'custom';
export const MAX_PRONOUNS_LENGTH = 30;

/**
 * The place the profile already has (in the edit form). It is never sent back: the backend shifts
 * every point it gets, so only a newly picked place is sent.
 */
export const SAVED_PLACE_ID = 'saved';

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

const ABOUT_FIELDS: FormField[] = ['firstName', 'lastName', 'gender', 'pronouns', 'customPronouns', 'about', 'languages'];
const HOSTING_FIELDS: FormField[] = ['hostingStatus', 'meetingStatus'];
const HOME_FIELDS: FormField[] = ['place', 'city'];

/**
 * Only the problems of one tab of the edit page (it saves its two tabs separately): "about" has
 * who you are and whether you host and meet up, "home" has the place.
 */
export function pickErrors(errors: FormErrors, part: 'about' | 'home'): FormErrors {
  const fields = part === 'about' ? [...ABOUT_FIELDS, ...HOSTING_FIELDS] : HOME_FIELDS;
  return Object.fromEntries(Object.entries(errors).filter(([field]) => fields.includes(field as FormField))) as FormErrors;
}

/** Which of the three sections are complete, for the progress bar. */
export function sectionsDone(v: ProfileFormValues): { about: boolean; hosting: boolean; location: boolean } {
  const errors = validateProfile(v);
  return {
    about: !ABOUT_FIELDS.some((f) => f in errors),
    hosting: !errors.hostingStatus && !errors.meetingStatus,
    location: !errors.place && !errors.city,
  };
}

/** The pronouns as they are saved and shown ("xe/xem"), or '' for none / prefer not to say. */
export function chosenPronouns(v: Pick<ProfileFormValues, 'pronouns' | 'customPronouns'>): string {
  if (v.pronouns === CUSTOM_PRONOUNS) return v.customPronouns.trim();
  return v.pronouns === PREFER_NOT_TO_SAY ? '' : v.pronouns;
}

const chosenGender = (v: ProfileFormValues) => (v.gender === PREFER_NOT_TO_SAY ? '' : v.gender);

/** The place as the backend wants it. Call only when a place is chosen. */
export function toLocationRequest(v: ProfileFormValues): LocationRequest {
  const place = v.place!;
  return {
    country: place.country,
    city: v.city.trim(),
    district: v.district.trim() || null,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

/** The body for POST /api/v1/profiles/me/create. Call only after validateProfile found nothing. */
export function toCreateRequest(v: ProfileFormValues): CreateProfileRequest {
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    about: v.about.trim(),
    gender: chosenGender(v) || null,
    pronouns: chosenPronouns(v) || null,
    languages: v.languages.join(', '),
    hostingStatus: v.hostingStatus as HostingStatus,
    meetingStatus: v.meetingStatus as MeetingStatus,
    location: toLocationRequest(v),
  };
}

/** The body for PATCH /api/v1/profiles/edit/about. Empty gender and pronouns ("") clear them. */
export function toAboutUpdate(v: ProfileFormValues): UpdateAboutRequest {
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    about: v.about.trim(),
    gender: chosenGender(v),
    pronouns: chosenPronouns(v),
    languages: v.languages.join(', '),
    hostingStatus: v.hostingStatus || undefined,
    meetingStatus: v.meetingStatus || undefined,
  };
}

/** A saved profile as form values (for the edit page). */
export function profileToFormValues(profile: ProfileResponse): ProfileFormValues {
  const gender = profile.gender?.trim() ?? '';
  const pronouns = profile.pronouns?.trim() ?? '';
  const location = profile.location;
  const place: Place | null =
    location?.country && location.latitude != null && location.longitude != null
      ? {
          id: SAVED_PLACE_ID,
          name: location.district || location.city || '',
          detail: [location.city, location.country].filter(Boolean).join(', '),
          city: location.city ?? '',
          district: location.district,
          country: location.country,
          latitude: location.latitude,
          longitude: location.longitude,
        }
      : null;
  return {
    firstName: profile.firstName ?? '',
    lastName: profile.lastName ?? '',
    // Nothing saved means "prefer not to say"; a gender that is not in the list shows as "Other".
    gender: !gender ? PREFER_NOT_TO_SAY : (GENDERS as readonly string[]).includes(gender) ? gender : 'Other',
    pronouns: !pronouns ? PREFER_NOT_TO_SAY : (PRONOUNS as readonly string[]).includes(pronouns) ? pronouns : CUSTOM_PRONOUNS,
    customPronouns: pronouns && !(PRONOUNS as readonly string[]).includes(pronouns) ? pronouns : '',
    about: profile.about ?? '',
    languages: splitLanguages(profile.languages),
    hostingStatus: profile.hostingStatus,
    meetingStatus: profile.meetingStatus,
    place,
    city: location?.city ?? '',
    district: location?.district ?? '',
  };
}

/** "Turkish, English" → ["Turkish", "English"] */
export function splitLanguages(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(',')
    .map((language) => language.trim())
    .filter(Boolean);
}

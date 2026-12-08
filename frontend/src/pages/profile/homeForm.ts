import type { HomeDetailsRequest, HomeDetailsResponse } from '../../api/types';

// Same limits as the backend (Entities/HomeDetails.cs).
export const MAX_GUESTS = 20;
export const MAX_HOUSE_RULES_LENGTH = 1000;

/** Saved as these codes (the backend keeps free text); shown translated. */
export const SLEEPING_ARRANGEMENTS = ['PRIVATE_ROOM', 'SHARED_ROOM', 'COUCH', 'AIR_MATTRESS', 'FLOOR'] as const;
export type SleepingArrangement = (typeof SLEEPING_ARRANGEMENTS)[number];

export const AMENITIES = ['hasWifi', 'hasKitchen', 'hasWashingMachine', 'hasHeating', 'hasAirConditioning', 'hasBathroom'] as const;
export const ALLOWED = ['petsAllowed', 'smokingAllowed'] as const;

type Flag = (typeof AMENITIES)[number] | (typeof ALLOWED)[number];

export type HomeFormValues = Record<Flag, boolean> & {
  maxGuests: number;
  /** One of SLEEPING_ARRANGEMENTS, '' when not chosen, or older free text that is kept as it is. */
  sleepingArrangement: string;
  houseRules: string;
};

export type HomeField = 'maxGuests' | 'houseRules';
export type HomeErrorKey = `homeDetails.errors.${'guests' | 'rulesTooLong'}`;
export type HomeErrors = Partial<Record<HomeField, HomeErrorKey>>;

/** Saved home details as form values; nothing saved yet gives one guest and nothing ticked. */
export function fromHomeDetails(home: HomeDetailsResponse | null | undefined): HomeFormValues {
  return {
    maxGuests: home?.maxGuests ?? 1,
    sleepingArrangement: home?.sleepingArrangement ?? '',
    houseRules: home?.houseRules ?? '',
    hasWifi: home?.hasWifi ?? false,
    hasKitchen: home?.hasKitchen ?? false,
    hasWashingMachine: home?.hasWashingMachine ?? false,
    hasHeating: home?.hasHeating ?? false,
    hasAirConditioning: home?.hasAirConditioning ?? false,
    hasBathroom: home?.hasBathroom ?? false,
    petsAllowed: home?.petsAllowed ?? false,
    smokingAllowed: home?.smokingAllowed ?? false,
  };
}

export function validateHome(v: HomeFormValues): HomeErrors {
  const errors: HomeErrors = {};
  if (!Number.isInteger(v.maxGuests) || v.maxGuests < 1 || v.maxGuests > MAX_GUESTS) errors.maxGuests = 'homeDetails.errors.guests';
  if (v.houseRules.trim().length > MAX_HOUSE_RULES_LENGTH) errors.houseRules = 'homeDetails.errors.rulesTooLong';
  return errors;
}

/** Everything is sent, so a cleared box or an unticked amenity is saved too ("" clears the texts). */
export function toHomeDetailsRequest(v: HomeFormValues): HomeDetailsRequest {
  return {
    maxGuests: v.maxGuests,
    sleepingArrangement: v.sleepingArrangement,
    houseRules: v.houseRules.trim(),
    hasWifi: v.hasWifi,
    hasKitchen: v.hasKitchen,
    hasWashingMachine: v.hasWashingMachine,
    hasHeating: v.hasHeating,
    hasAirConditioning: v.hasAirConditioning,
    hasBathroom: v.hasBathroom,
    petsAllowed: v.petsAllowed,
    smokingAllowed: v.smokingAllowed,
  };
}

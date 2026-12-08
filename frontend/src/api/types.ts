// Shapes of the backend's JSON (Couchy.Api/Dtos). Keep in sync with the backend.

export interface AuthResponse {
  token: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export type HostingStatus = 'MAY_HOST' | 'CAN_HOST' | 'CANT_HOST';
export type MeetingStatus = 'MAY_MEET' | 'CAN_MEET' | 'CANT_MEET';

/** Latitude/longitude are an approximate point: draw a circle of approxRadiusMeters, never a pin. */
export interface LocationResponse {
  city: string | null;
  district: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  approxRadiusMeters: number;
}

export interface HomeDetailsResponse {
  maxGuests: number | null;
  hasWifi: boolean | null;
  hasKitchen: boolean | null;
  hasWashingMachine: boolean | null;
  hasHeating: boolean | null;
  hasAirConditioning: boolean | null;
  hasBathroom: boolean | null;
  petsAllowed: boolean | null;
  smokingAllowed: boolean | null;
  sleepingArrangement: string | null;
  houseRules: string | null;
}

export interface ProfileResponse {
  username: string | null;
  profileId: number;
  firstName: string | null;
  lastName: string | null;
  about: string | null;
  location: LocationResponse | null;
  homeDetails: HomeDetailsResponse | null;
  gender: string | null;
  pronouns: string | null;
  languages: string | null;
  hostingStatus: HostingStatus;
  meetingStatus: MeetingStatus;
  /** The profile picture, relative to the API (use photoSrc), or null. */
  avatarUrl: string | null;
  /** The gallery photos, in order. */
  photos: PhotoResponse[];
}

/** A stored photo; url is relative to the API ("/api/v1/photos/{id}"), use photoSrc to show it. */
export interface PhotoResponse {
  id: string;
  url: string;
}

export type RequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

/** A stay request. createdAt is the server's local time without a time zone ("2026-12-01T14:32:10"). */
export interface StayRequestResponse {
  id: number;
  travelerProfileId: number;
  travelerUsername: string | null;
  hostProfileId: number;
  hostUsername: string | null;
  initialMessage: string | null;
  status: RequestStatus;
  createdAt: string;
}

export interface LocationRequest {
  country: string;
  city: string;
  district: string | null;
  latitude: number;
  longitude: number;
}

/** POST /api/v1/profiles/me/create. Gender and pronouns may be null ("prefer not to say"). */
export interface CreateProfileRequest {
  firstName: string;
  lastName: string;
  about: string;
  gender: string | null;
  pronouns: string | null;
  languages: string;
  hostingStatus: HostingStatus;
  meetingStatus: MeetingStatus;
  location: LocationRequest;
}

/** PATCH /api/v1/profiles/edit/about. Only the fields sent change; "" clears gender and pronouns. */
export interface UpdateAboutRequest {
  firstName?: string;
  lastName?: string;
  about?: string;
  gender?: string;
  pronouns?: string;
  languages?: string;
  hostingStatus?: HostingStatus;
  meetingStatus?: MeetingStatus;
}

export type HomeDetailsRequest = Partial<Omit<HomeDetailsResponse, 'sleepingArrangement' | 'houseRules'>> & {
  sleepingArrangement?: string;
  houseRules?: string;
};

/**
 * PATCH /api/v1/profiles/edit/home. Only the fields sent change. Send a location only when the user
 * picked a new place: the backend shifts every point it gets, so sending the stored one moves it again.
 */
export interface UpdateHomeRequest {
  location?: LocationRequest;
  homeDetails?: HomeDetailsRequest;
}

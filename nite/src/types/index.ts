/** ISO-8601 strings are used for timestamps in every model the UI sees. */
export type LatLng = { latitude: number; longitude: number };

export type UserProfile = {
  uid: string;
  displayName: string;
  email: string;
  university?: string;
  photoURL?: string;
  createdAt: string;
};

export type NiteEvent = {
  id: string;
  title: string;
  host: string;
  venue: string;
  address: string;
  location: LatLng;
  category: string;
  startsAt: string;
  endsAt?: string;
  /** Cover charge in cents; 0 = free. */
  coverCents: number;
  imageUrl?: string;
  /** Aggregated by the onLineReport function from recent crowd reports. */
  waitMinutes?: number;
  fullnessPct?: number;
  reportCount?: number;
  waitUpdatedAt?: string;
  /** Set for events created in Plan; staff-seeded events have no host. */
  hostId?: string;
  description?: string;
  /** 'public' events are listed on Find; 'invite' events only reach invited guests. */
  visibility?: 'public' | 'invite';
};

export type LineReport = {
  eventId: string;
  userId: string;
  waitMinutes: number;
  /** 0-100, how packed it feels. */
  fullnessPct: number;
  updatedAt: string;
};

export type CrashListing = {
  id: string;
  hostId: string;
  hostName: string;
  title: string;
  description?: string;
  price: string;
  isFree: boolean;
  approximateArea: string;
  /** Rounded to ~500 m before storage — exact address is private. */
  approxLocation?: LatLng;
  distanceMiles?: number;
  capacity: number;
  spotsRemaining: number;
  available: boolean;
  verifiedHost?: boolean;
  createdAt?: string;
};

export type CrashRequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export type CrashRequest = {
  id: string;
  listingId: string;
  listingTitle: string;
  hostId: string;
  hostName: string;
  guestId: string;
  guestName: string;
  status: CrashRequestStatus;
  message?: string;
  createdAt: string;
};

export type GhostPost = {
  id: string;
  authorId: string;
  authorLabel: string;
  text: string;
  approximateLocation?: string;
  createdAt: string;
  expiresAt: string;
};

export type FinderReportType = 'lost' | 'found';
export type FinderStatus = 'open' | 'resolved';

export type FinderItem = {
  id: string;
  reporterId: string;
  reportType: FinderReportType;
  title: string;
  description: string;
  category?: string;
  approximateLocation?: string;
  createdAt: string;
  status: FinderStatus;
};

export type TrustedContact = {
  id: string;
  name: string;
  phone: string;
};

export type CheckInStatus = 'active' | 'safe' | 'expired' | 'alerted';

export type CheckIn = {
  id: string;
  userId: string;
  endsAt: string;
  status: CheckInStatus;
  destinationLabel?: string;
};

export type TravelMode = 'WALK' | 'DRIVE' | 'TRANSIT';

export type RouteStep = {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuver?: string;
  endLocation: LatLng;
};

export type RoutePlan = {
  mode: TravelMode;
  distanceMeters: number;
  durationSeconds: number;
  /** Encoded polyline (Google format, precision 5). */
  polyline: string;
  steps: RouteStep[];
  summary?: string;
  warnings?: string[];
};

export type PlaceSuggestion = {
  placeId: string;
  primary: string;
  secondary: string;
};

export type PlaceDetails = {
  placeId: string;
  name: string;
  address: string;
  location: LatLng;
};

export type RsvpStatus = 'invited' | 'going' | 'maybe' | 'declined';

/** One guest's response (or pending invite) for one event. Doc id = eventId_userId. */
export type Rsvp = {
  id: string;
  eventId: string;
  hostId: string;
  userId: string;
  userName: string;
  eventTitle: string;
  startsAt: string;
  status: RsvpStatus;
};

export type SavedVenue = {
  id: string;
  name: string;
  address: string;
  location: LatLng;
};

/** A short vertical video posted to showcase an event. */
export type Reel = {
  id: string;
  hostId: string;
  hostName: string;
  caption: string;
  videoUrl: string;
  thumbUrl: string;
  likeCount: number;
  eventId?: string;
  eventTitle?: string;
  createdAt: string;
};

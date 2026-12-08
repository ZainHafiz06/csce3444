import { PlaceDetails, TravelMode } from '../types';

export type FeatureName = 'LiveLines' | 'SafeRoute' | 'CrashLink' | 'Ghost' | 'Finder';
export type PlanFeatureName = 'CreateEvent' | 'MyEvents' | 'Guests' | 'Invites' | 'Venues';

/** The five Find features, in the fixed order used by FeatureMenu. */
export const FEATURE_ORDER: FeatureName[] = ['LiveLines', 'SafeRoute', 'CrashLink', 'Ghost', 'Finder'];

/** Approved header wording per Find feature screen. */
export const FEATURE_HEADERS: Record<FeatureName, string> = {
  LiveLines: 'check the line.',
  SafeRoute: 'get there safe.',
  CrashLink: 'find a place to crash.',
  Ghost: 'see what’s happening.',
  Finder: 'find what’s missing.',
};

export type RootStackParamList = {
  Loader: undefined;
  Welcome: undefined;
  SignIn: undefined;
  CreateAccount: undefined;
  VerifyEmail: undefined;
  HomeFind: undefined;
  HomePlan: undefined;
  LiveLines: undefined;
  SafeRoute: undefined;
  CrashLink: undefined;
  Ghost: undefined;
  Finder: undefined;
  RouteNavigation: { destination: PlaceDetails; mode?: TravelMode; autoShare?: boolean };
  EventDetail: { eventId: string };
  Messages: undefined;
  Settings: undefined;
  Profile: undefined;
  CreateEvent: { eventId?: string; venue?: PlaceDetails } | undefined;
  MyEvents: undefined;
  Guests: { eventId?: string } | undefined;
  Invites: { eventId?: string } | undefined;
  Venues: undefined;
  Reels: undefined;
  CreateReel: undefined;
};

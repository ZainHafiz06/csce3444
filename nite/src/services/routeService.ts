import { call } from '../lib/api';
import { LatLng, PlaceDetails, PlaceSuggestion, RoutePlan, TravelMode } from '../types';

/**
 * All Google Maps Platform calls go through Cloud Functions so the server key
 * never ships in the app, requests are authenticated and rate-limited, and we
 * can cache. See functions/src/routes.ts.
 */
export function getRoute(origin: LatLng, destination: LatLng, mode: TravelMode): Promise<RoutePlan> {
  return call<{ origin: LatLng; destination: LatLng; mode: TravelMode }, RoutePlan>('computeRoute', {
    origin,
    destination,
    mode,
  });
}

export function searchPlaces(query: string, near: LatLng, sessionToken: string): Promise<PlaceSuggestion[]> {
  return call<{ query: string; near: LatLng; sessionToken: string }, { suggestions: PlaceSuggestion[] }>(
    'placesAutocomplete',
    { query, near, sessionToken },
  ).then((r) => r.suggestions);
}

export function getPlace(placeId: string, sessionToken: string): Promise<PlaceDetails> {
  return call<{ placeId: string; sessionToken: string }, PlaceDetails>('placeDetails', { placeId, sessionToken });
}

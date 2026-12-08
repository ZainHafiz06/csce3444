import { onCall } from 'firebase-functions/v2/https';
import { GOOGLE_MAPS_SERVER_KEY, HttpsError, assertLatLng, rateLimit, requireVerified } from './lib';

type Mode = 'WALK' | 'DRIVE' | 'TRANSIT';
const MODES: Mode[] = ['WALK', 'DRIVE', 'TRANSIT'];

const toSeconds = (d?: string) => (d ? Math.round(parseFloat(d.replace('s', ''))) : 0);
const latLng = (p: { latitude: number; longitude: number }) => ({ location: { latLng: p } });

/** Google Routes API -> a compact turn-by-turn plan. */
export const computeRoute = onCall({ secrets: [GOOGLE_MAPS_SERVER_KEY], timeoutSeconds: 20, memory: '256MiB' }, async (req) => {
  const uid = requireVerified(req);
  await rateLimit(uid, 'route', 40, 60);

  const origin = assertLatLng(req.data?.origin, 'origin');
  const destination = assertLatLng(req.data?.destination, 'destination');
  const mode: Mode = MODES.includes(req.data?.mode) ? req.data.mode : 'WALK';

  const body: Record<string, unknown> = {
    origin: latLng(origin),
    destination: latLng(destination),
    travelMode: mode,
    languageCode: 'en-US',
    units: 'IMPERIAL',
  };
  if (mode === 'DRIVE') body.routingPreference = 'TRAFFIC_AWARE';

  const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_MAPS_SERVER_KEY.value(),
      'X-Goog-FieldMask': [
        'routes.duration',
        'routes.distanceMeters',
        'routes.description',
        'routes.warnings',
        'routes.polyline.encodedPolyline',
        'routes.legs.steps.distanceMeters',
        'routes.legs.steps.staticDuration',
        'routes.legs.steps.endLocation',
        'routes.legs.steps.navigationInstruction',
        'routes.legs.steps.transitDetails',
      ].join(','),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    if (res.status === 400 || res.status === 404) throw new HttpsError('not-found', 'No route found.');
    throw new HttpsError('internal', 'Directions provider error.');
  }
  const json: any = await res.json();
  const route = json.routes?.[0];
  if (!route) throw new HttpsError('not-found', 'No route found.');

  const steps = (route.legs ?? []).flatMap((leg: any) => leg.steps ?? []).map((s: any) => {
    const transit = s.transitDetails;
    const instruction =
      s.navigationInstruction?.instructions ??
      (transit
        ? `Take ${transit.transitLine?.nameShort ?? transit.transitLine?.name ?? 'transit'} toward ${transit.headsign ?? 'destination'}`
        : 'Continue');
    return {
      instruction,
      distanceMeters: s.distanceMeters ?? 0,
      durationSeconds: toSeconds(s.staticDuration),
      maneuver: s.navigationInstruction?.maneuver,
      endLocation: { latitude: s.endLocation?.latLng?.latitude ?? 0, longitude: s.endLocation?.latLng?.longitude ?? 0 },
    };
  });

  return {
    mode,
    distanceMeters: route.distanceMeters ?? 0,
    durationSeconds: toSeconds(route.duration),
    polyline: route.polyline?.encodedPolyline ?? '',
    steps,
    summary: route.description,
    warnings: route.warnings,
  };
});

export const placesAutocomplete = onCall({ secrets: [GOOGLE_MAPS_SERVER_KEY], timeoutSeconds: 15 }, async (req) => {
  const uid = requireVerified(req);
  await rateLimit(uid, 'places', 120, 60);

  const query = String(req.data?.query ?? '').trim().slice(0, 120);
  const near = assertLatLng(req.data?.near, 'near');
  const sessionToken = String(req.data?.sessionToken ?? '').slice(0, 64);
  if (query.length < 3) return { suggestions: [] };

  const res = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GOOGLE_MAPS_SERVER_KEY.value() },
    body: JSON.stringify({
      input: query,
      sessionToken,
      locationBias: { circle: { center: near, radius: 30000 } },
    }),
  });
  if (!res.ok) throw new HttpsError('internal', 'Place search failed.');
  const json: any = await res.json();
  const suggestions = (json.suggestions ?? [])
    .filter((s: any) => s.placePrediction)
    .slice(0, 5)
    .map((s: any) => ({
      placeId: s.placePrediction.placeId,
      primary: s.placePrediction.structuredFormat?.mainText?.text ?? s.placePrediction.text?.text ?? '',
      secondary: s.placePrediction.structuredFormat?.secondaryText?.text ?? '',
    }));
  return { suggestions };
});

export const placeDetails = onCall({ secrets: [GOOGLE_MAPS_SERVER_KEY], timeoutSeconds: 15 }, async (req) => {
  const uid = requireVerified(req);
  await rateLimit(uid, 'places', 120, 60);

  const placeId = String(req.data?.placeId ?? '');
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(placeId)) throw new HttpsError('invalid-argument', 'Bad place id.');
  const sessionToken = encodeURIComponent(String(req.data?.sessionToken ?? '').slice(0, 64));

  const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?sessionToken=${sessionToken}`, {
    headers: {
      'X-Goog-Api-Key': GOOGLE_MAPS_SERVER_KEY.value(),
      'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
    },
  });
  if (!res.ok) throw new HttpsError('not-found', 'Place not found.');
  const p: any = await res.json();
  return {
    placeId: p.id,
    name: p.displayName?.text ?? p.formattedAddress,
    address: p.formattedAddress ?? '',
    location: { latitude: p.location?.latitude, longitude: p.location?.longitude },
  };
});

import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { LatLng } from '../types';

export type LocationState = {
  permission: 'loading' | 'granted' | 'denied';
  coords: LatLng | null;
  heading: number | null;
  accuracy: number | null;
  refresh: () => Promise<LatLng | null>;
};

/**
 * Foreground location. `watch` streams updates (used during navigation);
 * otherwise a single fix is taken on mount.
 */
export function useLocation(watch = false): LocationState {
  const [permission, setPermission] = useState<LocationState['permission']>('loading');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const sub = useRef<Location.LocationSubscription | null>(null);

  const apply = (loc: Location.LocationObject) => {
    setCoords({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
    setHeading(loc.coords.heading != null && loc.coords.heading >= 0 ? loc.coords.heading : null);
    setAccuracy(loc.coords.accuracy);
  };

  const refresh = useCallback(async () => {
    try {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      apply(loc);
      return { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (status !== 'granted') return setPermission('denied');
      setPermission('granted');
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last && !cancelled) apply(last);
      if (watch) {
        sub.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 2000 },
          (loc) => !cancelled && apply(loc),
        );
      } else {
        await refresh();
      }
    })();
    return () => {
      cancelled = true;
      sub.current?.remove();
      sub.current = null;
    };
  }, [watch, refresh]);

  return { permission, coords, heading, accuracy, refresh };
}

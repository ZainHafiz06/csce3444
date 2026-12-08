import { collection, getDocs } from 'firebase/firestore';
import * as Location from 'expo-location';
import { Linking } from 'react-native';
import { db } from '../lib/firebase';
import { LatLng } from '../types';

export type PickupSpot = {
  id: string;
  name: string;
  subtitle: string;
  location: LatLng;
};

export type LocationPermissionState = 'granted' | 'denied' | 'undetermined';

export async function requestLocationPermission(): Promise<LocationPermissionState> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status as LocationPermissionState;
}

/** Curated safe pick-up zones (campus libraries, lit rideshare lots …) maintained by nite staff. */
export async function getPickupSpots(): Promise<PickupSpot[]> {
  const snap = await getDocs(collection(db, 'pickupSpots'));
  return snap.docs.map((d) => {
    const v = d.data();
    return {
      id: d.id,
      name: v.name ?? '',
      subtitle: v.subtitle ?? 'Safe Pick-Up Zone',
      location: { latitude: v.location?.latitude ?? 0, longitude: v.location?.longitude ?? 0 },
    };
  });
}

export function dial(phone: string) {
  return Linking.openURL(`tel:${phone}`);
}

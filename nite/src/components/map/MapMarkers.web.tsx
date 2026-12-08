import { LatLng } from '../../types';

/** Markers only exist on the native map; the web placeholder draws none. */
export function UserDot(_: { coordinate: LatLng; heading?: number | null }) {
  return null;
}

export function BrandPin(_: {
  coordinate: LatLng;
  kind?: 'start' | 'destination' | 'pickup' | 'event';
  label?: string;
  onPress?: () => void;
}) {
  return null;
}

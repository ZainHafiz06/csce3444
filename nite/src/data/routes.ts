import { TravelMode } from '../types';

/** Card view-model for a computed route. */
export type RouteCardData = {
  id: string;
  badge: string;
  destination: string;
  eta: string;
  distance: string;
  mode: TravelMode;
  arrives: string;
  /** Encoded polyline of the real route, drawn into the card. */
  polyline: string;
};

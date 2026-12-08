import { RoutePlan } from '../../types';

/** The route line is drawn by the native map only. */
export default function RouteOverlay(_: { route: RoutePlan; travelled?: number }) {
  return null;
}

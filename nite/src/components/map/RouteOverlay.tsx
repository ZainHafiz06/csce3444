import React, { useMemo } from 'react';
import { Polyline } from 'react-native-maps';
import { COLORS } from '../../theme';
import { decodePolyline } from '../../lib/geo';
import { RoutePlan } from '../../types';

/**
 * The nite route treatment: a wide, soft purple glow under a bright core line,
 * with a thin white dashed centre for walking routes.
 */
export default function RouteOverlay({ route, travelled }: { route: RoutePlan; travelled?: number }) {
  const coords = useMemo(() => decodePolyline(route.polyline), [route.polyline]);
  const walking = route.mode === 'WALK';
  const done = travelled && travelled > 0 ? coords.slice(0, Math.min(coords.length, travelled + 1)) : [];
  const ahead = travelled ? coords.slice(Math.max(0, travelled)) : coords;

  return (
    <>
      <Polyline coordinates={coords} strokeColor="rgba(127,63,191,0.22)" strokeWidth={16} lineCap="round" lineJoin="round" zIndex={1} />
      {done.length > 1 ? (
        <Polyline coordinates={done} strokeColor="rgba(196,108,255,0.28)" strokeWidth={5} lineCap="round" lineJoin="round" zIndex={2} />
      ) : null}
      <Polyline
        coordinates={ahead}
        strokeColor={COLORS.findBright}
        strokeWidth={5}
        lineCap="round"
        lineJoin="round"
        lineDashPattern={walking ? [1, 9] : undefined}
        zIndex={3}
      />
    </>
  );
}

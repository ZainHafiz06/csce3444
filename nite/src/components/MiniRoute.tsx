import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { COLORS } from '../theme';
import { decodePolyline } from '../lib/geo';

/**
 * The actual route geometry, scaled into the card — a branded preview that
 * costs nothing (no extra map instance, no tile requests).
 */
export default function MiniRoute({ polyline, walking }: { polyline: string; walking: boolean }) {
  const { points, start, end } = useMemo(() => {
    const coords = decodePolyline(polyline);
    if (coords.length < 2) return { points: '', start: null, end: null };
    const lats = coords.map((c) => c.latitude);
    const lngs = coords.map((c) => c.longitude);
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    // Correct longitude for latitude so the shape isn't stretched.
    const k = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
    const w = Math.max(1e-6, (maxLng - minLng) * k);
    const h = Math.max(1e-6, maxLat - minLat);
    const scale = Math.min(84 / w, 44 / h);
    const ox = (100 - w * scale) / 2;
    const oy = (56 - h * scale) / 2;
    const pts = coords.map((c) => ({
      x: ox + (c.longitude - minLng) * k * scale,
      y: oy + (maxLat - c.latitude) * scale,
    }));
    return {
      points: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
      start: pts[0],
      end: pts[pts.length - 1],
    };
  }, [polyline]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid meet">
        {points ? (
          <>
            <Polyline points={points} fill="none" stroke="rgba(127,63,191,0.28)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
            <Polyline
              points={points}
              fill="none"
              stroke={COLORS.findBright}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={walking ? '0.1 3' : undefined}
            />
            {start ? <Circle cx={start.x} cy={start.y} r={2.4} fill="#1A0F22" stroke={COLORS.findBright} strokeWidth={1.2} /> : null}
            {end ? <Circle cx={end.x} cy={end.y} r={2.8} fill={COLORS.find} stroke={COLORS.findBright} strokeWidth={1.2} /> : null}
          </>
        ) : null}
      </Svg>
    </View>
  );
}

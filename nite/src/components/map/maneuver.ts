import { Feather } from '@expo/vector-icons';
import React from 'react';

export type FeatherName = React.ComponentProps<typeof Feather>['name'];

/** Google Routes API maneuver enum -> a Feather glyph. */
export function maneuverIcon(maneuver?: string): FeatherName {
  switch (maneuver) {
    case 'TURN_LEFT':
    case 'TURN_SHARP_LEFT':
    case 'TURN_SLIGHT_LEFT':
    case 'RAMP_LEFT':
    case 'FORK_LEFT':
    case 'KEEP_LEFT':
    case 'MERGE_LEFT':
      return 'corner-up-left';
    case 'TURN_RIGHT':
    case 'TURN_SHARP_RIGHT':
    case 'TURN_SLIGHT_RIGHT':
    case 'RAMP_RIGHT':
    case 'FORK_RIGHT':
    case 'KEEP_RIGHT':
    case 'MERGE_RIGHT':
      return 'corner-up-right';
    case 'UTURN_LEFT':
    case 'UTURN_RIGHT':
      return 'rotate-ccw';
    case 'ROUNDABOUT_LEFT':
    case 'ROUNDABOUT_RIGHT':
      return 'refresh-cw';
    case 'FERRY':
      return 'anchor';
    default:
      return 'arrow-up';
  }
}

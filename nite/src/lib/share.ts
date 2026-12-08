import { Share } from 'react-native';
import { formatClock, formatDay } from './time';
import { NiteEvent } from '../types';

/** Opens the system share sheet with a plain-text invite (works for people not on nite yet). */
export async function shareEvent(e: Pick<NiteEvent, 'title' | 'startsAt' | 'venue' | 'address'>) {
  const where = [e.venue, e.address].filter(Boolean).join(', ');
  await Share.share({
    message: `${e.title}\n${formatDay(e.startsAt)} at ${formatClock(e.startsAt)}\n${where}\n\nGet nite to RSVP and check the line.`,
  });
}

import { useEffect, useState } from 'react';
import { watchEvents } from '../services/eventService';
import { NiteEvent } from '../types';

export function useEvents() {
  const [events, setEvents] = useState<NiteEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      watchEvents(
        (list) => {
          setEvents(list);
          setError(null);
        },
        () => setError('Could not load events. Pull to retry.'),
      ),
    [],
  );

  return { events, error };
}

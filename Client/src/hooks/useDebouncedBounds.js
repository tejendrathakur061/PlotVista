import { useEffect, useState } from 'react';

/**
 * Returns `value` only after it has stopped changing for `delay` ms.
 *
 * Used for the map viewport: dragging fires many `moveend` events in a burst,
 * but the search must run once, after the movement settles.
 */
export default function useDebouncedBounds(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    // Clearing is immediate; a real value waits for the movement to settle.
    const wait = value === null ? 0 : delay;
    const timer = setTimeout(() => setDebounced(value), wait);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

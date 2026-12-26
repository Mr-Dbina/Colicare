import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// The app can stay open overnight, so the date is read again each time it comes back to the front.
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => listener.remove();
  }, []);
  return now;
}

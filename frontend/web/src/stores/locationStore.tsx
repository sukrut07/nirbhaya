import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './authStore';

interface LocationState {
  position: GeolocationPosition | null;
  status: 'off' | 'requesting' | 'active' | 'denied' | 'unavailable';
  start: () => void;
  stop: () => void;
}

const LocationContext = createContext<LocationState | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const previousUid = useRef(uid);
  const [position, setPosition] = useState<GeolocationPosition | null>(null);
  const [status, setStatus] = useState<LocationState['status']>('off');
  const watcher = useRef<number | null>(null);
  const generation = useRef(0);

  function clear() {
    ++generation.current;
    if (watcher.current !== null) {
      navigator.geolocation.clearWatch(watcher.current);
      watcher.current = null;
    }
  }

  useEffect(() => clear, []);
  useEffect(() => {
    if (previousUid.current && previousUid.current !== uid) {
      clear();
      setPosition(null);
      setStatus('off');
    }
    previousUid.current = uid;
  }, [uid]);

  function start() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setStatus('unavailable');
      return;
    }
    clear();
    setStatus('requesting');
    const request = generation.current;
    watcher.current = navigator.geolocation.watchPosition(
      (result) => {
        if (request !== generation.current) return;
        setPosition(result);
        setStatus('active');
      },
      (error) => {
        if (request !== generation.current) return;
        clear();
        setPosition(null);
        setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { timeout: 10_000, maximumAge: 30_000 },
    );
  }

  function stop() {
    clear();
    setPosition(null);
    setStatus('off');
  }

  return <LocationContext.Provider value={{ position, status, start, stop }}>{children}</LocationContext.Provider>;
}

export function useDeviceLocation() {
  const state = useContext(LocationContext);
  if (!state) throw new Error('LocationProvider is required.');
  return state;
}

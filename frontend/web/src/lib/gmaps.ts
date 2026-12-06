export type GoogleMapsInitStatus = 'unconfigured' | 'initializing' | 'ready' | 'error';

declare global {
  interface Window {
    google?: {
      maps?: any;
    };
    gm_authFailure?: () => void;
    __nirbhayaGmapsInit?: () => void;
  }
}

let loadedPromise: Promise<any> | null = null;
let loadedKey: string | null = null;

export function getConfiguredBrowserGoogleMapsKey(): string | null {
  const envKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  if (envKey && !/placeholder|^test-/i.test(envKey.trim())) {
    return envKey.trim();
  }
  if (typeof window !== 'undefined') {
    const sessionKey = window.sessionStorage.getItem('nirbhaya_gmaps_browser_key');
    if (sessionKey && sessionKey.trim().length > 12) {
      return sessionKey.trim();
    }
  }
  return null;
}

export function setSessionGoogleMapsKey(key: string | null) {
  if (typeof window === 'undefined') return;
  if (key && key.trim()) {
    window.sessionStorage.setItem('nirbhaya_gmaps_browser_key', key.trim());
  } else {
    window.sessionStorage.removeItem('nirbhaya_gmaps_browser_key');
  }
  loadedPromise = null;
  loadedKey = null;
}

/**
 * Singleton Google Maps JS API initializer supporting async loading & auth failure detection.
 */
export function initGoogleMaps(apiKey: string): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps requires a browser environment.'));
  }

  const trimmed = apiKey.trim();
  if (!trimmed || /placeholder|^test-/i.test(trimmed)) {
    return Promise.reject(new Error('A valid browser-restricted Google Maps API key is required.'));
  }

  if (window.google?.maps && loadedKey === trimmed) {
    return Promise.resolve(window.google.maps);
  }

  if (loadedPromise && loadedKey === trimmed) {
    return loadedPromise;
  }

  loadedKey = trimmed;
  loadedPromise = new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      loadedPromise = null;
      reject(new Error('Google Maps initialization timed out.'));
    }, 10_000);

    window.gm_authFailure = () => {
      window.clearTimeout(timeout);
      loadedPromise = null;
      reject(new Error('Google Maps authentication failed (check API key, billing, or HTTP referrer restrictions).'));
    };

    window.__nirbhayaGmapsInit = () => {
      window.clearTimeout(timeout);
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        loadedPromise = null;
        reject(new Error('Google Maps SDK loaded without google.maps namespace.'));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>('script[data-nirbhaya-gmaps="true"]');
    if (existing) existing.remove();

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      trimmed
    )}&libraries=places,marker,geometry&v=weekly&callback=__nirbhayaGmapsInit`;
    script.async = true;
    script.defer = true;
    script.dataset.nirbhayaGmaps = 'true';
    script.onerror = () => {
      window.clearTimeout(timeout);
      loadedPromise = null;
      reject(new Error('Unable to load maps.googleapis.com script.'));
    };
    document.head.appendChild(script);
  });

  return loadedPromise;
}

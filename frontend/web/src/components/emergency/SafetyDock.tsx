import { useEffect, useState } from 'react';
import { Activity, MapPin } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { RainbowMotionButton } from '@/components/motion/RainbowBackdrop';
import { UI_COPY, WORKSPACE_COPY } from '@/lib/i18n';
import { useAuth } from '@/stores/authStore';
import { useDeviceLocation } from '@/stores/locationStore';
import { EmergencyControls } from './EmergencyControls';
import './safety.css';

export function SafetyDock() {
  const { pathname } = useLocation();
  const { locale } = useAuth();
  const { status } = useDeviceLocation();
  const [online, setOnline] = useState(navigator.onLine);
  const copy = WORKSPACE_COPY[locale];
  const sandbox = pathname.replace(/\/+$/, '') === '/demo';
  const dashboard = pathname.startsWith('/dashboard');

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <aside className={`safety-dock site-glass-bar ${dashboard ? 'safety-dock-workspace' : ''}`} aria-label={UI_COPY[locale].redSos + ' · ' + UI_COPY[locale].yellowPing}>
      {sandbox
        ? <a href="#sandbox-journey" className="safety-pulse"><Activity size={15} aria-hidden="true" /> Simulated safety controls</a>
        : <EmergencyControls compact phoneOnly />}
      <details className="safety-dock-status">
        <summary className="safety-pulse">
          <Activity size={15} aria-hidden="true" />
          {copy.pulse} <span className={online ? 'safety-online' : 'safety-offline'}>{online ? copy.online : copy.offline}</span>
        </summary>
        <div className="mt-2 flex flex-wrap items-center gap-3 px-1 text-xs">
          <span>{status === 'active' ? copy.locationOn : copy.locationOff}</span>
          {sandbox || pathname === '/' ? (
            <a href={sandbox ? '#sandbox-nearby' : '#nearby'} className="inline-flex items-center gap-1 underline"><MapPin size={14} aria-hidden="true" /> {copy.nearby}</a>
          ) : (
            <Link to="/dashboard/explore" className="inline-flex items-center gap-1 underline"><MapPin size={14} aria-hidden="true" /> {copy.nearby}</Link>
          )}
          {pathname !== '/' && <RainbowMotionButton />}
        </div>
      </details>
    </aside>
  );
}

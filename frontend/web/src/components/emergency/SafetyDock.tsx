import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { QuickTour } from './QuickTour';
import { Activity, Bot, House, MapPin, NotebookPen, ShieldPlus, Users, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { RainbowMotionButton } from '@/components/motion/RainbowBackdrop';
import { WORKSPACE_COPY } from '@/lib/i18n';
import { useAuth } from '@/stores/authStore';
import { useDeviceLocation } from '@/stores/locationStore';
import { EmergencyControls } from './EmergencyControls';
import './safety.css';

const dockLabels = {
  en: { home: 'Home', community: 'Community', sentinel: 'Sentinel', navigation: 'Quick navigation', safety: 'Safety', guide: 'Guide', safetyTitle: 'Safety tools', guideTitle: 'Quick tour' },
  hi: { home: 'होम', community: 'समुदाय', sentinel: 'सेंटिनेल', navigation: 'त्वरित नेविगेशन', safety: 'सुरक्षा', guide: 'गाइड', safetyTitle: 'सुरक्षा साधन', guideTitle: 'त्वरित परिचय' },
  mr: { home: 'मुख्यपृष्ठ', community: 'समुदाय', sentinel: 'सेंटिनेल', navigation: 'झटपट नेव्हिगेशन', safety: 'सुरक्षा', guide: 'मार्गदर्शक', safetyTitle: 'सुरक्षा साधने', guideTitle: 'झटपट ओळख' },
};

const shortcuts = [
  { to: '/', label: 'home', icon: House },
  { to: '/community', label: 'community', icon: Users },
  { to: '/demo', label: 'sentinel', icon: NotebookPen },
] as const;

export function SafetyDock() {
  const { pathname } = useLocation();
  const { locale } = useAuth();
  const { status } = useDeviceLocation();
  const [online, setOnline] = useState(navigator.onLine);
  const [panel, setPanel] = useState<'safety' | 'guide' | null>(null);
  const labels = dockLabels[locale];
  const copy = WORKSPACE_COPY[locale];
  const sandbox = pathname.replace(/\/+$/, '') === '/demo';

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
    <nav className="safety-dock" aria-label={labels.navigation}>
      {shortcuts.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end className="dock-shortcut"
          onClick={() => { if (pathname === to) window.scrollTo({ top: 0, behavior: 'instant' }); }}>
          <Icon size={20} aria-hidden="true" />{labels[label]}
        </NavLink>
      ))}
      {(['safety', 'guide'] as const).map(kind => {
        const Icon = kind === 'safety' ? ShieldPlus : Bot;
        return <Dialog.Root key={kind} open={panel === kind} onOpenChange={open => setPanel(open ? kind : null)}>
          <Dialog.Trigger asChild>
            <button type="button" className="dock-launcher"><Icon size={20} aria-hidden="true"/>{labels[kind]}</button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="dock-overlay"/>
            <Dialog.Content className="dock-popup" aria-describedby={undefined}>
              <div className="dock-title">
                <Dialog.Title>{kind === 'safety' ? labels.safetyTitle : labels.guideTitle}</Dialog.Title>
                <Dialog.Close asChild><button type="button" aria-label={copy.close}><X size={18}/></button></Dialog.Close>
              </div>
              {kind === 'guide' ? <QuickTour onClose={() => setPanel(null)}/> : <>
                {sandbox
                  ? <a onClick={() => setPanel(null)} href="#sandbox-journey" className="safety-pulse"><Activity size={15} aria-hidden="true" /> Simulated safety controls</a>
                  : <EmergencyControls compact phoneOnly />}
                <details className="safety-dock-status">
                  <summary className="safety-pulse">
                    <Activity size={15} aria-hidden="true" />
                    {copy.pulse} <span className={online ? 'safety-online' : 'safety-offline'}>{online ? copy.online : copy.offline}</span>
                  </summary>
                  <div className="mt-2 flex flex-wrap items-center gap-3 px-1 text-xs">
                    <span>{status === 'active' ? copy.locationOn : copy.locationOff}</span>
                    {sandbox || pathname === '/' ? (
                      <a onClick={() => setPanel(null)} href={sandbox ? '#sandbox-nearby' : '#nearby'} className="inline-flex items-center gap-1 underline"><MapPin size={14} aria-hidden="true" /> {copy.nearby}</a>
                    ) : (
                      <Link onClick={() => setPanel(null)} to="/dashboard/explore" className="inline-flex items-center gap-1 underline"><MapPin size={14} aria-hidden="true" /> {copy.nearby}</Link>
                    )}
                    {pathname !== '/' && <RainbowMotionButton />}
                  </div>
                </details>
              </>}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>;
      })}
    </nav>
  );
}

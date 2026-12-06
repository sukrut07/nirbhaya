import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play } from 'lucide-react';
import { useAuth } from '@/stores/authStore';
import { WORKSPACE_COPY } from '@/lib/i18n';
import './rainbow.css';

const orders = [
  ['purple', 'blue', 'green'],
  ['purple', 'green', 'blue'],
  ['green', 'purple', 'blue'],
  ['green', 'blue', 'purple'],
  ['blue', 'green', 'purple'],
  ['blue', 'purple', 'green'],
];

const bands = Array.from({ length: 25 }, (_, index) => {
  const [first, middle, last] = orders[index % orders.length];
  return {
    '--band-position': `${index * 100 / 24}%`,
    animationDuration: `${45 - (index + 1) * 0.9}s`,
    animationDelay: `${-(index + 1) * 1.8}s`,
    backgroundImage: `linear-gradient(90deg, transparent, var(--aurora-${first}) 27%, var(--aurora-${middle}) 50%, var(--aurora-${last}) 73%, transparent)`,
  } as CSSProperties;
});

const RainbowContext = createContext({ paused: false, toggle: () => {} });

export function RainbowBackdrop({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  return (
    <RainbowContext.Provider value={{ paused, toggle: () => setPaused((value) => !value) }}>
      <div className="site-atmosphere">
        <div className="landing-aurora" data-paused={paused} aria-hidden="true">
          {bands.map((style, index) => <span key={index} className="landing-aurora-band" style={style} />)}
        </div>
        <div className="site-atmosphere-content">{children}</div>
      </div>
    </RainbowContext.Provider>
  );
}

export function RainbowMotionButton() {
  const { locale } = useAuth();
  const { paused, toggle } = useContext(RainbowContext);
  const label = paused ? WORKSPACE_COPY[locale].playMotion : WORKSPACE_COPY[locale].pauseMotion;
  const Icon = paused ? Play : Pause;
  return (
    <button type="button" className="landing-aurora-control" aria-label={label} title={label} onClick={toggle}>
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}

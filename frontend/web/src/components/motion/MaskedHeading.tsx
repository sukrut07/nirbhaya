import type { ReactNode } from 'react';

export function MaskedHeading({ children }: { children: ReactNode }) {
  return <span className="landing-headline-accent masked-heading">{children}</span>;
}

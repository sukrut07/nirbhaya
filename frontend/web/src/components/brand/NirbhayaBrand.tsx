import React from 'react';
import { cn } from '@/lib/utils';

/**
 * Exact three-petal Nirbhaya lotus emblem matching public/assets/nirbhaya.svg with pink-to-violet radiance.
 */
export function NirbhayaEmblem({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id="nbPetalGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F655B5" />
          <stop offset="100%" stopColor="#6A2CF5" />
        </linearGradient>
      </defs>
      <g fill="url(#nbPetalGrad)">
        <path d="M24 5c-5 6-8 11-8 17 0 5 3 10 8 15 5-5 8-10 8-15 0-6-3-11-8-17Z" />
        <path d="M3 18c1 12 7 19 18 21-1-11-7-18-18-21Zm42 0c-1 12-7 19-18 21 1-11 7-18 18-21Z" />
      </g>
    </svg>
  );
}

export function NirbhayaWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-display font-bold tracking-tight', className)}>
      <NirbhayaEmblem size={28} />
      <span className="text-xl text-[var(--text)]">nirbhaya.</span>
    </span>
  );
}

/**
 * Refined 2D architectural fallback illustration for environments without WebGL.
 */
export function HeroVectorFallback({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 540 420"
      role="img"
      aria-label="Nirbhaya Pune Metro corridor and concentric trusted circle network"
      className={cn('w-full h-auto', className)}
    >
      <defs>
        <linearGradient id="nbCorridorBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F7F3FF" />
          <stop offset="50%" stopColor="#EDE4FF" />
          <stop offset="100%" stopColor="#FCE7F4" />
        </linearGradient>
        <linearGradient id="nbGlowRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F655B5" />
          <stop offset="100%" stopColor="#6A2CF5" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="524" height="404" rx="30" fill="url(#nbCorridorBg)" stroke="#1A0C42" strokeOpacity="0.14" strokeWidth="1.5" />
      <circle cx="270" cy="210" r="144" fill="none" stroke="url(#nbGlowRing)" strokeWidth="2" strokeDasharray="8 6" opacity="0.55" />
      <circle cx="270" cy="210" r="100" fill="none" stroke="#6A2CF5" strokeWidth="2.5" opacity="0.4" />
      <circle cx="270" cy="210" r="56" fill="#FFFFFF" stroke="#F655B5" strokeWidth="3" />
      <g transform="translate(246,186)">
        <path d="M24 5c-5 6-8 11-8 17 0 5 3 10 8 15 5-5 8-10 8-15 0-6-3-11-8-17Z" fill="#F655B5" />
        <path d="M3 18c1 12 7 19 18 21-1-11-7-18-18-21Zm42 0c-1 12-7 19-18 21 1-11 7-18 18-21Z" fill="#6A2CF5" />
      </g>
      <circle cx="144" cy="148" r="10" fill="#2F7D65" />
      <circle cx="394" cy="142" r="10" fill="#F655B5" />
      <circle cx="378" cy="306" r="10" fill="#6A2CF5" />
      <circle cx="152" cy="296" r="10" fill="#1A0C42" />
    </svg>
  );
}

/**
 * Trusted circle radial SVG diagram supporting both light & dark themes.
 */
export function TrustedCircleIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 260"
      role="img"
      aria-label="Diagram of consent-scoped trusted circle escalation: Friends first, then parent on Red SOS"
      className={cn('w-full h-auto', className)}
    >
      <rect
        x="6"
        y="6"
        width="408"
        height="248"
        rx="26"
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      <circle cx="210" cy="130" r="88" fill="none" stroke="var(--primary)" strokeDasharray="6 6" strokeWidth="1.8" opacity="0.55" />
      <circle cx="210" cy="130" r="46" fill="var(--surface-elevated)" stroke="var(--primary)" strokeWidth="2.2" />
      <text x="210" y="126" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text)">
        You
      </text>
      <text x="210" y="142" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
        Friends-First
      </text>

      <line x1="165" y1="115" x2="105" y2="75" stroke="var(--sage)" strokeWidth="2" />
      <rect x="28" y="44" width="114" height="44" rx="14" fill="var(--surface-soft)" stroke="var(--sage)" strokeWidth="1.6" />
      <text x="85" y="63" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text)">
        Hostel Friends
      </text>
      <text x="85" y="79" textAnchor="middle" fontSize="9.5" fill="var(--sage)">
        Yellow Ping · Active
      </text>

      <line x1="255" y1="115" x2="315" y2="75" stroke="var(--secondary)" strokeWidth="2" />
      <rect x="276" y="44" width="116" height="44" rx="14" fill="var(--surface-soft)" stroke="var(--secondary)" strokeWidth="1.6" />
      <text x="334" y="63" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text)">
        Commute Pod
      </text>
      <text x="334" y="79" textAnchor="middle" fontSize="9.5" fill="var(--secondary)">
        Peer Vouched
      </text>

      <line x1="210" y1="176" x2="210" y2="196" stroke="var(--emergency)" strokeWidth="2" strokeDasharray="4 3" />
      <rect x="110" y="196" width="200" height="42" rx="14" fill="var(--surface-soft)" stroke="var(--emergency)" strokeWidth="1.6" />
      <text x="210" y="214" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text)">
        Primary Family Contact
      </text>
      <text x="210" y="229" textAnchor="middle" fontSize="9.5" fill="var(--emergency)">
        Red SOS Only (Opt-In)
      </text>
    </svg>
  );
}

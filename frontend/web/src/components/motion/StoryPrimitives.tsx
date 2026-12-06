import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * React Bits-inspired animated display reveal that respects prefers-reduced-motion.
 */
export function SplitHeadline({
  text,
  className,
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const words = text.split(' ');
  return (
    <span className={cn('inline', className)}>
      {words.map((word, index) => (
        <React.Fragment key={`${word}-${index}`}>
          <motion.span
            initial={reduced ? false : { opacity: 0.8, y: 8 }}
            animate={reduced ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: delay + index * 0.055, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block"
          >
            {word}
          </motion.span>
          {index < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </span>
  );
}

export function BlurReveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Watermelon UI-inspired expandable editorial placard card for dashboard & landing storytelling.
 */
export function PlacardCard({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  children,
  className,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div
      className={cn(
        'rounded-3xl border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--border-strong)]',
        className
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 p-5 text-left cursor-pointer"
      >
        <div className="flex items-start gap-3.5 min-w-0">
          {icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--primary)]">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-[var(--text)]">{title}</h3>
              {badge && (
                <span className="rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
                  {badge}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-[var(--text-muted)] line-clamp-2">{subtitle}</p>
          </div>
        </div>
        <ChevronDown
          className={cn('h-5 w-5 shrink-0 text-[var(--text-muted)] transition-transform duration-200', open && 'rotate-180')}
        />
      </button>
      {open && <div className="border-t border-[var(--border)] px-5 pb-5 pt-4 text-sm text-[var(--text-secondary)]">{children}</div>}
    </div>
  );
}

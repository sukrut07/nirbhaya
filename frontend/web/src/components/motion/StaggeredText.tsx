import React, { useMemo, useRef } from 'react';
import { motion, useInView, useReducedMotion, type Easing, type TargetAndTransition } from 'motion/react';
import { cn } from '@/lib/utils';

export interface StaggeredTextProps {
  text?: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'div';
  segmentBy?: 'chars' | 'words' | 'lines';
  separator?: string;
  delay?: number;
  duration?: number;
  easing?: Easing | Easing[];
  threshold?: number;
  rootMargin?: string;
  direction?: 'top' | 'bottom' | 'left' | 'right';
  blur?: boolean;
  staggerDirection?: 'forward' | 'reverse' | 'center';
  respectReducedMotion?: boolean;
  exitOnScrollOut?: boolean;
  trigger?: 'view' | 'mount';
  from?: TargetAndTransition;
  to?: TargetAndTransition;
  onAnimationComplete?: () => void;
}

function splitGraphemes(input: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(input), (item) => item.segment);
  }
  return Array.from(input);
}

export function StaggeredText({
  text = '',
  className = '',
  as: Tag = 'p',
  segmentBy = 'words',
  separator,
  delay = 45,
  duration = 0.55,
  easing = [0.22, 1, 0.36, 1],
  threshold = 0.1,
  rootMargin = '0px',
  direction = 'bottom',
  blur = true,
  staggerDirection = 'forward',
  respectReducedMotion = true,
  exitOnScrollOut = false,
  trigger = 'view',
  from,
  to,
  onAnimationComplete,
}: StaggeredTextProps) {
  const prefersReduced = useReducedMotion();
  const skipMotion = respectReducedMotion && prefersReduced;
  const containerRef = useRef<HTMLElement | null>(null);
  const inView = useInView(containerRef, {
    once: !exitOnScrollOut,
    amount: threshold,
    margin: rootMargin as never,
  });

  const segments = useMemo(() => {
    if (segmentBy === 'lines') {
      return text.split(separator ?? '\n');
    }
    if (segmentBy === 'chars') {
      return splitGraphemes(text);
    }
    return text.split(separator ?? ' ');
  }, [text, segmentBy, separator]);

  const initialOffset = useMemo(() => {
    const distance = 12;
    switch (direction) {
      case 'top':
        return { x: 0, y: -distance };
      case 'left':
        return { x: -distance, y: 0 };
      case 'right':
        return { x: distance, y: 0 };
      case 'bottom':
      default:
        return { x: 0, y: distance };
    }
  }, [direction]);

  const defaultFrom: TargetAndTransition = from ?? {
    opacity: 0,
    x: initialOffset.x,
    y: initialOffset.y,
    ...(blur ? { filter: 'blur(5px)' } : {}),
  };

  const defaultTo: TargetAndTransition = to ?? {
    opacity: 1,
    x: 0,
    y: 0,
    ...(blur ? { filter: 'blur(0px)' } : {}),
  };

  const shouldAnimate = trigger === 'mount' || inView;

  const delayIndex = (idx: number) => {
    const count = segments.length;
    if (count <= 1) return 0;
    if (staggerDirection === 'reverse') return count - 1 - idx;
    if (staggerDirection === 'center') {
      const mid = (count - 1) / 2;
      return Math.abs(idx - mid);
    }
    return idx;
  };

  return React.createElement(
    Tag,
    {
      ref: containerRef,
      className: cn(className),
    },
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline">
        {segments.map((segment, index) => {
          const isLast = index === segments.length - 1;
          if (skipMotion) {
            return (
              <React.Fragment key={`${index}-${segment}`}>
                <span className={segmentBy === 'lines' ? 'block' : 'inline-block'}>{segment}</span>
                {segmentBy === 'words' && !isLast ? ' ' : ''}
              </React.Fragment>
            );
          }

          return (
            <React.Fragment key={`${index}-${segment}`}>
              <motion.span
                initial={defaultFrom}
                animate={shouldAnimate ? defaultTo : defaultFrom}
                transition={{
                  duration,
                  delay: (delayIndex(index) * delay) / 1000,
                  ease: easing,
                }}
                onAnimationComplete={isLast ? onAnimationComplete : undefined}
                className={cn(
                  segmentBy === 'lines' ? 'block' : 'inline-block',
                  'will-change-[transform,opacity,filter]'
                )}
              >
                {segment === ' ' ? '\u00A0' : segment}
              </motion.span>
              {segmentBy === 'words' && !isLast ? ' ' : ''}
            </React.Fragment>
          );
        })}
      </span>
    </>
  );
}

export default StaggeredText;

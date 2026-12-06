import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { cn } from '@/lib/utils';

export interface MaskedHeadingProps {
  children?: ReactNode;
  text?: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'span' | 'div' | 'p';
  mediaType?: 'image' | 'video';
  src?: string;
  poster?: string;
  fillScale?: number;
  parallax?: number;
  reveal?: 'scale' | 'fade' | 'slide';
  trigger?: 'view' | 'mount';
  spotlight?: boolean;
  spotlightRadius?: number;
  outline?: boolean;
  duration?: number;
  stagger?: number;
  drift?: number;
  hoverZoom?: number;
  align?: 'left' | 'center' | 'right';
  brightness?: number;
  saturation?: number;
  grayscale?: boolean;
  outlineWidth?: number;
  weight?: number;
  tracking?: number;
  lineHeight?: number;
  textScale?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function MaskedHeading({
  children,
  text,
  as: Tag = 'span',
  mediaType = 'image',
  src = '/pune-overlook.webp',
  poster = '/pune-overlook.webp',
  fillScale = 1.15,
  parallax = 20,
  reveal = 'scale',
  trigger = 'view',
  spotlight = false,
  spotlightRadius = 180,
  outline = false,
  duration = 1.0,
  stagger = 0.08,
  drift = 14,
  hoverZoom = 0,
  align = 'center',
  brightness = 0.48,
  saturation = 1.1,
  grayscale = false,
  outlineWidth = 1,
  weight,
  tracking,
  lineHeight,
  textScale,
  className,
  style,
}: MaskedHeadingProps) {
  const reducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLElement | null>(null);
  const inView = useInView(containerRef, { once: true, amount: 0.15 });
  const [hovered, setHovered] = useState(false);
  const [pointer, setPointer] = useState({ x: 50, y: 50 });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const scrollShift = useTransform(scrollYProgress, [0, 1], [-parallax * 0.4, parallax * 0.4]);

  const label = text ?? '';
  const words = useMemo(() => label.split(' ').filter(Boolean), [label]);
  const shouldAnimate = trigger === 'mount' || inView;

  useEffect(() => {
    if (reducedMotion || parallax === 0) return;
    return scrollShift.on('change', (val) => {
      containerRef.current?.style.setProperty('--mh-y', `${Math.round(val)}px`);
    });
  }, [reducedMotion, parallax, scrollShift]);

  // Legacy children wrapper support
  if (!text && children) {
    return (
      <span className={cn('landing-headline-accent masked-heading', className)} style={style}>
        {children}
      </span>
    );
  }

  const isVideoFile = mediaType === 'video' && Boolean(src && /\.(mp4|webm|ogg)(\?|$)/i.test(src));
  const resolvedImage = isVideoFile ? poster : src || poster;
  const activeScale = hovered && hoverZoom > 0 ? fillScale + hoverZoom * 0.08 : fillScale;
  const filterParts = [
    `brightness(${brightness})`,
    `saturate(${saturation})`,
    ...(grayscale ? ['grayscale(100%)'] : []),
  ];

  const backdropStyle: React.CSSProperties = {
    backgroundImage: spotlight
      ? `radial-gradient(${spotlightRadius}px circle at ${pointer.x}% ${pointer.y}%, rgba(255,255,255,0.22), transparent 70%), linear-gradient(135deg, rgba(16, 30, 42, 0.62), rgba(26, 12, 66, 0.54)), url('${resolvedImage}')`
      : `linear-gradient(135deg, rgba(16, 30, 42, 0.62), rgba(26, 12, 66, 0.54)), url('${resolvedImage}')`,
    backgroundSize: `${Math.round(activeScale * 100)}% auto`,
    backgroundPosition: '50% calc(52% + var(--mh-y, 0px))',
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent',
    WebkitTextStroke: outline ? `${outlineWidth}px currentColor` : undefined,
    filter: filterParts.join(' '),
    transition: reducedMotion ? 'none' : 'background-size 380ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  const wrapperStyle: React.CSSProperties = {
    textAlign: align,
    ...(weight !== undefined ? { fontWeight: weight } : {}),
    ...(tracking !== undefined ? { letterSpacing: `${tracking}em` } : {}),
    ...(lineHeight !== undefined ? { lineHeight } : {}),
    ...(textScale !== undefined ? { fontSize: `clamp(2.4rem, ${(textScale * 100).toFixed(2)}vw, 6.5rem)` } : {}),
    ...style,
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!spotlight || reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    setPointer({
      x: Math.round(((event.clientX - rect.left) / rect.width) * 100),
      y: Math.round(((event.clientY - rect.top) / rect.height) * 100),
    });
  };

  return React.createElement(
    Tag,
    {
      ref: containerRef,
      className: cn('landing-headline-accent masked-heading relative inline-block', className),
      style: wrapperStyle,
      onPointerEnter: () => setHovered(true),
      onPointerLeave: () => setHovered(false),
      onPointerMove: handlePointerMove,
    },
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="inline">
        {words.map((word, index) => {
          const isLast = index === words.length - 1;
          if (reducedMotion) {
            return (
              <React.Fragment key={`${word}-${index}`}>
                <span className="inline-block" style={{ color: 'inherit' }}>{word}</span>
                {!isLast ? ' ' : ''}
              </React.Fragment>
            );
          }

          const initialState =
            reveal === 'scale'
              ? { opacity: 0, scale: 1.08, y: drift }
              : reveal === 'slide'
                ? { opacity: 0, y: drift }
                : { opacity: 0 };

          const targetState = { opacity: 1, scale: 1, y: 0 };

          return (
            <React.Fragment key={`${word}-${index}`}>
              <motion.span
                initial={initialState}
                animate={shouldAnimate ? targetState : initialState}
                transition={{
                  duration,
                  delay: index * stagger,
                  ease: [0.22, 1, 0.36, 1],
                }}
                style={backdropStyle}
                className="inline-block will-change-[transform,opacity] px-[0.03em]"
              >
                {word}
              </motion.span>
              {!isLast ? ' ' : ''}
            </React.Fragment>
          );
        })}
      </span>
    </>
  );
}

export default MaskedHeading;

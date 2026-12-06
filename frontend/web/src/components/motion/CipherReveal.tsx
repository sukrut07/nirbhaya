import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { splitGraphemes } from './textSegments';

export interface CipherRevealHandle {
  replay: () => void;
}

export interface CipherRevealProps {
  text?: string;
  as?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  fontSize?: number | string;
  fontWeight?: number | string;
  letterSpacing?: string;
  lineHeight?: number | string;
  textAlign?: 'left' | 'right' | 'center' | 'justify';
  color?: string;
  scrambleColor?: string;
  scrambleOpacity?: number;
  characters?: string;
  trigger?: 'view' | 'mount' | 'manual';
  order?: 'left' | 'right' | 'center' | 'random';
  from?: 'blank' | 'scrambled';
  duration?: number;
  scramble?: number;
  rate?: number;
  hover?: 'trail' | 'replay' | 'none';
  hoverRadius?: number;
  loop?: boolean;
  interval?: number;
  onComplete?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

const LOWER_NARROW = 'iljfrt';
const LOWER_MEDIUM = 'abcdeghknopqusvxyz';
const LOWER_WIDE = 'mw';
const UPPER_NARROW = 'IJLT';
const UPPER_MEDIUM = 'ABCDEFGHKNOPQRSUVXYZ';
const UPPER_WIDE = 'MW';
const DIGITS = '0123456789';
const DEVANAGARI_GLYPHS = 'अआकखगघचछजझटठडढतथदधनपफबभमयरलवशषसह';

function isStaticDelimiter(char: string): boolean {
  return /^[\s.,;:!?'"\-–—/()[\]{}।]$/.test(char);
}

function pickFromPool(pool: string, fallback: string): string {
  return pool[Math.floor(Math.random() * pool.length)] ?? fallback;
}

function pickGlyph(target: string, customChars: string): string {
  if (customChars !== 'auto' && customChars.length > 0) {
    return pickFromPool(customChars, target);
  }
  if (/[\u0900-\u097F]/.test(target)) {
    return pickFromPool(DEVANAGARI_GLYPHS, target);
  }
  if (UPPER_WIDE.includes(target)) return pickFromPool(UPPER_WIDE, target);
  if (UPPER_NARROW.includes(target)) return pickFromPool(UPPER_NARROW, target);
  if (/[A-Z]/.test(target)) return pickFromPool(UPPER_MEDIUM, target);
  if (LOWER_WIDE.includes(target)) return pickFromPool(LOWER_WIDE, target);
  if (LOWER_NARROW.includes(target)) return pickFromPool(LOWER_NARROW, target);
  if (/[a-z]/.test(target)) return pickFromPool(LOWER_MEDIUM, target);
  if (/[0-9]/.test(target)) return pickFromPool(DIGITS, target);
  return pickFromPool(LOWER_MEDIUM, target);
}

function buildOrderOffsets(length: number, order: NonNullable<CipherRevealProps['order']>): number[] {
  if (length <= 1) return [0];
  if (order === 'right') {
    return Array.from({ length }, (_, idx) => (length - 1 - idx) / (length - 1));
  }
  if (order === 'center') {
    const mid = (length - 1) / 2;
    const maxDist = Math.max(mid, 1);
    return Array.from({ length }, (_, idx) => Math.abs(idx - mid) / maxDist);
  }
  if (order === 'random') {
    const slots = Array.from({ length }, (_, idx) => idx / (length - 1));
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [slots[i], slots[j]] = [slots[j]!, slots[i]!];
    }
    return slots;
  }
  return Array.from({ length }, (_, idx) => idx / (length - 1));
}

export const CipherReveal = forwardRef<CipherRevealHandle, CipherRevealProps>(function CipherReveal(
  {
    text = 'Ideas into reality',
    as: Tag = 'span',
    fontSize,
    fontWeight,
    letterSpacing,
    lineHeight,
    textAlign,
    color,
    scrambleColor,
    scrambleOpacity = 0.45,
    characters = 'auto',
    trigger = 'view',
    order = 'left',
    from = 'blank',
    duration = 1.4,
    scramble = 0.45,
    rate = 14,
    hover = 'trail',
    hoverRadius = 0.6,
    loop = false,
    interval = 5,
    onComplete,
    className,
    style,
  },
  ref
) {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLElement | null>(null);
  const inView = useInView(rootRef, { once: true, amount: 0.15 });
  const tokens = useMemo(() => splitGraphemes(text), [text]);
  const [rendered, setRendered] = useState<string[]>(() => tokens);
  const [locked, setLocked] = useState<boolean[]>(() => tokens.map(() => true));
  const [visible, setVisible] = useState<boolean[]>(() => tokens.map(() => true));
  const rafRef = useRef<number | null>(null);
  const hoverTimersRef = useRef<Map<number, number>>(new Map());
  const glyphsRef = useRef<string[]>(tokens);
  const lockedRef = useRef<boolean[]>(tokens.map(() => true));
  const visibleRef = useRef<boolean[]>(tokens.map(() => true));
  const runIdRef = useRef(0);

  const play = useCallback(() => {
    if (reducedMotion || tokens.length === 0) {
      const allTrue = tokens.map(() => true);
      glyphsRef.current = tokens;
      lockedRef.current = allTrue;
      visibleRef.current = allTrue;
      setRendered(tokens);
      setLocked(allTrue);
      setVisible(allTrue);
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const currentRun = ++runIdRef.current;
    const offsets = buildOrderOffsets(tokens.length, order);
    const totalMs = Math.max(duration * 1000, 180);
    const scrambleMs = Math.min(Math.max(scramble * 1000, 80), totalMs * 0.85);
    const revealSpanMs = Math.max(totalMs - scrambleMs, 60);
    const stepMs = 1000 / Math.max(rate, 4);
    const startTime = performance.now();
    let lastGlyphTick = 0;

    const initialGlyphs = tokens.map((char) => (isStaticDelimiter(char) ? char : pickGlyph(char, characters)));
    const initialLocked = tokens.map((char) => isStaticDelimiter(char));
    const initialVisible = tokens.map((char) => (from === 'scrambled' ? true : isStaticDelimiter(char)));
    glyphsRef.current = initialGlyphs;
    lockedRef.current = initialLocked;
    visibleRef.current = initialVisible;
    setVisible(initialVisible);
    setLocked(initialLocked);
    setRendered(initialGlyphs);

    const frame = (now: number) => {
      if (runIdRef.current !== currentRun) return;
      const elapsed = now - startTime;
      const shouldUpdateGlyphs = now - lastGlyphTick >= stepMs;
      if (shouldUpdateGlyphs) lastGlyphTick = now;

      let allDone = true;
      let glyphsChanged = false;
      let lockedChanged = false;
      let visibleChanged = false;
      const prevGlyphs = glyphsRef.current;
      const prevLocked = lockedRef.current;
      const prevVisible = visibleRef.current;
      const next = [...prevGlyphs];
      const nextLocked: boolean[] = new Array(tokens.length);
      const nextVisible: boolean[] = new Array(tokens.length);

      for (let i = 0; i < tokens.length; i++) {
        const target = tokens[i]!;
        if (isStaticDelimiter(target)) {
          next[i] = target;
          nextLocked[i] = true;
          nextVisible[i] = true;
          continue;
        }
        const startAt = offsets[i]! * revealSpanMs;
        const endAt = startAt + scrambleMs;

        if (elapsed >= endAt) {
          next[i] = target;
          nextLocked[i] = true;
          nextVisible[i] = true;
        } else {
          allDone = false;
          nextLocked[i] = false;
          const isShown = from === 'scrambled' || elapsed >= startAt;
          nextVisible[i] = isShown;
          if (isShown && shouldUpdateGlyphs) {
            next[i] = pickGlyph(target, characters);
          }
        }
        if (next[i] !== prevGlyphs[i]) glyphsChanged = true;
        if (nextLocked[i] !== prevLocked[i]) lockedChanged = true;
        if (nextVisible[i] !== prevVisible[i]) visibleChanged = true;
      }

      if (glyphsChanged) {
        glyphsRef.current = next;
        setRendered(next);
      }
      if (lockedChanged) {
        lockedRef.current = nextLocked;
        setLocked(nextLocked);
      }
      if (visibleChanged) {
        visibleRef.current = nextVisible;
        setVisible(nextVisible);
      }

      if (!allDone) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        onComplete?.();
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [reducedMotion, tokens, order, duration, scramble, rate, from, characters, onComplete]);

  useImperativeHandle(ref, () => ({ replay: play }), [play]);

  useEffect(() => {
    if (reducedMotion) {
      setRendered(tokens);
      setLocked(tokens.map(() => true));
      setVisible(tokens.map(() => true));
      return;
    }
    if (trigger === 'mount' || (trigger === 'view' && inView)) {
      play();
    }
  }, [trigger, inView, reducedMotion, play, tokens]);

  useEffect(() => {
    if (!loop || reducedMotion || trigger === 'manual') return;
    if (trigger === 'view' && !inView) return;
    const timer = window.setInterval(play, Math.max(interval, 1.5) * 1000);
    return () => window.clearInterval(timer);
  }, [loop, interval, play, reducedMotion, trigger, inView]);

  useEffect(() => {
    const timers = hoverTimersRef.current;
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      for (const timer of timers.values()) window.clearInterval(timer);
      timers.clear();
    };
  }, []);

  const triggerTrailAt = (centerIdx: number) => {
    if (reducedMotion || hover === 'none') return;
    if (hover === 'replay') {
      play();
      return;
    }
    const radiusCount = Math.max(1, Math.round(hoverRadius * 2));
    for (let idx = Math.max(0, centerIdx - radiusCount); idx <= Math.min(tokens.length - 1, centerIdx + radiusCount); idx++) {
      const target = tokens[idx]!;
      if (isStaticDelimiter(target)) continue;
      const existing = hoverTimersRef.current.get(idx);
      if (existing) window.clearInterval(existing);

      let ticks = 0;
      const maxTicks = 5;
      setLocked((prev) => {
        const next = [...prev];
        next[idx] = false;
        return next;
      });
      const stepMs = Math.max(24, Math.round(1000 / Math.max(rate, 6)));
      const id = window.setInterval(() => {
        ticks++;
        if (ticks >= maxTicks) {
          window.clearInterval(id);
          hoverTimersRef.current.delete(idx);
          glyphsRef.current[idx] = target;
          setRendered((prev) => {
            const next = [...prev];
            next[idx] = target;
            return next;
          });
          setLocked((prev) => {
            const next = [...prev];
            next[idx] = true;
            return next;
          });
        } else {
          const updated = pickGlyph(target, characters);
          glyphsRef.current[idx] = updated;
          setRendered((prev) => {
            const next = [...prev];
            next[idx] = updated;
            return next;
          });
        }
      }, stepMs);
      hoverTimersRef.current.set(idx, id);
    }
  };

  const mergedStyle: React.CSSProperties = {
    ...(fontSize !== undefined ? { fontSize } : {}),
    ...(fontWeight !== undefined ? { fontWeight } : {}),
    ...(letterSpacing !== undefined ? { letterSpacing } : {}),
    ...(lineHeight !== undefined ? { lineHeight } : {}),
    ...(textAlign !== undefined ? { textAlign } : {}),
    ...(color !== undefined ? { color } : {}),
    ...style,
  };

  return React.createElement(
    Tag,
    {
      ref: rootRef,
      className: cn('inline-block', className),
      style: mergedStyle,
      onMouseEnter: hover === 'replay' ? play : undefined,
    },
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline">
        {tokens.map((target, idx) => {
          if (target === '\n') return <br key={`br-${idx}`} />;
          if (isStaticDelimiter(target)) {
            return (
              <span key={`sp-${idx}`} className="inline">
                {target}
              </span>
            );
          }
          const isLocked = locked[idx] ?? true;
          const isShown = visible[idx] ?? true;
          const activeGlyph = rendered[idx] ?? target;
          return (
            <span
              key={`ch-${idx}`}
              data-glyph={target}
              onMouseEnter={hover === 'trail' ? () => triggerTrailAt(idx) : undefined}
              className="relative inline-block align-baseline before:content-[attr(data-glyph)] before:invisible before:select-none"
            >
              <span
                className="absolute inset-0 flex items-baseline justify-center transition-[opacity,color] duration-200 ease-out"
                style={{
                  opacity: isShown ? (isLocked ? 1 : scrambleOpacity) : 0,
                  color: !isLocked && scrambleColor ? scrambleColor : undefined,
                }}
              >
                {activeGlyph}
              </span>
            </span>
          );
        })}
      </span>
    </>
  );
});

export default CipherReveal;

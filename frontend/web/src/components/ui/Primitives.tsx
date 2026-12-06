import React, { useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-transform duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--secondary)]',
  {
    variants: {
      variant: {
        primary: 'bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--primary-hover)] shadow-xs',
        secondary: 'bg-[var(--secondary)] text-[var(--on-secondary)] hover:opacity-92 shadow-xs',
        plum: 'bg-[var(--plum-cta)] text-[var(--on-plum-cta)] hover:opacity-92 shadow-xs',
        outline:
          'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-soft)]',
        ghost: 'bg-transparent text-[var(--text)] hover:bg-[var(--surface-elevated)]',
        sage: 'bg-[var(--sage)] text-white dark:text-[#0F0920] hover:opacity-92',
        emergency: 'bg-[var(--emergency)] text-white dark:text-[#1A0C42] hover:opacity-92 shadow-xs',
        amber: 'bg-[var(--amber)] text-white dark:text-[#0F0920] hover:opacity-92',
      },
      size: {
        sm: 'h-9 px-4 text-xs',
        md: 'h-11 px-5 text-sm',
        lg: 'h-12 px-7 text-sm',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function LinkButton({ className, variant, size, ...props }: LinkProps & VariantProps<typeof buttonVariants>) {
  return <Link {...props} className={cn(buttonVariants({ variant, size }), className)} />;
}

export function Card({
  className,
  tone = 'surface',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { tone?: 'surface' | 'elevated' | 'soft' | 'plum' }) {
  const toneClasses = {
    surface: 'bg-[var(--surface)] border border-[var(--border)] shadow-xs',
    elevated: 'bg-[var(--surface-elevated)] border border-[var(--border)]',
    soft: 'bg-[var(--surface-soft)] border border-[var(--border)]',
    plum: 'bg-[#1A0C42] text-[#F9F6FF] border border-[#CDB9FC]/25',
  };
  return <div className={cn('rounded-3xl p-5 md:p-6', toneClasses[tone], className)} {...props} />;
}

/**
 * Interactive 3D perspective tilt card with pointer-tracking specular sheen.
 */
export function Interactive3DCard({
  children,
  className,
  containerClassName,
  intensity = 8,
}: {
  children: React.ReactNode;
  className?: string;
  containerClassName?: string;
  intensity?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovered: false });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * intensity,
      ry: (px - 0.5) * intensity,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      hovered: true,
    });
  };

  return (
    <div className={cn('perspective-1000', containerClassName)}>
      <div
        ref={ref}
        onPointerMove={handleMove}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovered: false })}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(${tilt.hovered ? 6 : 0}px)`,
          backgroundImage: tilt.hovered
            ? `radial-gradient(320px circle at ${tilt.gx}% ${tilt.gy}%, rgba(246, 85, 181, 0.14), transparent 65%)`
            : undefined,
          transition: tilt.hovered ? 'transform 80ms ease-out' : 'transform 280ms ease-out',
        }}
        className={cn(
          'preserve-3d h-full rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6 shadow-sm will-change-transform',
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function Badge({
  className,
  tone = 'neutral',
  children,
}: {
  className?: string;
  tone?: 'neutral' | 'magenta' | 'sage' | 'amber' | 'emergency' | 'lavender';
  children: React.ReactNode;
}) {
  const tones = {
    neutral: 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border)]',
    magenta: 'bg-[#F655B5]/15 text-[#B41E78] dark:text-[#FF8FD2] border-[#F655B5]/35',
    sage: 'bg-[#2F7D65]/14 text-[#1E614C] dark:text-[#76D4B6] border-[#2F7D65]/35',
    amber: 'bg-[#C26B13]/14 text-[#8E4C0A] dark:text-[#F6BC73] border-[#C26B13]/35',
    emergency: 'bg-[#C62846]/14 text-[#A11B35] dark:text-[#FF8DA2] border-[#C62846]/35',
    lavender: 'bg-[#6A2CF5]/12 text-[#521ED1] dark:text-[#CDB9FC] border-[#6A2CF5]/30',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-tight',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--secondary)] focus:outline-none',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--secondary)] focus:outline-none',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--text)] transition focus:border-[var(--secondary)] focus:outline-none',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export function Switch({
  checked,
  onCheckedChange,
  id,
  'aria-label': ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  'aria-label'?: string;
}) {
  return (
    <SwitchPrimitive.Root
      id={id}
      aria-label={ariaLabel}
      checked={checked}
      onCheckedChange={onCheckedChange}
      className={cn(
        'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent p-0.5 transition-colors',
        checked ? 'bg-[var(--primary)]' : 'bg-[var(--border-strong)]'
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'block h-5 w-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#1A0C42]/55 backdrop-blur-xs" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,540px)] max-h-[88dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogPrimitive.Title className="font-display text-xl font-bold text-[var(--text)]">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="mt-1 text-sm text-[var(--text-muted)]">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close modal"
                className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function StatusNotice({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'sage' | 'amber' | 'emergency';
  children: React.ReactNode;
}) {
  const styles = {
    neutral: 'bg-[var(--surface-elevated)] border-[var(--border)] text-[var(--text-secondary)]',
    sage: 'bg-[#2F7D65]/12 border-[#2F7D65]/30 text-[#1D5A47] dark:text-[#8BE0C5]',
    amber: 'bg-[#C26B13]/12 border-[#C26B13]/30 text-[#7E440B] dark:text-[#F5BE79]',
    emergency: 'bg-[#C62846]/12 border-[#C62846]/35 text-[#911930] dark:text-[#FF9BAE]',
  };
  return (
    <div role="status" className={cn('rounded-2xl border px-4 py-3 text-sm leading-relaxed', styles[tone])}>
      {children}
    </div>
  );
}

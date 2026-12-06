import React, { useEffect, useRef, useState } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ChunkErrorBoundary extends React.Component<
  {
    children: React.ReactNode;
    fallback?: React.ReactNode;
    label?: string;
  },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unable to load module.',
    };
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          role="alert"
          className="rounded-3xl border border-[var(--border)] bg-[var(--surface-soft)] p-6 text-center space-y-3"
        >
          <p className="font-display text-sm font-bold text-[var(--text)]">
            {this.props.label ? `Unable to load ${this.props.label}` : 'Unable to load this section'}
          </p>
          <p className="text-xs text-[var(--text-muted)]">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-9 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-elevated)] cursor-pointer"
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function PageLoadingFallback({ label = 'Loading view…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex min-h-[45vh] max-w-4xl flex-col items-center justify-center gap-3 px-4 py-16 text-center"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-[var(--primary)] border-t-transparent" />
      <p className="text-sm font-medium text-[var(--text-muted)]">{label}</p>
    </div>
  );
}

export function WidgetLoadingFallback({
  label = 'Loading interactive module…',
  heightClass = 'h-[320px]',
}: {
  label?: string;
  heightClass?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex w-full items-center justify-center rounded-3xl border border-[var(--border)] bg-[var(--surface-soft)] p-6 text-center ${heightClass}`}
    >
      <div className="space-y-2">
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent" />
        <p className="text-xs font-medium text-[var(--text-muted)]">{label}</p>
      </div>
    </div>
  );
}

/**
 * Defers mounting heavy below-the-fold modules (charts, maps) until near the viewport.
 */
export function DeferredViewport({
  children,
  placeholder,
  rootMargin = '260px',
}: {
  children: React.ReactNode;
  placeholder: React.ReactNode;
  rootMargin?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof window === 'undefined' || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (visible) return;
    const node = hostRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return <div ref={hostRef}>{visible ? children : placeholder}</div>;
}

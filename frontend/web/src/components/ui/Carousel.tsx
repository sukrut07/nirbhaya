import { useId, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { IconButton } from './InteractionControls';

export function Carousel<T extends { id: string; title: string }>({
  label, slides, renderSlide, className,
}: {
  label: string;
  slides: readonly T[];
  renderSlide: (slide: T) => ReactNode;
  className?: string;
}) {
  const [selectedId, setSelectedId] = useState(slides[0]?.id);
  const id = useId();
  if (!slides.length) return null;

  const selected = Math.max(slides.findIndex((slide) => slide.id === selectedId), 0);
  const slide = slides[selected];
  const move = (direction: number) => setSelectedId(slides[(selected + slides.length + direction) % slides.length].id);

  return (
    <section aria-label={label} aria-roledescription="carousel" className={className}>
      <div id={id} aria-roledescription="slide" role="group" aria-label={`${selected + 1} of ${slides.length}`}>
        <div className="carousel-slide">{renderSlide(slide)}</div>
      </div>
      {slides.length > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex gap-2">
            <IconButton label={`Previous ${label.toLowerCase()} slide`} aria-controls={id} onClick={() => move(-1)}><ArrowLeft size={18} aria-hidden="true" /></IconButton>
            <IconButton label={`Next ${label.toLowerCase()} slide`} aria-controls={id} onClick={() => move(1)}><ArrowRight size={18} aria-hidden="true" /></IconButton>
          </div>
          <span role="status" className="text-xs font-medium text-[var(--text-muted)]">
            {selected + 1} / {slides.length}<span className="sr-only"> · {slide.title}</span>
          </span>
        </div>
      )}
    </section>
  );
}

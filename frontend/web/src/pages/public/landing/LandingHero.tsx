import { useEffect, useRef } from 'react';
import { ArrowDown, ArrowUpRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Hero3DMobilityScene } from '@/components/motion/LazyHero3DMobilityScene';
import { SplitHeadline } from '@/components/motion/StoryPrimitives';
import { Carousel } from '@/components/ui/Carousel';
import { ShimmerLink } from '@/components/ui/InteractionControls';
import { MaskedHeading } from '@/components/motion/MaskedHeading';
import { RainbowMotionButton } from '@/components/motion/RainbowBackdrop';
import { UI_COPY, WORKSPACE_COPY } from '@/lib/i18n';
import type { SupportedLocale } from '@/types/api';
import './landing.css';

const previews = [
  { id: 'street', title: 'A walk through Pune' },
  { id: 'network', title: 'Interactive mobility network' },
] as const;

export function LandingHero({ locale }: { locale: SupportedLocale }) {
  const section = useRef<HTMLElement>(null);
  const copy = UI_COPY[locale];
  const labels = WORKSPACE_COPY[locale];

  useEffect(() => {
    let cancelled = false;
    let revert: (() => void) | undefined;
    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
      .then(([{ default: gsap }, { ScrollTrigger }]) => {
        if (cancelled || !section.current) return;
        gsap.registerPlugin(ScrollTrigger);
        const media = gsap.matchMedia(section.current);
        media.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
          gsap.to('.landing-street-frame', {
            y: -24,
            ease: 'none',
            scrollTrigger: { trigger: section.current, start: 'top top', end: 'bottom top', scrub: true },
          });
          gsap.to('.landing-route-caption', {
            y: 18,
            ease: 'none',
            scrollTrigger: { trigger: section.current, start: 'top top', end: 'bottom top', scrub: true },
          });
        });
        revert = () => media.revert();
      })
      .catch(() => { /* The full hero is visible without animation. */ });
    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return (
    <section ref={section} className="landing-hero" aria-labelledby="landing-heading">
      <div className="landing-hero-inner">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow"><span /> {copy.brandTagline}</p>
          <h1 id="landing-heading">
            <SplitHeadline text={copy.heroLine1} />
            <MaskedHeading>{copy.heroLine2}</MaskedHeading>
          </h1>
          <p className="landing-intro">{copy.heroSubtitle}</p>
          <div className="flex flex-wrap items-center gap-3">
            <ShimmerLink to="/demo">{labels.sandboxCta} <ArrowUpRight size={19} aria-hidden="true" /></ShimmerLink>
            <Link to="/register" className="landing-secondary-link">{copy.joinCta}</Link>
          </div>
          <div className="landing-hero-controls">
            <a href="#how-it-works" className="landing-scroll-link"><ArrowDown size={15} aria-hidden="true" /> {labels.howItWorks}</a>
            <RainbowMotionButton />
            <a className="landing-aurora-credit" href="https://codepen.io/sylvaingarnot" target="_blank" rel="noopener noreferrer">
              Background by @SylvainGarnot
            </a>
          </div>
        </div>

        <Carousel label="Pune preview" slides={previews} renderSlide={(preview) => (
          <div className="landing-visual" data-preview={preview.id}>
            <figure className="landing-street-frame" hidden={preview.id !== 'street'}>
              <img src="/pune-walk.webp" alt="" width={960} height={1200} fetchPriority="high" />
              <figcaption className="landing-route-caption">
                <MapPin size={20} aria-hidden="true" />
                <span><strong>Pune, Maharashtra</strong><small>Illustrative street scene</small></span>
              </figcaption>
            </figure>
            {preview.id === 'network' && <Hero3DMobilityScene heightClass="h-[250px] sm:h-[290px] xl:h-[350px]" />}
          </div>
        )} />
      </div>
    </section>
  );
}

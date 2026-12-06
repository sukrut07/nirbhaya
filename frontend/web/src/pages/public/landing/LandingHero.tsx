import { ArrowDown, ArrowUpRight, MapPin } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { CipherReveal } from '@/components/motion/CipherReveal';
import { MaskedHeading } from '@/components/motion/MaskedHeading';
import { StaggeredText } from '@/components/motion/StaggeredText';
import type { SupportedLocale } from '@/types/api';
import { SentinelPreview } from './SentinelPreview';
import './landing.css';

const messages = {
  en: ['When words are not enough,', 'every signal matters.', 'Turn what you see on your commute into a civic report. Review the evidence, choose who gets an update, and get help when you need it.', 'Turn any safety concern into action', 'See how it works'],
  hi: ['जब शब्द कम पड़ जाएँ,', 'हर संकेत मायने रखता है।', 'अपने सफ़र में दिखी समस्या दर्ज करें, जानकारी जाँचें और तय करें कि किसे सूचना मिले।', 'हर सुरक्षा चिंता को कार्रवाई में बदलें', 'कैसे काम करता है'],
  mr: ['जेव्हा शब्द अपुरे पडतात,', 'प्रत्येक संकेत महत्त्वाचा ठरतो.', 'प्रवासात दिसलेली अडचण नोंदवा, माहिती तपासा आणि कोणाला कळवायचे ते ठरवा.', 'प्रत्येक सुरक्षा चिंतेचे कृतीत रूपांतर करा', 'हे कसे चालते'],
};

const heroTools = [
  { key: 'explore', title: 'Explore', subtitle: 'Route conditions', to: '#nearby', hash: true },
  { key: 'connect', title: 'Connect', subtitle: 'Trusted circles', to: '#circle', hash: true },
  { key: 'report', title: 'Report', subtitle: 'Civic observations', to: '/demo', hash: false },
  { key: 'help', title: 'Get help', subtitle: 'Emergency resources', to: '/resources', hash: false },
] as const;

export function LandingHero({ locale }: { locale: SupportedLocale }) {
  const [first, second, intro, primary, secondary] = messages[locale];
  const reducedMotion = useReducedMotion();
  const smoothEase = [0.22, 1, 0.36, 1] as const;

  return (
    <section className="roam-hero" aria-labelledby="landing-heading" lang={locale}>
      <div className="roam-copy">
        <motion.p
          key={`loc-${locale}`}
          initial={reducedMotion ? false : { opacity: 0, y: -6 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: smoothEase }}
          className="roam-location"
        >
          <MapPin size={14} aria-hidden="true" /> Pune, Maharashtra
        </motion.p>

        <h1 id="landing-heading">
          <CipherReveal
            key={`cipher-${locale}`}
            text={first}
            as="span"
            trigger="mount"
            order="left"
            from="scrambled"
            duration={0.62}
            scramble={0.22}
            rate={24}
            scrambleColor="#162d47"
            scrambleOpacity={0.78}
            hover="trail"
          />
          <br />
          <em>
            <MaskedHeading
              key={`masked-${locale}`}
              text={second}
              as="span"
              mediaType="image"
              src="/pune-overlook.webp"
              poster="/pune-overlook.webp"
              fillScale={1.25}
              parallax={26}
              reveal="scale"
              trigger="mount"
              spotlight={false}
              spotlightRadius={180}
              outline={false}
              duration={1.1}
              stagger={0.09}
              drift={16}
              hoverZoom={0.4}
              align="center"
              brightness={0.58}
              saturation={1.15}
              grayscale={false}
              outlineWidth={1}
              weight={400}
              tracking={-0.055}
              lineHeight={1.04}
            />
          </em>
        </h1>

        <StaggeredText
          key={`intro-${locale}`}
          text={intro}
          as="p"
          className="roam-intro"
          segmentBy="words"
          delay={24}
          duration={0.52}
          direction="bottom"
          blur
          trigger="mount"
        />

        <motion.div
          key={`actions-${locale}`}
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.52, delay: 0.24, ease: smoothEase }}
          className="roam-actions"
        >
          <Link className="roam-primary" to="/demo">{primary}<ArrowUpRight size={17} aria-hidden="true" /></Link>
          <a href="#how-it-works">{secondary}<ArrowDown size={15} aria-hidden="true" /></a>
        </motion.div>
      </div>

      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 10 }}
        animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.36, ease: smoothEase }}
        className="roam-preview-slot"
      >
        <SentinelPreview />
      </motion.div>

      <nav className="roam-index" aria-label="Journey tools">
        {heroTools.map((tool, index) => {
          const content = (
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.28 + index * 0.065, ease: smoothEase }}
              className="roam-index-box"
            >
              <StaggeredText
                text={tool.title}
                as="span"
                className="roam-index-title"
                segmentBy="chars"
                delay={18}
                duration={0.42}
                direction="bottom"
                blur={false}
                trigger="mount"
              />
              <StaggeredText
                text={tool.subtitle}
                as="span"
                className="roam-index-sub"
                segmentBy="words"
                delay={36}
                duration={0.46}
                direction="bottom"
                blur={false}
                trigger="mount"
              />
            </motion.div>
          );

          return tool.hash ? (
            <a key={tool.key} href={tool.to}>{content}</a>
          ) : (
            <Link key={tool.key} to={tool.to}>{content}</Link>
          );
        })}
      </nav>
    </section>
  );
}

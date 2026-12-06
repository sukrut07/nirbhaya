import { ArrowDown, ArrowUpRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SupportedLocale } from '@/types/api';
import { SentinelPreview } from './SentinelPreview';
import './landing.css';

const messages = {
  en: ['When words are not enough,', 'every signal matters.', 'Turn what you see on your commute into a civic report. Review the evidence, choose who gets an update, and get help when you need it.', 'Experience Sentinel', 'See how it works'],
  hi: ['जब शब्द कम पड़ जाएँ,', 'हर संकेत मायने रखता है।', 'अपने सफ़र में दिखी समस्या दर्ज करें, जानकारी जाँचें और तय करें कि किसे सूचना मिले।', 'सेंटिनेल खोलें', 'कैसे काम करता है'],
  mr: ['जेव्हा शब्द अपुरे पडतात,', 'प्रत्येक संकेत महत्त्वाचा ठरतो.', 'प्रवासात दिसलेली अडचण नोंदवा, माहिती तपासा आणि कोणाला कळवायचे ते ठरवा.', 'सेंटिनेल उघडा', 'हे कसे चालते'],
};

export function LandingHero({ locale }: { locale: SupportedLocale }) {
  const [first, second, intro, primary, secondary] = messages[locale];
  return (
    <section className="roam-hero" aria-labelledby="landing-heading" lang={locale}>
      <div className="roam-copy">
        <p className="roam-location"><MapPin size={14} /> Pune, Maharashtra</p>
        <h1 id="landing-heading">{first}<br /><em>{second}</em></h1>
        <p className="roam-intro">{intro}</p>
        <div className="roam-actions">
          <Link className="roam-primary" to="/demo">{primary}<ArrowUpRight size={17} /></Link>
          <a href="#how-it-works">{secondary}<ArrowDown size={15} /></a>
        </div>
      </div>
      <SentinelPreview />
      <nav className="roam-index" aria-label="Journey tools">
        <a href="#nearby">Explore<span>Route conditions</span></a>
        <a href="#circle">Connect<span>Trusted circles</span></a>
        <Link to="/demo">Report<span>Civic observations</span></Link>
        <Link to="/resources">Get help<span>Emergency resources</span></Link>
      </nav>
    </section>
  );
}

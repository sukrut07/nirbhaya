import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Mic,
  Sparkles,
  Users,
} from 'lucide-react';
import { PublicLayout } from '@/layouts/PublicLayout';
import {
  TrustedCircleIllustration,
} from '@/components/brand/NirbhayaBrand';
import { BlurReveal, PlacardCard } from '@/components/motion/StoryPrimitives';
import { CaseLifecycleFunnel, CivicActivityAreaChart } from '@/components/charts/LazyNirbhayaCharts';
import { NearbyWorkspace } from '@/components/nearby/NearbyWorkspace';
import { DeferredViewport, WidgetLoadingFallback } from '@/components/ui/AsyncBoundaries';
import { Badge, Button, LinkButton, Card, Interactive3DCard } from '@/components/ui/Primitives';
import { UI_COPY } from '@/lib/i18n';
import { useAuth } from '@/stores/authStore';
import { LandingHero } from './landing/LandingHero';
import { Carousel } from '@/components/ui/Carousel';

const STICKY_FEATURES = [
  {
    id: 'community',
    eyebrow: 'Community',
    title: 'Find neighbours who travel your route',
    to: '/community',
    action: 'Explore the community',
    summary:
      'Share transit observations anonymously or under a trusted handle, join campus and metro commute pods, and vote on what helps riders tonight.',
    points: ['Anonymous alias masking in public threads', 'Peer vouching & contribution karma tiers', 'Scheduled Pune Metro walks & events'],
  },
  {
    id: 'circles',
    eyebrow: 'Trusted circles',
    to: '/dashboard/safety-circles',
    action: 'See safety circles',
    title: 'Trusted circles you tune per outing',
    summary:
      'Switch between Friends First, Private Outing, Party Mode, and Family Emergency Only. Only authorised active participants ever see your shared pulse.',
    points: ['Yellow Ping alerts trusted friends discreetly', 'Red SOS adds primary emergency family if opted in', 'Immediate token revocation when a journey ends'],
  },
  {
    id: 'continuity',
    eyebrow: 'Check-ins',
    to: '/demo',
    action: 'Try a simulated journey',
    title: 'Heartbeats, expected offline windows & server check-ins',
    summary:
      'Log expected low-battery or metro-tunnel offline windows in advance. If a check-in passes without an expected shutdown, server escalation notifies your circle.',
    points: ['Honest web runtime limits disclosed upfront', 'Last-known timestamp preserved without false claims', 'Never claims a destroyed phone transmits GPS'],
  },
  {
    id: 'civic',
    eyebrow: 'Civic observations',
    to: '/demo',
    action: 'Try a civic report',
    title: 'From streetlamp report to independent audit',
    summary:
      'Describe broken footpaths or unlit stretches in Marathi, Hindi, or English. Independent reviewers verify municipal closure before route conditions update.',
    points: ['Gemini structures drafts; humans review every field', 'Strict separation between ward cases & personal notes', 'Missing or stale coverage shown explicitly as Unknown'],
  },
];

const ROADMAP_PHASES = [
  {
    phase: 'Phase A · Verified Core',
    status: 'Implemented',
    tone: 'sage' as const,
    items: [
      'Multilingual civic intake (EN / MR / HI) & Gemini structured drafts',
      'Deterministic role transitions & independent closure review',
      'Firestore & Storage Security Rules verified on Emulator Suite',
    ],
  },
  {
    phase: 'Phase B · Pune Pilot & Maps',
    status: 'Active Local + Emulator',
    tone: 'magenta' as const,
    items: [
      'OpenStreetMap + Google Maps SDK initializer & 3D orbit explorer',
      'Community feed, commute pods, events, vouching & referral QR',
      'Consumer dashboard + isolated municipal institutional console',
    ],
  },
  {
    phase: 'Phase C · External Gateways',
    status: 'Approval Required / Simulated',
    tone: 'amber' as const,
    items: [
      'Live ElevenLabs voice synthesis (currently browser TTS + scripted mock)',
      'Aadhaar / institutional SSO verification (requires formal compliance)',
      'Real carrier SMS / 112 dispatch bridge (never fired in sandbox or tests)',
    ],
  },
];

const PRESET_SIMULATIONS = {
  friends_first: {
    label: 'Friends First',
    badge: 'Default Outing',
    friendAccess: 'Active check-in + Yellow Ping',
    podAccess: 'Estimated arrival status',
    parentAccess: 'Red SOS opt-in only',
  },
  private_outing: {
    label: 'Private Outing',
    badge: 'Max Isolation',
    friendAccess: 'Paused until manual Yellow Ping',
    podAccess: 'Hidden',
    parentAccess: 'Paused until Red SOS',
  },
  red_sos: {
    label: 'Red SOS Escalation',
    badge: 'Urgent Consent',
    friendAccess: 'Immediate urgent location pulse',
    podAccess: 'Verified alert notice',
    parentAccess: 'Primary family emergency notified + 112/181 ready',
  },
} as const;

export function LandingPage() {
  const { locale } = useAuth();
  const copy = UI_COPY[locale];
  const [geminiLocale, setGeminiLocale] = useState<'en' | 'mr' | 'hi'>('mr');
  const [heartbeatStep, setHeartbeatStep] = useState(0);
  const [circlePreset, setCirclePreset] = useState<keyof typeof PRESET_SIMULATIONS>('friends_first');

  const geminiPreview = {
    en: {
      input: 'Two streetlights near Shivajinagar Metro gate 2 are dark and pavement slab is cracked.',
      category: 'broken_streetlight',
      unknowns: 'Exact lamp pole ID, pedestrian detour width',
    },
    mr: {
      input: 'शिवाजीनगर मेट्रो गेट २ जवळ दोन पथदिवे बंद आहेत आणि पदपथाची फरशी तुटलेली आहे.',
      category: 'broken_streetlight',
      unknowns: 'खांब क्रमांक, पर्यायी मार्गाची रुंदी',
    },
    hi: {
      input: 'शिवाजीनगर मेट्रो गेट 2 के पास दो स्ट्रीटलाइट बंद हैं और फुटपाथ की पटिया टूटी है।',
      category: 'broken_streetlight',
      unknowns: 'खंभा नंबर, वैकल्पिक रास्ते की चौड़ाई',
    },
  }[geminiLocale];

  const continuityStates = [
    { label: '01 · Heartbeat streaming', detail: '74% battery · Foreground GPS updated 12s ago', tone: 'sage' as const },
    { label: '02 · Expected metro offline', detail: '15 min underground window logged — no false panic', tone: 'lavender' as const },
    { label: '03 · Missed check-in escalation', detail: 'Simulation records a Yellow Ping for the opted-in trusted friend', tone: 'amber' as const },
  ];

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : '/';
  const sim = PRESET_SIMULATIONS[circlePreset];

  return (
    <PublicLayout>
      <LandingHero locale={locale} />
      <section id="how-it-works" className="landing-workflows mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-24">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <BlurReveal>
              <p className="landing-eyebrow"><span /> How it works</p>
              <h2 className="mt-4 max-w-lg text-3xl font-semibold tracking-tight md:text-5xl">A clearer picture of every journey.</h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                Explore how neighbours share observations, review fixes, and choose who sees their check-ins.
              </p>
              <Link to="/features" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)]">
                Explore all features <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </BlurReveal>
          </div>
          <div className="lg:col-span-7 space-y-6">
            <Carousel label="Platform features" slides={STICKY_FEATURES} renderSlide={(feature) => (
              <Card tone="elevated" className="landing-feature-card p-6 md:p-8">
                <Badge tone="lavender">{feature.eyebrow}</Badge>
                <h3 className="mt-3 text-2xl font-semibold">{feature.title}</h3>
                <p className="mt-2 text-base text-[var(--text-secondary)]">{feature.summary}</p>
                <ul className="mt-5 space-y-3">
                  {feature.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sage)]" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <Link to={feature.to} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)]">
                  {feature.action} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Card>
            )} />

            {/* Community & Friendship Placards */}
            <div className="grid gap-4 sm:grid-cols-2">
              <PlacardCard
                title="Find your people"
                subtitle="Campus & neighbourhood commute pods along Pune Metro lines."
                badge="Community"
                icon={<Users className="h-5 w-5" />}
                defaultOpen
              >
                Join morning &amp; evening Aqua/Purple Line walking pods, vouch for peers you commute with, and coordinate meetups without exposing phone numbers publicly.
              </PlacardCard>
              <PlacardCard
                title="Build your circle"
                subtitle="Graduated Yellow Ping & Red SOS escalation."
                badge="Consent"
                icon={<HeartHandshake className="h-5 w-5" />}
                defaultOpen
              >
                Friends see check-ins first. Family emergency notifications fire only when you opt in or escalate to Red SOS.
              </PlacardCard>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Geographic Preview (OSM + Google Maps + 3D Orbit) + Route Radar */}
      <section id="nearby" className="scroll-mt-24 border-y border-[var(--border)] bg-[var(--surface-soft)] px-4 py-16 md:px-8 md:py-20">
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge tone="sage">OpenStreetMap · Google Maps · 3D Orbit</Badge>
              <h2 className="mt-2 font-display text-3xl font-bold">Explore conditions, never fear-mongering scores</h2>
              <p className="mt-1 max-w-2xl text-sm text-[var(--text-secondary)]">
                {copy.disclaimers}
              </p>
            </div>
            <LinkButton to="/dashboard/explore" variant="plum" size="md">Open Full Explorer</LinkButton>
          </div>

          <DeferredViewport placeholder={<WidgetLoadingFallback label="Nearby workspace loads as you scroll…" heightClass="h-[380px]" />}>
            <NearbyWorkspace />
          </DeferredViewport>
        </div>
      </section>

      {/* 5. Interactive Trusted Circle Simulator, Emergency Independence & Device Continuity */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20 space-y-12">
        <div className="grid gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <TrustedCircleIllustration />
            <Card tone="soft" className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold">Interactive Consent Simulator</span>
                <Badge tone="lavender">{sim.badge}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PRESET_SIMULATIONS) as Array<keyof typeof PRESET_SIMULATIONS>).map((key) => (
                  <Button
                    key={key}
                    size="sm"
                    variant={circlePreset === key ? 'secondary' : 'outline'}
                    onClick={() => setCirclePreset(key)}
                  >
                    {PRESET_SIMULATIONS[key].label}
                  </Button>
                ))}
              </div>
              <dl className="grid gap-2 text-xs sm:grid-cols-3">
                {([
                  ['Hostel Friends', sim.friendAccess, circlePreset === 'private_outing' ? 'amber' : 'sage'],
                  ['Commute pod', sim.podAccess, circlePreset === 'private_outing' ? 'neutral' : 'lavender'],
                  ['Primary family contact', sim.parentAccess, circlePreset === 'red_sos' ? 'emergency' : 'amber'],
                ] as const).map(([recipient, access, tone]) => (
                  <div key={recipient} className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-2.5">
                    <dt className="mb-2 font-semibold">{recipient}</dt>
                    <dd><Badge tone={tone}>{access}</Badge></dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <Badge tone="emergency">Deterministic Emergency Architecture</Badge>
            <h2 className="font-display text-3xl font-bold">
              Two clear actions: discreet Yellow Ping and urgent Red SOS.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Use the safety controls to open a check-in SMS draft or call a trusted contact. Use <strong>112</strong> for urgent emergency response and <strong>181</strong> for the women’s helpline.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Interactive3DCard className="p-4 border-[var(--amber)]/35" intensity={8}>
                <p className="font-display font-bold text-[var(--amber)]">Yellow Ping</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Discreet nudge to trusted friends when a lane feels off or a check-in slips.
                </p>
              </Interactive3DCard>
              <Interactive3DCard className="p-4 border-[var(--emergency)]/35" intensity={8}>
                <p className="font-display font-bold text-[var(--emergency)]">Red SOS</p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Urgent circle escalation plus one-tap access to 112 Police &amp; 181 Mahila Helpline.
                </p>
              </Interactive3DCard>
            </div>
          </div>
        </div>

        {/* Device Continuity Animation + Gemini/ElevenLabs Demo */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-[var(--sage)]" />
                <h3 className="font-display text-xl font-bold">Device Continuity Pulse</h3>
              </div>
              <Badge tone="sage">Honest runtime</Badge>
            </div>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Handles planned battery shutdowns and metro tunnels gracefully without claiming impossible hardware tracking if a phone is destroyed.
            </p>
            <div className="mt-5 space-y-3">
              {continuityStates.map((st, idx) => (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => setHeartbeatStep(idx)}
                  className={`w-full text-left rounded-2xl border p-3.5 transition cursor-pointer ${
                    heartbeatStep === idx
                      ? 'border-[var(--primary)] bg-[var(--surface-elevated)]'
                      : 'border-[var(--border)] bg-[var(--surface-soft)] hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{st.label}</span>
                    <Badge tone={st.tone}>{heartbeatStep === idx ? 'Active step' : 'Click to preview'}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{st.detail}</p>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[var(--primary)]" />
                <h3 className="font-display text-xl font-bold">Multilingual Gemini &amp; Voice</h3>
              </div>
              <div className="flex gap-1.5">
                {(['en', 'mr', 'hi'] as const).map((lang) => (
                  <Button
                    key={lang}
                    size="sm"
                    variant={geminiLocale === lang ? 'primary' : 'outline'}
                    onClick={() => setGeminiLocale(lang)}
                  >
                    {lang.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Drafts structured civic reports from Marathi, Hindi, or English notes while explicitly preserving uncertainty.
            </p>
            <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 space-y-2.5 text-xs">
              <p className="font-semibold text-[var(--text-muted)]">Commuter Input ({geminiLocale.toUpperCase()}):</p>
              <p className="text-sm font-medium text-[var(--text)]">{geminiPreview.input}</p>
              <div className="border-t border-[var(--border)] pt-2.5 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[var(--text-muted)]">Validated category:</span>
                  <div className="font-mono font-bold text-[var(--primary)]">{geminiPreview.category}</div>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Preserved unknowns:</span>
                  <div className="font-medium">{geminiPreview.unknowns}</div>
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <Mic className="h-4 w-4 text-[var(--primary)] shrink-0" />
              <span>
                <strong>Voice honesty note:</strong> Browser speech recognition works locally; ElevenLabs synthesis remains clearly labelled simulated/planned until live credentials are provisioned.
              </span>
            </div>
          </Card>
        </div>
      </section>

      {/* 6. Civic Accountability, Impact Charts & Institutional SaaS */}
      <section className="border-y border-[var(--border)] bg-[var(--surface-soft)] px-4 py-16 md:px-8 md:py-20">
        <div className="mx-auto max-w-7xl space-y-10">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <DeferredViewport placeholder={<WidgetLoadingFallback label="Case funnel loads as you scroll…" />}>
                <CaseLifecycleFunnel />
              </DeferredViewport>
            </div>
            <div className="lg:col-span-7">
              <DeferredViewport placeholder={<WidgetLoadingFallback label="Civic activity chart loads as you scroll…" />}>
                <CivicActivityAreaChart />
              </DeferredViewport>
            </div>
          </div>

          <Card tone="plum" className="p-8">
            <div className="grid gap-8 md:grid-cols-12 items-center">
              <div className="md:col-span-8 space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F655B5]">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Institutional Civic Portal</span>
                </div>
                <h2 className="font-display text-2xl font-bold md:text-3xl text-[#F9F6FF]">
                  Built for municipal engineering teams &amp; campus stewards—without compromising rider privacy.
                </h2>
                <p className="text-sm text-[#CDB9FC]">
                  Ward officers receive aggregated hotspot counts, SLA case funnels, and independent closure evidence. Personal journeys, contacts, and private vault notes remain permanently inaccessible.
                </p>
              </div>
              <div className="md:col-span-4 flex flex-wrap md:justify-end gap-3">
                <LinkButton to="/institution/dashboard" variant="primary" size="lg">Open Institutional Portal</LinkButton>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* 7. Interactive Development Roadmap & Mobile Install QR */}
      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20 space-y-12">
        <div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge tone="lavender">Transparent Roadmap</Badge>
              <h2 className="mt-2 font-display text-3xl font-bold">Implemented, active pilot &amp; approval-gated scope</h2>
            </div>
            <LinkButton to="/roadmap" variant="outline" size="sm">Full Roadmap View</LinkButton>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {ROADMAP_PHASES.map((phase) => (
              <Interactive3DCard key={phase.phase}>
                <Badge tone={phase.tone}>{phase.status}</Badge>
                <h3 className="mt-3 font-display text-lg font-bold">{phase.phase}</h3>
                <ul className="mt-3 space-y-2 text-sm text-[var(--text-secondary)]">
                  {phase.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Compass className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </Interactive3DCard>
            ))}
          </div>
        </div>

        {/* Mobile App Preview + Install QR */}
        <Card className="p-6 md:p-8">
          <div className="grid gap-8 md:grid-cols-12 items-center">
            <div className="md:col-span-8 space-y-3">
              <Badge tone="magenta">Responsive Web &amp; Mobile Workspace</Badge>
              <h3 className="font-display text-2xl font-bold">Take Nirbhaya onto the Pune Metro</h3>
              <p className="text-sm text-[var(--text-secondary)]">
                Bottom thumb-bar navigation, persistent Yellow Ping &amp; Red SOS controls, and offline-honest status banners adapt seamlessly down to 320px viewports.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <LinkButton to="/dashboard" variant="plum" size="md">Launch Consumer App</LinkButton>
                <LinkButton to="/evaluation" variant="outline" size="md">Inspect Test Evidence</LinkButton>
              </div>
            </div>
            <div className="md:col-span-4 flex flex-col items-center justify-center rounded-3xl border border-[var(--border)] bg-[var(--surface-soft)] p-5 text-center">
              <div className="rounded-2xl bg-white p-3 shadow-xs">
                <QRCodeSVG value={shareOrigin} title="QR code to open Nirbhaya" size={120} fgColor="#1A0C42" bgColor="#FFFFFF" />
              </div>
              <p className="mt-3 text-xs font-semibold text-[var(--text)]">Scan to open on phone</p>
              <p className="text-[11px] text-[var(--text-muted)] break-all">{shareOrigin}</p>
            </div>
          </div>
        </Card>
      </section>
    </PublicLayout>
  );
}

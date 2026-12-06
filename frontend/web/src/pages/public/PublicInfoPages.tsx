import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Lock, Phone, Shield, Sparkles, Users } from 'lucide-react';
import { PublicLayout } from '@/layouts/PublicLayout';
import { Badge, LinkButton, Card, StatusNotice } from '@/components/ui/Primitives';
import { PuneSafetyMap } from '@/components/maps/LazyPuneSafetyMap';
import { RouteComparisonRadar } from '@/components/charts/LazyNirbhayaCharts';
import { nirbhayaApi } from '@/services/api';
import type { Community, CommunityPost } from '@/types/api';

export function AboutPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 md:px-8 space-y-8">
        <Badge tone="magenta">Our Story · Women Backing Women</Badge>
        <h1 className="font-display text-4xl font-extrabold md:text-5xl">
          Mobility built on collective strength, never fear-based rankings.
        </h1>
        <p className="text-lg text-[var(--text-secondary)] leading-relaxed">
          Nirbhaya started around Pune’s Metro and campus corridors with one conviction: commuting freely after dark requires both trusted peer circles and accountable civic repairs. We reject stigmatising neighbourhood “danger scores” in favour of verifiable observations—streetlights, footpaths, open transit gates, and independent resolution.
        </p>
        <div className="grid gap-5 md:grid-cols-3">
          <Card>
            <Users className="h-6 w-6 text-[var(--primary)]" />
            <h2 className="mt-3 font-display text-lg font-bold">Friends First</h2>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              You decide who sees your check-in and when location sharing ends.
            </p>
          </Card>
          <Card>
            <Shield className="h-6 w-6 text-[#528573]" />
            <h2 className="mt-3 font-display text-lg font-bold">Zero Safe Claims</h2>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              Sparse corridors return Unknown rather than assuming safety.
            </p>
          </Card>
          <Card>
            <Lock className="h-6 w-6 text-[var(--text)]" />
            <h2 className="mt-3 font-display text-lg font-bold">Private Vault</h2>
            <p className="mt-1.5 text-sm text-[var(--text-muted)]">
              Incident notes belong strictly to the owner with retention and deletion controls.
            </p>
          </Card>
        </div>
      </div>
    </PublicLayout>
  );
}

export function FeaturesPage() {
  const modules = [
    { name: 'Community Feed & Commute Pods', desc: 'Reddit-style threads, anonymous posting, voting, local meetups, and metro commute pods.', status: 'Implemented' },
    { name: 'Trust, Vouches & Referrals', desc: 'Peer vouching, contribution karma tiers, QR invites. External Aadhaar/ID checks remain approval-gated.', status: 'Implemented + Gated ID' },
    { name: 'Yellow Ping & Red SOS', desc: 'Consent-scoped alerts, deterministic server rules, direct 112 & 181 dialers.', status: 'Implemented (Mock SMS)' },
    { name: 'Device Continuity', desc: 'Foreground heartbeats, low-battery reporting, expected offline shutdowns, server escalation.', status: 'Implemented' },
    { name: 'Gemini Civic Drafts & Voice', desc: 'Multilingual EN/MR/HI structuring with validation. ElevenLabs synthesis labelled simulated.', status: 'Implemented + Planned Voice' },
    { name: 'Civic Cases & Institutional Portal', desc: 'Ward hotspot metrics, case lifecycle funnel, independent closure verification.', status: 'Implemented' },
  ];
  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-14 md:px-8 space-y-8">
        <Badge tone="lavender">Platform Architecture</Badge>
        <h1 className="font-display text-4xl font-extrabold">Everything inside Nirbhaya</h1>
        <div className="grid gap-5 md:grid-cols-2">
          {modules.map((m) => (
            <Card key={m.name}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold">{m.name}</h2>
                <Badge tone="sage">{m.status}</Badge>
              </div>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">{m.desc}</p>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <RouteComparisonRadar />
          <PuneSafetyMap heightClass="h-[340px]" compact />
        </div>
      </div>
    </PublicLayout>
  );
}

export function CommunityShowcasePage() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([nirbhayaApi.listCommunities(), nirbhayaApi.listPosts()])
      .then(([c, p]) => {
        setCommunities(c);
        setPosts(p);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load community feed.'));
  }, []);

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-14 md:px-8 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="magenta">Public Community Preview</Badge>
            <h1 className="mt-2 font-display text-4xl font-extrabold">Pune Commuter Circles &amp; Threads</h1>
          </div>
          <LinkButton to="/dashboard/community" variant="primary">Open Full Community Feed</LinkButton>
        </div>

        {error && <StatusNotice tone="amber">{error}</StatusNotice>}

        <div className="grid gap-5 md:grid-cols-3">
          {communities.map((comm) => (
            <Card key={comm.id}>
              <Badge tone="lavender">{comm.memberCount} members</Badge>
              <h2 className="mt-2 font-display text-lg font-bold">{comm.name}</h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{comm.description}</p>
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Recent public observations</h2>
          {posts.length === 0 ? (
            <Card>
              <p className="text-sm text-[var(--text-muted)]">
                No public community threads loaded yet. Sign in to create a post or start the seeded Firebase Emulator environment.
              </p>
            </Card>
          ) : (
            posts.map((post) => (
              <Card key={post.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>{post.isAnonymous ? post.anonymousAlias || 'Verified Member' : post.authorName || 'Member'}</span>
                  <span>Score: {post.score} · {post.commentCount} comments</span>
                </div>
                <h3 className="mt-1.5 font-display text-lg font-bold">{post.title}</h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">{post.content}</p>
              </Card>
            ))
          )}
        </div>
      </div>
    </PublicLayout>
  );
}

export function InstitutionsPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 md:px-8 space-y-8">
        <Badge tone="lavender">For Municipal &amp; Campus Partners</Badge>
        <h1 className="font-display text-4xl font-extrabold">Accountable civic closure without commuter surveillance</h1>
        <p className="text-base text-[var(--text-secondary)]">
          Municipal departments, transit operators, and university safety cells see only aggregated corridor metrics, verified infrastructure reports, and SLA progress—never personal journeys or private evidence vaults.
        </p>
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <Building2 className="h-6 w-6 text-[var(--primary)]" />
            <h2 className="mt-3 font-display text-xl font-bold">Independent Verification Gate</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Ward officers record corrective action, and an independent reviewer verifies or reopens closure before route conditions update.
            </p>
          </Card>
          <Card>
            <CheckCircle2 className="h-6 w-6 text-[#528573]" />
            <h2 className="mt-3 font-display text-xl font-bold">Hard Privacy Guarantees</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Firestore Security Rules and Admin SDK role checks strictly separate institutional consoles from personal safety records.
            </p>
          </Card>
        </div>
        <LinkButton to="/institution/dashboard" variant="plum" size="lg">Launch Institutional Portal</LinkButton>
      </div>
    </PublicLayout>
  );
}

export function ResourcesPage() {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 md:px-8 space-y-8">
        <Badge tone="emergency">Emergency &amp; Ethics Resources</Badge>
        <h1 className="font-display text-4xl font-extrabold">24/7 Helplines &amp; Safety Commitments</h1>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="border-[#A93749]/35">
            <h2 className="font-display text-xl font-bold text-[#A93749] dark:text-[#F29BA8]">National Emergency · 112</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Immediate Police, Ambulance &amp; Fire dispatch across India.</p>
            <a href="tel:112" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#A93749] px-5 py-2.5 text-sm font-semibold text-white">
              <Phone className="h-4 w-4" /> Call 112
            </a>
          </Card>
          <Card className="border-[#B94E77]/35">
            <h2 className="font-display text-xl font-bold text-[var(--primary)]">Women Helpline · 181</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Sakhi One-Stop Crisis Centre psychosocial &amp; legal assistance.</p>
            <a href="tel:181" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--on-primary)]">
              <Phone className="h-4 w-4" aria-hidden="true" /> Call 181
            </a>
          </Card>
        </div>

        <Card>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="font-display text-xl font-bold">Model &amp; Privacy Invariants</h2>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-[var(--text-secondary)]">
            <li>• Zero 100% safe claims: all corridor scores are advisory telemetry only.</li>
            <li>• Coverage gating: corridors under 30% data coverage explicitly report UNKNOWN.</li>
            <li>• Deterministic emergency dispatch: Gemini is never required to trigger Yellow Ping or Red SOS.</li>
            <li>• Hardware honesty: destroyed or powered-off devices cannot transmit live GPS after last-known timestamp.</li>
          </ul>
        </Card>
      </div>
    </PublicLayout>
  );
}

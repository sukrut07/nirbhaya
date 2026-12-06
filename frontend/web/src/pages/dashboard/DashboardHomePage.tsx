import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  Activity,
  ArrowRight,
  Calendar,
  Compass,
  FileText,
  Lock,
  Mic,
  Shield,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { Badge, LinkButton, Card, Interactive3DCard } from '@/components/ui/Primitives';
import { PlacardCard } from '@/components/motion/StoryPrimitives';
import { LocationControl } from '@/components/nearby/LocationControl';
import { EmergencyControls } from '@/components/emergency/EmergencyControls';
import { ContributionHeatmap, RouteComparisonRadar } from '@/components/charts/LazyNirbhayaCharts';
import { PuneSafetyMap } from '@/components/maps/LazyPuneSafetyMap';
import { UI_COPY } from '@/lib/i18n';
import { formatTimestamp } from '@/lib/utils';
import { nirbhayaApi } from '@/services/api';
import { useAuth } from '@/stores/authStore';

export function DashboardHomePage() {
  const { firebaseUser, profile, locale } = useAuth();
  const copy = UI_COPY[locale];

  const { data: activeSession } = useQuery({
    queryKey: ['active-session', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getActiveSession(),
    enabled: Boolean(firebaseUser),
  });

  const { data: posts = [] } = useQuery({
    queryKey: ['posts-preview'],
    queryFn: () => nirbhayaApi.listPosts(undefined, 'newest'),
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events-preview'],
    queryFn: () => nirbhayaApi.listEvents(),
  });

  const { data: contacts = [], isLoading: contactsLoading } = useQuery({
    queryKey: ['contacts-preview', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listContacts(),
    enabled: Boolean(firebaseUser),
  });

  const { data: trust } = useQuery({
    queryKey: ['trust-preview', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getTrustSummary(),
    enabled: Boolean(firebaseUser),
  });

  const referralUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/register?ref=${trust?.referrals?.[0]?.code ?? 'NIRBHAYA-PUNE'}`
      : `/register?ref=${trust?.referrals?.[0]?.code ?? 'NIRBHAYA-PUNE'}`;

  return (
    <DashboardLayout>
      {/* Compact Welcome Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--primary)]">
            {copy.brandTagline}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold md:text-3xl">
            {copy.welcomePrefix}, {profile?.fullName ?? 'Commuter'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            Active preset: <strong>{profile?.privacySettings.activePreset.replace(/_/g, ' ') ?? 'friends first'}</strong> ·{' '}
            {trust ? `${trust.trustTier} (${trust.karmaPoints} karma)` : 'Pune Community Space'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <LinkButton to="/dashboard/journeys" variant="plum" size="sm">{activeSession ? 'Manage Active Journey' : 'Start Journey'}</LinkButton>
          <LinkButton to="/dashboard/reports" variant="outline" size="sm">Report Observation</LinkButton>
        </div>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <LocationControl />
        <LinkButton to="/dashboard/explore" variant="outline" size="sm">Nearby map &amp; routes</LinkButton>
      </Card>

      {/* 12-Column Responsive Consumer Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Active Journey + Emergency Assistance (8 cols) */}
        <Interactive3DCard intensity={4} containerClassName="lg:col-span-8" className="flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={activeSession ? 'sage' : 'lavender'}>
                  {activeSession ? 'Active Check-In Session' : 'No Active Journey'}
                </Badge>
                {activeSession && (
                  <span className="text-xs text-[var(--text-muted)]">
                    Last pulse: {formatTimestamp(activeSession.lastHeartbeatAt)}
                  </span>
                )}
              </div>
              <h2 className="mt-2 font-display text-xl font-bold">
                {activeSession
                  ? `Heading to ${activeSession.destinationName || 'Pune Corridor'}`
                  : 'Ready when you head out'}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {activeSession
                  ? `Battery ${activeSession.lastKnownLocation?.batteryLevelPercent ?? 82}% · Foreground location sharing scoped to selected circles.`
                  : 'Open a timed check-in or trigger discreet Yellow Ping / Red SOS whenever needed.'}
              </p>
            </div>
            <LinkButton to="/dashboard/device-continuity" variant="ghost" size="sm"><Activity className="h-4 w-4" /> Continuity</LinkButton>
          </div>
          <div className="border-t border-[var(--border)] pt-4 flex flex-wrap items-center justify-between gap-3">
            <EmergencyControls sessionId={activeSession?.id} />
          </div>
        </Interactive3DCard>

        {/* Trusted Contacts Card (4 cols) */}
        <Card className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Trusted Contacts</h2>
            <Link to="/dashboard/safety-circles" className="text-xs font-semibold text-[var(--primary)]">
              Manage
            </Link>
          </div>
          {contactsLoading ? (
            <p className="text-sm text-[var(--text-muted)]">Loading trusted contacts…</p>
          ) : contacts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">
              {firebaseUser
                ? 'No trusted contacts added yet. Add friends or family in Safety Circles.'
                : 'Sign in to view your encrypted-access trusted contacts.'}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {contacts.slice(0, 3).map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--text)]">{c.name}</p>
                    <p className="text-[var(--text-muted)]">{c.relationship} · {c.phoneNumber}</p>
                  </div>
                  <Badge tone={c.isPrimaryEmergencyContact ? 'magenta' : 'sage'}>
                    {c.isPrimaryEmergencyContact ? 'Primary' : 'Circle'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Live Map Preview (7 cols) + Route Comparison Radar (5 cols) */}
        <div className="lg:col-span-7">
          <div className="space-y-2">
            <PuneSafetyMap heightClass="h-[340px]" compact />
            <div className="flex justify-end">
              <Link to="/dashboard/explore" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)]">
                Open full route explorer <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <RouteComparisonRadar />
        </div>

        {/* Community Feed Preview (6 cols) + Upcoming Events & Pods (6 cols) */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[var(--primary)]" />
              <h2 className="font-display text-lg font-bold">Community Feed</h2>
            </div>
            <Link to="/dashboard/community" className="text-xs font-semibold text-[var(--primary)]">
              View all
            </Link>
          </div>
          {posts.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No community posts available yet.</p>
          ) : (
            <div className="space-y-3">
              {posts.slice(0, 3).map((post) => (
                <div key={post.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                  <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                    <span>{post.isAnonymous ? post.anonymousAlias || 'Verified Member' : post.authorName || 'Member'}</span>
                    <span>+{post.score} votes · {post.commentCount} comments</span>
                  </div>
                  <p className="mt-1 font-display text-sm font-bold">{post.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)] line-clamp-2">{post.content}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#528573]" />
              <h2 className="font-display text-lg font-bold">Upcoming Events &amp; Walks</h2>
            </div>
            <Link to="/dashboard/events" className="text-xs font-semibold text-[var(--primary)]">
              See schedule
            </Link>
          </div>
          {events.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No upcoming events scheduled yet.</p>
          ) : (
            <div className="space-y-3">
              {events.slice(0, 3).map((ev) => (
                <div key={ev.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold">{ev.title}</p>
                    <Badge tone="sage">{ev.registeredCount}/{ev.capacity}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {ev.locationName} · {formatTimestamp(ev.startTime)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Contribution Activity (6 cols) + Referral QR & Vouching (6 cols) */}
        <div className="lg:col-span-6">
          <ContributionHeatmap />
        </div>

        <div className="lg:col-span-6 grid gap-6 sm:grid-cols-2">
          <Card className="flex flex-col items-center justify-between text-center">
            <div className="w-full flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Referral QR</h2>
              <Link to="/dashboard/referrals" className="text-xs font-semibold text-[var(--primary)]">
                New invite
              </Link>
            </div>
            <div className="my-3 rounded-2xl bg-white p-2.5 border border-[var(--border)]">
              <QRCodeSVG value={referralUrl} size={104} fgColor="#1A0C42" bgColor="#FFFFFF" />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Invite trusted friends to join your commute circle.
            </p>
          </Card>

          <Card className="flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold">Peer Vouching</h2>
                <Shield className="h-4 w-4 text-[#528573]" />
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-[var(--primary)]">
                {trust?.karmaPoints ?? profile?.karmaPoints ?? 10} pts
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Tier: {trust?.trustTier ?? 'Community Member'} · {trust?.vouchesGiven.length ?? 0} vouches recorded
              </p>
            </div>
            <LinkButton to="/dashboard/trust" variant="outline" size="sm" className="mt-4 w-full">Vouch for a Peer</LinkButton>
          </Card>
        </div>

        {/* Watermelon UI Expandable Quick Action Placards (12 cols) */}
        <div className="lg:col-span-12 grid gap-4 md:grid-cols-3">
          <PlacardCard
            title="Report Infrastructure Barrier"
            subtitle="Log broken lights, footpaths, or transit access."
            icon={<FileText className="h-5 w-5" />}
          >
            <p className="mb-3">Submit verified Pune corridor reports directly to civic tracking or open the multilingual Gemini draft tool.</p>
            <LinkButton to="/dashboard/reports" size="sm">Open Civic Reports</LinkButton>
          </PlacardCard>

          <PlacardCard
            title="Voice & Multilingual AI"
            subtitle="Draft in Marathi, Hindi, or English."
            icon={<Mic className="h-5 w-5" />}
          >
            <p className="mb-3">Use browser speech recognition + Gemini structuring. ElevenLabs synthesis remains explicitly simulated.</p>
            <LinkButton to="/dashboard/voice" size="sm" variant="plum">Open Voice Studio</LinkButton>
          </PlacardCard>

          <PlacardCard
            title="Private Evidence Vault"
            subtitle="Owner-only encrypted notes & retention."
            icon={<Lock className="h-5 w-5" />}
          >
            <p className="mb-3">Strictly isolated to your authenticated UID with custom retention windows and one-click permanent deletion.</p>
            <LinkButton to="/dashboard/vault" size="sm" variant="outline">Open Vault</LinkButton>
          </PlacardCard>
        </div>
      </div>
    </DashboardLayout>
  );
}

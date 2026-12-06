import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Award, CheckCircle2, QrCode, Shield } from 'lucide-react';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { Badge, Button, Card, Input, Select, StatusNotice, Textarea } from '@/components/ui/Primitives';
import { CivicActivityAreaChart, ContributionHeatmap } from '@/components/charts/LazyNirbhayaCharts';
import { formatTimestamp } from '@/lib/utils';
import { nirbhayaApi } from '@/services/api';
import { useAuth } from '@/stores/authStore';

export function TrustPage() {
  const { firebaseUser } = useAuth();
  const qc = useQueryClient();
  const [targetIdentifier, setTargetIdentifier] = useState('');
  const [relationship, setRelationship] = useState<'commute_companion' | 'neighbourhood_peer' | 'campus_circle' | 'community_host'>('commute_companion');
  const [context, setContext] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: summary } = useQuery({
    queryKey: ['trust-summary', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getTrustSummary(),
    enabled: Boolean(firebaseUser),
  });

  const handleVouch = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await nirbhayaApi.createVouch({ targetIdentifier, relationship, context });
      setTargetIdentifier('');
      setContext('');
      setFeedback('Peer vouch recorded and +5 karma added.');
      qc.invalidateQueries({ queryKey: ['trust-summary'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to submit vouch.');
    }
  };

  return (
    <DashboardLayout>
      <div>
        <Badge tone="sage">Peer Trust &amp; Karma</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Trust Tiers &amp; Peer Vouching</h1>
      </div>

      <StatusNotice tone="amber">
        <strong>Identity Boundary:</strong>{' '}
        {summary?.identityProviderNote ??
          'Aadhaar and institutional identity verification remain approval-required. Community trust currently reflects peer vouches and contribution karma.'}
      </StatusNotice>

      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Your Standing</h2>
            <Shield className="h-5 w-5 text-[#528573]" />
          </div>
          <div className="rounded-2xl bg-[var(--surface-soft)] p-4 border border-[var(--border)]">
            <p className="text-xs text-[var(--text-muted)]">Current Trust Tier</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-[var(--primary)]">
              {summary?.trustTier ?? 'Community Member'}
            </p>
            <p className="mt-1 text-sm font-semibold">{summary?.karmaPoints ?? 10} contribution karma points</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              External ID verification: {summary?.verificationStatus ?? 'unverified'}
            </p>
          </div>

          <form onSubmit={handleVouch} className="space-y-3">
            <h3 className="font-display text-base font-bold">Vouch for a Peer</h3>
            <Input
              value={targetIdentifier}
              onChange={(e) => setTargetIdentifier(e.target.value)}
              placeholder="Peer handle or name (e.g. @sana_pune)"
              required
            />
            <Select value={relationship} onChange={(e) => setRelationship(e.target.value as typeof relationship)}>
              <option value="commute_companion">Metro / Bus Commute Companion</option>
              <option value="neighbourhood_peer">Neighbourhood Peer</option>
              <option value="campus_circle">Campus Circle</option>
              <option value="community_host">Community Event Host</option>
            </Select>
            <Textarea
              rows={3}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="How do you know this commuter?"
              required
              minLength={5}
            />
            <Button type="submit" disabled={!firebaseUser} className="w-full">
              Record Peer Vouch (+5 Karma)
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-bold">Recorded Vouches</h2>
          {!summary || summary.vouchesGiven.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No vouches recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {summary.vouchesGiven.map((v) => (
                <div key={v.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <Badge tone="lavender">{v.relationship.replace(/_/g, ' ')}</Badge>
                    <span>{formatTimestamp(v.createdAt)}</span>
                  </div>
                  <p className="mt-2 font-display font-bold">{v.targetIdentifier}</p>
                  <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{v.context}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function ReferralsPage() {
  const { firebaseUser } = useAuth();
  const qc = useQueryClient();
  const [label, setLabel] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: summary } = useQuery({
    queryKey: ['trust-summary', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getTrustSummary(),
    enabled: Boolean(firebaseUser),
  });

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const invite = await nirbhayaApi.createReferral({ inviteeLabel: label || undefined, channel: 'qr' });
      setLabel('');
      setFeedback(`Generated referral code ${invite.code}`);
      qc.invalidateQueries({ queryKey: ['trust-summary'] });
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to generate referral.');
    }
  };

  const latestCode = summary?.referrals?.[0]?.code ?? 'NBH-PUNE2026';
  const inviteUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/register?invite=${latestCode}` : `/register?invite=${latestCode}`;

  return (
    <DashboardLayout>
      <div>
        <Badge tone="magenta">Circle Invitations</Badge>
        <h1 className="mt-1 font-display text-3xl font-extrabold">Referrals &amp; QR Invitations</h1>
      </div>
      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 flex flex-col items-center text-center space-y-4">
          <div className="rounded-3xl bg-white p-4 border border-[var(--border)]">
            <QRCodeSVG value={inviteUrl} size={180} fgColor="#241B37" bgColor="#FFFFFF" />
          </div>
          <div>
            <p className="font-mono text-sm font-bold text-[var(--primary)]">{latestCode}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)] break-all">{inviteUrl}</p>
          </div>
          <form onSubmit={handleGenerate} className="w-full space-y-2.5 pt-2 border-t border-[var(--border)]">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Optional label (e.g. Hostel Wing B)" />
            <Button type="submit" disabled={!firebaseUser} className="w-full">
              <QrCode className="h-4 w-4" /> Generate Fresh Invite QR
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-lg font-bold">Issued Invitations</h2>
          {!summary || summary.referrals.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Generate an invite to share with your trusted commute circle.</p>
          ) : (
            summary.referrals.map((ref) => (
              <div key={ref.id} className="flex items-center justify-between rounded-2xl border border-[var(--border)] px-4 py-3 text-sm">
                <div>
                  <p className="font-mono font-bold">{ref.code}</p>
                  <p className="text-xs text-[var(--text-muted)]">{ref.inviteeLabel || 'General Circle Invite'}</p>
                </div>
                <Badge tone="sage">{ref.status}</Badge>
              </div>
            ))
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function ContributionsPage() {
  const { profile } = useAuth();
  return (
    <DashboardLayout>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="sage">Civic &amp; Community Impact</Badge>
          <h1 className="mt-1 font-display text-3xl font-extrabold">Your Contributions &amp; Karma</h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-bold">
          <Award className="h-4 w-4 text-[var(--primary)]" />
          <span>{profile?.karmaPoints ?? 10} Karma</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ContributionHeatmap />
        <CivicActivityAreaChart />
      </div>

      <Card className="flex items-center gap-3">
        <CheckCircle2 className="h-5 w-5 text-[#528573]" />
        <p className="text-sm text-[var(--text-secondary)]">
          Verified report confirmations, peer vouches, and scheduled check-in completions contribute to your community trust tier.
        </p>
      </Card>
    </DashboardLayout>
  );
}

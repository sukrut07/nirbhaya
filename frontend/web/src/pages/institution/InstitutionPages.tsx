import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { InstitutionLayout } from '@/layouts/InstitutionLayout';
import { Badge, Button, Card, Input, Select, StatusNotice } from '@/components/ui/Primitives';
import {
  CaseLifecycleFunnel,
  CivicActivityAreaChart,
  StatusDonutChart,
  WardStackedBarChart,
} from '@/components/charts/LazyNirbhayaCharts';
import { PuneSafetyMap } from '@/components/maps/LazyPuneSafetyMap';
import { nirbhayaApi } from '@/services/api';
import { useAuth } from '@/stores/authStore';

export function InstitutionDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const isCivicSteward = Boolean(profile?.roles.includes('civic_agent') || profile?.roles.includes('admin'));
  const { data: civic, isError: civicError, error: civicErr } = useQuery({
    queryKey: ['civic-dashboard', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getCivicDashboard('pmc-west-ward'),
    enabled: Boolean(firebaseUser && isCivicSteward),
  });

  const isIllustrativeFallback = !civic?.aggregatedMetrics;
  const metrics = civic?.aggregatedMetrics ?? {
    totalReports: 48,
    resolvedRatePercent: 58,
    byStatus: { submitted: 8, acknowledged: 12, in_progress: 9, resolved: 19 },
    byIssueType: { broken_streetlight: 18, broken_footpath: 14, dark_stretch: 16 },
  };

  return (
    <InstitutionLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="lavender">Pune Municipal Corporation · West Ward</Badge>
          <h1 className="mt-1 font-display text-3xl font-extrabold">Institutional Civic Overview</h1>
        </div>
        {isIllustrativeFallback && <Badge tone="amber">Illustrative fallback preview</Badge>}
      </div>

      {civicError && (
        <StatusNotice tone="amber">
          {civicErr instanceof Error ? civicErr.message : 'Unable to fetch live municipal telemetry from backend.'}
        </StatusNotice>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-[var(--text-muted)]">Aggregated Reports</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{metrics.totalReports}</p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--text-muted)]">Resolution Rate</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-[#528573]">{metrics.resolvedRatePercent}%</p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--text-muted)]">In Progress</p>
          <p className="mt-1 font-display text-3xl font-extrabold text-[var(--primary)]">{metrics.byStatus.in_progress ?? 0}</p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--text-muted)]">Verified Closed</p>
          <p className="mt-1 font-display text-3xl font-extrabold">{metrics.byStatus.resolved ?? 0}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <StatusDonutChart byStatus={metrics.byStatus} />
        <WardStackedBarChart />
      </div>
    </InstitutionLayout>
  );
}

export function InstitutionCasesPage() {
  const { firebaseUser, profile } = useAuth();
  const isCivicSteward = Boolean(profile?.roles.includes('civic_agent') || profile?.roles.includes('admin'));
  const qc = useQueryClient();
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: civic } = useQuery({
    queryKey: ['civic-dashboard', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.getCivicDashboard('pmc-west-ward'),
    enabled: Boolean(firebaseUser && isCivicSteward),
  });

  const { data: reports = [] } = useQuery({
    queryKey: ['inst-reports', firebaseUser?.uid],
    queryFn: () => nirbhayaApi.listReports(),
    enabled: Boolean(firebaseUser && isCivicSteward),
  });

  return (
    <InstitutionLayout>
      <h1 className="font-display text-3xl font-extrabold">Civic Action Cases</h1>
      {feedback && <StatusNotice tone="sage">{feedback}</StatusNotice>}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 space-y-3">
          <h2 className="font-display text-lg font-bold">Open Ward Cases</h2>
          {(civic?.recentCases ?? []).length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">No active cases assigned in pmc-west-ward yet.</p>
          ) : (
            (civic?.recentCases ?? []).map((c) => (
              <div key={c.id} className="rounded-2xl border border-[var(--border)] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-mono text-sm">{c.caseNumber}</strong>
                  <Badge tone={c.status === 'closed' ? 'sage' : 'magenta'}>{c.status}</Badge>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Issue: {c.issueType.replace(/_/g, ' ')} · Officer: {c.assignedOfficerName || 'Unassigned'}
                </p>
                {c.status !== 'closed' && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Resolution evidence note"
                      className="max-w-xs"
                    />
                    <Button
                      size="sm"
                      variant="sage"
                      onClick={async () => {
                        try {
                          await nirbhayaApi.updateCivicCase(c.id, {
                            status: 'closed',
                            resolutionNotes: notes || 'Verified municipal remediation completed.',
                          });
                          setFeedback(`Case ${c.caseNumber} closed.`);
                          qc.invalidateQueries({ queryKey: ['civic-dashboard'] });
                        } catch (err) {
                          setFeedback(err instanceof Error ? err.message : 'Requires civic_agent or admin role.');
                        }
                      }}
                    >
                      Verify &amp; Close
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-lg font-bold">Unassigned Reports</h2>
          {reports.filter((r) => r.civicStatus === 'submitted').slice(0, 5).map((r) => (
            <div key={r.id} className="rounded-2xl border border-[var(--border)] p-3.5 space-y-2">
              <p className="font-display font-bold text-sm">{r.title}</p>
              <p className="text-xs text-[var(--text-muted)]">{r.locationName}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  try {
                    await nirbhayaApi.createCivicCase({
                      reportId: r.id,
                      organisationId: 'pmc-west-ward',
                      assignedOfficerName: 'Kiran Joshi',
                      priority: 'high',
                    });
                    setFeedback(`Opened civic case for ${r.title}`);
                    qc.invalidateQueries({ queryKey: ['civic-dashboard'] });
                    qc.invalidateQueries({ queryKey: ['inst-reports'] });
                  } catch (err) {
                    setFeedback(err instanceof Error ? err.message : 'Requires civic_agent or admin role.');
                  }
                }}
              >
                Assign to West Ward
              </Button>
            </div>
          ))}
        </Card>
      </div>
    </InstitutionLayout>
  );
}

export function InstitutionAnalyticsPage() {
  return (
    <InstitutionLayout>
      <h1 className="font-display text-3xl font-extrabold">Ward Analytics &amp; Lifecycles</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <CaseLifecycleFunnel />
        <CivicActivityAreaChart />
      </div>
      <WardStackedBarChart />
    </InstitutionLayout>
  );
}

export function InstitutionMapPage() {
  return (
    <InstitutionLayout>
      <h1 className="font-display text-3xl font-extrabold">Aggregated Infrastructure Map</h1>
      <p className="text-sm text-[var(--text-muted)]">
        Shows quantized civic hotspots and public assistance locations only—individual user locations are never plotted.
      </p>
      <PuneSafetyMap heightClass="h-[480px]" />
    </InstitutionLayout>
  );
}

export function InstitutionImpactPage() {
  const { data: modelInfo } = useQuery({
    queryKey: ['model-info'],
    queryFn: () => nirbhayaApi.getModelInfo(),
  });
  const { data: benchmarks } = useQuery({
    queryKey: ['benchmarks'],
    queryFn: () => nirbhayaApi.getBenchmarkSummary(),
  });

  return (
    <InstitutionLayout>
      <h1 className="font-display text-3xl font-extrabold">Civic Impact &amp; AI Governance</h1>
      <StatusNotice tone="amber">
        <strong>Boundary Reminder:</strong> Offline synthetic scenario metrics are strictly separated from live pilot field outcomes.
      </StatusNotice>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-lg font-bold">Model Governance Invariants</h2>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-[var(--surface-soft)] p-4 text-xs">
            {JSON.stringify(modelInfo ?? {}, null, 2)}
          </pre>
        </Card>
        <Card>
          <h2 className="font-display text-lg font-bold">Historical Benchmark Summary</h2>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-[var(--surface-soft)] p-4 text-xs">
            {JSON.stringify(benchmarks ?? {}, null, 2)}
          </pre>
        </Card>
      </div>
    </InstitutionLayout>
  );
}

import { useQuery } from '@tanstack/react-query';
import { Activity, BookOpen, CheckCircle2, ExternalLink, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { InlineAction } from '@/components/ui/InteractionControls';
import { EvaluationEvidenceCharts } from '@/components/charts/LazyNirbhayaCharts';
import { PublicLayout } from '@/layouts/PublicLayout';
import { Badge, Card, LinkButton, StatusNotice } from '@/components/ui/Primitives';
import { nirbhayaApi, resolveBackendUrl } from '@/services/api';

const REPO_URL = 'https://github.com/Sushrut-Kale/metrodemo';

export function EvaluationPortalPage() {
  const { data: sys, isError: sysError, error: sysErr, refetch } = useQuery({
    queryKey: ['system-status'],
    queryFn: () => nirbhayaApi.getSystemStatus(),
  });
  const { data: featuresData } = useQuery({
    queryKey: ['features-json'],
    queryFn: () => nirbhayaApi.getPrototypeFeatures(),
  });
  const { data: evalData } = useQuery({
    queryKey: ['eval-json'],
    queryFn: () => nirbhayaApi.getPrototypeEvaluation(),
  });
  const backendEvalUrl = resolveBackendUrl('/evaluation');

  const features = featuresData?.features ?? [];
  const verifiedCount = features.filter((f) => f.status === 'verified').length;
  const sandboxCount = features.filter((f) => f.status === 'sandbox').length;
  const otherCount = Math.max(0, features.length - verifiedCount - sandboxCount);

  const evalResults = (evalData?.results ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const geminiStatus = String(evalResults.gemini?.status ?? 'not_run');
  const jestPassed = evalResults.jest?.passed !== undefined ? `${String(evalResults.jest.passed)} passed` : 'Not run';
  const browserPassed = evalResults.browser?.passed !== undefined ? `${String(evalResults.browser.passed)} passed` : 'Not run';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="sage">Verification &amp; System Diagnostics</Badge>
            <h1 className="mt-1 font-display text-3xl font-extrabold">Evaluation, Features &amp; Live Connectivity</h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Reproducible engineering evidence backed directly by <code className="font-mono text-xs">FEATURES.json</code> and <code className="font-mono text-xs">EVALUATION.json</code>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/docs" variant="outline" size="sm">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Documentation portal
            </LinkButton>
            <LinkButton to="/demo" variant="primary" size="sm">Interactive sandbox</LinkButton>
            {backendEvalUrl && (
              <a href={backendEvalUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] underline">
                Backend evaluation <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] underline">
              Source repository <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {sysError && (
          <StatusNotice tone="amber">
            <strong>Backend Diagnostics Unavailable:</strong>{' '}
            {sysErr instanceof Error ? sysErr.message : 'Connect VITE_API_BASE_URL to fetch live backend connectivity and evidence artifacts.'}
          </StatusNotice>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-sm">
          <Card className="p-4">
            <p className="text-xs text-[var(--text-muted)]">Registered Features</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{features.length}</p>
            <p className="text-[11px] text-[var(--text-muted)]">{verifiedCount} verified · {sandboxCount} sandbox · {otherCount} partial/gated</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[var(--text-muted)]">Jest Unit &amp; API</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{jestPassed}</p>
            <p className="text-[11px] text-[var(--text-muted)]">Mocked provider + route state transitions</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[var(--text-muted)]">Playwright Browser</p>
            <p className="mt-1 font-display text-2xl font-extrabold">{browserPassed}</p>
            <p className="text-[11px] text-[var(--text-muted)]">7 viewport widths + WCAG A/AA</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[var(--text-muted)]">Gemini SafetyBench</p>
            <p className="mt-1 font-display text-2xl font-extrabold uppercase">{geminiStatus}</p>
            <p className="text-[11px] text-[var(--text-muted)]">24 synthetic EN/MR/HI cases</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-[var(--text-muted)]">Security Policy Rules</p>
            <p className="mt-1 font-display text-2xl font-extrabold">
              {evalResults.firebasePolicies?.passed !== undefined ? `${String(evalResults.firebasePolicies.passed)} passed` : String(evalResults.firebasePolicies?.status ?? 'not_run')}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">Real Firestore &amp; Storage Emulators</p>
          </Card>
        </div>

        <InlineAction label="Live runtime connectivity" icon={<Activity size={18} aria-hidden="true" />} actionText="Run check" onAction={async () => {
          const { data } = await refetch({ throwOnError: true });
          return `API ${data?.api ?? 'unavailable'} · Database ${data?.database ?? 'unavailable'}`;
        }} />

        <Card>
          <h2 className="font-display text-lg font-bold">Runtime details</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-4 text-sm">
            <div className="rounded-2xl bg-[var(--surface-soft)] p-3 border border-[var(--border)]">
              <p className="text-xs text-[var(--text-muted)]">Express API</p>
              <p className="font-bold">{sys?.api ?? (sysError ? 'unavailable' : 'checking…')}</p>
            </div>
            <div className="rounded-2xl bg-[var(--surface-soft)] p-3 border border-[var(--border)]">
              <p className="text-xs text-[var(--text-muted)]">Database ({sys?.databaseMode ?? '—'})</p>
              <p className="font-bold">{sys?.database ?? (sysError ? 'unavailable' : 'checking…')}</p>
            </div>
            <div className="rounded-2xl bg-[var(--surface-soft)] p-3 border border-[var(--border)]">
              <p className="text-xs text-[var(--text-muted)]">Gemini Provider</p>
              <p className="font-bold">{sys?.geminiConfigured ? 'Configured' : 'Fallback / Unconfigured'}</p>
            </div>
            <div className="rounded-2xl bg-[var(--surface-soft)] p-3 border border-[var(--border)]">
              <p className="text-xs text-[var(--text-muted)]">Build Commit</p>
              <p className="font-mono font-bold">{sys?.buildCommit ?? '—'}</p>
            </div>
          </div>
        </Card>

        <EvaluationEvidenceCharts features={features} evaluation={evalData} />

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">
              Canonical Feature Register ({features.length} capabilities)
            </h2>
            <div className="flex flex-wrap gap-3 text-xs font-semibold text-[var(--primary)]">
              <Link to="/roadmap">View roadmap</Link>
              <Link to="/docs/limitations">View known limitations</Link>
              <a href="/evidence/features.json">Raw FEATURES.json</a>
            </div>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Expand any capability below to inspect verified source paths, test references, API endpoints, and honest boundaries.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {features.map((f) => {
              const sourceList = Array.isArray(f.source) ? (f.source as string[]) : [];
              const testList = Array.isArray(f.tests) ? (f.tests as string[]) : [];
              return (
                <details key={String(f.id)} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs space-y-2">
                  <summary className="cursor-pointer list-none space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-mono">{String(f.id)} · {String(f.module ?? '')} ({String(f.priority ?? '')})</strong>
                      <Badge tone={f.status === 'verified' ? 'sage' : f.status === 'sandbox' ? 'magenta' : 'lavender'}>
                        {String(f.status)}
                      </Badge>
                    </div>
                    <p className="font-semibold text-sm text-[var(--text)]">{String(f.name)}</p>
                    <p className="text-[var(--text-muted)]">{String(f.limitations)}</p>
                  </summary>
                  <div className="border-t border-[var(--border)] pt-2 space-y-1 text-[11px] text-[var(--text-secondary)]">
                    <p>{String(f.description ?? '')}</p>
                    {f.endpoint ? <p><strong>API:</strong> <code className="font-mono">{String(f.endpoint)}</code></p> : null}
                    {f.frontend ? <p><strong>Routes:</strong> {String(f.frontend)}</p> : null}
                    <p><strong>Source:</strong> {sourceList.length ? sourceList.join(', ') : 'Pending external integration'}</p>
                    <p><strong>Tests:</strong> {testList.length ? testList.join(', ') : 'Pending automated run'}</p>
                    <p><strong>Security &amp; Store:</strong> {String(f.security ?? '')} · {String(f.dataStore ?? '')}</p>
                  </div>
                </details>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--sage)]" aria-hidden="true" /> Recorded Evidence Snapshot
            </h2>
            <a href="/evidence/evaluation.json" className="text-xs font-semibold text-[var(--primary)] underline">Open EVALUATION.json</a>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-[var(--surface-soft)] p-4 text-xs">
            {JSON.stringify(evalData ?? {}, null, 2)}
          </pre>
        </Card>
      </div>
    </PublicLayout>
  );
}

export function RoadmapPage() {
  const milestones = [
    { q: 'P0 · Essential Demonstration & Verified Core', state: 'Verified / Active', items: ['Standalone civic sandbox & independent closure (CIVIC-001..005)', 'EXIF-stripped multimodal Gemini drafting + SafetyBench fixtures (AI-001, AI-002, AI-005)', 'Firestore & Storage Emulator security rules + Playwright WCAG A/AA across 320–1600px'] },
    { q: 'P1 · Product Differentiation & Interactive Web Experience', state: 'Active', items: ['React 19 + Vite SPA (/ , /dashboard/*, /institution/*, /docs, /evaluation)', 'Three.js 3D hero scene, interactive consent presets & Leaflet / Google Maps / 3D Orbit switcher', 'Community forums, commute pods, walk events & peer vouching against local Firebase Emulators'] },
    { q: 'P2 · Governed Pilot & Approval-Gated Production Rollout', state: 'Approval Gated', items: ['Live ElevenLabs voice room & multilingual human benchmark review', 'Authorised Aadhaar/campus SSO, commercial SMS gateways & 112 CAD partnerships', 'Verified Cloud Run / Vercel HTTPS deployment & longitudinal field impact measurement'] },
  ];
  return (
    <PublicLayout>
      <div className="mx-auto max-w-5xl px-4 py-14 md:px-8 space-y-6">
        <Badge tone="lavender">Product Roadmap (plan.md)</Badge>
        <h1 className="font-display text-4xl font-extrabold">Implementation &amp; Pilot Milestones</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Full milestone definitions, dependencies, and approval requirements live in <code className="font-mono text-xs">plan.md</code> at the repository root.
        </p>
        <div className="space-y-4">
          {milestones.map((m) => (
            <Card key={m.q} className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-display text-xl font-bold">{m.q}</h2>
                <Badge tone={m.state.includes('Verified') ? 'sage' : m.state === 'Active' ? 'magenta' : 'amber'}>{m.state}</Badge>
              </div>
              <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                {m.items.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2F7D65]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

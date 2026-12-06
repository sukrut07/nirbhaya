import { Link, useParams } from 'react-router-dom';
import { BookOpen, ExternalLink, FileCode2, Shield } from 'lucide-react';
import { PublicLayout } from '@/layouts/PublicLayout';
import { Badge, Card, LinkButton } from '@/components/ui/Primitives';

const REPO = 'https://github.com/sukrut07/nirbhaya/blob/main';

interface DocSection {
  slug: string;
  title: string;
  rootFile: string;
  summary: string;
  highlights: string[];
}

const DOC_SECTIONS: DocSection[] = [
  {
    slug: 'architecture',
    title: 'Architecture & Data Flows',
    rootFile: 'ARCHITECTURE.md',
    summary: 'Dual-surface modular monolith pairing an isolated zero-credential civic sandbox (/api/prototype/*) with the full Firebase-backed product platform (/api/v1/*) and React 19 SPA.',
    highlights: [
      '11 documented Mermaid architecture & state-machine diagrams with text alternatives.',
      'Strictly separates LLM drafting from deterministic SOS escalation and five-role civic closure.',
      'Supports Vercel SPA, Cloud Run sandbox container, and Firebase Gen 2 Functions deployment targets.',
    ],
  },
  {
    slug: 'features',
    title: 'Features Traceability Matrix',
    rootFile: 'FEATURES_MATRIX.md',
    summary: 'Tracks 24 inspectable capabilities from FEATURES.json with transparent verification status (9 verified, 2 implemented, 3 sandbox simulation, 5 partial, 2 blocked config, 2 approval-gated, 1 planned).',
    highlights: [
      'Maps every capability ID (CIVIC-*, AI-*, GUARD-*, PRIV-*, COMM-*, WEB-*, EVAL-*, OPS-*) to exact source files and tests.',
      'Explicitly separates in-workspace sandbox simulations from real-world integrations.',
    ],
  },
  {
    slug: 'api',
    title: 'API Contracts & Routes',
    rootFile: 'API_AND_ROUTES.md',
    summary: 'Complete reference covering every React route, standalone dashboard path, /api/prototype/* sandbox endpoint, /api/system/* probe, and /api/v1/* product endpoint.',
    highlights: [
      'Unified machine-readable OpenAPI 3.1 specification published at /openapi.json and root openapi.json.',
      'Documents Zod request schemas, HttpOnly workspace cookies, Firebase JWT verification, and error envelopes.',
    ],
  },
  {
    slug: 'gemini',
    title: 'Gemini AI Integration & SafetyBench',
    rootFile: 'GEMINI.md',
    summary: 'Documents createGeminiProvider (src/prototype/gemini.ts) and prior-work AIService (src/services/ai.service.ts), prompt constraints, image sanitization, and SafetyBench 24-case evaluation.',
    highlights: [
      'Uploads decoded & re-encoded via sharp (<=1280px JPEG, EXIF/GPS stripped) prior to inference.',
      'Strict JSON schema output (category, summary, observation | null, unknowns) with 12s timeout & manual fallback.',
      'Zero tool calling, zero dispatch authority, and no biometric gender inference.',
    ],
  },
  {
    slug: 'security',
    title: 'Security, Privacy & Threat Model',
    rootFile: 'SECURITY_PRIVACY.md',
    summary: 'Details zero-trust Firebase Auth verification, Phase 12 moderator boundary remediation in firestore.rules, owner-only Storage rules, and a 12-threat security matrix.',
    highlights: [
      'Moderators cannot read user safetySessions, locationUpdates, emergencyAlerts, or trustedContacts.',
      'Consent-scoped Friends-First & Red-only parent permissions with immediate revoke_friend enforcement.',
      '48-hour DataErasureService deletion queue and 3-decimal (~110m) coordinate quantization.',
    ],
  },
  {
    slug: 'testing',
    title: 'Testing, QA & Evidence Ledger',
    rootFile: 'TESTING_AND_QA.md',
    summary: 'Reproducible verification spanning Jest unit/API suites, Playwright + Axe WCAG A/AA browser checks, real Firebase Emulator policy rules, Lighthouse lab audits, and SafetyBench.',
    highlights: [
      'Emulates Firestore (port 8180) and Storage (port 9299) Security Rules with synthetic accounts.',
      'Verifies 7 responsive viewport widths (320px–1600px), opt-in geolocation, and zero unsolicited SOS calls.',
    ],
  },
  {
    slug: 'limitations',
    title: 'Known Engineering Limitations',
    rootFile: 'LIMITATIONS.md',
    summary: 'Transparent disclosure of browser PWA background freezing, powered-off phone boundaries, unconfigured SMS/Gemini/voice keys, and approval-gated institutional & 112 integrations.',
    highlights: [
      'Explicitly affirms that Nirbhaya does not guarantee personal safety.',
      'Sparse corridors (< 0.3 data coverage) strictly render Unknown rather than False Safe.',
    ],
  },
];

export function DocsPortalPage() {
  const { topic } = useParams<{ topic?: string }>();
  const active = topic ? DOC_SECTIONS.find((s) => s.slug === topic) : undefined;

  return (
    <PublicLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-8 space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <Badge tone="lavender">Public Documentation Portal</Badge>
            <h1 className="font-display text-3xl md:text-4xl font-extrabold">
              {active ? active.title : 'Nirbhaya Technical & Evaluation Documentation'}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              All canonical Markdown, JSON registries, OpenAPI specifications, and crawler discovery files sit directly at the{' '}
              <a href={REPO.replace('/blob/main', '')} target="_blank" rel="noreferrer" className="font-semibold text-[var(--primary)] underline">
                repository root
              </a>{' '}
              and are indexed cleanly for reviewers below.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/evaluation" variant="primary" size="sm">Evaluation Dashboard</LinkButton>
            <LinkButton to="/demo" variant="outline" size="sm">Try /demo Sandbox</LinkButton>
          </div>
        </div>

        <nav aria-label="Documentation topics" className="flex flex-wrap gap-2">
          <Link
            to="/docs"
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
              !active ? 'border-[var(--primary)] bg-[var(--surface-soft)] text-[var(--primary)]' : 'border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            All Documents
          </Link>
          {DOC_SECTIONS.map((sec) => (
            <Link
              key={sec.slug}
              to={`/docs/${sec.slug}`}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                active?.slug === sec.slug
                  ? 'border-[var(--primary)] bg-[var(--surface-soft)] text-[var(--primary)]'
                  : 'border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--primary)]'
              }`}
            >
              {sec.title}
            </Link>
          ))}
        </nav>

        <div className="grid gap-5 md:grid-cols-2">
          {(active ? [active] : DOC_SECTIONS).map((sec) => (
            <Card key={sec.slug} className={active ? 'md:col-span-2 space-y-4' : 'space-y-3'}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-[var(--primary)] font-semibold">{sec.rootFile}</p>
                  <h2 className="font-display text-xl font-bold mt-0.5">{active ? 'Overview & Verified Controls' : sec.title}</h2>
                </div>
                <BookOpen className="h-5 w-5 text-[var(--secondary)] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{sec.summary}</p>
              <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                {sec.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[var(--primary)] shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
              <div className="pt-2 flex flex-wrap gap-3 text-xs font-semibold">
                <a
                  href={`${REPO}/${sec.rootFile}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--primary)] underline"
                >
                  Read {sec.rootFile} on GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                {!active && (
                  <Link to={`/docs/${sec.slug}`} className="text-[var(--secondary)] underline">
                    Focused view
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>

        <Card className="space-y-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" /> Machine-Readable Discovery &amp; Competition Briefs
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            {[
              ['llms.txt', '/llms.txt', 'Concise LLM index'],
              ['llms-full.txt', '/llms-full.txt', 'Consolidated project guide'],
              ['ROBOT.md', '/robot.md', 'Crawler & evidence index'],
              ['ai.txt', '/ai.txt', 'AI evaluator policy'],
              ['humans.txt', '/humans.txt', 'Provenance & stack'],
              ['security.txt', '/.well-known/security.txt', 'RFC 9116 security policy'],
              ['robots.txt', '/robots.txt', 'Web crawler policy'],
              ['PROJECT_MANIFEST.json', '/project-manifest.json', 'Structured metadata'],
              ['openapi.json', '/openapi.json', 'OpenAPI 3.1 contract'],
              ['FEATURES.json', '/evidence/features.json', '24 canonical capabilities'],
              ['EVALUATION.json', '/evidence/evaluation.json', 'Recorded test runs'],
              ['evidence-summary.md', '/evidence-summary.md', 'Evaluation walkthrough brief'],
            ].map(([label, href, desc]) => (
              <a
                key={label}
                href={href}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 hover:border-[var(--primary)] transition"
              >
                <p className="font-mono font-bold text-[var(--text)]">{label}</p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{desc}</p>
              </a>
            ))}
          </div>
          <div className="pt-1 flex flex-wrap gap-4 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[var(--sage)]" aria-hidden="true" /> Additional root docs:
            </span>
            {['DEMO_GUIDE.md', 'FINAL_QA_REPORT.md', 'REQUIREMENTS_AUDIT.md', 'API_DOCUMENTATION.md', 'JUDGING_ALIGNMENT.md', 'INNOVATION.md', 'IMPACT.md', 'BUSINESS_MODEL.md', 'DEMO.md', 'MODEL_CARD.md', 'DATA_CARD.md', 'plan.md'].map((doc) => (
              <a key={doc} href={`${REPO}/${doc}`} target="_blank" rel="noreferrer" className="underline hover:text-[var(--primary)]">
                {doc}
              </a>
            ))}
          </div>
        </Card>
      </div>
    </PublicLayout>
  );
}

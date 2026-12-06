import { useState } from 'react';
import { Badge, Button, Card, Input, Select, Textarea } from '@/components/ui/Primitives';
import { formatTimestamp } from '@/lib/utils';
import type { PrototypeSegment, PrototypeWorkspaceState } from '@/types/api';
import { actionLabels, categories, segments, statusLabels } from './reportFields';

type Report = PrototypeWorkspaceState['reports'][number];

function exportObservation(report: Report) {
  const packet = {
    source: 'Nirbhaya synthetic civic workspace',
    exportedAt: new Date().toISOString(),
    id: report.id,
    segment: segments[report.segment],
    category: categories[report.category],
    reportedSummary: report.summary,
    observation: report.observation,
    unknowns: report.unknowns,
    reviewStatus: statusLabels[report.status],
    history: report.caseTimeline ?? report.timeline,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `nirbhaya-observation-${report.id}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SandboxReports({ reports, busy, onAction, onDelete }: {
  reports: Report[];
  busy: boolean;
  onAction: (id: string, action: string, note?: string) => void;
  onDelete: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim().normalize().toLowerCase();
  const filtered = reports.filter((report) =>
    [report.summary, segments[report.segment], categories[report.category]].some((value) => value.normalize().toLowerCase().includes(term)),
  );
  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">Report queue</h2>
      <Input aria-label="Search reports" placeholder="Search by condition or segment" value={search} onChange={(event) => setSearch(event.target.value)} />
      {filtered.length === 0 && <p className="text-sm text-[var(--text-muted)]">{term ? 'No matching reports.' : 'This account has no visible reports.'}</p>}
      {[...filtered].reverse().map((report) => (
        <article key={report.id} className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 lang={report.locale} className="font-semibold">{report.summary}</h3>
            <Badge tone={report.status === 'resolved' ? 'sage' : 'lavender'}>{statusLabels[report.status]}</Badge>
          </div>
          <p className="text-sm text-[var(--text-muted)]">{segments[report.segment]} · {categories[report.category]}</p>
          {report.observation && <p lang={report.locale} className="text-sm">{report.observation}</p>}
          {report.unknowns.length > 0 && <p className="text-sm">Uncertain <span lang={report.locale}>{report.unknowns.join(' · ')}</span></p>}
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">Case history</summary>
            <ol className="mt-2 space-y-2 pl-2">
              {(report.caseTimeline ?? report.timeline).map((entry, index) => (
                <li key={index}>
                  <p>{statusLabels[entry.status]} · {formatTimestamp(entry.at)}</p>
                  {'note' in entry && typeof entry.note === 'string' && <p className="text-[var(--text-muted)]">{entry.note}</p>}
                </li>
              ))}
            </ol>
          </details>
          {report.actions.map(({ action, noteRequired }) => (
            <form key={action} className="space-y-2" onSubmit={(event) => {
              event.preventDefault();
              const note = new FormData(event.currentTarget).get('note');
              onAction(report.id, action, typeof note === 'string' ? note.trim() : undefined);
            }}>
              {noteRequired && (
                <label className="block text-xs font-medium">{actionLabels[action]} evidence or reason
                  <Textarea name="note" minLength={8} maxLength={300} rows={2} required className="mt-1" />
                </label>
              )}
              <Button size="sm" variant="outline" type="submit" disabled={busy}>{actionLabels[action]}</Button>
            </form>
          ))}
          <Button size="sm" variant="outline" onClick={() => exportObservation(report)}>Download observation</Button>
          {report.canDelete && <Button size="sm" variant="outline" disabled={busy}
            onClick={() => { if (window.confirm('Delete this synthetic report and its case history?')) onDelete(report.id); }}>Delete report</Button>}
        </article>
      ))}
    </Card>
  );
}

const verified = new Set(['confirmed', 'assigned', 'action_recorded', 'resolved', 'reopened']);

export function SandboxRoutePreview({ reports }: { reports: Report[] }) {
  const [preference, setPreference] = useState('all');
  const relevant = reports.filter(({ status, category }) => verified.has(status) &&
    (preference === 'all' || (preference === 'light' ? category === 'broken_streetlight' : ['access_barrier', 'broken_footpath', 'transit'].includes(category))));
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Route observations</h2>
        <Select aria-label="Route preference" value={preference} onChange={(event) => setPreference(event.target.value)} className="w-auto">
          <option value="all">All observations</option><option value="light">Lighting</option><option value="access">Step-free access</option>
        </Select>
      </div>
      <div className="grid gap-3">
        {(Object.entries(segments) as [PrototypeSegment, string][]).map(([id, label]) => {
          const current = relevant.filter((report) => report.segment === id).reverse();
          const latest = current.find((report) => report.status !== 'resolved') ?? current[0];
          return (
            <div key={id} className="space-y-2 rounded-2xl bg-[var(--surface-soft)] p-3 text-sm">
              <h3 className="font-semibold">{label}</h3>
              {latest ? (
                <>
                  <Badge tone={latest.status === 'resolved' ? 'sage' : 'lavender'}>{statusLabels[latest.status]}</Badge>
                  <p lang={latest.locale}>{latest.summary}</p>
                  <p className="text-xs text-[var(--text-muted)]">Updated {formatTimestamp(latest.timeline.at(-1)?.at)}</p>
                </>
              ) : <p className="text-[var(--text-muted)]">Unknown · No current verified observation</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

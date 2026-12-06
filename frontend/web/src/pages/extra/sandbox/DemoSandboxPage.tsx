import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import '@/pages/public/landing/landing.css';
import { ArrowUpRight } from 'lucide-react';
import { PublicLayout } from '@/layouts/PublicLayout';
import { Badge, Button, Card, Select, StatusNotice, Textarea } from '@/components/ui/Primitives';
import { DeferredViewport, WidgetLoadingFallback } from '@/components/ui/AsyncBoundaries';
import { ApiClientError, nirbhayaApi, resolveBackendUrl } from '@/services/api';
import type { PrototypeWorkspaceState } from '@/types/api';
import { NearbyWorkspace } from '@/components/nearby/LazyNearbyWorkspace';
import { DrawSignature } from './DrawSignature';
import { SandboxJourney } from './SandboxJourney';
import { SandboxReportForm } from './SandboxReportForm';
import { SandboxReports, SandboxRoutePreview } from './SandboxReports';
import { SentinelIncidentView } from './SentinelIncidentView';
import { SentinelIntakePanel } from './SentinelIntakePanel';

const workspaceQuery = ['prototype-state'];

function PrivateNote({ note, busy, onSave, onDelete }: {
  note: PrototypeWorkspaceState['privateNote'];
  busy: boolean;
  onSave: (text: string) => void;
  onDelete: () => void;
}) {
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold">Private practice note</h2>
      <p className="text-sm text-[var(--text-muted)]">Use fictional details. Only the simulated commuter can see this note.</p>
      <form className="space-y-2" onSubmit={(event) => {
        event.preventDefault();
        onSave(String(new FormData(event.currentTarget).get('note') ?? '').trim());
      }}>
        <Textarea aria-label="Private practice note" name="note" defaultValue={note?.text ?? ''} minLength={5} maxLength={500} required rows={3} />
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={busy}>Save note</Button>
          {note && <Button size="sm" variant="outline" disabled={busy} onClick={onDelete}>Delete note</Button>}
        </div>
      </form>
    </Card>
  );
}

export function DemoSandboxPage() {
  const qc = useQueryClient();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean } | null>(null);
  const [resetCount, setResetCount] = useState(0);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const statePath = resolveBackendUrl('/api/prototype/state');
  const inlineWorkspace = statePath !== null && new URL(statePath, window.location.origin).origin === window.location.origin;
  const standaloneUrl = import.meta.env.VITE_SANDBOX_URL?.trim() || resolveBackendUrl('/prototype');
  const { data: state, isFetching, isError, refetch } = useQuery({
    queryKey: workspaceQuery,
    queryFn: nirbhayaApi.prototypeState,
    enabled: inlineWorkspace,
    retry: false,
  });

  async function mutate(operation: () => Promise<PrototypeWorkspaceState | { workspace: PrototypeWorkspaceState; message?: string }>, defaultMessage: string) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setFeedback(null);
    try {
      await qc.cancelQueries({ queryKey: workspaceQuery });
      const result = await operation();
      const workspace = 'workspace' in result ? result.workspace : result;
      const customMsg = 'message' in result && result.message ? result.message : defaultMessage;
      qc.setQueryData(workspaceQuery, workspace);
      setFeedback({ message: customMsg });
      return true;
    } catch (error) {
      if (error instanceof ApiClientError && [401, 404, 410].includes(error.status)) await refetch();
      setFeedback({ message: error instanceof Error ? error.message : 'The sandbox action failed.', error: true });
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const incidents = state?.incidents ?? [];
  const activeIncident = incidents.find((item) => item.id === selectedIncidentId) ?? incidents[incidents.length - 1] ?? null;

  return (
    <PublicLayout appearance="travel">
      <div className="sentinel-workspace mx-auto max-w-7xl space-y-6 px-4 py-8 md:px-8">
        <section className="sentinel-masthead rounded-3xl border border-[var(--border)] p-5 sm:p-8">
          <Badge tone="lavender">Synthetic workspace</Badge>
          <h1 className="mt-2 max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Nirbhaya Sentinel</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Describe a route condition, review the evidence and submit a civic report. Switch sample accounts to follow the report through independent review.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {state && (
              <>
                <Select aria-label="Synthetic account" value={state.actor} disabled={busy} className="w-auto max-w-full"
                  onChange={(event) => {
                    const actor = event.target.value;
                    void mutate(() => nirbhayaApi.prototypeActor(actor), 'Synthetic account switched.');
                  }}>
                  {Object.entries(state.actors).map(([actor, name]) => <option key={actor} value={actor}>{name}</option>)}
                </Select>
                <Button variant="outline" disabled={busy} onClick={async () => {
                  if (window.confirm('Reset this synthetic workspace and delete its contents?') &&
                    await mutate(nirbhayaApi.prototypeReset, 'Sandbox workspace reset.')) setResetCount((count) => count + 1);
                }}>Reset workspace</Button>
              </>
            )}
            {standaloneUrl && <a href={standaloneUrl} className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[var(--primary)] underline underline-offset-4">
              Open standalone workspace <ArrowUpRight aria-hidden="true" size={16} />
            </a>}
          </div>
        </section>
        {!inlineWorkspace && <StatusNotice tone="amber">
          {standaloneUrl ? 'Open the standalone workspace to run the full simulation.' : 'The hosted sandbox URL has not been configured for this deployment.'}
        </StatusNotice>}
        {inlineWorkspace && isError && <StatusNotice tone="amber">
          <p>Unable to open the simulated workspace.</p>
          <Button size="sm" variant="outline" disabled={isFetching} onClick={() => void refetch()}>Retry</Button>
        </StatusNotice>}
        {inlineWorkspace && !state && isFetching && (
          <div className="min-h-[640px]" aria-busy="true">
            <WidgetLoadingFallback label="Opening Sentinel workspace…" heightClass="h-[640px]" />
          </div>
        )}
        <div role="status" className="text-sm" aria-live="polite">
          {feedback && <StatusNotice tone={feedback.error ? 'emergency' : 'sage'}>{feedback.message}</StatusNotice>}
        </div>
        {inlineWorkspace && state && (
          <div key={resetCount} className="space-y-6">
            {state.actor === 'resident' && (
              <div className="space-y-5">
                <SentinelIntakePanel
                  aiAvailable={Boolean(state.sentinelAiAvailable ?? state.aiAvailable)}
                  busy={busy}
                  activeIncident={activeIncident}
                  onAnalyze={async (input, manualFallback) => {
                    return mutate(async () => {
                      const result = manualFallback
                        ? await nirbhayaApi.sentinelManual(input)
                        : await nirbhayaApi.sentinelAnalyze(input);
                      setSelectedIncidentId(result.incident.id);
                      return result.workspace;
                    }, manualFallback ? 'Structured manually through verification and policy checks.' : 'Analyzed by Gemini and verified cleanly.');
                  }}
                />
                {activeIncident && (
                  <SentinelIncidentView
                    incident={activeIncident}
                    busy={busy}
                    onExecuteAction={async (actionType, segment) => {
                      await mutate(async () => {
                        const result = await nirbhayaApi.sentinelExecuteAction(activeIncident.id, {
                          actionType,
                          requestId: crypto.randomUUID(),
                          ...(segment ? { segment } : {}),
                        });
                        return { workspace: result.workspace, message: result.message };
                      }, 'Action recorded.');
                    }}
                    onDelete={async () => {
                      await mutate(async () => {
                        setSelectedIncidentId(null);
                        return nirbhayaApi.sentinelDeleteIncident(activeIncident.id);
                      }, 'Incident record deleted.');
                    }}
                  />
                )}
              </div>
            )}
            {state.analytics && (
              <Card>
                <h2 className="font-semibold">Synthetic ward analytics</h2>
                <p className="mt-2 text-sm">Observations {state.analytics.observed} · Independently closed {state.analytics.independentlyResolved} · Mean time to assignment {
                  state.analytics.meanTimeToAssignmentMs === null ? 'Unavailable' : `${Math.round(state.analytics.meanTimeToAssignmentMs / 1000)} s`
                }</p>
              </Card>
            )}
            <div className={`grid items-start gap-5 ${state.actor === 'resident' ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
                {state.actor === 'resident' && (
                  <SandboxReportForm aiAvailable={state.aiAvailable} busy={busy}
                    onSubmit={(report) => mutate(() => nirbhayaApi.prototypeSubmitReport(report), 'Report submitted for review.')} />
                )}
              <div className="space-y-5">
                <SandboxReports reports={state.reports} busy={busy}
                  onAction={(id, action, note) => void mutate(() => nirbhayaApi.prototypeReportAction(id, { action, note }), 'Report status updated.')}
                  onDelete={(id) => void mutate(() => nirbhayaApi.prototypeDeleteReport(id), 'Report deleted.')} />
                <SandboxRoutePreview reports={state.reports} />
              </div>
              <div className="space-y-5">
                <SandboxJourney key={state.actor} state={state} busy={busy}
                  onStart={(consent) => void mutate(() => nirbhayaApi.prototypeStartJourney(consent), 'Simulated sandbox journey started.')}
                  onAction={(action, message) => mutate(() => nirbhayaApi.prototypeJourneyAction(action, crypto.randomUUID()), message)} />
                {state.actor === 'resident' && (
                  <>
                    <Button variant="outline" disabled={busy || !state.reports.some((report) => report.status !== 'expired')}
                      onClick={() => void mutate(nirbhayaApi.prototypeExpireReports, 'Report expiry simulated.')}>Simulate report expiry</Button>
                    <PrivateNote note={state.privateNote} key={state.privateNote?.updatedAt ?? 0} busy={busy}
                      onSave={(note) => void mutate(() => nirbhayaApi.prototypeSavePrivateNote(note), 'Private note saved.')}
                      onDelete={() => void mutate(nirbhayaApi.prototypeDeletePrivateNote, 'Private note deleted.')} />
                    <DrawSignature />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
        <DeferredViewport rootMargin="0px" placeholder={<WidgetLoadingFallback label="Nearby map & corridor tools load as you scroll…" heightClass="h-[380px]" />}>
          <NearbyWorkspace sample id="sandbox-nearby" />
        </DeferredViewport>
      </div>
    </PublicLayout>
  );
}

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  HelpCircle,
  Phone,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, StatusNotice } from '@/components/ui/Primitives';
import type {
  PrototypeSegment,
  SentinelActionType,
  SentinelIncident,
  SentinelProposedAction,
} from '@/types/api';
import { formatTimestamp } from '@/lib/utils';

const categoryDisplay: Record<SentinelIncident['incidentCategory'], string> = {
  reported_stalking_or_following: 'Reported stalking or following',
  physical_threats: 'Physical threats',
  digital_harassment: 'Digital harassment',
  infrastructure_hazards: 'Infrastructure hazards',
  mobility_disruption: 'Mobility disruption',
  emergency_assistance: 'Emergency assistance',
  accessibility_barriers: 'Accessibility barriers',
  unknown: 'Unknown',
};

const verificationDisplay: Record<SentinelIncident['verificationStatus'], { label: string; tone: 'sage' | 'amber' | 'lavender' | 'neutral' }> = {
  independently_corroborated: { label: 'Independently corroborated', tone: 'sage' },
  partially_corroborated: { label: 'Partially corroborated', tone: 'lavender' },
  media_validated: { label: 'Media validated · uncorroborated claims', tone: 'lavender' },
  conflicting_or_stale: { label: 'Conflicting or stale signals', tone: 'amber' },
  insufficient_evidence: { label: 'Insufficient evidence', tone: 'neutral' },
  unverified_claim: { label: 'Unverified claim', tone: 'amber' },
};

function downloadIncidentPacket(incident: SentinelIncident) {
  const packet = {
    schema: 'nirbhaya-sentinel-packet-v1',
    exportedAt: new Date().toISOString(),
    ...incident,
  };
  const blob = new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `nirbhaya-sentinel-${incident.id}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SentinelIncidentView({
  incident,
  busy,
  onExecuteAction,
  onDelete,
}: {
  incident: SentinelIncident;
  busy: boolean;
  onExecuteAction: (actionType: SentinelActionType, segment?: PrototypeSegment) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [confirmAction, setConfirmAction] = useState<SentinelProposedAction | null>(null);
  const verificationMeta = verificationDisplay[incident.verificationStatus];
  const langAttr = incident.detectedLanguage === 'en' || incident.detectedLanguage === 'mr' || incident.detectedLanguage === 'hi'
    ? incident.detectedLanguage
    : undefined;

  async function triggerAction(action: SentinelProposedAction) {
    if (action.actionType === 'download_emergency_packet') {
      downloadIncidentPacket(incident);
      await onExecuteAction('download_emergency_packet', incident.locationContext.segment ?? undefined);
      return;
    }
    if (action.actionType === 'open_emergency_dialer_112') {
      setConfirmAction(action);
      return;
    }
    await onExecuteAction(action.actionType, incident.locationContext.segment ?? undefined);
  }

  return (
    <Card className="space-y-5 border-[var(--border-strong)]" aria-labelledby={`incident-${incident.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={incident.reportedUrgency === 'critical' || incident.reportedUrgency === 'high' ? 'emergency' : 'lavender'}>
              {categoryDisplay[incident.incidentCategory]}
            </Badge>
            <Badge tone={verificationMeta.tone}>{verificationMeta.label}</Badge>
            <Badge tone="neutral">Modality: {incident.inputModality}</Badge>
            <Badge tone="neutral">Urgency: {incident.reportedUrgency}</Badge>
          </div>
          <h3 id={`incident-${incident.id}`} lang={langAttr} className="text-lg font-semibold leading-snug">
            {incident.summary}
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Intent: {incident.userIntent} · Parsed via {incident.aiMetadata.provider === 'gemini' ? `Gemini (${incident.aiMetadata.model})` : 'Manual fallback'}
            {typeof incident.aiMetadata.latencyMs === 'number' && incident.aiMetadata.latencyMs > 0 ? ` · ${incident.aiMetadata.latencyMs} ms` : ''}
            {' · '}Recorded {formatTimestamp(incident.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => downloadIncidentPacket(incident)}
          >
            <Download size={14} aria-hidden="true" /> Export record
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (window.confirm('Delete this Sentinel incident record from the workspace?')) {
                void onDelete();
              }
            }}
          >
            <Trash2 size={14} aria-hidden="true" /> Delete
          </Button>
        </div>
      </div>

      {incident.transcription && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 text-sm" lang={langAttr}>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Speech transcription (review carefully)</p>
          <p className="mt-1">{incident.transcription}</p>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 text-sm">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            <ShieldCheck size={14} aria-hidden="true" /> Extracted observations
          </p>
          {incident.observations.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-xs" lang={langAttr}>
              {incident.observations.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">No direct visual or audio facts extracted.</p>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            <AlertTriangle size={14} aria-hidden="true" /> Unverified user claims
          </p>
          {incident.reportedClaims.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-xs" lang={langAttr}>
              {incident.reportedClaims.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">No attributed claims listed.</p>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            <CheckCircle2 size={14} aria-hidden="true" /> Verification &amp; corroboration
          </p>
          <ul className="list-disc pl-4 space-y-1 text-xs">
            <li>GPS freshness: {incident.verificationChecks.gpsFreshness}</li>
            <li>EXIF stripped: {incident.verificationChecks.exifMetadataStripped ? 'Yes' : 'No'}</li>
            <li>Duplicates flagged: {incident.verificationChecks.duplicateDetected ? 'Yes' : 'No'}</li>
            <li>Corroborating records: {incident.verificationChecks.corroboratingReportCount}</li>
            {incident.epistemicSeparation.independentlyCorroboratedInformation.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-3 space-y-1.5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
            <HelpCircle size={14} aria-hidden="true" /> Unknown information
          </p>
          {incident.unknownInformation.length > 0 ? (
            <ul className="list-disc pl-4 space-y-1 text-xs" lang={langAttr}>
              {incident.unknownInformation.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">None flagged.</p>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold">Deterministic action policy (human confirmation required)</h4>
        <div className="grid gap-3 md:grid-cols-2">
          {incident.proposedActions.map((action) => (
            <div key={action.actionType} className="flex flex-col justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{action.title}</span>
                  <Badge tone={action.status === 'acknowledged' || action.status === 'executed' ? 'sage' : action.permitted ? 'lavender' : 'amber'}>
                    {action.status.replace('_', ' ')}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{action.explanation}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Permission: {action.permissionRequirement}
                  {' · '}Delivery: {action.deliveryMode.replaceAll('_', ' ')}
                </p>
                {action.blockedReason && <p className="text-xs font-medium text-[var(--amber)]">{action.blockedReason}</p>}
                {action.executionResult && <p className="text-xs font-medium text-[var(--sage)]">{action.executionResult}</p>}
              </div>

              <div className="pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant={action.actionType === 'open_emergency_dialer_112' ? 'emergency' : action.permitted ? 'secondary' : 'outline'}
                  disabled={busy || !action.permitted}
                  aria-label={`${action.status === 'executed' || action.status === 'acknowledged' ? 'Run again' : 'Confirm and execute'}: ${action.title}`}
                  onClick={() => void triggerAction(action)}
                >
                  {action.status === 'executed' || action.status === 'acknowledged' ? 'Run again' : 'Confirm & execute'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <StatusNotice tone="neutral">{incident.disclaimer}</StatusNotice>

      <Dialog.Root open={confirmAction !== null} onOpenChange={(open) => { if (!open && !busy) setConfirmAction(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="interaction-dialog">
            <Phone className="mb-3 text-[var(--emergency)]" aria-hidden="true" />
            <Dialog.Title className="text-xl font-semibold">Open 112 phone dialer?</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">
              This opens the manual `tel:112` device link only after you confirm. Nirbhaya never places automated emergency calls from AI analysis.
            </Dialog.Description>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" disabled={busy}>Cancel</Button>
              </Dialog.Close>
              <a
                href="tel:112"
                onClick={() => {
                  void onExecuteAction('open_emergency_dialer_112', incident.locationContext.segment ?? undefined);
                  setConfirmAction(null);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--emergency)] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Open dialer (112) <ExternalLink size={15} aria-hidden="true" />
              </a>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Card>
  );
}

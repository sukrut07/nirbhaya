import {
  IncidentActionExecuteInput,
  ProposedAction,
  SentinelIncident,
  SentinelIncidentCategory,
} from './sentinel-schemas';
import { PublicAssistanceFacility } from './sentinel-context';
import { PrototypeError, segmentIds, submitReport, Workspace } from './workspace';

const CIVIC_CATEGORY_MAP: Record<
  SentinelIncidentCategory,
  'broken_streetlight' | 'broken_footpath' | 'access_barrier' | 'transit' | 'other' | 'unknown'
> = {
  reported_stalking_or_following: 'other',
  physical_threats: 'other',
  digital_harassment: 'other',
  infrastructure_hazards: 'broken_footpath',
  mobility_disruption: 'transit',
  emergency_assistance: 'other',
  accessibility_barriers: 'access_barrier',
  unknown: 'unknown',
};

export function evaluateActionPolicy(
  incident: Pick<SentinelIncident, 'incidentCategory' | 'reportedUrgency' | 'locationContext' | 'verificationStatus'>,
  workspace: Workspace
): ProposedAction[] {
  const journey = workspace.journey;
  const activeJourney = journey?.status === 'active';
  const friendPermitted = Boolean(activeJourney && journey?.shareWithFriend);
  const parentPermitted = Boolean(activeJourney && journey?.shareRedWithParent);
  const locationPermitted = Boolean(incident.locationContext.consentGranted && (friendPermitted || parentPermitted));
  const highOrEmergency =
    incident.reportedUrgency === 'high' ||
    incident.reportedUrgency === 'critical' ||
    incident.incidentCategory === 'emergency_assistance' ||
    incident.incidentCategory === 'physical_threats' ||
    incident.incidentCategory === 'reported_stalking_or_following';

  const civicSubmittable = incident.incidentCategory !== 'unknown';

  const actions: ProposedAction[] = [
    {
      actionType: 'open_emergency_dialer_112',
      title: 'Open emergency dialer (112)',
      explanation: highOrEmergency
        ? 'High urgency or personal-safety threat detected. Opens the device phone dialer for 112 only on explicit user click.'
        : 'Available anytime on user click as a manual fallback; never triggered automatically by Gemini.',
      permissionRequirement: 'Explicit user tap in browser; AI never places emergency calls.',
      permitted: true,
      deliveryMode: 'real_device_handoff',
      status: 'proposed',
    },
    {
      actionType: 'locate_nearby_assistance_facilities',
      title: 'Locate nearby public assistance points',
      explanation: 'Retrieves documented metro security desks, police chowkies, and 24/7 hospitals near the selected corridor.',
      permissionRequirement: 'No personal PII exposed; uses corridor or consented GPS.',
      permitted: true,
      deliveryMode: 'real_persistent_sandbox',
      status: 'proposed',
    },
    {
      actionType: 'prepare_trusted_contact_message',
      title: 'Prepare trusted-contact update',
      explanation: 'Drafts a structured check-in alert for your trusted friend (never parent on Yellow Ping) in this isolated workspace.',
      permissionRequirement: 'Requires an active sandbox journey with friend sharing enabled.',
      permitted: friendPermitted || parentPermitted,
      ...(friendPermitted || parentPermitted
        ? {}
        : { blockedReason: 'Start a simulated journey with friend/parent sharing enabled first.' }),
      deliveryMode: 'simulated_notification',
      status: friendPermitted || parentPermitted ? 'proposed' : 'blocked_permission',
    },
    {
      actionType: 'share_location_authorized_contacts',
      title: 'Share location with authorized contacts',
      explanation: 'Attaches consented coarse coordinates to authorized active journey contacts only.',
      permissionRequirement: 'Requires both location consent and active contact sharing permission.',
      permitted: locationPermitted,
      ...(locationPermitted
        ? {}
        : { blockedReason: 'Requires both active journey contact consent and enabled GPS consent.' }),
      deliveryMode: 'simulated_notification',
      status: locationPermitted ? 'proposed' : 'blocked_permission',
    },
    {
      actionType: 'generate_private_incident_record',
      title: 'Save private resident-only incident record',
      explanation: 'Stores a timestamped private summary inside your commuter-only workspace note (hidden from officers and reviewers).',
      permissionRequirement: 'Commuter session only (invisible to officer, reviewer, friend, and parent roles).',
      permitted: true,
      deliveryMode: 'real_persistent_sandbox',
      status: 'proposed',
    },
    {
      actionType: 'submit_civic_observation',
      title: 'Submit structured observation to civic review queue',
      explanation: civicSubmittable
        ? 'Persists a reviewable civic record into the sandbox moderation → neighbour corroboration → officer → closure pipeline.'
        : 'Blocked until the incident has enough identifiable detail beyond Unknown.',
      permissionRequirement: 'User review & confirmation; excluded while category is Unknown.',
      permitted: civicSubmittable,
      ...(civicSubmittable ? {} : { blockedReason: 'Add concrete observation details before sending to civic reviewers.' }),
      deliveryMode: 'real_persistent_sandbox',
      status: civicSubmittable ? 'proposed' : 'blocked_permission',
    },
    {
      actionType: 'download_emergency_packet',
      title: 'Download structured emergency information packet',
      explanation: 'Exports a clean JSON record separating verified metadata, user claims, and preserved unknowns.',
      permissionRequirement: 'Local browser file download initiated by the user.',
      permitted: true,
      deliveryMode: 'real_device_handoff',
      status: 'proposed',
    },
  ];

  return actions;
}

export function executeIncidentAction(params: {
  workspace: Workspace;
  incidentId: string;
  input: IncidentActionExecuteInput;
  now: number;
  prefetchedFacilities?: PublicAssistanceFacility[];
}): { incident: SentinelIncident; message: string; payload?: unknown } {
  const { workspace, incidentId, input, now, prefetchedFacilities } = params;
  if (workspace.actor !== 'resident') {
    throw new PrototypeError(403, 'Switch back to the commuter account to execute incident actions.');
  }

  const incident = (workspace.incidents ?? []).find((item) => item.id === incidentId);
  if (!incident) throw new PrototypeError(404, 'Incident record not found in this workspace.');

  const dedupeKey = `${input.actionType}:${input.requestId}`;
  if (incident.executedActionIds.includes(dedupeKey)) {
    return { incident, message: 'Action already executed for this request ID (idempotent replay).' };
  }

  // Re-evaluate permissions against current live workspace consent before execution.
  const latestPolicy = evaluateActionPolicy(incident, workspace);
  const policyRule = latestPolicy.find((a) => a.actionType === input.actionType);
  if (!policyRule || !policyRule.permitted) {
    throw new PrototypeError(403, policyRule?.blockedReason ?? 'Action permission requirements are not satisfied.');
  }

  const targetAction = incident.proposedActions.find((a) => a.actionType === input.actionType);
  if (!targetAction) throw new PrototypeError(400, 'Action is not part of this incident plan.');

  let message = 'Action recorded.';
  let payload: unknown;

  switch (input.actionType) {
    case 'generate_private_incident_record': {
      const noteText = `[Sentinel ${new Date(now).toISOString()}] (${incident.incidentCategory}): ${incident.summary}`.slice(0, 500);
      workspace.privateNote = { text: noteText, updatedAt: now };
      targetAction.status = 'acknowledged';
      targetAction.executedAt = now;
      targetAction.executionResult = 'Saved to commuter-only private practice note in workspace.';
      message = 'Private incident record saved and restricted to commuter view.';
      break;
    }
    case 'submit_civic_observation': {
      const chosenSegment: (typeof segmentIds)[number] =
        input.segment ?? incident.locationContext.segment ?? 'station_approach';
      const summary = (input.note ?? incident.summary).slice(0, 480);
      const observation = incident.observations[0]?.slice(0, 240) ?? null;
      const unknowns = incident.unknownInformation
        .filter((u) => u.length >= 1)
        .map((u) => u.slice(0, 100))
        .slice(0, 5);
      submitReport(
        workspace,
        {
          requestId: input.requestId,
          segment: chosenSegment,
          locale: incident.detectedLanguage === 'mr' || incident.detectedLanguage === 'hi' ? incident.detectedLanguage : 'en',
          retentionHours: 2,
          category: CIVIC_CATEGORY_MAP[incident.incidentCategory],
          summary: summary.length >= 5 ? summary : `${summary} (submitted from Sentinel)`.slice(0, 480),
          observation: observation && observation.length >= 3 ? observation : null,
          unknowns,
        },
        now
      );
      targetAction.status = 'acknowledged';
      targetAction.executedAt = now;
      targetAction.executionResult = `Submitted to ${chosenSegment} civic review queue for independent moderation.`;
      message = 'Civic observation persisted in sandbox review queue.';
      break;
    }
    case 'locate_nearby_assistance_facilities': {
      const facilities = prefetchedFacilities ?? [];
      payload = facilities;
      targetAction.status = 'executed';
      targetAction.executedAt = now;
      targetAction.executionResult = facilities.map((f) => `${f.name} (${f.distanceLabel})`).join(' · ');
      message = `Located ${facilities.length} nearby public assistance facilities.`;
      break;
    }
    case 'prepare_trusted_contact_message': {
      const draftMsg = `[Nirbhaya Sandbox Check-In] ${incident.summary.slice(0, 160)} | Verification: ${incident.verificationStatus}`;
      if (workspace.journey?.status === 'active' && workspace.journey.shareWithFriend) {
        workspace.journey.alerts.push({
          level: incident.reportedUrgency === 'critical' || incident.reportedUrgency === 'high' ? 'red' : 'yellow',
          reason: 'manual',
          at: now,
          recipient: 'friend',
          acknowledged: false,
        });
      }
      payload = { draftMessage: draftMsg, simulated: true };
      targetAction.status = 'executed';
      targetAction.executedAt = now;
      targetAction.executionResult = `Simulated alert prepared (${draftMsg.slice(0, 90)}...). External SMS not sent.`;
      message = 'Simulated trusted-contact message logged (external SMS is disabled in sandbox).';
      break;
    }
    case 'share_location_authorized_contacts': {
      const coordsText =
        incident.locationContext.latitudeQuantized !== null && incident.locationContext.longitudeQuantized !== null
          ? `${incident.locationContext.latitudeQuantized}, ${incident.locationContext.longitudeQuantized}`
          : 'corridor-level only';
      targetAction.status = 'executed';
      targetAction.executedAt = now;
      targetAction.executionResult = `Simulated location pulse shared with authorized contacts (${coordsText}).`;
      message = 'Consented location update recorded for authorized active journey contacts.';
      break;
    }
    case 'open_emergency_dialer_112':
    case 'download_emergency_packet': {
      targetAction.status = 'executed';
      targetAction.executedAt = now;
      targetAction.executionResult =
        input.actionType === 'open_emergency_dialer_112'
          ? 'User initiated manual tel:112 device handoff.'
          : 'User exported JSON incident information packet.';
      message = 'Device handoff acknowledged.';
      break;
    }
  }

  incident.executedActionIds.push(dedupeKey);
  return { incident, message, payload };
}

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { SentinelIncident } from './sentinel-schemas';

const HOUR = 3_600_000;
export const WORKSPACE_DURATION = 2 * HOUR;
export const locales = ['en', 'mr', 'hi'] as const;
export const categories = ['broken_streetlight', 'broken_footpath', 'access_barrier', 'transit', 'other', 'unknown'] as const;
export const segmentIds = ['station_approach', 'market_lane', 'riverside_link'] as const;

export const actors = {
  resident: 'Aarohi · commuter',
  neighbour: 'Meera · community verifier',
  officer: 'Kiran · West ward officer',
  reviewer: 'Isha · independent West ward reviewer',
  outsider: 'Dev · East ward officer',
  friend: 'Sana · trusted friend',
  parent: 'Mira · parent',
};
export const actorSchema = z.enum(['resident', 'neighbour', 'officer', 'reviewer', 'outsider', 'friend', 'parent']);
type Actor = z.infer<typeof actorSchema>;

export const draftSchema = z.object({
  category: z.enum(categories),
  summary: z.string().trim().min(5).max(480),
  observation: z.string().trim().min(3).max(240).nullable(),
  unknowns: z.array(z.string().trim().min(1).max(100)).max(5),
}).strict();
export type Draft = z.infer<typeof draftSchema>;
export const submissionSchema = draftSchema.extend({
  requestId: z.string().uuid(),
  segment: z.enum(segmentIds),
  locale: z.enum(locales),
  retentionHours: z.union([z.literal(1), z.literal(2)]),
});
export const reportActionSchema = z.object({
  action: z.enum(['review', 'reject', 'confirm', 'assign', 'record_action', 'verify_closure', 'reopen']),
  note: z.string().trim().min(8).max(300).optional(),
}).strict();
export const privateNoteSchema = z.object({
  text: z.string().trim().min(5).max(500),
}).strict();
export const journeyStartSchema = z.object({
  shareWithFriend: z.boolean(),
  shareRedWithParent: z.boolean(),
}).strict();
export const journeyActionSchema = z.object({
  action: z.enum([
    'heartbeat', 'check_in', 'yellow', 'red', 'expected_shutdown', 'simulate_timeout',
    'simulate_expiry', 'reconnect', 'revoke_location', 'revoke_friend', 'acknowledge', 'end',
  ]),
  requestId: z.string().uuid(),
}).strict();

type ReportStatus = 'submitted' | 'reviewed' | 'rejected' | 'confirmed' | 'assigned' | 'action_recorded' | 'resolved' | 'reopened';
const transitions: Record<z.infer<typeof reportActionSchema>['action'], {
  actor: Actor;
  from: ReportStatus[];
  to: ReportStatus;
  note?: boolean;
}> = {
  review: { actor: 'reviewer', from: ['submitted'], to: 'reviewed' },
  reject: { actor: 'reviewer', from: ['submitted'], to: 'rejected', note: true },
  confirm: { actor: 'neighbour', from: ['reviewed'], to: 'confirmed' },
  assign: { actor: 'officer', from: ['confirmed', 'reopened'], to: 'assigned' },
  record_action: { actor: 'officer', from: ['assigned'], to: 'action_recorded', note: true },
  verify_closure: { actor: 'reviewer', from: ['action_recorded'], to: 'resolved', note: true },
  reopen: { actor: 'reviewer', from: ['resolved'], to: 'reopened', note: true },
};

interface TimelineEntry {
  status: ReportStatus;
  at: number;
  note?: string;
}

interface Report extends z.infer<typeof submissionSchema> {
  id: string;
  status: ReportStatus;
  createdAt: number;
  expiresAt: number;
  timeline: TimelineEntry[];
}

type AlertLevel = 'yellow' | 'red';
interface SimulatedAlert {
  level: AlertLevel;
  reason: 'manual' | 'missed_check_in';
  at: number;
  recipient: 'friend' | 'parent';
  acknowledged: boolean;
}

interface Journey {
  status: 'active' | 'ended' | 'expired';
  startedAt: number;
  simulatedNow: number;
  expiresAt: number;
  lastLocationAt: number | null;
  checkInDueAt: number;
  expectedOfflineUntil: number | null;
  connectionLost: boolean;
  locationEnabled: boolean;
  shareWithFriend: boolean;
  shareRedWithParent: boolean;
  alerts: SimulatedAlert[];
  actionIds: string[];
}

export interface Workspace {
  actor: Actor;
  expiresAt: number;
  reportClockOffset: number;
  reports: Report[];
  incidents?: SentinelIncident[];
  journey: Journey | null;
  privateNote?: { text: string; updatedAt: number };
}

export class PrototypeError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function newWorkspace(now: number): Workspace {
  return { actor: 'resident', expiresAt: now + WORKSPACE_DURATION, reportClockOffset: 0, reports: [], incidents: [], journey: null };
}

function requireActor(actual: Actor, required: Actor): void {
  if (actual !== required) throw new PrototypeError(403, 'This synthetic account cannot perform that action.');
}

export function submitReport(workspace: Workspace, data: z.infer<typeof submissionSchema>, now: number): void {
  requireActor(workspace.actor, 'resident');
  if (workspace.reports.some(report => report.requestId === data.requestId)) return;
  if (workspace.reports.length >= 20) throw new PrototypeError(409, 'Reset this workspace to add more reports.');

  const createdAt = now + workspace.reportClockOffset;
  workspace.reports.push({
    ...data,
    id: randomUUID(),
    status: 'submitted',
    createdAt,
    expiresAt: createdAt + data.retentionHours * HOUR,
    timeline: [{ status: 'submitted', at: createdAt }],
  });
}

export function changeReport(
  workspace: Workspace, id: string, input: z.infer<typeof reportActionSchema>, now: number
): void {
  const transition = transitions[input.action];
  requireActor(workspace.actor, transition.actor);
  const at = now + workspace.reportClockOffset;
  const report = workspace.reports.find(item => item.id === id);
  if (!report || report.expiresAt <= at) throw new PrototypeError(404, 'Report is unavailable or expired.');
  if (!transition.from.includes(report.status)) throw new PrototypeError(409, 'Report already changed. Refresh and try again.');
  if (transition.note && !input.note) throw new PrototypeError(400, 'Add a short reason or evidence note.');
  report.status = transition.to;
  report.timeline.push({ status: transition.to, at, ...(input.note ? { note: input.note } : {}) });
}

export function deleteReport(workspace: Workspace, id: string): void {
  requireActor(workspace.actor, 'resident');
  workspace.reports = workspace.reports.filter(report => report.id !== id);
}

export function startJourney(workspace: Workspace, input: z.infer<typeof journeyStartSchema>, now: number): void {
  requireActor(workspace.actor, 'resident');
  if (workspace.journey?.status === 'active' && workspace.journey.expiresAt > now) throw new PrototypeError(409, 'End the current journey before starting another.');
  workspace.journey = {
    status: 'active', startedAt: now, simulatedNow: now, expiresAt: now + HOUR, lastLocationAt: now,
    checkInDueAt: now + HOUR / 4, expectedOfflineUntil: null, connectionLost: false, locationEnabled: true,
    ...input, alerts: [], actionIds: [],
  };
}

function recordAlert(journey: Journey, level: AlertLevel, reason: SimulatedAlert['reason']): void {
  if (journey.shareWithFriend) {
    journey.alerts.push({ level, reason, at: journey.simulatedNow, recipient: 'friend', acknowledged: false });
  }
  if (level === 'red' && journey.shareRedWithParent) {
    journey.alerts.push({ level, reason, at: journey.simulatedNow, recipient: 'parent', acknowledged: false });
  }
}

export function changeJourney(workspace: Workspace, input: z.infer<typeof journeyActionSchema>, now: number): void {
  const journey = workspace.journey;
  if (!journey) throw new PrototypeError(404, 'Start a simulated journey first.');
  const actor = workspace.actor;
  const actionId = actor + ':' + input.requestId;
  if (journey.actionIds.includes(actionId)) return;
  if (journey.actionIds.length >= 100 && input.action !== 'end') {
    throw new PrototypeError(409, 'End and restart this journey.');
  }

  if (input.action === 'acknowledge') {
    if (actor !== 'friend' && actor !== 'parent') throw new PrototypeError(403, 'Switch to an authorized recipient.');
    if (actor === 'friend' && !journey.shareWithFriend) throw new PrototypeError(403, 'Contact access was revoked.');
    journey.actionIds.push(actionId);
    const latest = [...journey.alerts].reverse().find(alert => alert.recipient === actor && !alert.acknowledged);
    if (latest) latest.acknowledged = true;
    return;
  }

  requireActor(actor, 'resident');
  if (journey.status !== 'active' || now >= journey.expiresAt) {
    throw new PrototypeError(409, 'The simulated journey ended or expired.');
  }
  journey.simulatedNow = Math.max(now, journey.simulatedNow);
  journey.actionIds.push(actionId);
  switch (input.action) {
    case 'heartbeat':
    case 'reconnect':
      if (input.action === 'reconnect') {
        journey.expectedOfflineUntil = null;
        journey.connectionLost = false;
      }
      if (journey.locationEnabled && !journey.expectedOfflineUntil) journey.lastLocationAt = journey.simulatedNow;
      break;
    case 'check_in':
      journey.checkInDueAt = journey.simulatedNow + HOUR / 4;
      break;
    case 'yellow':
    case 'red':
      recordAlert(journey, input.action, 'manual');
      break;
    case 'expected_shutdown':
      journey.expectedOfflineUntil = journey.simulatedNow + HOUR / 2;
      journey.connectionLost = false;
      break;
    case 'simulate_timeout':
      journey.simulatedNow = Math.min(journey.expiresAt,
        Math.max(journey.simulatedNow + HOUR / 4, journey.checkInDueAt + 1000));
      if (journey.simulatedNow >= journey.expiresAt) {
        journey.status = 'expired';
        break;
      }
      if (journey.expectedOfflineUntil && journey.simulatedNow < journey.expectedOfflineUntil) break;
      if (!journey.connectionLost) recordAlert(journey, 'yellow', 'missed_check_in');
      journey.connectionLost = true;
      break;
    case 'simulate_expiry':
      journey.simulatedNow = journey.expiresAt;
      journey.status = 'expired';
      break;
    case 'revoke_location':
      journey.locationEnabled = false;
      break;
    case 'revoke_friend':
      journey.shareWithFriend = false;
      break;
    case 'end':
      journey.status = 'ended';
      break;
  }
}

export function workspaceView(workspace: Workspace, now: number) {
  const actor = workspace.actor;
  const at = now + workspace.reportClockOffset;
  const canSeeCases = actor === 'officer' || actor === 'reviewer';
  const reports = workspace.reports.flatMap(report => {
    const expired = report.expiresAt <= at;
    const isPublished = report.status !== 'submitted' && report.status !== 'rejected';
    if (actor !== 'resident' && !canSeeCases && (!isPublished || expired)) return [];
    const actions = expired ? [] : Object.entries(transitions)
      .filter(([, transition]) => transition.actor === actor && transition.from.includes(report.status))
      .map(([action, transition]) => ({ action, noteRequired: Boolean(transition.note) }));
    return [{
      id: report.id,
      category: report.category,
      segment: report.segment,
      locale: report.locale,
      summary: report.summary,
      observation: report.observation,
      unknowns: report.unknowns,
      status: expired ? 'expired' as const : report.status,
      expiresAt: report.expiresAt,
      timeline: report.timeline.map(entry => ({ status: entry.status, at: entry.at })),
      actions,
      canDelete: actor === 'resident',
      ...(canSeeCases || actor === 'resident' ? { caseTimeline: report.timeline } : {}),
    }];
  });
  const storedJourney = workspace.journey;
  const journey = storedJourney?.status === 'active' && now >= storedJourney.expiresAt
    ? { ...storedJourney, status: 'expired' as const } : storedJourney;
  let journeyView = null;
  if (journey && actor === 'resident') {
    const { actionIds: _actionIds, ...summary } = journey;
    journeyView = summary;
  } else if (journey && ((actor === 'parent' && journey.shareRedWithParent && journey.alerts.some(alert => alert.recipient === actor)) || (actor === 'friend' && journey.shareWithFriend))) {
    journeyView = {
      status: journey.status,
      lastLocationAt: actor === 'friend' && journey.status === 'active' && journey.locationEnabled ? journey.lastLocationAt : null,
      alerts: journey.alerts.filter(alert => alert.recipient === actor),
    };
  }
  const activeReports = workspace.reports.filter(report => report.expiresAt > at && !['submitted', 'rejected'].includes(report.status));
  const resolvedReports = activeReports.filter(report => report.status === 'resolved');
  const acknowledgements = activeReports.flatMap(report => {
    const reviewed = report.timeline.find(entry => entry.status === 'assigned');
    return reviewed ? [reviewed.at - report.createdAt] : [];
  });
  const analytics = canSeeCases ? {
    observed: activeReports.length,
    independentlyResolved: resolvedReports.length,
    meanTimeToAssignmentMs: acknowledgements.length
      ? Math.round(acknowledgements.reduce((sum, duration) => sum + duration, 0) / acknowledgements.length) : null,
  } : null;
  return {
    actor, expiresAt: workspace.expiresAt, reports, journey: journeyView, analytics,
    incidents: actor === 'resident' ? workspace.incidents ?? [] : [],
    privateNote: actor === 'resident' ? workspace.privateNote ?? null : null,
  };
}

import { firebaseAuth } from '@/lib/firebase';
import type {
  ApiEnvelope,
  CivicDashboardData,
  Community,
  CommunityEvent,
  CommunityPost,
  CommutePod,
  Conversation,
  DirectMessage,
  EmergencyAlert,
  InfrastructureReport,
  NearbyResponse,
  PostComment,
  PrivateEvidenceItem,
  PrototypeDraft,
  PrototypeSegment,
  PrototypeSubmission,
  PrototypeWorkspaceState,
  SentinelActionType,
  SentinelAnalyzeInput,
  SentinelIncident,
  SupportedLocale,
  RouteEvaluationResult,
  SafetySession,
  SystemStatus,
  TrustedCircle,
  TrustedContact,
  TrustSummary,
  UserProfile,
} from '@/types/api';

const RAW_BASE_INPUT = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim();
const SAME_ORIGIN_API =
  import.meta.env.VITE_SAME_ORIGIN_API !== 'false' && (!RAW_BASE_INPUT || RAW_BASE_INPUT === '/');
const RAW_BASE_URL = RAW_BASE_INPUT === '/' ? '' : RAW_BASE_INPUT.replace(/\/+$/, '');
const isLoopbackApiUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(RAW_BASE_URL);
const isBrowserLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

// Default to same-origin multi-service API routing (/api/*) unless explicitly disabled with VITE_SAME_ORIGIN_API=false
// or overridden via a valid external VITE_API_BASE_URL.
export const isBackendConfigured = import.meta.env.PROD
  ? SAME_ORIGIN_API || (Boolean(RAW_BASE_URL) && (!isLoopbackApiUrl || isBrowserLocalhost))
  : true;

export const API_BASE_URL = isBackendConfigured ? RAW_BASE_URL : '';

export function resolveBackendUrl(path: string): string | null {
  if (!isBackendConfigured) return null;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let onSessionExpired: (() => void) | null = null;
export function registerSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

async function getToken(forceRefresh = false): Promise<string | null> {
  const user = firebaseAuth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { auth?: boolean; unwrapEnvelope?: boolean } = {}
): Promise<T> {
  if (!isBackendConfigured) {
    throw new ApiClientError(
      503,
      isLoopbackApiUrl
        ? 'Backend API URL points to localhost and is disabled in production. Configure a public HTTPS VITE_API_BASE_URL.'
        : 'NIRBHAYA backend API is not connected (VITE_API_BASE_URL is not configured for this frontend deployment).',
      'BACKEND_NOT_CONFIGURED'
    );
  }

  const { auth = false, unwrapEnvelope = true, headers, ...init } = options;

  const buildHeaders = async (forceRefresh = false): Promise<HeadersInit> => {
    const sandbox = path.startsWith('/api/prototype/') || path.startsWith('/evidence/');
    const token = sandbox ? null : await getToken(forceRefresh);
    return {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    };
  };

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers: await buildHeaders(false),
    });

    if (res.status === 401 && auth && firebaseAuth.currentUser) {
      res = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        credentials: 'include',
        headers: await buildHeaders(true),
      });
      if (res.status === 401) {
        onSessionExpired?.();
      }
    }
  } catch {
    throw new ApiClientError(
      503,
      'Unable to reach the NIRBHAYA backend API. Confirm the backend server is running and allows this origin in CORS.',
      'BACKEND_UNREACHABLE'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const errObj = typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
    const nested = typeof errObj.error === 'object' && errObj.error !== null
      ? errObj.error as Record<string, unknown> : {};
    const msg =
      (typeof nested.message === 'string' && nested.message) ||
      (typeof errObj.message === 'string' && errObj.message) ||
      (typeof errObj.error === 'string' && errObj.error) ||
      (typeof payload === 'string' && !isJson ? `Service unavailable (${res.status})` : '') ||
      `Request failed (${res.status})`;
    const code = typeof nested.code === 'string' ? nested.code
      : typeof errObj.errorCode === 'string' ? errObj.errorCode : undefined;
    throw new ApiClientError(res.status, msg, code);
  }

  if (!isJson) {
    throw new ApiClientError(
      502,
      'Backend returned non-JSON content (possible SPA fallback or misconfigured VITE_API_BASE_URL).',
      'INVALID_API_RESPONSE'
    );
  }

  if (unwrapEnvelope && typeof payload === 'object' && payload !== null && 'success' in payload && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data;
  }

  return payload as T;
}

export const nirbhayaApi = {
  // System & health
  getSystemStatus: () => requestJson<SystemStatus>('/api/system/status', { unwrapEnvelope: false }),
  getMapsConfig: () =>
    requestJson<{
      serverRoutesApiConfigured: boolean;
      googleMapsBrowserKey: string | null;
      defaultCenter: { lat: number; lng: number };
      defaultZoom: number;
      libraries: string[];
      fallbackProvider: string;
    }>('/api/system/maps-config', { unwrapEnvelope: false }),
  getPrototypeFeatures: () => requestJson<{ features: Array<Record<string, unknown>> }>('/evidence/features.json', { unwrapEnvelope: false }),
  getPrototypeEvaluation: () => requestJson<Record<string, unknown>>('/evidence/evaluation.json', { unwrapEnvelope: false }),

  // Auth & profile
  createProfile: (dto: {
    fullName: string;
    username: string;
    email?: string;
    phoneNumber?: string;
    preferredLanguage?: 'en' | 'hi' | 'mr';
    privacyPreset?: string;
  }) =>
    requestJson<UserProfile>('/api/v1/users/profile', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  getMe: () => requestJson<UserProfile>('/api/v1/users/me', { auth: true }),
  updateMe: (dto: Record<string, unknown>) =>
    requestJson<UserProfile>('/api/v1/users/me', {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(dto),
    }),
  deleteMe: (reason?: string) =>
    requestJson<{ status: string }>('/api/v1/users/me', {
      method: 'DELETE',
      auth: true,
      body: JSON.stringify({ reason }),
    }),

  // Contacts & circles
  listContacts: () => requestJson<TrustedContact[]>('/api/v1/contacts', { auth: true }),
  addContact: (dto: {
    name: string;
    phoneNumber: string;
    email?: string;
    relationship: string;
    isPrimaryEmergencyContact?: boolean;
    canReceiveSOS?: boolean;
    canViewLocationOnAmber?: boolean;
    canViewLocationOnRed?: boolean;
  }) =>
    requestJson<TrustedContact>('/api/v1/contacts', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  deleteContact: (id: string) =>
    requestJson<null>(`/api/v1/contacts/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  listCircles: () => requestJson<TrustedCircle[]>('/api/v1/circles', { auth: true }),
  createCircle: (dto: { name: string; description?: string; memberContactIds: string[]; autoAlertOnAmber?: boolean; autoAlertOnRed?: boolean }) =>
    requestJson<TrustedCircle>('/api/v1/circles', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  updatePrivacy: (dto: Record<string, unknown>) =>
    requestJson<Record<string, unknown>>('/api/v1/privacy/preferences', {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(dto),
    }),

  // Journeys, device continuity & SOS
  getActiveSession: () => requestJson<SafetySession | null>('/api/v1/safety/sessions/active', { auth: true }),
  startSession: (dto: {
    destinationName?: string;
    destinationLatitude?: number;
    destinationLongitude?: number;
    expectedDurationMinutes: number;
    activeCircles: string[];
    initialLocation?: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      batteryLevelPercent?: number;
      connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown';
    };
  }) =>
    requestJson<SafetySession>('/api/v1/safety/sessions', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  sendHeartbeat: (
    sessionId: string,
    dto: {
      latitude: number;
      longitude: number;
      accuracyMeters: number;
      batteryLevelPercent?: number;
      connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown';
    }
  ) =>
    requestJson<Record<string, unknown>>(`/api/v1/safety/sessions/${encodeURIComponent(sessionId)}/heartbeat`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  checkinSession: (sessionId: string, dto: { status: 'ok' | 'extend_journey'; extensionMinutes?: number }) =>
    requestJson<SafetySession>(`/api/v1/safety/sessions/${encodeURIComponent(sessionId)}/checkin`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  recordShutdown: (sessionId: string, dto: { reason: 'low_battery' | 'user_powered_off' | 'flight_mode'; batteryLevelPercent?: number; latitude?: number; longitude?: number }) =>
    requestJson<Record<string, unknown>>(`/api/v1/safety/sessions/${encodeURIComponent(sessionId)}/shutdown`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  endSession: (sessionId: string, reason = 'arrived_safely') =>
    requestJson<null>(`/api/v1/safety/sessions/${encodeURIComponent(sessionId)}/end`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ reason }),
    }),
  listAlerts: () => requestJson<EmergencyAlert[]>('/api/v1/sos', { auth: true }),
  triggerSos: (dto: {
    severity: 'amber' | 'red';
    triggerSource?: 'manual_button' | 'volume_key' | 'missed_checkin_timeout' | 'fall_detected';
    idempotencyKey: string;
    sessionId?: string;
    location?: { latitude: number; longitude: number; accuracyMeters: number; batteryLevelPercent?: number; connectivity: 'wifi' | 'cellular' | 'offline' | 'unknown' };
    notes?: string;
  }) =>
    requestJson<EmergencyAlert>('/api/v1/sos', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  cancelAlert: (alertId: string, cancellationReason: string) =>
    requestJson<EmergencyAlert>(`/api/v1/sos/${encodeURIComponent(alertId)}/cancel`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ cancellationReason }),
    }),

  // Community, events, pods, messages, trust
  listCommunities: (search?: string) =>
    requestJson<Community[]>(`/api/v1/communities${search ? `?search=${encodeURIComponent(search)}` : ''}`),
  createCommunity: (dto: { name: string; description: string; isPrivate?: boolean }) =>
    requestJson<Community>('/api/v1/communities', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  joinCommunity: (id: string) =>
    requestJson<null>(`/api/v1/communities/${encodeURIComponent(id)}/join`, { method: 'POST', auth: true }),
  listPosts: (communityId?: string, sortBy: 'newest' | 'top' = 'newest') =>
    requestJson<CommunityPost[]>(
      `/api/v1/posts?sortBy=${sortBy}${communityId ? `&communityId=${encodeURIComponent(communityId)}` : ''}`
    ),
  createPost: (dto: { communityId: string; title: string; content: string; isAnonymous?: boolean; tags?: string[] }) =>
    requestJson<CommunityPost>('/api/v1/posts', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  listComments: (postId: string) =>
    requestJson<PostComment[]>(`/api/v1/posts/${encodeURIComponent(postId)}/comments`),
  createComment: (postId: string, dto: { content: string; isAnonymous?: boolean }) =>
    requestJson<PostComment>(`/api/v1/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  votePost: (postId: string, voteType: 1 | -1) =>
    requestJson<{ newScore: number; userVote: number }>(`/api/v1/posts/${encodeURIComponent(postId)}/vote`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ targetType: 'post', voteType }),
    }),
  listEvents: () => requestJson<CommunityEvent[]>('/api/v1/events'),
  createEvent: (dto: {
    title: string;
    description: string;
    locationName: string;
    latitude: number;
    longitude: number;
    startTime: string;
    endTime: string;
    capacity: number;
  }) => requestJson<CommunityEvent>('/api/v1/events', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  registerForEvent: (id: string) =>
    requestJson<null>(`/api/v1/events/${encodeURIComponent(id)}/register`, { method: 'POST', auth: true }),
  listPods: () => requestJson<CommutePod[]>('/api/v1/pods'),
  createPod: (dto: {
    title: string;
    originName: string;
    destinationName: string;
    departureTime: string;
    transportMode: 'metro' | 'walk' | 'bus' | 'cab_share';
    maxMembers: number;
    notes?: string;
  }) => requestJson<CommutePod>('/api/v1/pods', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  joinPod: (id: string) =>
    requestJson<CommutePod>(`/api/v1/pods/${encodeURIComponent(id)}/join`, { method: 'POST', auth: true }),
  getTrustSummary: () => requestJson<TrustSummary>('/api/v1/trust/summary', { auth: true }),
  createVouch: (dto: { targetIdentifier: string; context: string; relationship: string }) =>
    requestJson<Record<string, unknown>>('/api/v1/trust/vouch', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  createReferral: (dto: { inviteeLabel?: string; channel: 'qr' | 'link' | 'circle' }) =>
    requestJson<{ id: string; code: string; channel: string }>('/api/v1/trust/referrals', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),

  // Messaging
  listConversations: () => requestJson<Conversation[]>('/api/v1/conversations', { auth: true }),
  createConversation: (dto: { type: 'direct' | 'group'; title?: string; participantUserIds: string[] }) =>
    requestJson<Conversation>('/api/v1/conversations', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  listMessages: (convId: string) =>
    requestJson<DirectMessage[]>(`/api/v1/conversations/${encodeURIComponent(convId)}/messages`, { auth: true }),
  sendMessage: (dto: { conversationId: string; text: string }) =>
    requestJson<DirectMessage>('/api/v1/messages', { method: 'POST', auth: true, body: JSON.stringify(dto) }),

  // Maps, threat intelligence & route comparisons
  getMapRoutes: (originLat: number, originLng: number, destLat: number, destLng: number, travelMode = 'walking') =>
    requestJson<{ routes: Array<Record<string, unknown>>; observationsCount: number; notice: string }>(
      `/api/v1/maps/routes?originLat=${originLat}&originLng=${originLng}&destLat=${destLat}&destLng=${destLng}&travelMode=${travelMode}`,
      { auth: true }
    ),
  getNearbyThreatData: (lat = 18.5246, lon = 73.8415, radiusMeters = 4000) =>
    requestJson<NearbyResponse>(`/api/v1/threat/nearby?latitude=${lat}&longitude=${lon}&radiusMeters=${radiusMeters}`),
  evaluateRoutes: (
    origin: { latitude: number; longitude: number },
    destination: { latitude: number; longitude: number },
    candidates: Array<{ routeId: string; summary: string; coordinates: Array<{ latitude: number; longitude: number }> }>
  ) =>
    requestJson<{ routes: RouteEvaluationResult[] }>('/api/v1/threat/routes', {
      method: 'POST',
      body: JSON.stringify({ origin, destination, candidates }),
    }),
  getModelInfo: () => requestJson<Record<string, unknown>>('/api/v1/threat/model-info'),
  getBenchmarkSummary: () => requestJson<Record<string, unknown>>('/api/v1/threat/benchmark-summary'),

  // Civic reports, private vault, institutional analytics
  listReports: (issueType?: string, civicStatus?: string) => {
    const params = new URLSearchParams();
    if (issueType) params.set('issueType', issueType);
    if (civicStatus) params.set('civicStatus', civicStatus);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return requestJson<InfrastructureReport[]>(`/api/v1/reports${qs}`, { auth: true });
  },
  createReport: (dto: {
    issueType: string;
    title: string;
    description: string;
    locationName: string;
    latitude: number;
    longitude: number;
    isAnonymous?: boolean;
  }) => requestJson<InfrastructureReport>('/api/v1/reports', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  verifyReport: (id: string, dto: { isConfirming: boolean; comment?: string }) =>
    requestJson<Record<string, unknown>>(`/api/v1/reports/${encodeURIComponent(id)}/verify`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  listPrivateEvidence: () => requestJson<PrivateEvidenceItem[]>('/api/v1/evidence', { auth: true }),
  createPrivateEvidence: (dto: {
    title: string;
    incidentType: string;
    notesEncrypted?: string;
    incidentTimestamp: string;
    retentionDays: number;
  }) => requestJson<PrivateEvidenceItem>('/api/v1/evidence', { method: 'POST', auth: true, body: JSON.stringify(dto) }),
  deletePrivateEvidence: (id: string) =>
    requestJson<null>(`/api/v1/evidence/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  getCivicDashboard: (organisationId?: string) =>
    requestJson<CivicDashboardData>(
      `/api/v1/civic/dashboard${organisationId ? `?organisationId=${encodeURIComponent(organisationId)}` : ''}`,
      { auth: true }
    ),
  createCivicCase: (dto: {
    reportId: string;
    organisationId: string;
    assignedOfficerName?: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
  }) =>
    requestJson<Record<string, unknown>>('/api/v1/civic/cases', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  updateCivicCase: (caseId: string, dto: { status?: string; assignedOfficerName?: string; resolutionNotes?: string }) =>
    requestJson<Record<string, unknown>>(`/api/v1/civic/cases/${encodeURIComponent(caseId)}`, {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify(dto),
    }),
  getPilotOverview: () => requestJson<Record<string, unknown>>('/api/v1/pilot/overview', { auth: true }),
  getPilotMonitor: () => requestJson<Record<string, unknown>>('/api/v1/pilot/model-monitor', { auth: true }),

  // AI endpoints
  translateText: (dto: { text: string; targetLanguage: 'en' | 'hi' | 'mr'; sourceLanguage?: string }) =>
    requestJson<{ originalText: string; translatedText: string; targetLanguage: string }>('/api/v1/ai/translate', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  structureReport: (dto: { rawText: string; preferredLanguage?: 'en' | 'hi' | 'mr' }) =>
    requestJson<{
      title: string;
      issueType: string;
      locationName: string;
      severity: string;
      summary: string;
      suggestedTags: string[];
      isAiGenerated: boolean;
    }>('/api/v1/ai/structure-report', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),
  transcribeSimulated: (dto: { audioBase64: string; mimeType: string; language?: 'en' | 'hi' | 'mr' }) =>
    requestJson<{ transcript: string; provider?: string; simulated?: boolean }>('/api/v1/ai/transcribe', {
      method: 'POST',
      auth: true,
      body: JSON.stringify(dto),
    }),

  // Prototype sandbox API (/api/prototype/*)
  prototypeState: () => requestJson<PrototypeWorkspaceState>('/api/prototype/state', { unwrapEnvelope: false }),
  prototypeActor: (actor: string) =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/actor', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify({ actor }),
    }),
  prototypeReset: () =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/reset', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify({}),
    }),
  prototypeSubmitReport: (dto: PrototypeSubmission) =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/reports', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify(dto),
    }),
  prototypeReportAction: (id: string, dto: { action: string; note?: string }) =>
    requestJson<PrototypeWorkspaceState>(`/api/prototype/reports/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify(dto),
    }),
  prototypeDeleteReport: (id: string) =>
    requestJson<PrototypeWorkspaceState>(`/api/prototype/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      unwrapEnvelope: false,
    }),
  prototypeStartJourney: (dto: { shareWithFriend: boolean; shareRedWithParent: boolean }) =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/journey', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify(dto),
    }),
  prototypeJourneyAction: (action: string, requestId: string) =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/journey/action', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify({ action, requestId }),
    }),
  prototypeExpireReports: () =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/simulate-report-expiry', {
      method: 'POST', unwrapEnvelope: false, body: '{}',
    }),
  prototypeSavePrivateNote: (text: string) =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/private-note', {
      method: 'POST', unwrapEnvelope: false, body: JSON.stringify({ text }),
    }),
  prototypeDeletePrivateNote: () =>
    requestJson<PrototypeWorkspaceState>('/api/prototype/private-note', { method: 'DELETE', unwrapEnvelope: false }),
  prototypeDraft: (dto: {
    description: string;
    locale: SupportedLocale;
    image?: { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; data: string };
  }) =>
    requestJson<{ draft: PrototypeDraft; model: string }>('/api/prototype/draft', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify(dto),
    }),
  sentinelAnalyze: (dto: SentinelAnalyzeInput) =>
    requestJson<{ incident: SentinelIncident; workspace: PrototypeWorkspaceState }>('/api/prototype/sentinel/analyze', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify(dto),
    }),
  sentinelManual: (dto: SentinelAnalyzeInput) =>
    requestJson<{ incident: SentinelIncident; workspace: PrototypeWorkspaceState }>('/api/prototype/sentinel/manual', {
      method: 'POST',
      unwrapEnvelope: false,
      body: JSON.stringify(dto),
    }),
  sentinelExecuteAction: (
    incidentId: string,
    dto: { actionType: SentinelActionType; requestId: string; segment?: PrototypeSegment; note?: string }
  ) =>
    requestJson<{ incident: SentinelIncident; message: string; payload: unknown; workspace: PrototypeWorkspaceState }>(
      `/api/prototype/sentinel/incidents/${incidentId}/actions`,
      {
        method: 'POST',
        unwrapEnvelope: false,
        body: JSON.stringify(dto),
      }
    ),
  sentinelDeleteIncident: (incidentId: string) =>
    requestJson<PrototypeWorkspaceState>(`/api/prototype/sentinel/incidents/${incidentId}`, {
      method: 'DELETE',
      unwrapEnvelope: false,
    }),
  sentinelSmoke: () =>
    requestJson<{ ok: boolean; configured: boolean; model: string | null; latencyMs: number | null; reason?: string }>(
      '/api/prototype/sentinel/smoke',
      { method: 'POST', unwrapEnvelope: false, body: '{}' }
    ),
};

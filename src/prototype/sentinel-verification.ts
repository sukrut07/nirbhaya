import {
  EvidenceReference,
  SentinelAnalyzeRequest,
  SentinelGeminiOutput,
  SentinelIncident,
  SentinelVerificationStatus,
} from './sentinel-schemas';
import { SanitizedSentinelMedia } from './sentinel-media';
import { SentinelPublicContext } from './sentinel-context';
import { Workspace } from './workspace';

const GPS_FRESH_WINDOW_MS = 15 * 60_000;
const DUPLICATE_WINDOW_MS = 15 * 60_000;

function quantizeCoord(value?: number): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(3)) : null;
}

function normalizeWords(text: string): Set<string> {
  return new Set(
    text
      .normalize('NFKC')
      .toLowerCase()
      .split(/[\s.,;:!?'"()[\]{}/।-]+/)
      .filter((token) => token.length >= 3)
  );
}

function tokenJaccard(a: string, b: string): number {
  const wordsA = normalizeWords(a);
  const wordsB = normalizeWords(b);
  if (!wordsA.size || !wordsB.size) return 0;
  let shared = 0;
  for (const w of wordsA) if (wordsB.has(w)) shared++;
  return shared / (wordsA.size + wordsB.size - shared);
}

export interface VerificationResult {
  locationContext: SentinelIncident['locationContext'];
  verificationStatus: SentinelVerificationStatus;
  verificationChecks: SentinelIncident['verificationChecks'];
  epistemicSeparation: SentinelIncident['epistemicSeparation'];
  evidenceReferences: EvidenceReference[];
  unknownInformation: string[];
}

export function verifySentinelIncident(params: {
  input: SentinelAnalyzeRequest;
  modelOutput: SentinelGeminiOutput;
  media: SanitizedSentinelMedia;
  publicContext: SentinelPublicContext;
  workspace: Workspace;
  now: number;
}): VerificationResult {
  const { input, modelOutput, media, publicContext, workspace, now } = params;
  const loc = input.locationContext;

  let gpsStatus: SentinelIncident['locationContext']['gpsStatus'] = 'consent_withheld';
  if (loc?.consentGranted) {
    if (typeof loc.latitude !== 'number' || typeof loc.longitude !== 'number') {
      gpsStatus = 'missing';
    } else if (typeof loc.capturedAt === 'number' && now - loc.capturedAt > GPS_FRESH_WINDOW_MS) {
      gpsStatus = 'stale';
    } else if (typeof loc.accuracyMeters === 'number' && loc.accuracyMeters > 100) {
      gpsStatus = 'coarse';
    } else {
      gpsStatus = 'fresh';
    }
  }

  const locationContext: SentinelIncident['locationContext'] = {
    consentGranted: Boolean(loc?.consentGranted),
    segment: loc?.segment ?? null,
    gpsStatus,
    accuracyMeters: loc?.consentGranted && typeof loc.accuracyMeters === 'number' ? Math.round(loc.accuracyMeters) : null,
    latitudeQuantized: loc?.consentGranted ? quantizeCoord(loc.latitude) : null,
    longitudeQuantized: loc?.consentGranted ? quantizeCoord(loc.longitude) : null,
    capturedAt: loc?.consentGranted && typeof loc.capturedAt === 'number' ? loc.capturedAt : null,
  };

  const evidenceReferences: EvidenceReference[] = [];
  if (input.text && input.text.length >= 3) {
    evidenceReferences.push({
      id: 'txt-input',
      modality: 'text',
      provenance: 'user_text_claim',
      integrityVerified: true,
      byteLength: Buffer.byteLength(input.text, 'utf8'),
      timestampAvailable: true,
      details: 'User-submitted unstructured narrative (unverified claim until corroborated).',
    });
  }
  if (media.audio) evidenceReferences.push(media.audio.evidence);
  if (media.image) evidenceReferences.push(media.image.evidence);
  if (loc?.consentGranted) {
    evidenceReferences.push({
      id: 'gps-context',
      modality: 'location',
      provenance: 'device_gps_consented',
      integrityVerified: gpsStatus === 'fresh',
      timestampAvailable: Boolean(loc.capturedAt),
      details: `Consented location status: ${gpsStatus}${locationContext.accuracyMeters ? ` (±${locationContext.accuracyMeters} m)` : ''}.`,
    });
  }
  evidenceReferences.push({
    id: 'ctx-public',
    modality: 'context',
    provenance: 'public_facility_context',
    integrityVerified: true,
    timestampAvailable: true,
    details: `${publicContext.facilities.length} nearby assistance points retrieved; ${publicContext.weatherSummary}`,
  });

  const existingIncidents = workspace.incidents ?? [];
  const duplicateDetected = existingIncidents.some((existing) => {
    if (now - existing.createdAt > DUPLICATE_WINDOW_MS) return false;
    if (media.image && existing.evidenceReferences.some((e) => e.sha256Prefix === media.image?.sha256Prefix)) return true;
    if (media.audio && existing.evidenceReferences.some((e) => e.sha256Prefix === media.audio?.sha256Prefix)) return true;
    return tokenJaccard(existing.summary, modelOutput.summary) >= 0.72;
  });

  const reportClockNow = now + workspace.reportClockOffset;
  const segmentFilter = loc?.segment ?? 'station_approach';
  const sameSegmentReports = workspace.reports.filter((report) => report.segment === segmentFilter);
  const expiredRelatedReportCount = sameSegmentReports.filter((r) => r.expiresAt <= reportClockNow).length;
  const activeVerifiedReports = sameSegmentReports.filter(
    (r) => r.expiresAt > reportClockNow && ['confirmed', 'assigned', 'action_recorded', 'resolved'].includes(r.status)
  );
  const corroboratingReports = activeVerifiedReports.filter(
    (r) => tokenJaccard(r.summary, modelOutput.summary) >= 0.2 || r.category === 'broken_streetlight' || r.category === 'access_barrier' || r.category === 'broken_footpath'
  );
  if (corroboratingReports.length > 0) {
    evidenceReferences.push({
      id: `corrob-${corroboratingReports[0]!.id.slice(0, 8)}`,
      modality: 'context',
      provenance: 'corridor_report_record',
      integrityVerified: true,
      timestampAvailable: true,
      details: `${corroboratingReports.length} independently reviewed/confirmed civic report(s) on ${segmentFilter}.`,
    });
  }

  const conflictingSignalsDetected =
    duplicateDetected ||
    (expiredRelatedReportCount > 0 && corroboratingReports.length === 0) ||
    (gpsStatus === 'stale' && Boolean(loc?.consentGranted));

  const mediaFormatValid = Boolean(
    (!input.image || media.image?.evidence.integrityVerified) &&
    (!input.audio || media.audio?.evidence.integrityVerified)
  );
  const exifMetadataStripped = Boolean(!media.image || media.image.evidence.exifStripped);
  const timestampAvailable = evidenceReferences.some((e) => e.timestampAvailable);

  const unknownInformation = [...modelOutput.unknownInformation];
  if (gpsStatus === 'consent_withheld') {
    unknownInformation.push('Precise GPS coordinates withheld pending explicit user consent.');
  } else if (gpsStatus === 'stale' || gpsStatus === 'missing') {
    unknownInformation.push(`Location telemetry is ${gpsStatus}; physical proximity cannot be confirmed automatically.`);
  }
  if (input.image?.sourceHint === 'message_screenshot') {
    unknownInformation.push('Screenshot sender identity and platform authenticity remain unverified.');
  }
  if (duplicateDetected) {
    unknownInformation.push('Similar recent report already exists in this workspace window.');
  }
  const dedupedUnknowns = Array.from(new Set(unknownInformation)).slice(0, 8);

  const hasMedia = Boolean(media.image || media.audio);
  const hasObservations = modelOutput.observations.length > 0 || Boolean(modelOutput.transcription);
  let verificationStatus: SentinelVerificationStatus;
  if (modelOutput.incidentCategory === 'unknown' && !hasMedia && !hasObservations) {
    verificationStatus = 'insufficient_evidence';
  } else if (corroboratingReports.length > 0 && hasObservations) {
    verificationStatus = 'independently_corroborated';
  } else if (conflictingSignalsDetected) {
    verificationStatus = 'conflicting_or_stale';
  } else if (corroboratingReports.length > 0) {
    verificationStatus = 'partially_corroborated';
  } else if (hasMedia && mediaFormatValid) {
    verificationStatus = 'media_validated';
  } else if (!hasObservations && modelOutput.reportedClaims.length === 0) {
    verificationStatus = 'insufficient_evidence';
  } else {
    verificationStatus = 'unverified_claim';
  }

  const validatedMetadata: string[] = [
    ...(media.image ? [`Image integrity verified and EXIF/GPS stripped (hash ${media.image.sha256Prefix}).`] : []),
    ...(media.audio ? [`Audio ${media.audio.mimeType} integrity verified (${media.audio.durationSeconds.toFixed(1)}s, ephemeral).`] : []),
    `GPS verification status: ${gpsStatus}.`,
    ...(duplicateDetected ? ['Recent duplicate submission signal detected within 15 minutes.'] : []),
    ...(expiredRelatedReportCount > 0 ? [`${expiredRelatedReportCount} expired corridor observation(s) excluded from corroboration.`] : []),
  ];

  const epistemicSeparation = {
    userReportedInformation: input.text ? [input.text] : [],
    extractedObservations: [
      ...modelOutput.observations,
      ...(modelOutput.transcription ? [`Transcribed speech: "${modelOutput.transcription}"`] : []),
    ],
    validatedMetadata,
    independentlyCorroboratedInformation: corroboratingReports.map(
      (r) => `Civic record [${r.status}]: ${r.summary}`
    ),
    unverifiedAllegations: modelOutput.reportedClaims,
    unknownInformation: dedupedUnknowns,
  };

  return {
    locationContext,
    verificationStatus,
    verificationChecks: {
      mediaFormatValid,
      exifMetadataStripped,
      timestampAvailable,
      gpsFreshness: gpsStatus,
      duplicateDetected,
      corroboratingReportCount: corroboratingReports.length,
      expiredRelatedReportCount,
      conflictingSignalsDetected,
    },
    epistemicSeparation,
    evidenceReferences,
    unknownInformation: dedupedUnknowns,
  };
}

import { randomUUID } from 'node:crypto';
import { retrievePublicContext } from './sentinel-context';
import { normalizeGeminiModelName, SentinelAnalyzeProvider } from './sentinel-gemini';
import { sanitizeSentinelMedia } from './sentinel-media';
import { evaluateActionPolicy } from './sentinel-policy';
import {
  SentinelAnalyzeRequest,
  SentinelGeminiOutput,
  SentinelIncident,
  SentinelInputModality,
  sentinelIncidentSchema,
} from './sentinel-schemas';
import { verifySentinelIncident } from './sentinel-verification';
import { PrototypeError, Workspace } from './workspace';

const SENTINEL_DISCLAIMER =
  'Advisories and drafts reflect reported claims, validated media metadata, and documented infrastructure records—never guaranteed safety outcomes or automatic emergency dispatch.';

function resolveModality(input: SentinelAnalyzeRequest): SentinelInputModality {
  const count = [Boolean(input.text && input.text.length >= 3), Boolean(input.audio), Boolean(input.image)].filter(Boolean).length;
  if (count > 1) return 'multimodal';
  if (input.audio) return 'audio';
  if (input.image) return 'image';
  return 'text';
}

function buildManualFallbackOutput(input: SentinelAnalyzeRequest): SentinelGeminiOutput {
  const text = input.text?.trim() ?? '';
  const lower = text.toLowerCase();
  const isHindiFollow = /पीछा|फ़ॉलो|फोलो|डर|मदद/.test(text) || /follow|stalk/i.test(lower);
  const isThreat = /threat|harm|screenshot|blackmail|extort|धमकी|मार/.test(lower + text);
  const isAccess = /ramp|lift|elevator|barrier|footpath|wheelchair|रैंप|पदपथ|फरशी/.test(lower + text);
  const isLight = /dark|streetlight|light|lamp|अंधेरा|दिवे|पथदिवा/.test(lower + text);

  const incidentCategory: SentinelGeminiOutput['incidentCategory'] =
    isHindiFollow ? 'reported_stalking_or_following'
      : isThreat ? 'digital_harassment'
        : isAccess ? 'accessibility_barriers'
          : isLight ? 'infrastructure_hazards'
            : 'unknown';

  const summary =
    text.length >= 5
      ? text.slice(0, 480)
      : input.image && input.audio
        ? 'Manual multimodal submission with audio clip and image evidence (Gemini offline fallback).'
        : input.audio
          ? `Manual audio submission (${input.audio.durationSeconds.toFixed(1)}s, Gemini unavailable for server transcription).`
          : 'Manual image submission uploaded for review (Gemini offline fallback).';

  return {
    detectedLanguage: /[\u0900-\u097F]/.test(text) ? (input.locale === 'mr' ? 'mr' : 'hi') : text ? input.locale : 'unknown',
    transcription: input.audio ? null : null,
    incidentCategory,
    userIntent: 'Document safety or mobility concern via manual intake while Gemini is unavailable.',
    summary,
    observations: [
      ...(input.image ? ['User attached visual media (EXIF stripped by server); manual inspection required.'] : []),
      ...(input.audio ? [`User attached ${input.audio.durationSeconds.toFixed(1)}s audio clip; manual review/text entry required.`] : []),
    ],
    reportedClaims: text.length >= 5 ? [text.slice(0, 240)] : [],
    unknownInformation: [
      'Gemini automated interpretation was not executed (manual fallback mode).',
      ...(input.audio ? ['Spoken transcript requires user confirmation or Gemini availability.'] : []),
      ...(incidentCategory === 'unknown' ? ['Insufficient structured details to classify incident automatically.'] : []),
    ],
    reportedUrgency: isHindiFollow || isThreat ? 'high' : incidentCategory === 'unknown' ? 'unknown' : 'moderate',
  };
}

export async function buildSentinelIncident(params: {
  input: SentinelAnalyzeRequest;
  workspace: Workspace;
  now: number;
  provider: SentinelAnalyzeProvider | null;
  allowManualFallback: boolean;
}): Promise<SentinelIncident> {
  const { input, workspace, now, provider, allowManualFallback } = params;
  if (!provider && !allowManualFallback) {
    throw new PrototypeError(503, 'Gemini is not configured for this workspace. Submit via manual incident intake or set server credentials.');
  }

  const [sanitizedMedia, publicContext] = await Promise.all([
    sanitizeSentinelMedia(input),
    retrievePublicContext({
      segment: input.locationContext?.segment,
      weatherHint: input.contextHints?.weatherSummary,
    }),
  ]);

  let output: SentinelGeminiOutput;
  let aiMetadata: SentinelIncident['aiMetadata'];
  if (provider && !allowManualFallback) {
    const analyzed = await provider({ input, sanitizedMedia, publicContext });
    output = analyzed.output;
    aiMetadata = {
      provider: 'gemini',
      model: analyzed.model,
      latencyMs: analyzed.latencyMs,
      promptTokenCount: analyzed.usage.promptTokenCount,
      candidatesTokenCount: analyzed.usage.candidatesTokenCount,
    };
  } else {
    output = buildManualFallbackOutput(input);
    aiMetadata = {
      provider: 'manual',
      model: null,
      latencyMs: 0,
      promptTokenCount: null,
      candidatesTokenCount: null,
    };
  }

  const verification = verifySentinelIncident({
    input,
    modelOutput: output,
    media: sanitizedMedia,
    publicContext,
    workspace,
    now,
  });

  const proposedActions = evaluateActionPolicy(
    {
      incidentCategory: output.incidentCategory,
      reportedUrgency: output.reportedUrgency,
      locationContext: verification.locationContext,
      verificationStatus: verification.verificationStatus,
    },
    workspace
  );

  return sentinelIncidentSchema.parse({
    id: randomUUID(),
    ...(input.requestId ? { requestId: input.requestId } : {}),
    inputModality: resolveModality(input),
    detectedLanguage: output.detectedLanguage,
    transcription: output.transcription,
    incidentCategory: output.incidentCategory,
    userIntent: output.userIntent,
    summary: output.summary,
    observations: output.observations,
    reportedClaims: output.reportedClaims,
    evidenceReferences: verification.evidenceReferences,
    unknownInformation: verification.unknownInformation,
    reportedUrgency: output.reportedUrgency,
    locationContext: verification.locationContext,
    verificationStatus: verification.verificationStatus,
    verificationChecks: verification.verificationChecks,
    epistemicSeparation: verification.epistemicSeparation,
    proposedActions,
    aiMetadata,
    disclaimer: SENTINEL_DISCLAIMER,
    createdAt: now,
    executedActionIds: [],
  });
}

export async function runLiveGeminiSmoke(key?: string, rawModel?: string): Promise<{
  ok: boolean;
  configured: boolean;
  model: string | null;
  latencyMs: number | null;
  reason?: string;
}> {
  const model = normalizeGeminiModelName(rawModel);
  const cleanedKey = key?.trim();
  if (!cleanedKey || /placeholder|^test-/i.test(cleanedKey) || !model) {
    return {
      ok: false,
      configured: false,
      model: model ?? null,
      latencyMs: null,
      reason: 'GEMINI_API_KEY and PROTOTYPE_GEMINI_MODEL must be configured server-side.',
    };
  }
  const started = performance.now();
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cleanedKey },
      signal: AbortSignal.timeout(6_000),
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Return exact JSON {"status":"ok"}' }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 24, temperature: 0 },
      }),
    });
    const latencyMs = Math.max(0, Math.round(performance.now() - started));
    if (!res.ok) {
      return { ok: false, configured: true, model, latencyMs, reason: `Provider returned HTTP ${res.status}` };
    }
    return { ok: true, configured: true, model, latencyMs };
  } catch {
    return {
      ok: false,
      configured: true,
      model,
      latencyMs: Math.max(0, Math.round(performance.now() - started)),
      reason: 'Provider request timed out or network failed.',
    };
  }
}

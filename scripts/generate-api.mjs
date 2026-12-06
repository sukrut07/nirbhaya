import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import workspace from '../dist/prototype/workspace.js';
import gemini from '../dist/prototype/gemini.js';
import sentinelSchemas from '../dist/prototype/sentinel-schemas.js';

const schema = value => z.toJSONSchema(value, { target: 'draft-2020-12' });
const ref = name => ({ $ref: '#/components/schemas/' + name });
const json = value => ({ 'application/json': { schema: value } });
const body = (name, example) => ({ required: true, content: { 'application/json': { schema: ref(name), ...(example ? { example } : {}) } } });
const response = (description, name) => ({ description, ...(name ? { content: json(ref(name)) } : {}) });
const cookie = [{ sandbox: [] }];
const id = [{ in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }];
const reportStatus = ['submitted','reviewed','rejected','confirmed','assigned','action_recorded','resolved','reopened','expired'];
const time = { type: 'integer', minimum: 0, description: 'Unix epoch in milliseconds. Simulated operations can advance this clock.' };

const schemas = {
  Error: { type: 'object', required: ['error'], properties: { error: { type: 'string' }, fields: { type: 'array', items: { type: 'string' } } } },
  Health: { type: 'object', required: ['status'], properties: { status: { enum: ['ok','ready','unavailable'] } } },
  Actor: schema(z.object({ actor: workspace.actorSchema })),
  ReportSubmission: schema(workspace.submissionSchema),
  ReportAction: schema(workspace.reportActionSchema),
  JourneyStart: schema(workspace.journeyStartSchema),
  JourneyAction: schema(workspace.journeyActionSchema),
  Note: schema(workspace.privateNoteSchema),
  GeminiRequest: schema(gemini.draftRequestSchema),
  GeminiResult: { type: 'object', required: ['draft','model'], properties: { draft: schema(workspace.draftSchema), model: { type: 'string' } } },
  SentinelAnalyzeRequest: schema(sentinelSchemas.sentinelAnalyzeRequestSchema),
  SentinelActionExecute: schema(sentinelSchemas.incidentActionExecuteSchema),
  SentinelIncident: schema(sentinelSchemas.sentinelIncidentSchema),
  SentinelIncidentResult: { type: 'object', required: ['incident','workspace'], properties: { incident: ref('SentinelIncident'), workspace: ref('Workspace') } },
  SentinelIncidentList: { type: 'object', required: ['incidents'], properties: { incidents: { type: 'array', items: ref('SentinelIncident') } } },
  SentinelSmokeResult: { type: 'object', required: ['ok','configured'], properties: { ok: { type: 'boolean' }, configured: { type: 'boolean' }, model: { type: ['string','null'] }, latencyMs: { type: ['number','null'] }, error: { type: ['string','null'] } } },
  TimelineEntry: { type: 'object', required: ['status','at'], properties: { status: { enum: reportStatus }, at: time, note: { type: 'string' } } },
  Report: { type: 'object', required: ['id','category','segment','locale','summary','observation','unknowns','status','expiresAt','timeline','actions','canDelete'],
    properties: {
      ...schema(workspace.draftSchema).properties,
      id: { type: 'string', format: 'uuid' }, locale: { enum: workspace.locales }, segment: { enum: workspace.segmentIds },
      status: { enum: reportStatus }, expiresAt: time, timeline: { type: 'array', items: ref('TimelineEntry') },
      caseTimeline: { type: 'array', items: ref('TimelineEntry') }, canDelete: { type: 'boolean' },
      actions: { type: 'array', items: { type: 'object', properties: {
        action: schema(workspace.reportActionSchema).properties.action, noteRequired: { type: 'boolean' },
      }, required: ['action','noteRequired'] } },
    },
  },
  Journey: { type: ['object','null'], properties: {
    status: { enum: ['active','ended','expired'] },
    lastLocationAt: { type: ['integer','null'] },
    alerts: { type: 'array', items: { type: 'object', properties: {
      level: { enum: ['yellow','red'] }, recipient: { enum: ['friend','parent'] }, at: time, acknowledged: { type: 'boolean' },
    } } },
  } },
  Workspace: { type: 'object', required: ['actor','actors','aiAvailable','storage','expiresAt','reports','journey','analytics','privateNote'], properties: {
    actor: schema(workspace.actorSchema), actors: { type: 'object', additionalProperties: { type: 'string' } },
    aiAvailable: { type: 'boolean' }, storage: { enum: ['memory','firestore'] }, expiresAt: time,
    reports: { type: 'array', items: ref('Report') }, journey: ref('Journey'),
    analytics: { type: ['object','null'], properties: {
      observed: { type: 'integer' }, independentlyResolved: { type: 'integer' },
      meanTimeToAssignmentMs: { type: ['integer','null'] },
    } },
    privateNote: { type: ['object','null'], properties: { text: { type: 'string' }, updatedAt: time } },
  } },
};
const errors = {
  400: response('Malformed or invalid request', 'Error'),
  401: response('Sandbox cookie missing or expired', 'Error'),
  403: response('Synthetic role or request origin denied', 'Error'),
  409: response('The current state does not permit the transition', 'Error'),
  429: response('Rate limit exceeded', 'Error'),
  503: response('Sandbox unavailable', 'Error'),
};
const mutation = (summary, operationId, roles, requestBody, options = {}) => ({
  summary, operationId, security: cookie, 'x-synthetic-roles': roles, ...(requestBody ? { requestBody } : {}),
  ...options, responses: { 200: response('Updated role-filtered workspace', 'Workspace'), ...errors, ...options.responses },
});
const base = '/api/prototype';
const api = {
  openapi: '3.1.0',
  info: { title: 'Nirbhaya sandbox API', version: '1.0.0', description: 'Synthetic workspaces only. Role switching is an intentional demo capability. No endpoint invokes a public emergency system. The API allows 200 requests per minute per server-observed client, and draft generation allows 10 per minute.' },
  paths: {
    '/api/health': { get: { operationId: 'health', summary: 'Check process liveness', responses: { 200: response('Process responding','Health') } } },
    '/api/ready': { get: { operationId: 'ready', summary: 'Check configured sandbox storage readiness', responses: { 200: response('Store ready','Health'), 503: response('Store unavailable','Health') } } },
    [base + '/state']: { get: { operationId: 'openWorkspace', summary: 'Start or read this browser’s sandbox', responses: {
      200: { ...response('Role-filtered workspace', 'Workspace'), headers: { 'Set-Cookie': { description: 'Issued on new workspace; HttpOnly, SameSite=Strict and Secure in production.', schema: { type: 'string' } } } },
      429: errors[429], 503: errors[503],
    } } },
    [base + '/actor']: { post: mutation('Switch synthetic role within this workspace','selectActor',['all'],body('Actor',{ actor:'reviewer' })) },
    [base + '/reset']: { post: mutation('Reset this workspace','resetWorkspace',['all'],{ required:true, content:json({ type:'object',maxProperties:0 }) }) },
    [base + '/simulate-report-expiry']: { post: mutation('Advance the simulated report clock','simulateReportExpiry',['resident'],{ required:true, content:json({ type:'object',maxProperties:0 }) }) },
    [base + '/reports']: { post: mutation('Submit a reviewed draft to moderation','submitReport',['resident'],body('ReportSubmission',{
      requestId:'f0635a52-6f4b-4004-8011-75e7b6a0c50e', locale:'en', segment:'station_approach', category:'broken_footpath',
      summary:'Synthetic broken slab near the station.', observation:'Uneven pavement.', unknowns:[], retentionHours:1,
    })) },
    [base + '/reports/{id}']: { delete: mutation('Delete this workspace’s report','deleteReport',['resident'],null,{ parameters:id }) },
    [base + '/reports/{id}/action']: { post: mutation('Transition a civic report using the role and current state','changeReport',
      ['reviewer','neighbour','officer'],body('ReportAction',{ action:'record_action',note:'The synthetic footpath slab was replaced.' }),
      { parameters:id, responses:{ 404:response('Report is missing or expired','Error') } }) },
    [base + '/journey']: { post: mutation('Start a synthetic journey with explicit consent','startJourney',['resident'],
      body('JourneyStart',{ shareWithFriend:true,shareRedWithParent:false })) },
    [base + '/journey/action']: { post: mutation('Record a deterministic simulated journey event','journeyAction',['resident','friend','parent'],body('JourneyAction'),{
      responses:{ 404:response('No journey exists','Error') },
    }) },
    [base + '/private-note']: {
      post: mutation('Save the synthetic commuter private note','savePrivateNote',['resident'],body('Note',{ text:'Fictional note for access testing.' })),
      delete: mutation('Erase the private note','erasePrivateNote',['resident']),
    },
    [base + '/draft']: { post: {
      operationId:'generateDraft', summary:'Use Gemini to create an editable civic draft', security:cookie, 'x-synthetic-roles':['resident'],
      requestBody:body('GeminiRequest',{ description:'A cracked footpath slab is uneven near the station entrance.',locale:'en' }),
      responses:{ 200:response('Runtime-validated draft','GeminiResult'),...errors, 413:response('Body exceeds size limit','Error'),
        415:response('Body must be JSON','Error'), 502:response('Provider returned unusable output','Error') },
    } },
    [base + '/sentinel/incidents']: { get: {
      operationId:'listSentinelIncidents', summary:'List workspace-scoped Sentinel structured incidents', security:cookie, 'x-synthetic-roles':['resident'],
      responses:{ 200:response('Sentinel incident list','SentinelIncidentList'),...errors },
    } },
    [base + '/sentinel/analyze']: { post: {
      operationId:'analyzeSentinelInput', summary:'Analyze multimodal text, voice audio, and/or photo inputs into a verified Sentinel incident', security:cookie, 'x-synthetic-roles':['resident'],
      requestBody:body('SentinelAnalyzeRequest',{ locale:'en', text:'Someone has been following me from the metro footbridge and the lane lights are out.' }),
      responses:{ 200:response('Structured Sentinel incident and updated workspace','SentinelIncidentResult'),...errors, 413:response('Media payload exceeds size limit','Error'),
        415:response('Body must be JSON','Error'), 502:response('Gemini output failed schema validation','Error') },
    } },
    [base + '/sentinel/manual']: { post: {
      operationId:'submitSentinelManual', summary:'Create a Sentinel structured incident deterministically without AI inference', security:cookie, 'x-synthetic-roles':['resident'],
      requestBody:body('SentinelAnalyzeRequest',{ locale:'en', text:'Broken footpath slab outside Deccan Metro exit gate.' }),
      responses:{ 200:response('Structured Sentinel incident and updated workspace','SentinelIncidentResult'),...errors, 413:response('Media payload exceeds size limit','Error'),
        415:response('Body must be JSON','Error') },
    } },
    [base + '/sentinel/incidents/{id}']: { delete: mutation('Delete a Sentinel incident from the workspace','deleteSentinelIncident',['resident'],null,{ parameters:id }) },
    [base + '/sentinel/incidents/{id}/actions']: { post: {
      operationId:'executeSentinelAction', summary:'Execute an allowlisted deterministic response action with idempotent requestId', security:cookie, 'x-synthetic-roles':['resident'],
      parameters:id,
      requestBody:body('SentinelActionExecute',{ actionType:'generate_private_incident_record', requestId:'79d4cc3a-1b7c-4f25-a2de-b7021c9c8711' }),
      responses:{ 200:response('Executed Sentinel action and updated workspace','SentinelIncidentResult'),...errors, 404:response('Incident not found','Error') },
    } },
    [base + '/sentinel/smoke']: { post: {
      operationId:'smokeSentinelGemini', summary:'Check live Gemini Sentinel model configuration and smoke status', security:cookie,
      requestBody:{ required:false, content:json({ type:'object', maxProperties:0 }) },
      responses:{ 200:response('Sentinel smoke diagnostic','SentinelSmokeResult'), 401:errors[401], 429:errors[429], 503:response('Configured Gemini smoke failed','SentinelSmokeResult') },
    } },
  },
  components:{ schemas,securitySchemes:{ sandbox:{ type:'apiKey', in:'cookie', name:'nirbhaya_sandbox' } } },
};

const v1Doc = JSON.parse(readFileSync('docs/openapi.json', 'utf8'));
const v1Paths = Object.fromEntries(
  Object.entries(v1Doc.paths ?? {}).map(([routePath, item]) => [`/api/v1${routePath}`, item])
);
const rootCombined = {
  openapi: '3.1.0',
  info: {
    title: 'Nirbhaya Complete Platform & Sandbox OpenAPI Specification',
    version: '1.0.0',
    description: 'Unified API reference combining the isolated civic sandbox (/api/prototype/*), system health/maps config (/api/system/*), and Firebase-backed prior-work product API (/api/v1/*).',
  },
  servers: [
    { url: 'http://127.0.0.1:8082', description: 'Local Combined Express Development Server' },
    { url: 'http://localhost:8080', description: 'Standalone Prototype Container' },
  ],
  paths: {
    '/health': { get: { operationId: 'legacyHealth', summary: 'Express process health probe', responses: { 200: { description: 'Healthy process' } } } },
    '/api/system/status': { get: { operationId: 'systemStatus', summary: 'Inspect API, Firestore emulator/cloud connectivity and provider configuration booleans', responses: { 200: { description: 'Runtime diagnostic status' } } } },
    '/api/system/maps-config': { get: { operationId: 'systemMapsConfig', summary: 'Retrieve non-secret client Google Maps browser initialization metadata and OpenStreetMap fallback policy', responses: { 200: { description: 'Maps configuration metadata' } } } },
    ...api.paths,
    ...v1Paths,
  },
  components: {
    schemas: { ...schemas, ...(v1Doc.components?.schemas ?? {}) },
    securitySchemes: {
      ...api.components.securitySchemes,
      ...(v1Doc.components?.securitySchemes ?? {}),
    },
  },
};

const result = JSON.stringify(api, null, 2) + '\n';
const combinedResult = JSON.stringify(rootCombined, null, 2) + '\n';
const output = 'docs/prototype.openapi.json';
const rootOutput = 'openapi.json';
if (process.argv.includes('--check')) {
  if (readFileSync(output, 'utf8') !== result || readFileSync(rootOutput, 'utf8') !== combinedResult) {
    throw new Error('Regenerate the API contracts with npm run generate:api.');
  }
} else {
  writeFileSync(output, result);
  writeFileSync(rootOutput, combinedResult);
}

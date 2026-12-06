import express from 'express';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createGeminiProvider } from '../src/prototype/gemini';
import { createPrototypeRouter } from '../src/prototype/routes';
import { MemoryWorkspaceStore } from '../src/prototype/store';

const example = {
  category: 'broken_footpath',
  summary: 'Cracked slab near the station.',
  observation: 'Uneven surface',
  unknowns: ['Detour'],
  locale: 'mr',
  segment: 'station_approach',
  retentionHours: 1,
};

function testApp() {
  const app = express();
  app.use(createPrototypeRouter({ provider: null }));
  return app;
}

describe('Prototype sandbox API', () => {
  it('requires a session and keeps workspaces separate', async () => {
    const app = testApp();
    const first = request.agent(app);
    const second = request.agent(app);
    const reportPath = '/api/prototype/reports';
    await first.post(reportPath).send(example).expect(401);
    const initial = await first.get('/api/prototype/state').expect(200);
    expect(initial.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict/);
    expect(initial.headers['cache-control']).toBe('no-store');
    const created = await first.post(reportPath).send({ ...example, requestId: randomUUID() }).expect(200);
    const foreign = await second.get('/api/prototype/state').expect(200);
    expect(foreign.body.reports).toEqual([]);
    const id = created.body.reports[0].id;
    await second.post('/api/prototype/actor').send({ actor: 'reviewer' }).expect(200);
    await second.post(reportPath + '/' + id + '/action').send({ action: 'review' }).expect(404);
  });

  it('requires moderation, community verification and independent civic closure', async () => {
    const client = request.agent(testApp());
    await client.get('/api/prototype/state').expect(200);
    const sample = { ...example, requestId: randomUUID() };
    const created = await client.post('/api/prototype/reports').send(sample).expect(200);
    const id = created.body.reports[0].id;
    const retry = await client.post('/api/prototype/reports').send(sample).expect(200);
    expect(retry.body.reports).toHaveLength(1);
    const actor = (name: string) => client.post('/api/prototype/actor').send({ actor: name }).expect(200);
    const step = (action: string, note?: string) => client.post('/api/prototype/reports/' + id + '/action').send({ action, note });

    await step('confirm').expect(403);
    expect((await actor('neighbour')).body.reports).toEqual([]);
    await step('confirm').expect(409);
    await actor('reviewer');
    await step('review').expect(200);
    await actor('neighbour');
    await step('confirm').expect(200);
    await step('confirm').expect(409);
    const outsider = await actor('outsider');
    expect(outsider.body.reports[0].caseTimeline).toBeUndefined();
    expect(outsider.body.analytics).toBeNull();
    await step('assign').expect(403);
    await actor('officer');
    await step('assign').expect(200);
    await step('record_action').expect(400);
    await step('record_action', 'Replaced the cracked slab.').expect(200);
    await step('verify_closure', 'I verified the slab replacement.').expect(403);
    await actor('reviewer');
    const closed = await step('verify_closure', 'Independent inspection of the slab.').expect(200);
    expect(closed.body.reports[0].status).toBe('resolved');
    expect(closed.body.analytics.independentlyResolved).toBe(1);
    const reopened = await step('reopen', 'A new crack was observed.').expect(200);
    expect(reopened.body.reports[0].status).toBe('reopened');
    await actor('resident');
    const expired = await client.post('/api/prototype/simulate-report-expiry').send({}).expect(200);
    expect(expired.body.reports[0].status).toBe('expired');
    await actor('reviewer');
    await step('assign').expect(403);
    await actor('officer');
    await step('assign').expect(404);
  });

  it('restricts private notes to the commuter and clears the workspace on reset', async () => {
    const client = request.agent(testApp());
    await client.get('/api/prototype/state').expect(200);
    const note = { text: 'Synthetic private observation.' };
    await client.post('/api/prototype/private-note').send(note).expect(200);
    const officer = await client.post('/api/prototype/actor').send({ actor: 'officer' }).expect(200);
    expect(officer.body.privateNote).toBeNull();
    await client.delete('/api/prototype/private-note').expect(403);
    await client.post('/api/prototype/actor').send({ actor: 'resident' }).expect(200);
    expect((await client.get('/api/prototype/state')).body.privateNote.text).toBe(note.text);
    const reset = await client.post('/api/prototype/reset').send({}).expect(200);
    expect(reset.body.privateNote).toBeNull();
    expect(reset.body.reports).toEqual([]);
  });

  it('uses deterministic alert consent, acknowledgements and idempotency while Gemini is unavailable', async () => {
    const client = request.agent(testApp());
    await client.get('/api/prototype/state').expect(200);
    await client.post('/api/prototype/draft').send({ description: 'A damaged footpath slab', locale: 'en' }).expect(503);
    await client.post('/api/prototype/journey').send({ shareWithFriend: true, shareRedWithParent: false }).expect(200);
    const action = (name: string, requestId = randomUUID()) =>
      client.post('/api/prototype/journey/action').send({ action: name, requestId }).expect(200);
    const key = randomUUID();
    await action('yellow', key);
    expect((await action('yellow', key)).body.journey.alerts).toHaveLength(1);
    const red = await action('red');
    expect(red.body.journey.alerts.map((alert: { recipient: string }) => alert.recipient)).toEqual(['friend', 'friend']);
    expect((await client.post('/api/prototype/actor').send({ actor: 'parent' })).body.journey).toBeNull();
    await client.post('/api/prototype/actor').send({ actor: 'friend' }).expect(200);
    const ack = await action('acknowledge');
    expect(ack.body.journey.alerts[1].acknowledged).toBe(true);
    await client.post('/api/prototype/actor').send({ actor: 'resident' }).expect(200);
    await action('revoke_friend');
    expect((await client.post('/api/prototype/actor').send({ actor: 'friend' })).body.journey).toBeNull();
  });

  it('handles expected offline time, timestamps, a missed check-in and simulated expiry', async () => {
    const client = request.agent(testApp());
    await client.get('/api/prototype/state').expect(200);
    const started = await client.post('/api/prototype/journey').send({ shareWithFriend: true, shareRedWithParent: true }).expect(200);
    const action = (name: string) => client.post('/api/prototype/journey/action').send({ action: name, requestId: randomUUID() }).expect(200);
    const original = started.body.journey.lastLocationAt;
    await action('expected_shutdown');
    expect((await action('simulate_timeout')).body.journey.alerts).toHaveLength(0);
    await action('revoke_location');
    const reconnected = await action('reconnect');
    expect(reconnected.body.journey.lastLocationAt).toBe(original);
    const missed = await action('simulate_timeout');
    expect(missed.body.journey.alerts).toHaveLength(1);
    expect(missed.body.journey.alerts[0].reason).toBe('missed_check_in');
    const urgent = await action('red');
    expect(urgent.body.journey.alerts.at(-1).recipient).toBe('parent');
    expect((await action('simulate_expiry')).body.journey.status).toBe('expired');
  });

  it('reports readiness failures and generates crawler routes from the configured HTTPS origin', async () => {
    const app = express();
    const store = new MemoryWorkspaceStore();
    jest.spyOn(store, 'ready').mockRejectedValue(new Error('internal credentials'));
    app.use(createPrototypeRouter({ store, provider: null, publicBaseUrl: 'https://sandbox.example.org' }));
    await request(app).get('/api/health').expect(200, { status: 'ok' });
    await request(app).get('/api/ready').expect(503, { status: 'unavailable' });
    const llms = await request(app).get('/llms.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(llms.text.startsWith(readFileSync('llms.txt', 'utf8').trimEnd())).toBe(true);
    expect(llms.text).toContain('https://sandbox.example.org/evaluation');
    expect(llms.text).toContain('https://sandbox.example.org/evidence-summary.md');
    const wellKnownLlms = await request(app).get('/.well-known/llms.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(wellKnownLlms.text).toBe(llms.text);
    const full = await request(app).get('/llms-full.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(full.text).toBe(readFileSync('llms-full.txt', 'utf8'));
    const wellKnownFull = await request(app).get('/.well-known/llms-full.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(wellKnownFull.text).toBe(full.text);
    const robots = await request(app).get('/robots.txt').expect(200);
    expect(robots.text).toContain('Disallow: /api/');
    expect(robots.text).toContain('Allow: /ai.txt');
    expect(robots.text).toContain('Sitemap: https://sandbox.example.org/sitemap.xml');
    const robot = await request(app).get('/robot.md').expect('Content-Type', /text\/plain/).expect(200);
    expect(robot.text).toBe(readFileSync('ROBOT.md', 'utf8'));
    const upperRobot = await request(app).get('/ROBOT.md').expect('Content-Type', /text\/plain/).expect(200);
    expect(upperRobot.text).toBe(robot.text);
    const aiTxt = await request(app).get('/ai.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(aiTxt.text).toBe(readFileSync('ai.txt', 'utf8'));
    const wellKnownAi = await request(app).get('/.well-known/ai.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(wellKnownAi.text).toBe(aiTxt.text);
    const humans = await request(app).get('/humans.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(humans.text).toBe(readFileSync('humans.txt', 'utf8'));
    const securityTxt = await request(app).get('/.well-known/security.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(securityTxt.text).toContain('Canonical: https://sandbox.example.org/.well-known/security.txt');
    const securityAlias = await request(app).get('/security.txt').expect('Content-Type', /text\/plain/).expect(200);
    expect(securityAlias.text).toBe(securityTxt.text);
    const manifestRes = await request(app).get('/project-manifest.json').expect('Content-Type', /application\/json/).expect(200);
    expect(manifestRes.body.name).toBe('Nirbhaya');
    const rootOpenApi = await request(app).get('/openapi.json').expect('Content-Type', /application\/json/).expect(200);
    expect(rootOpenApi.body.openapi).toBe('3.1.0');
    await request(app).get('/evidence-summary.md').expect('Content-Type', /text\/plain/).expect(200);
    await request(app).get('/evidence/judging.md').expect('Content-Type', /text\/plain/).expect(200);
    await request(app).get('/evidence/sentinel-qa.md').expect('Content-Type', /text\/plain/).expect(200);
    await request(app).get('/evidence/requirements-audit.md').expect('Content-Type', /text\/plain/).expect(200);
    const sitemap = await request(app).get('/sitemap.xml').expect(200);
    expect(sitemap.text).toContain('https://sandbox.example.org/evaluation');
    expect(sitemap.text).not.toContain('/api/');

    const unset = express();
    unset.use(createPrototypeRouter({ provider: null, publicBaseUrl: '' }));
    const localIndex = await request(unset).get('/llms.txt').expect(200);
    expect(localIndex.text).toContain('[Evaluation](/evaluation)');
    const localRobots = await request(unset).get('/robots.txt').expect(200);
    expect(localRobots.text).not.toContain('Sitemap:');
    const localSecurity = await request(unset).get('/.well-known/security.txt').expect(200);
    expect(localSecurity.text).toBe(readFileSync('.well-known/security.txt', 'utf8'));
    await request(unset).get('/sitemap.xml').expect(404);
  });
});

describe('Gemini multimodal adapter with mocked HTTP', () => {
  afterEach(() => jest.restoreAllMocks());

  it('re-encodes sample media, sends structured schema and validates the model result', async () => {
    const draft = { category: 'broken_footpath', summary: 'Uneven pavement slab', observation: null, unknowns: [] };
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json({
      modelVersion: 'mock-model-version',
      candidates: [{ content: { parts: [{ text: JSON.stringify(draft) }] }, finishReason: 'STOP' }],
    }));
    const sample = readFileSync('public/prototype/footpath-sample.png').toString('base64');
    const provider = createGeminiProvider('test-secret', 'example-model');
    const result = await provider({ description: 'मेट्रो जवळ फुटलेला पदपथ', locale: 'mr', image: { mimeType: 'image/png', data: sample } });
    expect(result.draft).toEqual(draft);
    expect(result.model).toBe('mock-model-version');
    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(body.contents[0].parts[1].inlineData.mimeType).toBe('image/jpeg');
    expect(body.generationConfig.responseJsonSchema.properties.category.enum).toContain('unknown');
  });

  it('rejects an invalid image without reaching the provider', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    const provider = createGeminiProvider('test-secret', 'example-model');
    await expect(provider({
      description: 'Sidewalk issue', locale: 'en',
      image: { mimeType: 'image/png', data: Buffer.from('not an image').toString('base64') },
    })).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed or refused provider output', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(Response.json({
      candidates: [{ content: { parts: [{ text: '{"category":"guaranteed_safe"}' }] }, finishReason: 'STOP' }],
    }));
    const provider = createGeminiProvider('test-secret', 'example-model');
    await expect(provider({ description: 'Sidewalk issue', locale: 'en' })).rejects.toMatchObject({ status: 502 });
    fetchMock.mockResolvedValue(new Response(null, { status: 429 }));
    await expect(provider({ description: 'Sidewalk issue', locale: 'en' })).rejects.toMatchObject({ status: 503 });
  });
});

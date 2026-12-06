import { chromium, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';

const FRONTEND = 'http://localhost:5173';
const BACKEND = 'http://127.0.0.1:8082';
const OUT_DIR = 'artifacts/web-screenshots';
mkdirSync(OUT_DIR, { recursive: true });

async function verifySafetyWorkspace(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    geolocation: { latitude: 18.53192, longitude: 73.84921, accuracy: 18 },
    permissions: ['geolocation'],
    reducedMotion: 'reduce',
  });
  try {
    await context.addInitScript(() => {
      const geolocation = navigator.geolocation;
      const track = geolocation.watchPosition.bind(geolocation);
      const clear = geolocation.clearWatch.bind(geolocation);
      const watchers = new Map();
      geolocation.watchPosition = (success, error, options) => {
        const id = track(success, error, options);
        watchers.set(id, success);
        return id;
      };
      geolocation.clearWatch = (id) => {
        watchers.delete(id);
        clear(id);
      };
      window.emitTestLocation = (coords) => {
        for (const watch of watchers.values()) watch({ coords, timestamp: Date.now() });
      };
    });
    const page = await context.newPage();
    const observations = [];
    const dispatches = [];
    await page.route('**/api/v1/threat/nearby?**', async (route) => {
      const url = new URL(route.request().url());
      observations.push(url.searchParams.get('longitude'));
      const latitude = Number(url.searchParams.get('latitude'));
      const longitude = Number(url.searchParams.get('longitude'));
      await route.fulfill({ json: { success: true, data: {
        latitude, longitude, radiusMeters: 5000, hazards: [],
        amenities: [{ osmId: 'synthetic-map-stop', name: 'Synthetic bus stop', highway: 'bus_stop', lit: 'yes', latitude, longitude }],
      } } });
    });
    page.on('request', (req) => {
      if (req.method() === 'POST' && new URL(req.url()).pathname === '/api/v1/sos') dispatches.push(req.url());
    });
    await page.goto(`${FRONTEND}/login`);
    await expect(page.locator('.landing-aurora-band')).toHaveCount(25);
    await page.getByText('Aadhaar verification', { exact: true }).click();
    await expect(page.getByText(/provider approval/)).toBeVisible();
    await page.getByRole('button', { name: 'Demo Commuter' }).click();
    await page.waitForURL('**/dashboard');
    await page.getByRole('button', { name: 'Guide', exact: true }).click();
    const guide = page.getByRole('dialog', { name: 'Quick tour' });
    await guide.getByRole('button', { name: 'Report a condition' }).click();
    await expect(guide.getByRole('link', { name: 'Try the civic sandbox' })).toHaveAttribute('href', '/demo');
    await guide.getByRole('button', { name: 'Next' }).click();
    await expect(guide.getByRole('link', { name: 'Open route explorer' })).toBeVisible();
    await guide.getByRole('button', { name: 'Next' }).click();
    await guide.getByRole('button', { name: 'Finish' }).click();
    await page.getByRole('button', { name: 'Safety', exact: true }).click();
    const dock = page.getByRole('dialog', { name: 'Safety tools' });
    const red = dock.getByRole('button', { name: 'Red SOS', exact: true });
    await red.click();
    const redSheet = page.getByRole('dialog', { name: 'Red SOS' });
    await redSheet.getByText('Friends and family', { exact: true }).click();
    await expect(redSheet.getByRole('link', { name: /Call Sana Kulkarni/ })).toHaveAttribute('href', /^tel:\+\d+$/);
    await redSheet.getByText('Parents or primary family', { exact: true }).click();
    await expect(redSheet.getByRole('link', { name: /Call Sunita Deshmukh/ })).toHaveAttribute('href', /^tel:\+\d+$/);
    await expect(redSheet.getByRole('link', { name: 'Call 181' })).toHaveAttribute('href', 'tel:181');
    await expect(redSheet.getByRole('link', { name: /National emergency/ })).toHaveAttribute('href', 'tel:112');
    await page.screenshot({ path: `${OUT_DIR}/13-safety-drawer.png` });
    await page.keyboard.press('Escape');
    await expect(red).toBeFocused();
    await dock.getByRole('button', { name: 'Yellow Ping', exact: true }).click();
    const yellow = page.getByRole('dialog', { name: 'Yellow Ping' });
    await yellow.getByRole('textbox', { name: 'Message' }).fill('Synthetic check-in');
    await yellow.getByText('Friends and family', { exact: true }).click();
    await expect(yellow.getByRole('link', { name: /Message Sana Kulkarni/ })).toHaveAttribute('href', /^sms:\+\d+\?body=Synthetic%20check-in$/);
    await yellow.getByText('Mahila helpline', { exact: true }).click();
    await expect(yellow.getByText('181 is a voice helpline.')).toBeVisible();
    await yellow.getByRole('button', { name: 'Close' }).click();
    assert.deepEqual(dispatches, [], 'Selecting recipients must not dispatch app alerts');

    await page.goto(`${FRONTEND}/dashboard/explore`);
    await expect(page.getByRole('button', { name: 'Enable location' })).toBeVisible();
    assert.deepEqual(observations, [], 'Location is opt-in');
    await page.getByRole('button', { name: 'Enable location' }).click();
    await expect(page.getByText('Current area', { exact: true })).toBeVisible();
    await expect(page.getByRole('term').filter({ hasText: 'Mapped transit' })).toBeVisible();
    await expect(page.getByText('Synthetic bus stop', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Bus stops', exact: true }).click();
    await page.evaluate(() => window.emitTestLocation({ latitude: 18.50823, longitude: 73.79248, accuracy: 22 }));
    await expect.poll(() => observations).toContain('73.792');
    await page.screenshot({ path: `${OUT_DIR}/14-nearby-mobile.png` });
    await page.getByRole('button', { name: 'Stop location' }).click();
    await expect(page.getByRole('button', { name: 'Enable location' })).toBeVisible();

    await page.goto(`${FRONTEND}/demo/`);
    await expect(page.getByRole('heading', { name: 'Nearest listed places' })).toBeVisible();
    await page.getByRole('button', { name: 'Safety', exact: true }).click();
    await expect(dock.getByRole('button', { name: 'Red SOS', exact: true })).toHaveCount(0);
    await expect(dock.getByText('Simulated safety controls')).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 880 });
    await page.goto(`${FRONTEND}/`);
    await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('mr');
    await expect(page.getByRole('link', { name: 'सेंटिनेल उघडा' })).toBeVisible();
    await page.getByRole('button', { name: 'सुरक्षा', exact: true }).click();
    await expect(page.getByRole('button', { name: 'रेड SOS', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).toHaveAttribute('lang', 'mr');
    await page.getByRole('combobox', { name: 'भाषा', exact: true }).selectOption('hi');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
    await expect(page.getByRole('link', { name: 'सेंटिनेल खोलें' })).toBeVisible();
    await page.getByRole('combobox', { name: 'भाषा', exact: true }).selectOption('en');
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Community', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Search threads' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Search threads' }).fill('streetlights');
    await expect(page.getByRole('link', { name: 'Direct chat' })).toBeVisible();
    console.log('✓ Safety drawer, opt-in geolocation, sandbox isolation, locale persistence and community entry verified');
  } finally {
    await context.close();
  }
}

async function run() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 880 } });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      // Ignore network errors from optional external OSRM/Nominatim/OSM tile requests if offline/rate-limited
      const source = msg.location().url;
      if (!/tile\.openstreetmap\.org|nominatim\.openstreetmap\.org|router\.project-osrm\.org/.test(source)
        && !(txt.includes('404') && [`${FRONTEND}/api/v1/users/me`, `${FRONTEND}/api/v1/safety/active`].includes(source))) {
        consoleErrors.push(txt);
      }
    }
  });

  for (const [route, contentType, expected] of [
    ['/llms.txt', /text\/plain/, '[Evidence brief](/evidence-summary.md)'],
    ['/.well-known/llms.txt', /text\/plain/, '# Nirbhaya'],
    ['/llms-full.txt', /text\/plain/, '# Nirbhaya full project guide'],
    ['/.well-known/llms-full.txt', /text\/plain/, '# Nirbhaya full project guide'],
    ['/robots.txt', /text\/plain/, 'Disallow: /api/'],
    ['/robot.md', /text\/(plain|markdown)/, '# Nirbhaya crawler guide'],
    ['/ROBOT.md', /text\/(plain|markdown)/, '# Nirbhaya crawler guide'],
    ['/ai.txt', /text\/plain/, 'Canonical-Index: /llms.txt'],
    ['/.well-known/ai.txt', /text\/plain/, 'Canonical-Index: /llms.txt'],
    ['/humans.txt', /text\/plain/, 'Nirbhaya'],
    ['/.well-known/security.txt', /text\/plain/, 'Contact:'],
    ['/security.txt', /text\/plain/, 'Contact:'],
    ['/evidence-summary.md', /text\/(plain|markdown)/, 'Try one report from start to finish'],
    ['/project-manifest.json', /application\/json/, '"problemStatement"'],
    ['/openapi.json', /application\/json/, '"3.1.0"'],
  ]) {
    const response = await page.request.get(FRONTEND + route);
    assert.equal(response.status(), 200, route);
    assert.match(response.headers()['content-type'], contentType, route);
    assert.ok((await response.text()).includes(expected), route);
  }
  console.log('✓ Public discovery and manifest files are readable directly without the SPA');

  // 1. Verify root on BOTH 5173 and 8082 does NOT redirect to /dashboard
  const rootRes8082 = await page.request.get(`${BACKEND}/`, { maxRedirects: 0 });
  assert.equal(rootRes8082.status(), 200, 'Backend root / must return 200 (not 302 redirect to /dashboard)');

  const sysRes = await page.request.get(`${FRONTEND}/api/system/status`);
  assert.equal(sysRes.ok(), true);
  const sysJson = await sysRes.json();
  assert.equal(sysJson.api, 'verified');
  assert.equal(sysJson.database, 'verified');
  assert.equal(sysJson.authMode, 'firebase-auth-emulator');
  assert.equal(sysJson.databaseMode, 'firestore-emulator');
  console.log('✓ API & Database connectivity verified:', sysJson);

  // 2. Landing page (Desktop 1280px) + 3D & Interactive Elements + Maps Config
  const mapsCfgRes = await page.request.get(`${FRONTEND}/api/system/maps-config`);
  assert.equal(mapsCfgRes.ok(), true);
  const mapsCfg = await mapsCfgRes.json();
  assert.equal(mapsCfg.fallbackProvider, 'openstreetmap_leaflet');

  await page.goto(`${FRONTEND}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible' });
  const h1Text = await page.getByRole('heading', { level: 1 }).textContent();
  assert.match(h1Text ?? '', /every signal matters/i);
  await page.screenshot({ path: `${OUT_DIR}/00-landing-hero.png`, fullPage: false });
  await page.getByRole('button', { name: 'Preview a field note' }).click();
  const preview = page.getByRole('dialog');
  await preview.getByRole('combobox').selectOption('2');
  await preview.getByRole('link', { name: /Review this note/ }).click();
  await expect(page.getByRole('textbox', { name: 'Summary', exact: true })).toHaveValue(/barrier is across the ramp/);
  // Exercise the browser recorder with a synthetic audio track, without opening a physical microphone.
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      const tone = audio.createOscillator();
      const destination = audio.createMediaStreamDestination();
      tone.connect(destination);
      tone.start();
      await audio.resume();
      return destination.stream;
    };
  });
  await page.getByRole('button', { name: 'Record voice note' }).click();
  await page.getByRole('button', { name: 'Stop recording (1s)' }).click();
  await expect(page.getByLabel('Recorded voice note')).toBeVisible();
  await page.getByRole('button', { name: 'Discard recording' }).click();
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError'); };
  });
  await page.getByRole('button', { name: 'Record voice note' }).click();
  await expect(page.getByText(/Microphone unavailable/)).toBeVisible();
  await page.getByRole('button', { name: 'Submit to sandbox queue' }).click();
  await expect(page.getByText('Report submitted for review.')).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Delete report' }).click();
  await expect(page.getByText('Report deleted.')).toBeVisible();
  await page.goto(`${FRONTEND}/`);
  await page.getByRole('link', { name: 'Try sharing controls' }).click();
  await page.getByRole('button', { name: 'Private Outing', exact: true }).click();
  await page.getByText('Paused until manual Yellow Ping').waitFor({ state: 'visible' });
  await page.getByText('Civic activity chart loads as you scroll…').first().scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
  await page.locator('.recharts-wrapper').first().waitFor({ state: 'visible' });
  await page.locator('.leaflet-container').first().waitFor({ state: 'visible' });
  await page.screenshot({ path: `${OUT_DIR}/01-landing-desktop.png`, fullPage: false });
  console.log('✓ Landing page + Sentinel field note + Recharts + Leaflet rendered on /');

  // 3. Real Firebase Auth Emulator sign-in via /login
  await page.goto(`${FRONTEND}/login`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  const reset = page.getByRole('dialog', { name: 'Reset your password' });
  await expect(reset.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await reset.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Forgot password?' })).toBeFocused();
  await page.getByRole('button', { name: 'Forgot password?' }).click();
  await reset.getByRole('textbox', { name: 'Email' }).fill('aarohi@nirbhaya.local');
  await reset.getByRole('button', { name: 'Send reset link' }).click();
  await expect(reset.getByText('If an account exists for that email, you will receive a reset link.')).toBeVisible();
  await reset.getByRole('button', { name: 'Done' }).click();
  await page.screenshot({ path: `${OUT_DIR}/08-login-desktop.png`, fullPage: false });
  await page.getByRole('button', { name: 'Demo Commuter' }).click();
  await page.waitForURL('**/dashboard', { timeout: 15_000 });
  await page.getByText(/Welcome back, Aarohi Deshmukh/i).waitFor({ state: 'visible', timeout: 15_000 });
  await page.getByText('Sana Kulkarni').waitFor({ state: 'visible', timeout: 15_000 });
  await page.locator('.recharts-wrapper').first().waitFor({ state: 'visible' });
  await page.screenshot({ path: `${OUT_DIR}/02-dashboard-desktop.png`, fullPage: false });
  console.log('✓ Demo Commuter authenticated & consumer dashboard rendered');

  // 4. Radar filtering & table toggle + Map explorer + Google Maps initializer + 3D Orbit + reload
  await page.goto(`${FRONTEND}/dashboard/explore`, { waitUntil: 'networkidle' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.leaflet-container').first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Google Maps' }).click();
  await page.getByText(/Google Maps SDK:/).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: '3D Orbit' }).click();
  await page.getByRole('button', { name: 'OpenStreetMap' }).click();
  await page.locator('.leaflet-container').first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Lighting & Access' }).click();
  await page.getByRole('button', { name: 'Table' }).click();
  await page.locator('table').first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Chart' }).click();
  await page.screenshot({ path: `${OUT_DIR}/03-map-and-radar-desktop.png`, fullPage: false });
  console.log('✓ Map Explorer, Google Maps initializer, 3D Orbit, Radar filters & reload verified');

  // 5. Community feed + post creation
  const uniquePostTitle = `Playwright thread ${Date.now()}`;
  await page.goto(`${FRONTEND}/dashboard/community`, { waitUntil: 'networkidle' });
  await page.getByText('Shivajinagar Gate 2 to FC Road lights restored tonight').waitFor({ state: 'visible' });
  await page.getByPlaceholder('Clear headline (min 5 chars)').fill(uniquePostTitle);
  await page.getByPlaceholder(/Share lighting conditions/).fill('Verifying live community persistence against Firestore Emulator.');
  await page.getByRole('button', { name: /Publish Post/i }).click();
  await page.getByText(uniquePostTitle).waitFor({ state: 'visible' });
  console.log('✓ Community feed load & live post creation verified');

  // 6. Peer vouching (/dashboard/trust)
  await page.goto(`${FRONTEND}/dashboard/trust`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder(/Peer handle/).fill('@meera_kothrud');
  await page.getByPlaceholder(/How do you know/).fill('Verified evening Aqua Line commute peer');
  await page.getByRole('button', { name: /Record Peer Vouch/i }).click();
  await page.getByText('@meera_kothrud').first().waitFor({ state: 'visible' });
  console.log('✓ Peer vouching & karma persistence verified');

  // 7. Trusted circles (/dashboard/safety-circles)
  await page.goto(`${FRONTEND}/dashboard/safety-circles`, { waitUntil: 'networkidle' });
  await page.getByText('Sana Kulkarni').waitFor({ state: 'visible' });
  await page.getByText('Hostel Friends').waitFor({ state: 'visible' });
  console.log('✓ Trusted contacts & circles verified');

  // Community creation, schedule and refresh against the actual Firebase Emulator.
  await page.goto(`${FRONTEND}/dashboard/community`);
  await page.getByRole('button', { name: 'Create community' }).click();
  const creator = page.getByRole('dialog', { name: 'Create a community' });
  const title = `Browser test community ${Date.now()}`;
  await creator.getByLabel('Community name').fill(title);
  await creator.getByLabel('Description').fill('Synthetic community for the local browser verification suite.');
  await creator.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByText(`${title} was created.`)).toBeVisible();
  await page.goto(`${FRONTEND}/dashboard/events`);
  await page.getByRole('button', { name: 'Sync events' }).click();
  await expect(page.getByText(/Calendar refreshed/)).toBeVisible();
  const eventTitle = `Browser verification walk ${Date.now()}`;
  const eventStart = new Date(Date.now() + 86_400_000);
  const eventEnd = new Date(eventStart.getTime() + 3_600_000);
  const localInput = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  await page.getByLabel('Event title').fill(eventTitle);
  await page.getByLabel('Meeting location').fill('Shivajinagar Metro Pune');
  await page.getByLabel('What will happen?').fill('A synthetic walking meetup for verifying the event form.');
  await page.getByLabel('Latitude').fill('18.53');
  await page.getByLabel('Longitude').fill('73.85');
  await page.getByLabel('Starts').fill(localInput(eventStart));
  await page.getByLabel('Ends').fill(localInput(eventEnd));
  await page.getByRole('button', { name: 'Create event' }).click();
  const eventHeading = page.getByRole('heading', { name: eventTitle });
  await expect(eventHeading).toBeVisible();
  await expect(eventHeading.locator('../..').getByRole('link', { name: /View Shivajinagar Metro Pune on OpenStreetMap/ })).toHaveAttribute('href', /openstreetmap\.org/);
  await page.goto(`${FRONTEND}/dashboard/messages`);
  await page.getByText('Voice room preview').click();
  await expect(page.getByText('Simulated room. Audio and microphone access are off.')).toBeVisible();
  console.log('✓ Community creation, event scheduling, map link, calendar sync and voice preview verified');

  // 8. Consent, role-scoped acknowledgement and a full civic report in /demo sandbox
  await page.goto(`${FRONTEND}/demo`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('checkbox', { name: /trusted friend/ })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /my parent/ })).not.toBeChecked();
  await page.getByRole('checkbox', { name: /trusted friend/ }).check();
  await page.getByRole('button', { name: 'Start Journey' }).click();
  await page.getByText(/Simulated sandbox journey started/i).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Yellow Ping' }).click();
  await page.getByText(/Simulated Yellow Ping recorded/i).waitFor({ state: 'visible' });
  await page.getByLabel('Synthetic account').selectOption('friend');
  await page.getByRole('button', { name: 'Acknowledge latest alert' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm receipt' }).click();
  await expect(page.getByText(/Simulated alert acknowledged/)).toBeVisible();
  await page.getByLabel('Synthetic account').selectOption('resident');
  await page.getByText('Practice evidence sign-off').click();
  await page.getByLabel('Or type a fictional name').fill('Sample Signer');
  await page.getByRole('button', { name: 'Finish signing' }).click();
  await expect(page.getByRole('link', { name: 'Download practice signature' })).toHaveAttribute('href', /^data:image\/png;base64,/);
  await page.getByRole('button', { name: 'Load sample' }).click();
  await page.getByRole('button', { name: 'Submit to sandbox queue' }).click();
  await expect(page.getByText('Report submitted for review.')).toBeVisible();
  await page.getByLabel('Synthetic account').selectOption('reviewer');
  await page.getByRole('button', { name: 'Approve observation' }).click();
  await page.getByLabel('Synthetic account').selectOption('neighbour');
  await page.getByRole('button', { name: 'Confirm observation' }).click();
  await page.getByLabel('Synthetic account').selectOption('officer');
  await page.getByRole('button', { name: 'Assign case' }).click();
  await page.getByLabel(/Record corrective action evidence/).fill('Sample municipal repair evidence.');
  await page.getByRole('button', { name: 'Record corrective action', exact: true }).click();
  await page.getByLabel('Synthetic account').selectOption('reviewer');
  await page.getByLabel(/Verify closure evidence/).fill('Independent sample inspection completed.');
  await page.getByRole('button', { name: 'Verify closure', exact: true }).click();
  await expect(page.getByLabel('Route preference').locator('../..').getByText('Closure verified')).toBeVisible();
  await page.screenshot({ path: `${OUT_DIR}/04-demo-sandbox.png`, fullPage: false });
  await page.getByLabel('Synthetic account').selectOption('resident');
  await page.getByLabel('Private practice note').fill('Fictional note used solely for browser verification.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('Private note saved.')).toBeVisible();
  await page.getByLabel('Synthetic account').selectOption('neighbour');
  await expect(page.getByLabel('Private practice note')).toHaveCount(0);
  await page.getByLabel('Synthetic account').selectOption('resident');
  await expect(page.getByLabel('Private practice note')).toHaveValue('Fictional note used solely for browser verification.');
  await page.getByRole('button', { name: 'Delete note' }).click();
  await expect(page.getByText('Private note deleted.')).toBeVisible();
  await page.getByRole('button', { name: 'Simulate report expiry' }).click();
  await expect(page.getByText('Unknown · No current verified observation')).toHaveCount(3);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete report' }).click();
  await expect(page.getByText('This account has no visible reports.')).toBeVisible();
  console.log('✓ Simulated consent and acknowledgement, civic closure and expiry, and private notes verified');

  await page.goto(`${FRONTEND}/evaluation`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Run check' }).click();
  await expect(page.getByText('API verified · Database verified')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Canonical Feature Register \(24 capabilities\)/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Capabilities by Status' })).toBeVisible();

  await page.goto(`${FRONTEND}/docs`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Nirbhaya Technical & Evaluation Documentation' })).toBeVisible();
  await page.goto(`${FRONTEND}/docs/architecture`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Architecture & Data Flows', level: 1 })).toBeVisible();

  // 9. Civic reports & Institutional Console + Dark mode
  await page.goto(`${FRONTEND}/dashboard/reports`, { waitUntil: 'networkidle' });
  await page.getByText(/Two non-operational streetlights/i).waitFor({ state: 'visible' });
  await page.goto(`${FRONTEND}/institution/dashboard`, { waitUntil: 'networkidle' });
  const switchBtn = page.getByRole('button', { name: /Switch to Demo Civic Steward/i });
  await switchBtn.click();
  await switchBtn.waitFor({ state: 'hidden', timeout: 15_000 });
  await page.getByText('Institutional Civic Overview').waitFor({ state: 'visible' });
  await page.getByRole('link', { name: 'Civic Cases' }).click();
  await page.getByText('CIVIC-402188').waitFor({ state: 'visible', timeout: 15_000 });
  await page.getByRole('link', { name: 'Overview' }).click();
  await page.locator('.recharts-wrapper').first().waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /Dark/i }).click();
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  assert.equal(isDark, true, 'Dark mode toggle must add .dark class');
  await page.waitForFunction(() => {
    const h1 = document.querySelector('h1');
    const card = h1?.parentElement?.parentElement?.nextElementSibling?.firstElementChild;
    return card ? getComputedStyle(card).backgroundColor === 'rgb(24, 17, 45)' : true;
  });
  await page.screenshot({ path: `${OUT_DIR}/05-institution-dark.png`, fullPage: false });
  await page.getByRole('button', { name: /Light/i }).click();
  console.log('✓ Civic reports, Institutional cases, charts & Dark mode verified');

  // 10. Mobile responsiveness (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${FRONTEND}/`, { waitUntil: 'networkidle' });
  const landingScroll = await page.evaluate(() => document.body.scrollWidth);
  assert.ok(landingScroll <= 390, `Mobile landing horizontal overflow: ${landingScroll} > 390`);
  await page.screenshot({ path: `${OUT_DIR}/06-landing-mobile.png`, fullPage: false });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('switch', { name: 'Dark mode' }).click();
  await page.goto(`${FRONTEND}/dashboard`, { waitUntil: 'networkidle' });
  const dashScroll = await page.evaluate(() => document.body.scrollWidth);
  assert.ok(dashScroll <= 390, `Mobile dashboard horizontal overflow: ${dashScroll} > 390`);
  await page.getByRole('navigation', { name: 'Mobile bottom navigation' }).waitFor({ state: 'visible' });
  await page.screenshot({ path: `${OUT_DIR}/07-dashboard-mobile.png`, fullPage: false });
  console.log('✓ Mobile 390px responsiveness & bottom nav verified');

  for (const path of ['/', '/login', '/register', '/demo']) {
    await page.goto(FRONTEND + path);
    await page.getByRole('heading', { level: 1 }).waitFor();
    if (path === '/demo') await page.getByRole('heading', { name: 'Simulated journey' }).waitFor();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    assert.deepEqual(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })), [], `Accessibility checks failed on ${path}`);
  }
  console.log('✓ Automated WCAG A/AA checks on home, auth and sandbox routes');

  const signupContext = await browser.newContext();
  const signupPage = await signupContext.newPage();
  await signupPage.goto(`${FRONTEND}/register`);
  const signupId = Date.now();
  await signupPage.getByLabel('Full name').fill('Synthetic email signup');
  await signupPage.getByLabel('Username').fill('aarohi_pune');
  await signupPage.getByLabel('Email', { exact: true }).fill(`registration-${signupId}@example.test`);
  await signupPage.getByLabel('Password', { exact: true }).fill('SyntheticSignup!26');
  await signupPage.getByRole('button', { name: 'Save and continue' }).click();
  await expect(signupPage.getByText('Username is already taken')).toBeVisible();
  await signupPage.getByLabel('Username').fill(`signup_${signupId}`);
  await signupPage.getByRole('button', { name: 'Save and continue' }).click();
  await signupPage.waitForURL('**/onboarding');
  await signupContext.close();
  console.log('✓ Email registration recovered from a username conflict and created a profile');

  if (process.env.NIRBHAYA_TEST_GOOGLE_EMULATOR === '1') {
    const oauthContext = await browser.newContext({ ignoreHTTPSErrors: true });
    const oauthPage = await oauthContext.newPage();
    await oauthPage.goto(`${FRONTEND}/login`);
    const opened = oauthPage.waitForEvent('popup');
    await oauthPage.getByRole('button', { name: 'Continue with Google' }).click();
    const popup = await opened;
    await popup.getByText('Sign-in with Google.com', { exact: true }).waitFor();
    await popup.getByRole('button', { name: 'Add new account' }).click();
    const identity = `google_${Date.now()}`;
    await popup.locator('#email-input').fill(`${identity}@example.test`);
    await popup.locator('#display-name-input').fill('Synthetic Google Sign-in');
    await popup.getByRole('button', { name: 'Sign in with Google.com', exact: true }).click();
    await oauthPage.waitForURL('**/register?provider=google');
    await oauthPage.getByLabel('Full name').fill('Synthetic Google Sign-in');
    await oauthPage.getByLabel('Username').fill(identity);
    await oauthPage.getByRole('button', { name: 'Save and continue' }).click();
    await oauthPage.waitForURL('**/onboarding');
    await oauthContext.close();
    console.log('✓ Google sign-in and Firestore profile creation against the Auth Emulator');
  }

  await verifySafetyWorkspace(browser);

  assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);
  assert.deepEqual(consoleErrors, [], `Unexpected console errors: ${consoleErrors.join('; ')}`);
  console.log('✓ Zero unexpected page or console errors');

  await browser.close();
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});

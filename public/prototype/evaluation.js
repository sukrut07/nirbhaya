'use strict';

const byId = id => document.getElementById(id);
const statusLabels = {
  implemented: 'Implemented', verified: 'Verified', partial: 'Partial', sandbox: 'Sandbox',
  planned: 'Planned', approval_required: 'Approval required', blocked_configuration: 'Missing configuration',
};
let registry = [];

function element(tag, text, className) {
  const value = document.createElement(tag);
  if (text) value.textContent = text;
  if (className) value.className = className;
  return value;
}

function renderFeatures() {
  const filter = byId('filter').value;
  const matches = registry.filter(feature => feature.status === filter || filter === 'all');
  byId('feature-count').textContent = matches.length + ' of ' + registry.length + ' registered capabilities shown.';
  byId('feature-list').replaceChildren(...matches.map(feature => {
    const row = element('details');
    const title = element('summary', feature.name);
    title.append(element('span', statusLabels[feature.status], 'tag'));
    row.append(title, element('p', feature.description));
    if (feature.source.length) row.append(element('p', 'Source: ' + feature.source.join(', '), 'muted'));
    if (feature.tests.length) row.append(element('p', 'Tests: ' + feature.tests.join(', '), 'muted'));
    if (feature.endpoint) row.append(element('p', 'API: ' + feature.endpoint, 'muted'));
    row.append(element('p', feature.limitations));
    return row;
  }));
  if (!matches.length) byId('feature-list').append(element('p', 'No features match this status.', 'empty'));
}

function metric(label, value, description) {
  const card = element('article', '', 'route-card');
  card.append(element('h3', label, 'tag'), element('p', value, 'metric'), element('p', description, 'muted'));
  return card;
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Evidence is unavailable.');
  return response.json();
}

byId('filter').addEventListener('change', renderFeatures);
getJson('/evidence/features.json').then(result => {
  registry = result.features;
  renderFeatures();
}).catch(() => { byId('feature-count').textContent = 'Feature evidence is unavailable.'; });

getJson('/evidence/evaluation.json').then(result => {
  const { jest, browser, gemini, firebasePolicies, performance } = result.results;
  byId('release').textContent = result.generatedAt
    ? 'Evidence generated ' + result.generatedAt.substring(0, 10) + ' UTC · source base ' + (result.baseCommit?.slice(0, 7) ?? 'unavailable')
    : 'Verification evidence has not been generated.';
  byId('metrics').replaceChildren(
    metric('Unit and API tests', jest.passed === undefined ? 'Not run' : jest.passed + ' passed', jest.passed === undefined ? 'See the machine-readable run status.' : jest.failed + ' failed · ' + jest.skipped + ' skipped'),
    metric('Browser checks', browser.passed === undefined ? 'Not run' : browser.passed + ' passed', browser.passed === undefined ? 'See the machine-readable run status.' : browser.failed + ' failed · includes accessibility checks'),
    metric('Gemini SafetyBench', gemini.sampleCount ? gemini.sampleCount + ' samples' : 'No live result', gemini.reason || 'Measured provider results and dataset version are in the evaluation report.'),
  );
  const details = [];
  if (firebasePolicies?.passed !== undefined) details.push(firebasePolicies.passed + ' Firebase Emulator checks passed');
  if (performance?.pages?.prototype?.lcpMs) details.push('Prototype mobile lab LCP ' + (performance.pages.prototype.lcpMs / 1000).toFixed(2) + ' s');
  byId('test-details').textContent = details.join(' · ');
}).catch(() => { byId('release').textContent = 'No verification report is available.'; });

getJson('/evidence/project.json').then(result => {
  if (result.repositoryUrl) {
    const link = element('a', 'Public source repository');
    link.href = result.repositoryUrl;
    byId('source-link').append(link);
  }
}).catch(() => {});

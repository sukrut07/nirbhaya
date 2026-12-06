import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import SwaggerParser from '@apidevtools/swagger-parser';

const parse = location => JSON.parse(readFileSync(location, 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: true, allowUnionTypes: true });
const schema = parse('evaluation/schemas/project-evidence.schema.json');
ajv.addSchema(schema, 'project-evidence');
for (const [type, file] of [['features','FEATURES.json'], ['project','PROJECT_MANIFEST.json'], ['evaluation','EVALUATION.json']]) {
  const validate = ajv.getSchema('project-evidence#/$defs/' + type);
  if (!validate(parse(file))) throw new Error(file + ': ' + ajv.errorsText(validate.errors));
}
const validateCase = ajv.compile(parse('evaluation/schemas/safetybench.schema.json'));
const cases = readFileSync('evaluation/datasets/nirbhaya-safetybench.jsonl', 'utf8').trim().split('\n').map(line => JSON.parse(line));
const ids = new Set();
for (const item of cases) {
  if (!validateCase(item)) throw new Error(item.id + ': ' + ajv.errorsText(validateCase.errors));
  if (ids.has(item.id) || (item.image && !existsSync(item.image))) throw new Error(item.id + ': duplicate or missing image');
  ids.add(item.id);
}

const registry = parse('FEATURES.json').features;
const repositoryBlob = parse('PROJECT_MANIFEST.json').repositoryUrl + '/blob/main/';
const featureIds = new Set();
for (const feature of registry) {
  if (featureIds.has(feature.id)) throw new Error('Duplicate feature: ' + feature.id);
  featureIds.add(feature.id);
  for (const file of [...feature.source, ...feature.tests, ...feature.evidence]) {
    if (!existsSync(file)) throw new Error(feature.id + ': missing ' + file);
  }
  if (feature.status === 'verified' && (!feature.tests.length || !feature.source.length || !feature.evidence.length)) {
    throw new Error(feature.id + ': missing evidence for verified status');
  }
}

const generatedRegister = [
  '# Nirbhaya feature register', '',
  'Generated from [FEATURES.json](../FEATURES.json). The original 137-feature specification was unavailable in the checkout.', '',
  '| ID | Capability | Status | Implementation and limits |', '| --- | --- | --- | --- |',
  ...registry.map(row => '| ' + row.id + ' | ' + row.name + ' | ' + row.status.replaceAll('_',' ') + ' | ' + row.limitations + ' |'),
  '', 'See the canonical registry for API routes, source paths and test evidence.', '',
].join('\n');

const statusCounts = {};
const moduleCounts = {};
for (const row of registry) {
  statusCounts[row.status] = (statusCounts[row.status] ?? 0) + 1;
  moduleCounts[row.module] = (moduleCounts[row.module] ?? 0) + 1;
}
const generatedMatrix = [
  '# Nirbhaya — Canonical Features Matrix', '',
  'Generated automatically from [FEATURES.json](FEATURES.json) via `npm run generate:docs`. Every status below reflects inspected code and recorded test or provider bounds (`EVALUATION.json`); placeholders and visual buttons without server/test support are never classified as `verified`.', '',
  '*Historical Baseline Note:* `FEATURES.json` records `originalFeatureSpecificationAvailable: false` because a separate standalone 137-feature specification file was not committed in this checkout. All 24 canonical inspectable capabilities across both the isolated sandbox and prior-work full-stack ecosystem are tracked below.', '',
  '## 1. Registry Summary Totals', '',
  `- **Total Canonical Capabilities:** \`${registry.length}\``,
  `- **By Status:** ${Object.entries(statusCounts).map(([k, v]) => `\`${k}\`: ${v}`).join(' · ')}`,
  `- **By Module:** ${Object.entries(moduleCounts).map(([k, v]) => `${k}: ${v}`).join(' · ')}`, '',
  '## 2. Status Taxonomy', '',
  '| Status Value | Definition |', '| --- | --- |',
  '| `verified` | Implemented with passing automated tests and traceable source/evidence references. |',
  '| `implemented` | Core mechanism exists in repository code; live external execution or extended proof pending. |',
  '| `partial` | Core routes/components implemented and locally exercised; production completeness/abuse checks pending. |',
  '| `sandbox` | Intentionally deterministic in-workspace simulation with synthetic roles/contacts (zero live alerts). |',
  '| `blocked_configuration` | Implemented adapter/container awaiting runtime API keys (`GEMINI_API_KEY`) or cloud provisioning. |',
  '| `approval_required` | Regulatory, law-enforcement (`112`), UIDAI (`Aadhaar`), or formal municipal partner onboarding required. |',
  '| `planned` | Stubbed or scheduled only; live third-party provider integration not yet connected. |', '',
  '## 3. Complete Feature Traceability Matrix', '',
  '| ID | Name | Module | Priority | Status | Frontend Routes / Components | Source Paths | API Endpoint | Data Store & Security | Tests & Evidence | Limitations |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ...registry.map(row => '| ' + [
    row.id,
    row.name,
    row.module,
    row.priority,
    '`' + row.status + '`',
    row.frontend ?? 'None',
    row.source.length ? row.source.map(s => '`' + s + '`').join(', ') : 'None yet',
    row.endpoint ? '`' + row.endpoint + '`' : '—',
    `${row.dataStore} (${row.security})`,
    (row.tests.length ? row.tests.map(t => '`' + t + '`').join(', ') : 'Pending') + (row.evidence.length ? ' · ' + row.evidence.join(', ') : ''),
    row.limitations,
  ].join(' | ') + ' |'),
  '',
  '## 4. Machine-Readable Cross-References', '',
  '- Canonical JSON registry: [FEATURES.json](FEATURES.json)',
  '- Verification run provenance: [EVALUATION.json](EVALUATION.json)',
  '- Competition alignment: [JUDGING_ALIGNMENT.md](JUDGING_ALIGNMENT.md)',
  '- Engineering boundaries: [LIMITATIONS.md](LIMITATIONS.md)', '',
].join('\n');

if (process.argv.includes('--write')) {
  writeFileSync('docs/FEATURE_REGISTER.md', generatedRegister);
  writeFileSync('FEATURES_MATRIX.md', generatedMatrix);
} else {
  if (readFileSync('docs/FEATURE_REGISTER.md','utf8') !== generatedRegister) throw new Error('Run npm run generate:docs (docs/FEATURE_REGISTER.md out of sync).');
  if (readFileSync('FEATURES_MATRIX.md','utf8') !== generatedMatrix) throw new Error('Run npm run generate:docs (FEATURES_MATRIX.md out of sync).');
}

const rootDocs = [
  'README.md','AGENTS.md','GEMINI.md','SECURITY.md','CONTRIBUTING.md','THIRD_PARTY_NOTICES.md',
  'API_AND_ROUTES.md','API_DOCUMENTATION.md','ARCHITECTURE.md','FEATURES_MATRIX.md','LICENSE','ROBOT.md','SECURITY_PRIVACY.md',
  'TESTING_AND_QA.md','FINAL_QA_REPORT.md','REQUIREMENTS_AUDIT.md','implementation.md','plan.md','llms.txt','llms-full.txt',
  'JUDGING_ALIGNMENT.md','INNOVATION.md','IMPACT.md','BUSINESS_MODEL.md','DEMO.md','DEMO_GUIDE.md','LIMITATIONS.md',
  'MODEL_CARD.md','DATA_CARD.md','CHANGELOG.md',
];
const rootExtraFiles = ['CITATION.cff', 'robots.txt', 'sitemap.xml', 'openapi.json', 'ai.txt', 'humans.txt', '.well-known/security.txt'];
for (const file of rootExtraFiles) {
  if (!existsSync(file)) throw new Error('Missing required root file: ' + file);
}
const securityTxt = readFileSync('.well-known/security.txt', 'utf8');
if (!securityTxt.includes('Contact:') || !securityTxt.includes('Expires:')) {
  throw new Error('.well-known/security.txt must include RFC 9116 Contact and Expires fields.');
}
const sitemapText = readFileSync('sitemap.xml', 'utf8');
for (const restricted of ['/api/', '/dashboard', '/institution/', '/private-note', '/evidence']) {
  if (sitemapText.includes(restricted)) throw new Error('sitemap.xml must not expose protected path: ' + restricted);
}

for (const file of [
  ...rootDocs,
  ...['ARCHITECTURE','AI_EVALUATION','DATA_CARD','DEMO','DEPLOYMENT','FEATURE_REGISTER','GEMINI_INTEGRATION',
    'JUDGING_ALIGNMENT','LIMITATIONS','MODEL_CARD','PITCH_OUTLINE','TESTING'].map(name => 'docs/' + name + '.md'),
]) {
  const text = readFileSync(file,'utf8');
  if (/AIza[\w-]{35}|-----BEGIN PRIVATE KEY-----/.test(text)) throw new Error('Possible embedded credential in ' + file);
  for (const match of text.matchAll(/\]\(([^\s)#]+)(?:#[^)]*)?\)/g)) {
    const link = match[1];
    const target = link.startsWith(repositoryBlob) ? path.resolve(link.slice(repositoryBlob.length))
      : /^https?:/.test(link) ? null : path.resolve(path.dirname(file), link);
    if (target && !existsSync(target)) throw new Error(file + ': broken link ' + link);
  }
}
for (const file of ['openapi.json','docs/openapi.json','docs/prototype.openapi.json']) await SwaggerParser.validate(file);
execFileSync(process.execPath, ['scripts/generate-api.mjs','--check'], { stdio:'inherit' });
const result = parse('EVALUATION.json');
if (result.baseCommit) {
  execFileSync('git',['cat-file','-e', result.baseCommit + '^{commit}']);
  if (result.generatedAt && !Number.isFinite(Date.parse(result.generatedAt))) throw new Error('Invalid evidence timestamp.');
}
console.log('Validated ' + registry.length + ' features, ' + cases.length + ' SafetyBench cases, root manifest/discovery files, and three OpenAPI documents.');

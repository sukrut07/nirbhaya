import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { splitGraphemes } from '../frontend/web/src/components/motion/textSegments';

const ROOT = path.resolve(__dirname, '..');
const WEB_SRC = path.join(ROOT, 'frontend/web/src');

function collectTsFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectTsFiles(fullPath);
    return /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

describe('Cross-cutting engineering parameter invariants', () => {
  test('Code Quality & Devanagari i18n: splitGraphemes preserves combining vowel clusters', () => {
    expect(splitGraphemes('प्रत्येक संकेत')).toEqual(['प्र', 'त्ये', 'क', ' ', 'सं', 'के', 'त']);
    expect(splitGraphemes('शब्द')).toEqual(['श', 'ब्द']);
    expect(splitGraphemes('When words')).toEqual(['W', 'h', 'e', 'n', ' ', 'w', 'o', 'r', 'd', 's']);
  });

  test('Accessibility: primary surface buttons/links use --on-primary instead of hardcoded white text', () => {
    const tsxFiles = collectTsFiles(WEB_SRC);
    for (const file of tsxFiles) {
      const source = readFileSync(file, 'utf8');
      const lines = source.split('\n');
      for (const line of lines) {
        if (line.includes('bg-[var(--primary)]') && line.includes('text-white')) {
          throw new Error(`Hardcoded text-white on bg-[var(--primary)] breaks dark-mode contrast in ${file}: ${line.trim()}`);
        }
      }
    }
  });

  test('Efficiency: HTML preloads hero LCP media/fonts and defers Leaflet stylesheet out of global CSS', () => {
    const html = readFileSync(path.join(ROOT, 'frontend/web/index.html'), 'utf8');
    const globalCss = readFileSync(path.join(ROOT, 'frontend/web/src/styles/index.css'), 'utf8');
    const mapSource = readFileSync(path.join(WEB_SRC, 'components/maps/PuneSafetyMap.tsx'), 'utf8');

    expect(html).toContain('rel="preload" href="/pune-overlook.webp" as="image"');
    expect(html).toContain('rel="preload" href="/poppins-latin-400.woff2" as="font"');
    expect(globalCss).not.toContain('leaflet/dist/leaflet.css');
    expect(mapSource).toContain("import 'leaflet/dist/leaflet.css'");
  });

  test('Security: web source avoids eval/Function/dangerouslySetInnerHTML and bundles strip EXIF media in Gemini adapter', () => {
    const tsxFiles = collectTsFiles(WEB_SRC);
    for (const file of tsxFiles) {
      const source = readFileSync(file, 'utf8');
      expect(source).not.toMatch(/dangerouslySetInnerHTML|\beval\s*\(|new Function\s*\(/);
    }

    const geminiAdapter = readFileSync(path.join(ROOT, 'src/prototype/gemini.ts'), 'utf8');
    expect(geminiAdapter).toContain('normalizeImage');
    expect(geminiAdapter).toContain('.rotate()');
  });

  test('Problem Statement Alignment: EN/MR/HI safety disclaimers reject guarantee probabilities and discovery files exist', () => {
    const i18nSource = readFileSync(path.join(WEB_SRC, 'lib/i18n.ts'), 'utf8');
    expect(i18nSource).toContain('never guaranteed safety probabilities');
    expect(i18nSource).toContain('सुरक्षिततेची हमी देत नाहीत');
    expect(i18nSource).toContain('सुरक्षा की गारंटी नहीं देते');

    for (const docFile of ['ROBOT.md', 'llms.txt', 'ai.txt', 'humans.txt', 'JUDGING_ALIGNMENT.md', 'SECURITY_PRIVACY.md']) {
      expect(existsSync(path.join(ROOT, docFile))).toBe(true);
    }
  });
});

import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const directory = 'frontend/dashboard';
const files = readdirSync(directory, { recursive: true })
  .filter(file => /\.m?js$/.test(file))
  .map(file => path.join(directory, file));

for (const file of [...files, 'public/prototype/evaluation.js', 'public/sw.js']) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}

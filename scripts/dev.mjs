import 'dotenv/config';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';

const JAVA_BIN = '/opt/homebrew/opt/openjdk/bin';
const PATH_WITH_JAVA = existsSync(JAVA_BIN) ? `${JAVA_BIN}:${process.env.PATH ?? ''}` : process.env.PATH ?? '';
const children = [];

function checkSingleHost(port, host) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(400);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function checkPort(port) {
  const results = await Promise.all([
    checkSingleHost(port, '127.0.0.1'),
    checkSingleHost(port, '::1'),
  ]);
  return results.some(Boolean);
}

async function waitForPort(port, label, timeoutMs = 25_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await checkPort(port)) return true;
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${label} on port ${port}`);
}

function cleanup() {
  for (const child of children) {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
}

process.on('SIGINT', () => {
  cleanup();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanup();
  process.exit(0);
});

async function main() {
  const [backendBusy, frontendBusy] = await Promise.all([checkPort(8082), checkPort(5173)]);
  if (backendBusy) {
    console.error('Port 8082 is already in use. Inspect with: lsof -nP -iTCP:8082 -sTCP:LISTEN');
    process.exit(1);
  }
  if (frontendBusy) {
    console.error('Port 5173 is already in use. Inspect with: lsof -nP -iTCP:5173 -sTCP:LISTEN');
    process.exit(1);
  }

  if (!existsSync('dist/index.js')) {
    console.log('Building backend TypeScript sources…');
    execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
  }

  let emulatorsStartedByUs = false;
  const authAlreadyUp = await checkPort(9099);
  const firestoreAlreadyUp = await checkPort(8080);

  if (!authAlreadyUp || !firestoreAlreadyUp) {
    console.log('Starting Firebase Auth & Firestore Emulators…');
    const emu = spawn(
      process.execPath,
      ['node_modules/firebase-tools/lib/bin/firebase.js', 'emulators:start', '--only', 'auth,firestore,storage', '--project', 'demo-nirbhaya'],
      {
        stdio: 'pipe',
        env: { ...process.env, PATH: PATH_WITH_JAVA },
      }
    );
    children.push(emu);
    emulatorsStartedByUs = true;
    emu.stderr.on('data', (d) => {
      const txt = d.toString();
      if (txt.toLowerCase().includes('error')) process.stderr.write(txt);
    });
    await waitForPort(9099, 'Firebase Auth Emulator');
    await waitForPort(8080, 'Firestore Emulator');
  }

  console.log('Seeding local Firebase Emulators…');
  execFileSync(process.execPath, ['scripts/seed-emulators.mjs'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      USE_FIREBASE_EMULATORS: 'true',
      FIREBASE_PROJECT_ID: 'demo-nirbhaya',
      FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    },
  });

  console.log('Starting Nirbhaya Express Backend on 127.0.0.1:8082…');
  const backend = spawn(process.execPath, ['dist/index.js'], {
    stdio: 'pipe',
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: '8082',
      USE_FIREBASE_EMULATORS: 'true',
      FIREBASE_PROJECT_ID: 'demo-nirbhaya',
      FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
      FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
      FIREBASE_STORAGE_EMULATOR_HOST: '127.0.0.1:9199',
    },
  });
  children.push(backend);
  await waitForPort(8082, 'Nirbhaya Express Backend');

  console.log('Starting Nirbhaya React + Vite Frontend on http://localhost:5173…');
  const vite = spawn('npm', ['--prefix', 'frontend/web', 'run', 'dev'], {
    stdio: 'pipe',
    env: {
      ...process.env,
      VITE_FIREBASE_USE_EMULATORS: 'true',
      VITE_FIREBASE_PROJECT_ID: 'demo-nirbhaya',
    },
  });
  children.push(vite);
  await waitForPort(5173, 'Vite Frontend Dev Server');

  // Verify live HTTP connectivity through the Vite proxy -> Express -> Firestore Emulator
  let apiConnectivity = 'failed';
  let dbConnectivity = 'failed';
  try {
    const res = await fetch('http://localhost:5173/api/system/status');
    if (res.ok) {
      const json = await res.json();
      apiConnectivity = json.api === 'verified' ? 'verified' : 'failed';
      dbConnectivity = json.database === 'verified' ? 'verified' : 'failed';
    }
  } catch {
    apiConnectivity = 'failed';
    dbConnectivity = 'failed';
  }

  console.log('\n================================================');
  console.log('NIRBHAYA DEVELOPMENT ENVIRONMENT');
  console.log('Frontend: http://localhost:5173/');
  console.log('Backend:  http://127.0.0.1:8082/');
  console.log(`API connectivity: ${apiConnectivity}`);
  console.log(`Database connectivity: ${dbConnectivity}`);
  if (emulatorsStartedByUs) {
    console.log('Emulators: Auth (9099), Firestore (8080), Storage (9199)');
  }
  console.log('================================================\n');
}

main().catch((err) => {
  console.error(err);
  cleanup();
  process.exit(1);
});

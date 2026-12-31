import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');
const SERVICE_ACCOUNT_PATH = resolve(PROJECT_ROOT, 'serviceAccountKey.json');

let serviceAccount;
try {
  serviceAccount = JSON.parse(readFileSync(SERVICE_ACCOUNT_PATH, 'utf8'));
} catch {
  throw new Error(
    `Missing or unreadable serviceAccountKey.json at ${SERVICE_ACCOUNT_PATH}.\n` +
      'Download it from Firebase Console → Project Settings → Service accounts.'
  );
}

initializeApp({
  credential: cert(serviceAccount),
});

// Suppress harmless upstream deprecation warning emitted by @google-cloud/firestore
const originalWarn = console.warn;
console.warn = (...args) => {
  const msg = String(args[0] ?? '');
  if (msg.includes('The `credentials` option is deprecated.')) return;
  originalWarn(...args);
};

export const db = getFirestore();
export { FieldValue, PROJECT_ROOT };


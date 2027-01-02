#!/usr/bin/env node
import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { db, FieldValue, PROJECT_ROOT } from '../lib/firebase.js';
import { encodeShortCode, INITIAL_ID } from '../lib/base62.js';
import { validateUrl, validateShortId } from '../lib/validate.js';

// Load .env from the repo root so the CLI works from any directory when symlinked
dotenv.config({ path: resolve(PROJECT_ROOT, '.env'), quiet: true });

if (!process.env.BASE_URL) {
  console.error('Error: BASE_URL is not set.');
  process.exit(1);
}

const BASE_URL = process.env.BASE_URL.replace(/\/+$/, '');

function printUsage() {
  console.log(`Usage:
  zlink add <url>          Create a short link
  zlink stats <shortId>    Show stats for the link
  zlink ls                 List the latest 20 links
  zlink rm <shortId>       Delete a short link`);
}

async function cmdAdd(rawUrl) {
  const longUrl = validateUrl(rawUrl, BASE_URL);
  const counterRef = db.collection('meta').doc('counter');

  const shortId = await db.runTransaction(async (tx) => {
    const snap = await tx.get(counterRef);
    const currentId = snap.exists ? snap.data().next_id : INITIAL_ID;
    const code = encodeShortCode(currentId);

    tx.set(counterRef, { next_id: currentId + 1 }, { merge: true });
    tx.set(db.collection('urls').doc(code), {
      long_url: longUrl,
      clicks: 0,
      created_at: FieldValue.serverTimestamp(),
    });

    return code;
  });

  console.log(`${BASE_URL}/${shortId}`);
}

async function cmdStats(rawId) {
  const shortId = validateShortId(rawId);
  const snap = await db.collection('urls').doc(shortId).get();

  if (!snap.exists) {
    console.error(`Link not found: ${shortId}`);
    process.exitCode = 1;
    return;
  }

  const data = snap.data();
  const created = data.created_at?.toDate?.().toISOString() ?? 'unknown';

  console.log(`Short ID : ${shortId}`);
  console.log(`Short URL: ${BASE_URL}/${shortId}`);
  console.log(`Long URL : ${data.long_url}`);
  console.log(`Clicks   : ${data.clicks ?? 0}`);
  console.log(`Created  : ${created}`);
}

async function cmdLs() {
  const snap = await db
    .collection('urls')
    .orderBy('created_at', 'desc')
    .limit(20)
    .get();

  if (snap.empty) {
    console.log('No links yet. Create one with: zlink add <url>');
    return;
  }

  snap.docs.forEach((doc, i) => {
    const d = doc.data();
    const clicks = d.clicks ?? 0;
    const clickLabel = clicks === 1 ? '1 click' : `${clicks} clicks`;
    const date = d.created_at?.toDate?.().toISOString().slice(0, 10) ?? '—';
    const url = d.long_url.length > 70 ? d.long_url.slice(0, 67) + '...' : d.long_url;

    console.log(`${i + 1}. ${BASE_URL}/${doc.id}  (${clickLabel} · ${date})`);
    console.log(`   → ${url}`);
  });
}

async function cmdRm(rawId) {
  const shortId = validateShortId(rawId);
  const ref = db.collection('urls').doc(shortId);
  const snap = await ref.get();

  if (!snap.exists) {
    console.error(`Link not found: ${shortId}`);
    process.exitCode = 1;
    return;
  }

  await ref.delete();
  console.log(`Deleted: ${shortId}`);
}

const REQUEST_TIMEOUT_MS = 8000;

function withTimeout(promise, ms = REQUEST_TIMEOUT_MS) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Request timed out. Check your connection.`));
    }, ms);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const [command, arg] = process.argv.slice(2);

try {
  switch (command) {
    case 'add':
      await withTimeout(cmdAdd(arg));
      break;
    case 'stats':
      await withTimeout(cmdStats(arg));
      break;
    case 'ls':
      await withTimeout(cmdLs());
      break;
    case 'rm':
      await withTimeout(cmdRm(arg));
      break;
    default:
      printUsage();
      if (command) process.exitCode = 1;
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  // Force exit so lingering Firestore gRPC sockets don't keep the process hanging
  process.exit(1);
}


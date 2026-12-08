// -*- coding: utf-8 -*-
/**
 * Medhavi (মেধাবী) - Safe Cleanup for Falsely-Verified Scraped Placeholder Questions
 *
 * Moves any `adminVerified: true` question whose explanation is still a scraped
 * third-party app-install placeholder (e.g. "Live MCQ অ্যাপ ইন্সটল করুন।") back
 * to `adminVerified: false` so it returns to `/admin/questions?verified=false`
 * for genuine editorial verification.
 *
 * Safety rules:
 * 1. DRY-RUN BY DEFAULT — requires `--live` explicitly to commit Firestore writes.
 * 2. ZERO DELETIONS — strictly updates `adminVerified`, `updatedBy`, `updatedAt` via updateMask.
 * 3. DOES NOT touch real explanations that merely cite "Source: Live MCQ Lecture".
 *
 * Usage:
 *   node scripts/unverify_placeholder_questions.js --from-backup backups/2026-12-01/questions_verified_clean.json
 *   node scripts/unverify_placeholder_questions.js --from-backup backups/2026-12-01/questions_verified_clean.json --live
 *   node scripts/unverify_placeholder_questions.js --live   # scans live Firestore directly
 */

const fs = require('fs');
const https = require('https');
const path = require('path');
const os = require('os');

const PROJECT_ID = 'studyhub-bd-39887';
const CONFIG_FILE = path.join(os.homedir(), '.config/configstore/firebase-tools.json');
const COMMIT_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`;
const LIST_URL_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/questions`;

const PLACEHOLDER_EXPLANATION_PATTERN =
  /অ্যাপ(?:টি)?\s*ইন্?স্?টল|live\s*mcq\s*অ্যাপ|ব্যাখ্যা\s*দেখতে[\s\S]{0,80}(?:live\s*mcq|অ্যাপ)|install[\s\S]{0,40}live\s*mcq/i;

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return null;
}

function getToken() {
  if (!fs.existsSync(CONFIG_FILE)) {
    throw new Error(`Firebase CLI token file not found at ${CONFIG_FILE}. Run 'firebase login' first.`);
  }
  const data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  const token = data?.tokens?.access_token;
  if (!token) {
    throw new Error('No access_token found in firebase-tools.json. Run `firebase login --reauth`.');
  }
  return token;
}

function httpsJson(url, options = {}, body = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk));
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`HTTP ${res.statusCode}: ${raw}`));
        }
        try {
          resolve(raw ? JSON.parse(raw) : {});
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function loadFromFirestore(token) {
  const docs = [];
  let pageToken = null;
  do {
    const qs = new URLSearchParams({
      pageSize: '300',
      'mask.fieldPaths': 'adminVerified',
    });
    qs.append('mask.fieldPaths', 'explanation');
    qs.append('mask.fieldPaths', 'source');
    qs.append('mask.fieldPaths', 'subjectId');
    qs.append('mask.fieldPaths', 'status');
    if (pageToken) qs.set('pageToken', pageToken);

    const data = await httpsJson(`${LIST_URL_BASE}?${qs.toString()}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });

    for (const d of data.documents || []) {
      const id = d.name.split('/').pop();
      const f = d.fields || {};
      docs.push({
        id,
        status: f.status?.stringValue || 'published',
        adminVerified: f.adminVerified?.booleanValue === true,
        source: f.source?.stringValue || 'unknown',
        subjectId: f.subjectId?.stringValue || 'unknown',
        explanation: f.explanation?.stringValue || '',
      });
    }
    pageToken = data.nextPageToken || null;
  } while (pageToken);

  return docs;
}

function loadFromBackup(backupPath) {
  const absPath = path.resolve(backupPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Backup file not found: ${absPath}`);
  }
  const parsed = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  const list = Array.isArray(parsed) ? parsed : parsed.questions || parsed.docs || [];
  return list.map((q) => ({
    id: q.id,
    status: q.status || 'published',
    adminVerified: q.adminVerified === true,
    source: q.source || 'unknown',
    subjectId: q.subjectId || 'unknown',
    explanation: typeof q.explanation === 'string' ? q.explanation : '',
  }));
}

async function main() {
  const isLive = process.argv.includes('--live');
  const backupPath = getArgValue('--from-backup');

  console.log(`[Audit] Mode: ${isLive ? 'LIVE COMMIT' : 'DRY-RUN (no writes)'}`);

  let token = null;
  let allDocs;
  if (backupPath) {
    console.log(`[Audit] Loading candidates from backup: ${backupPath}`);
    allDocs = loadFromBackup(backupPath);
  } else {
    console.log('[Audit] Scanning live Firestore questions collection...');
    token = getToken();
    allDocs = await loadFromFirestore(token);
  }

  const flagged = allDocs.filter(
    (q) => q.id && q.adminVerified === true && PLACEHOLDER_EXPLANATION_PATTERN.test(q.explanation || '')
  );

  const bySource = {};
  const bySubject = {};
  for (const q of flagged) {
    bySource[q.source] = (bySource[q.source] || 0) + 1;
    bySubject[q.subjectId] = (bySubject[q.subjectId] || 0) + 1;
  }

  console.log(`\n--- PLACEHOLDER AUDIT SUMMARY ---`);
  console.log(`Scanned documents: ${allDocs.length}`);
  console.log(`Flagged adminVerified=true with scraped placeholder explanation: ${flagged.length}`);
  console.log('By source:', bySource);
  console.log('By subject:', bySubject);
  console.log(`Sample IDs: ${flagged.slice(0, 10).map((q) => q.id).join(', ')}`);
  console.log(`DELETION COUNT: 0`);

  if (!isLive) {
    console.log('\nDry-run complete. Re-run with `--live` to set adminVerified=false on these documents.');
    console.log('After running --live, open /admin/questions and click "Rebuild Counters" to refresh system_counters/question_stats.');
    return;
  }

  if (flagged.length === 0) {
    console.log('\nNothing to update. Exiting cleanly.');
    return;
  }

  if (!token) token = getToken();
  const nowIso = new Date().toISOString();
  const chunkSize = 250;
  const totalChunks = Math.ceil(flagged.length / chunkSize);
  let committed = 0;

  console.log(`\nCommitting ${flagged.length} updates across ${totalChunks} chunks...`);
  for (let i = 0; i < flagged.length; i += chunkSize) {
    const chunk = flagged.slice(i, i + chunkSize);
    const writes = chunk.map((q) => ({
      update: {
        name: `projects/${PROJECT_ID}/databases/(default)/documents/questions/${q.id}`,
        fields: {
          adminVerified: { booleanValue: false },
          updatedBy: { stringValue: 'placeholder_audit_unverify' },
          updatedAt: { timestampValue: nowIso },
        },
      },
      updateMask: {
        fieldPaths: ['adminVerified', 'updatedBy', 'updatedAt'],
      },
    }));

    const chunkNum = Math.floor(i / chunkSize) + 1;
    process.stdout.write(`  Chunk ${chunkNum}/${totalChunks} (${writes.length} docs)... `);
    await httpsJson(
      COMMIT_URL,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=utf-8',
        },
      },
      JSON.stringify({ writes })
    );
    committed += writes.length;
    console.log(`OK (${committed}/${flagged.length})`);
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log(`\nDone! ${committed} placeholder questions moved to adminVerified: false.`);
  console.log('Next step: Open /admin/questions and click "Rebuild Counters" to refresh system_counters/question_stats.');
}

main().catch((err) => {
  console.error('[Audit] Fatal error:', err.message || err);
  process.exit(1);
});

// -*- coding: utf-8 -*-
/**
 * Medhavi (মেধাবী) - Complete Firestore Snapshot Backup Tool
 *
 * Exports:
 * 1. Raw Firestore REST documents for exact 1:1 restoration (`questions_raw_firestore.json`).
 * 2. Clean normalized JSON of all questions (`questions_all_clean.json`).
 * 3. Clean normalized JSON of verified questions only (`questions_verified_clean.json`).
 * 4. Supporting collections (`exams`, `subjects`, `mockTests`, `dailyChallenges`, `notifications`).
 * 5. Verification summary & counts (`manifest.json`).
 */

const fs = require('fs');
const https = require('https');
const path = require('path');
const os = require('os');

const PROJECT_ID = 'studyhub-bd-39887';
const CONFIG_FILE = path.join(os.homedir(), '.config/configstore/firebase-tools.json');

function getLocalDateFolder() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}_${hh}${mm}`;
}

function getToken() {
  const data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  if (!data?.tokens?.access_token) {
    throw new Error('Firebase CLI access_token not found. Run `firebase login` or `firebase projects:list` first.');
  }
  return data.tokens.access_token;
}

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('referenceValue' in val) return val.referenceValue;
  if ('arrayValue' in val) {
    const values = val.arrayValue?.values || [];
    return values.map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function decodeDocument(doc) {
  const id = doc.name ? doc.name.split('/').pop() : '';
  const fields = doc.fields || {};
  const obj = { id };
  for (const [k, v] of Object.entries(fields)) {
    obj[k] = decodeFirestoreValue(v);
  }
  if (doc.createTime && !obj._docCreateTime) obj._docCreateTime = doc.createTime;
  if (doc.updateTime && !obj._docUpdateTime) obj._docUpdateTime = doc.updateTime;
  return obj;
}

function fetchCollectionPage(token, collectionName, pageToken) {
  return new Promise((resolve, reject) => {
    let url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collectionName}?pageSize=300`;
    if (pageToken) {
      url += `&pageToken=${encodeURIComponent(pageToken)}`;
    }

    const req = https.get(
      url,
      { headers: { Authorization: `Bearer ${token}` } },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          if (res.statusCode !== 200) {
            return reject(new Error(`HTTP ${res.statusCode} on ${collectionName}: ${raw}`));
          }
          try {
            const parsed = JSON.parse(raw);
            resolve({
              documents: parsed.documents || [],
              nextPageToken: parsed.nextPageToken || null,
            });
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('error', reject);
  });
}

async function fetchAllDocuments(token, collectionName) {
  const allDocs = [];
  let pageToken = null;
  let pageNum = 1;

  while (true) {
    const { documents, nextPageToken } = await fetchCollectionPage(token, collectionName, pageToken);
    allDocs.push(...documents);
    console.log(`  [${collectionName}] Page ${pageNum}: +${documents.length} docs (Total: ${allDocs.length})`);
    if (!nextPageToken) break;
    pageToken = nextPageToken;
    pageNum++;
  }

  return allDocs;
}

async function main() {
  const token = getToken();
  const folderArg = process.argv[2];
  const backupFolderName = folderArg || getLocalDateFolder();
  const backupDir = path.resolve(__dirname, '..', 'backups', backupFolderName);
  fs.mkdirSync(backupDir, { recursive: true });

  console.log(`[Backup] Saving full snapshot to: ${backupDir}\n`);

  // 1. Fetch all questions
  const rawQuestions = await fetchAllDocuments(token, 'questions');
  const cleanQuestions = rawQuestions.map(decodeDocument);
  const verifiedQuestions = cleanQuestions.filter((q) => q.adminVerified === true);
  const unverifiedQuestions = cleanQuestions.filter((q) => q.adminVerified !== true);

  // Compute breakdown by status and subject
  const byStatus = {};
  const bySubjectAll = {};
  const bySubjectVerified = {};

  for (const q of cleanQuestions) {
    const st = q.status || 'unknown';
    byStatus[st] = (byStatus[st] || 0) + 1;

    const sub = q.subjectId || 'unknown';
    bySubjectAll[sub] = (bySubjectAll[sub] || 0) + 1;
    if (q.adminVerified === true) {
      bySubjectVerified[sub] = (bySubjectVerified[sub] || 0) + 1;
    }
  }

  // 2. Fetch supporting catalog collections
  const catalogsRaw = {};
  const catalogsClean = {};
  for (const colName of ['exams', 'subjects', 'mockTests', 'dailyChallenges', 'notifications']) {
    const docs = await fetchAllDocuments(token, colName);
    catalogsRaw[colName] = docs;
    catalogsClean[colName] = docs.map(decodeDocument);
  }

  // 3. Write files with UTF-8 encoding
  const rawQuestionsPath = path.join(backupDir, 'questions_raw_firestore.json');
  const allCleanPath = path.join(backupDir, 'questions_all_clean.json');
  const verifiedCleanPath = path.join(backupDir, 'questions_verified_clean.json');
  const catalogsPath = path.join(backupDir, 'catalogs_clean.json');
  const catalogsRawPath = path.join(backupDir, 'catalogs_raw_firestore.json');
  const manifestPath = path.join(backupDir, 'manifest.json');

  fs.writeFileSync(rawQuestionsPath, JSON.stringify(rawQuestions, null, 2), 'utf8');
  fs.writeFileSync(allCleanPath, JSON.stringify(cleanQuestions, null, 2), 'utf8');
  fs.writeFileSync(verifiedCleanPath, JSON.stringify(verifiedQuestions, null, 2), 'utf8');
  fs.writeFileSync(catalogsPath, JSON.stringify(catalogsClean, null, 2), 'utf8');
  fs.writeFileSync(catalogsRawPath, JSON.stringify(catalogsRaw, null, 2), 'utf8');

  const manifest = {
    createdAt: new Date().toISOString(),
    projectId: PROJECT_ID,
    backupDir,
    counts: {
      totalQuestions: cleanQuestions.length,
      verifiedQuestions: verifiedQuestions.length,
      unverifiedQuestions: unverifiedQuestions.length,
      byStatus,
      bySubjectAll,
      bySubjectVerified,
      catalogs: Object.fromEntries(
        Object.entries(catalogsClean).map(([k, v]) => [k, v.length])
      ),
    },
    files: [
      { name: 'questions_raw_firestore.json', bytes: fs.statSync(rawQuestionsPath).size },
      { name: 'questions_all_clean.json', bytes: fs.statSync(allCleanPath).size },
      { name: 'questions_verified_clean.json', bytes: fs.statSync(verifiedCleanPath).size },
      { name: 'catalogs_clean.json', bytes: fs.statSync(catalogsPath).size },
      { name: 'catalogs_raw_firestore.json', bytes: fs.statSync(catalogsRawPath).size },
    ],
  };

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  console.log('\n[Backup] Completed successfully!');
  console.log(JSON.stringify(manifest.counts, null, 2));
}

main().catch((err) => {
  console.error('[Backup Fatal Error]:', err);
  process.exit(1);
});

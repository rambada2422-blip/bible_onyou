#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '../..');
const outDir = path.join(root, 'docs/인계/BO-AG-EXTREME-01/data');
fs.mkdirSync(outDir, { recursive: true });

function walk(dir, skipDirs = new Set(['.git', 'node_modules', 'dist', 'docs', 'vendor']), acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (!skipDirs.has(e.name)) walk(p, skipDirs, acc);
    } else if (e.isFile()) {
      acc.push(p);
    }
  }
  return acc;
}

const codeFiles = walk(path.join(root, 'web')).concat(walk(path.join(root, 'web3d')));
const jsHtmlFiles = codeFiles.filter(f => /\.(js|html)$/.test(f) && !/(art|avatars|glbdata|sharondata)\.js$/.test(f));

// 1. Scan localStorage keys & usage
const storageUsage = [];
const storageKeys = new Map();
for (const f of jsHtmlFiles) {
  const rel = path.relative(root, f).replace(/\\/g, '/');
  const s = fs.readFileSync(f, 'utf8');
  const lines = s.split('\n');
  lines.forEach((line, idx) => {
    if (/localStorage|sessionStorage/.test(line)) {
      storageUsage.push({ file: rel, line: idx + 1, code: line.trim().slice(0, 140) });
    }
    const km = line.matchAll(/['"]((?:bo|onyou|goshen|expedition|quay|kiln)[._a-zA-Z0-9-]{2,})['"]/g);
    for (const m of km) {
      const k = m[1];
      if (/v\d|save|road|demo|repair|village|goshen|quay|kiln|campaign|profile|mute|audio|pref|film|pack|bright|frog|dust|pasture|crossing/i.test(k)) {
        if (!storageKeys.has(k)) storageKeys.set(k, new Set());
        storageKeys.get(k).add(rel);
      }
    }
  });
}

// 2. Scan assets (web/assets, web3d/assets, videos) for size, duplicates, and references
const assetFiles = []
  .concat(walk(path.join(root, 'web/assets')))
  .concat(walk(path.join(root, 'web3d/assets')))
  .concat(walk(path.join(root, 'videos')));

const allSourceText = codeFiles
  .filter(f => /\.(js|html|css|json)$/.test(f) && !/(art|avatars|glbdata|sharondata)\.js$/.test(f))
  .concat(walk(path.join(root, 'tools')).filter(f => /\.(js|py|json)$/.test(f)))
  .map(f => ({ file: path.relative(root, f).replace(/\\/g, '/'), text: fs.readFileSync(f, 'utf8') }));

const byHash = new Map();
const assetInfo = [];
for (const f of assetFiles) {
  const rel = path.relative(root, f).replace(/\\/g, '/');
  const buf = fs.readFileSync(f);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const base = path.basename(f);
  const stem = base.replace(/\.[^.]+$/, '');
  const refs = [];
  for (const src of allSourceText) {
    if (src.text.includes(base) || (rel.includes('web/assets/') && src.text.includes(rel.replace(/^web\//, ''))) || (base.endsWith('.svg') && src.text.includes("'" + stem + "'"))) {
      refs.push(src.file);
    }
  }
  const info = { file: rel, size: buf.length, ext: path.extname(f).toLowerCase(), sha256: hash.slice(0, 16), refCount: refs.length, sampleRefs: refs.slice(0, 5) };
  assetInfo.push(info);
  if (!byHash.has(hash)) byHash.set(hash, []);
  byHash.get(hash).push(rel);
}

const duplicates = [];
for (const [hash, list] of byHash.entries()) {
  if (list.length > 1) {
    const size = fs.statSync(path.join(root, list[0])).size;
    duplicates.push({ sha256: hash.slice(0, 16), count: list.length, sizeEach: size, wastedBytes: size * (list.length - 1), files: list });
  }
}

const unusedAssets = assetInfo.filter(a => a.refCount === 0).sort((a, b) => b.size - a.size);
const largestAssets = [...assetInfo].sort((a, b) => b.size - a.size).slice(0, 30);

// 3. Scan event listeners / timers (potential leak sites)
const timerSites = [];
for (const f of jsHtmlFiles) {
  const rel = path.relative(root, f).replace(/\\/g, '/');
  const s = fs.readFileSync(f, 'utf8');
  const setIntervals = (s.match(/\bsetInterval\s*\(/g) || []).length;
  const clearIntervals = (s.match(/\bclearInterval\s*\(/g) || []).length;
  const rafs = (s.match(/\brequestAnimationFrame\s*\(/g) || []).length;
  const cancelRafs = (s.match(/\bcancelAnimationFrame\s*\(/g) || []).length;
  const addWinListeners = (s.match(/window\.addEventListener\s*\(/g) || []).length;
  const remWinListeners = (s.match(/window\.removeEventListener\s*\(/g) || []).length;
  const addDocListeners = (s.match(/document\.addEventListener\s*\(/g) || []).length;
  const remDocListeners = (s.match(/document\.removeEventListener\s*\(/g) || []).length;
  if (setIntervals > clearIntervals || rafs > cancelRafs || addWinListeners > remWinListeners + 2 || addDocListeners > remDocListeners + 2) {
    timerSites.push({ file: rel, setIntervals, clearIntervals, rafs, cancelRafs, addWinListeners, remWinListeners, addDocListeners, remDocListeners });
  }
}

const summary = {
  scannedAt: new Date().toISOString(),
  totalCodeFiles: jsHtmlFiles.length,
  storageKeyCandidates: Object.fromEntries([...storageKeys.entries()].map(([k, v]) => [k, [...v]])),
  storageUsageCount: storageUsage.length,
  assetCount: assetInfo.length,
  totalAssetBytes: assetInfo.reduce((a, b) => a + b.size, 0),
  duplicateGroups: duplicates,
  unusedAssetCount: unusedAssets.length,
  unusedAssetBytes: unusedAssets.reduce((a, b) => a + b.size, 0),
  topUnusedAssets: unusedAssets.slice(0, 30),
  largestAssets,
  potentialLeakSites: timerSites
};

fs.writeFileSync(path.join(outDir, 'architecture-scan.json'), JSON.stringify(summary, null, 2));
console.log('=== ARCHITECTURE SCAN COMPLETE ===');
console.log('Code files:', summary.totalCodeFiles);
console.log('Storage key candidates:', Object.keys(summary.storageKeyCandidates).length);
console.log('Assets:', summary.assetCount, 'Total MB:', (summary.totalAssetBytes / 1048576).toFixed(2));
console.log('Duplicate groups:', duplicates.length, 'Wasted KB:', (duplicates.reduce((a, d) => a + d.wastedBytes, 0) / 1024).toFixed(1));
console.log('Potentially unused assets:', unusedAssets.length, 'KB:', (summary.unusedAssetBytes / 1024).toFixed(1));
console.log('Potential leak sites (timers/listeners):', timerSites.length);
console.log('\nStorage Keys:');
for (const [k, files] of Object.entries(summary.storageKeyCandidates)) {
  console.log('  ', k, '<-', files.join(', '));
}

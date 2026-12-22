// Live-fix 2026-12-22: branch שירה had no roots in the bank, so
// "להרים שירה לשני" fell to the הר rule (פסל הגואל). Extraction now maps
// שירה/שירת to branch שירה (mnemonicPipelineOrchestrator.js, guarded
// against שירה as a person's name); this script connects existing roots
// to that branch, each with a hand-written revealing explanation
// (bridge rule: extreme visual trait -> real task, image+explanation
// as one unit). Idempotent + reversible: ADDITIONS is the change.
// Run: node scripts/connect-shira-branch-2026-12-22.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

// branch -> [[root title, revealing explanation], ...]
const ADDITIONS = {
  'שירה': [
    ['מיקרופון', 'מיקרופון גדול מוגבר מעל הבמה לשירה חיה'],
    ['מדונה', 'מדונה שרה שירה קצבית על במה מוארת'],
    ['גיטרה אקוסטית', 'גיטרה אקוסטית מלווה שירה שקטה ליד המדורה'],
    ['אוזניות קשת', 'אוזניות קשת משמיעות שירה צלולה באוזניים'],
    ['פסנתר כנף', 'פסנתר כנף מלווה שירה באולם קונצרטים'],
  ],
};

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(item.id)) continue;
  if (!byTitle.has(item.title)) byTitle.set(item.title, []);
  byTitle.get(item.title).push(item);
}

let addedKw = 0, addedExpl = 0;
const touched = new Set();
for (const [branch, pairs] of Object.entries(ADDITIONS)) {
  for (const [title, sentence] of pairs) {
    const items = byTitle.get(title);
    if (!items) throw new Error(`root title not found in bank: ${title} (branch ${branch})`);
    for (const item of items) {
      item.keywords = item.keywords || [];
      if (!item.keywords.includes(branch)) { item.keywords.push(branch); addedKw++; touched.add(item.title); }
      item.contextExplanations = item.contextExplanations || {};
      if (!item.contextExplanations[branch]) { item.contextExplanations[branch] = sentence; addedExpl++; }
    }
  }
}
console.log(`keywords added: ${addedKw}, explanations added: ${addedExpl}, roots touched: ${touched.size}`);

const seedPath = new URL('../src/data/curatedUserRepositorySeed.js', import.meta.url);
const src = readFileSync(seedPath, 'utf8');
const marker = 'export const CURATED_USER_REPOSITORY_SEED = ';
const start = src.indexOf(marker);
const arrStart = src.indexOf('[', start);
let depth = 0, end = -1, inStr = false, esc = false;
for (let i = arrStart; i < src.length; i++) {
  const c = src[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '[') depth++;
  else if (c === ']') { depth--; if (depth === 0) { end = i; break; } }
}
if (end < 0) throw new Error('seed array end not found');
writeFileSync(seedPath, src.slice(0, arrStart) + JSON.stringify(CURATED_USER_REPOSITORY_SEED, null, 2) + src.slice(end + 1));
console.log('seed rewritten');

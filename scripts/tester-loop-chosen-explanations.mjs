// Tester loop 2026-12-22 12:46: explanation assertion extended to ALL
// sets (original 320 + held-out 1-6 = 1080 live-chosen stations).
// Baseline: 1066/1080 chosen anchors carried a stored revealing
// explanation; 14 live-chosen pairs showed "התמונה עדיין לא הוסברה"
// (same defect לירי hit live with כפתור/חמנייה, fixed in b36957a for
// his list only). This script adds hand-written revealing explanations
// for those 14 pairs (bridge rule: extreme visual trait -> real task).
// Keywords/ranking untouched. Idempotent + reversible: PAIRS is the change.
// tester-livepath.mjs now fails hard on a chosen anchor with no explanation.
// Run: node scripts/tester-loop-chosen-explanations.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED } from '../src/data/curatedUserRepositorySeed.js';

// [anchor title, branch, revealing explanation]
const PAIRS = [
  ['כיכר בגט', 'לחם', 'כיכר בגט ארוכה היא לחם צרפתי פריך'],
  ['מתג תאורה', 'נורות', 'מתג תאורה אחד מדליק את כל הנורות בבת אחת'],
  ['קשת בענן', 'גשר', 'קשת בענן היא גשר צבעוני בין שני עננים'],
  ['כובע שף לבן', 'פיצה', 'כובע שף לבן מרחף מעל פיצה חמה מהתנור'],
  ["מייקל ג'ורדן ג'מפמן", 'כדור', "מייקל ג'ורדן מרחף באוויר עם הכדור אל הסל"],
  ['בקבוק תינוק', 'חיתולים', 'בקבוק תינוק עומד ליד ערימת חיתולים נקיים'],
  ['קבלה מודפסת', 'חשבון', 'קבלה מודפסת ארוכה סוגרת את החשבון הישן'],
  ['זיקית', 'צבעים', 'זיקית מחליפה צבעים על כל עלה שהיא דורכת עליו'],
  ['קשת בענן', 'צבעים', 'קשת בענן מסדרת את כל הצבעים בשמים'],
  ['בובת מטריושקה מעץ', 'ציור', 'בובת מטריושקה מצוירת בציור יד צבעוני'],
  ['טטריס', 'פאזל', 'טטריס הוא פאזל של חלקים נופלים שמתחברים'],
  ['אטב נייר', 'משרד', 'אטב נייר ענק מחזיק את כל ניירות המשרד'],
  ['יו-יו', 'חוט', 'יו-יו עולה ויורד על חוט דק וארוך'],
];

const byTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (!byTitle.has(item.title)) byTitle.set(item.title, []);
  byTitle.get(item.title).push(item);
}

let added = 0;
for (const [title, branch, sentence] of PAIRS) {
  const items = byTitle.get(title);
  if (!items) throw new Error(`root title not found in bank: ${title} (branch ${branch})`);
  for (const item of items) {
    item.contextExplanations = item.contextExplanations || {};
    if (!item.contextExplanations[branch]) { item.contextExplanations[branch] = sentence; added++; }
  }
}
console.log(`explanations added: ${added}`);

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

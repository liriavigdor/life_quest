// Tester loop 2026-12-22 13:16: literal-anchor penalty (לירי's anchor
// principle — the anchor must not literally depict the item) demoted
// literal chosen anchors 57/1080 -> 7/1080 across original + held-out 1-6,
// but surfaced 7 associative fallbacks with no stored revealing explanation
// (they would show "התמונה עדיין לא הוסברה"). Hand-written revealing
// explanations for those 7 pairs. Keywords/ranking untouched.
// Idempotent + reversible: PAIRS is the change.
// Run: node scripts/tester-loop-literal-penalty-explanations.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED } from '../src/data/curatedUserRepositorySeed.js';

// [anchor title, branch, revealing explanation]
const PAIRS = [
  ['מדבר', 'חול', 'מדבר שלם הוא ארמון החול הכי גדול בעולם'],
  ['כרטיס אשראי', 'קבוצת לימוד', 'כרטיס אשראי אחד קונה מקום בקבוצת הלימוד'],
  ['מטף כיבוי אש', 'תרגיל חירום', 'מטף כיבוי אש מחכה מוכן לתרגיל החירום'],
  ['ארנב מהאגדות', 'קביים', 'ארנב מהאגדות קופץ בלי קביים בכלל'],
  ['סלסלת ירקות טריים', 'דוגמת סריגה', 'סלסלת ירקות צבעונית כמו דוגמת סריגה חדשה'],
  ['פאזל', 'סלסלת סריגה', 'חלקי פאזל בסלסלה כמו כדורי צמר שמחכים לסריגה'],
  ['פרעה', 'שרשרת זהב', 'פרעה עונד שרשרת זהב כבדה של מלכים'],
  // title-word repeat penalty surfaced one more fallback (chess1):
  ['טיימר מטבח', 'מועדון שחמט', 'טיימר מטבח סופר את זמן המשחק במועדון השחמט'],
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

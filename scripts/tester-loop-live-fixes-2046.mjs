// Tester loop 2026-12-22 (20:46 run): live-browser defects.
// Fresh list לאפות עוגה לשבת/לתלות וילון בחדר/לקנות צמח למרפסת/
//  להחליף צמיג ברכב/לשלוח פרחים לאמא: paste 5/5, 5/5 images render,
//  anchors מערוך עץ/ספה בסלון/כיסא נוח ושמשייה/ג'יפ שטח/מרי פופינס.
//  Defects: מערוך/עוגה thin; ספה/וילון claimed a white curtain not in
//  photo; כיסא נוח NO explanation (no צמח/מרפסת); מרי פופינס no פרחים
//  text locally (live אמא text was good). ג'יפ/צמיג already fixed local.
//  Story 8 words, enumeration tail, order 5-4-1-2-3 (engine residual).
// Idempotent: re-run changes 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(item.id)) continue;
  if (!byTitle.has(item.title)) byTitle.set(item.title, item);
}

// [title, keywordToAdd|null, explanationKey, explanationText]
const FIXES = [
  ["מערוך עץ", null, "עוגה",
   "המערוך מרדד את הבצק דק דק, והעוגה לשבת כבר מריחה מהתנור"],
  ["מערוך עץ", "שבת", "שבת",
   "לפני שבת המערוך עובד שעות נוספות: בצק לעוגה, בצק לחלה, הכול מוכן"],
  ["ספה בסלון", null, "וילון",
   "הספה עומדת מול החלון החשוף, והווילון החדש ייתלה מעליה ויסנן את האור"],
  ["כיסא נוח ושמשייה", "צמח", "צמח",
   "ליד כיסא הנוח על הדשא חסר רק צמח אחד בעציץ כדי להרגיש מרפסת"],
  ["כיסא נוח ושמשייה", "מרפסת", "מרפסת",
   "כיסא הנוח והשמשייה מחכים במרפסת, והצמח החדש יעשה להם צל ירוק"],
  ["מרי פופינס", "פרחים", "פרחים",
   "על הכובע של מרי פופינס פורחים פרחים — בדיוק הזר ששולחים לאמא"],
];

let changed = 0;
for (const [title, keyword, key, text] of FIXES) {
  const item = byTitle.get(title);
  if (!item) throw new Error(`root not found: ${title}`);
  item.keywords = item.keywords || [];
  item.contextExplanations = item.contextExplanations || {};
  if (keyword && !item.keywords.includes(keyword)) { item.keywords.push(keyword); changed++; }
  if (item.contextExplanations[key] !== text) { item.contextExplanations[key] = text; changed++; }
}
console.log(`live fixes 20:46: ${changed} changes`);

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

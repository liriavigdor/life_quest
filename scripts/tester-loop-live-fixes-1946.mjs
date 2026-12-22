// Tester loop 2026-12-22 (19:46 run): live-browser defects.
// Fresh list לקבוע תור למספרה/לקנות ירקות לשוק/לתקן נזילה באמבטיה/
//  לשלוח מכתב לסבא/להזמין כרטיסים לטיסה:
//  paste did not collapse (5 items), 5/5 real images render, anchors
//  מייבש שיער/אשכול עגבניות/ברז מטפטף (literal)/קלנועית/שטיח אדום.
//  Defects: מייבש had no מספרה text (thin תספורת fallback); עגבניות text
//  claimed a cluster but photo is a single tomato; קלנועית had no סבא
//  text (live showed סבתא for a לסבא task); שטיח אדום had no טיסה
//  keyword/text; ברז/אינסטלטור thin. Story 8 words one sentence but
//  enumeration, order 2-4-1-3-5 (known engine residuals).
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
 [
  "מייבש שיער",
  null,
  "מספרה",
  "במספרה מייבש השיער שואג כמו אריה קטן ומעיף את השיער לכל עבר"
 ],
 [
  "מייבש שיער",
  null,
  "תספורת",
  "אחרי התספורת מייבש השיער מנפח את השיער עד שהמראה מחזירה חיוך גדול"
 ],
 [
  "אשכול עגבניות על הגבעול",
  null,
  "ירקות",
  "העגבנייה האדומה הבודדת בולטת בין הירקות כמו כדור קטן שהתגלגל לדוכן"
 ],
 [
  "אשכול עגבניות על הגבעול",
  null,
  "עגבניות",
  "העגבנייה האדומה מבריקה על הגבעול הירוק כמו פנס קטן בגינה"
 ],
 [
  "ברז מטפטף",
  null,
  "אינסטלטור",
  "הברז מטפטף כל הלילה וקורא לאינסטלטור, שמגיע עם מפתח ענק וארגז כלים"
 ],
 [
  "קלנועית",
  null,
  "סבא",
  "סבא מגיע בקלנועית לאט לאט, והמכתב מהנכד מחכה לו בתיבת הדואר"
 ],
 [
  "שטיח אדום",
  "טיסה",
  "טיסה",
  "השטיח האדום נפרש עד פתח המטוס, והטיסה מתחילה כמו פרמיירה של כוכבים"
 ]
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
console.log(`live fixes 19:46: ${changed} changes`);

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

// Tester loop 2026-12-22 (22:46 run): live-browser defects, fresh list
// לקנות מתנה ליום ההולדת של אמא/להחליף שמן במנוע של האוטו/ללמוד עשר
// מילים חדשות בספרדית/להזמין כרטיסים לסרט ביום חמישי/לסדר את המגירה
// בחדר העבודה. 5/5 images render, anchors בלון הליום/אפוד זוהר/ארנב
// מהאגדות/פופקורן/תיק מנהלים, all associative. Defects: explanations
// revealed half the task (בלון בלי אמא, אפוד בלי שמן/מנוע, ארנב "עשרים
// דקות" במקום עשר מילים, פופקורן בלי חמישי/הזמנה, תיק בלי מגירה/סידור);
// בלון מתנה/יום-הולדת texts assumed אחותך (fitted-list residue).
// Also applied deferred 22:16 fixes earlier this run (ENGINE .13).
// Idempotent: re-run changes 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byTitle = new Map();
for (const r of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(r.id)) continue;
  if (!byTitle.has(r.title)) byTitle.set(r.title, r);
}

// [title, keywordToAdd|null, explanationKey, explanationText]
const FIXES = [
  ["בלון הליום", null, "מתנה",
   "הבלון מרחף מעל קופסת המתנה ומושך אותה לשמיים בחוט ארוך — ככה לא שוכחים לקנות אותה ליום ההולדת"],
  ["בלון הליום", null, "יום הולדת",
   "בלוני ההליום עולים לשמיים ביום ההולדת, וקופסת המתנה תלויה מתחתיהם בחוט ארוך"],
  ["בלון הליום", "אמא", "אמא",
   "הבלון תלוי בחוט מעל קופסת המתנה של אמא ומרחף מעליה עד יום ההולדת שלה"],
  ["בלון הליום", null, "אחות",
   "הבלון תלוי בחוט מעל קופסת המתנה של אחותך ומרחף מעליה עד יום ההולדת"],
  ["אפוד זוהר", "שמן", "שמן",
   "האפוד הזוהר לובש את המכונאי שמחליף שמן מתחת למנוע, וכל כתם שחור בוהק על הצהוב"],
  ["אפוד זוהר", "מנוע", "מנוע",
   "האפוד הזוהר נשען על מכסה המנוע הפתוח בזמן החלפת השמן באוטו"],
  ["ארנב מהאגדות", null, "ספרדית",
   "הארנב מהאגדות ממהר עם שעון הכיס ולומד עשר מילים חדשות בספרדית לפני שהמחוג זז"],
  ["פופקורן", null, "כרטיסי קולנוע",
   "הפופקורן החם מחכה ליד כרטיסי הקולנוע שהזמנת לסרט של יום חמישי"],
  ["פופקורן", "כרטיסים", "כרטיסים",
   "קערת הפופקורן יושבת על הכרטיסים שהזמנת לסרט ביום חמישי ולא נותנת להם לעוף"],
  ["תיק מנהלים", "מגירה", "מגירה",
   "תיק המנהלים פולט ניירות לתוך המגירה בחדר העבודה עד שהיא נסגרת מסודרת"],
  ["תיק מנהלים", "סידור", "סידור",
   "הסידור מתחיל בתיק המנהלים: כל נייר מהמגירה נכנס לתא שלו ולא חוזר לבלגן"],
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
console.log(`live fixes 22:46: ${changed} changes`);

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
const out = src.slice(0, arrStart) + JSON.stringify(CURATED_USER_REPOSITORY_SEED, null, 2) + src.slice(end + 1);
writeFileSync(seedPath, out);

// Tester loop 2026-12-22 (20:16 run): live-browser defects.
// Fresh list לקנות מטריה חדשה/להזמין פיצה לארוחת ערב/לתקן את האופניים/
//  לשלוח חבילה בדואר/לקבוע תור לספר:
//  paste did not collapse (5 items), 5/5 real images render, anchors
//  מרי פופינס/מצנם פרוסות לחם/קורקינט/ארגז קרטון/לוח שנה.
//  Defects: explanations generic, none reveal the task — מצנם never
//  mentions פיצה/ערב; קורקינט never mentions אופניים/תיקון; ארגז never
//  mentions דואר; לוח שנה never mentions ספר/תור; מרי פופינס generic.
//  Story 8 words one sentence but enumeration, order 1-3-2-4-5.
// NOT YET APPLIED (20:16 run): another agent had uncommitted engine
//  work incl. ENGINE_SOURCE_HASH over the seed; applying then would
//  break its hash. Apply + bump hash + regressions in a later run.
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
  ["מרי פופינס", null, "מטריה",
   "מרי פופינס פותחת את המטריה ועפה מעל גגות לונדון — מטריה חדשה כזאת לא שוכחים לקנות"],
  ["מצנם פרוסות לחם", null, "פיצה",
   "המצנם מחמם את המטבח ומזכיר שהערב לא עובדים קשה: מזמינים פיצה לארוחת ערב"],
  ["מצנם פרוסות לחם", null, "ארוחת ערב",
   "המצנם עומד מוכן במטבח, אבל ארוחת הערב היום מגיעה חמה בקופסה מבחוץ"],
  ["קורקינט", null, "אופניים",
   "הקורקינט עומד ליד האופניים המקולקלים ומחייך: שני גלגלים קטנים מחכים לתיקון"],
  ["קורקינט", null, "תיקון",
   "הקורקינט שלם ונוסע, והאופניים שלידו מחכים לתיקון כדי לחזור לכביש"],
  ["ארגז קרטון", null, "דואר",
   "ארגז הקרטון נסגר בנייר דבק ויוצא לדרך בדואר, עם הכתובת כתובה בגדול על הצד"],
  ["ארגז קרטון", null, "חבילה",
   "החבילה נארזת בתוך ארגז הקרטון, נחתמת ומחכה לשליח שייקח אותה רחוק"],
  ["לוח שנה", null, "ספר",
   "בלוח השנה מסמנים בעיגול אדום את התור לספר, כדי שהשיער לא יגדל פרא"],
  ["לוח שנה", null, "תספורת",
   "התספורת מסומנת בלוח השנה שבוע מראש, והמספריים כבר מחכות בסבלנות"],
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
console.log(`live fixes 20:16: ${changed} changes`);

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

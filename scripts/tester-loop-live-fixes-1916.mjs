// Tester loop 2026-12-22 (19:16 run): live-browser defects.
// Fresh list להזמין תור לרופא שיניים/לשטוף את האוטו/לקנות כרטיסי רכבת
//  לחיפה/לתלות תמונה בסלון/להחליף סוללות בשלט:
//  paste did not collapse (5/5 counter), 5/5 real images render, anchors
//  חוט דנטלי/מכונית חיפושית/מגדלי עזריאלי/פלטת צבעים ומכחול/מצבר רכב,
//  all associative, none literal.
//  Defects: מכונית חיפושית showed NO explanation live (keyword אוטו exists
//  but no stored text for אוטו/שטיפה); חוט דנטלי/שיניים, מגדלי עזריאלי/רכבת
//  and פלטת/תמונה thin. Story 8 words one sentence but enumeration, order
//  2-1-4-5-3, awkward forms החוט/הפלטת/במגדלי (known engine residuals).
//  Add/thicken revealing texts.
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
    "מכונית חיפושית",
    "שטיפה",
    "שטיפה",
    "החיפושית הצהובה נכנסת לשטיפה ויוצאת מבריקה כמו חיפושית אמיתית אחרי גשם"
  ],
  [
    "מכונית חיפושית",
    null,
    "אוטו",
    "האוטו העגול כמו חיפושית מחייך מהחניה ומחכה לנסיעה הבאה"
  ],
  [
    "חוט דנטלי",
    null,
    "שיניים",
    "החוט הדנטלי מחליק בין השיניים הצפופות ושולף את מה שהמברשת פספסה"
  ],
  [
    "חוט דנטלי",
    "רופא שיניים",
    "רופא שיניים",
    "רופא השיניים שואל על החוט הדנטלי לפני שהוא בכלל פותח את הפה"
  ],
  [
    "מגדלי עזריאלי",
    null,
    "רכבת",
    "מתחת למגדלי עזריאלי הרכבת של השלום בולעת נוסעים ויורקת אותם בחיפה"
  ],
  [
    "פלטת צבעים ומכחול",
    null,
    "תמונה",
    "מהפלטה והמכחול נולדת התמונה שתיתלה בסלון ותגנוב את כל המבטים"
  ],
  [
    "פלטת צבעים ומכחול",
    null,
    "ציור",
    "הציור מתחיל על הפלטה, שם הצבעים מתערבבים לפני שהם נוגעים בבד"
  ],
  [
    "מצבר רכב",
    null,
    "סוללות",
    "המצבר הכבד הוא סוללה ענקית אחת, ושלט הטלוויזיה מסתפק בשתיים קטנות"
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
console.log(`live fixes 19:16: ${changed} changes`);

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

// Tester loop 2026-12-22 (17:46 run): live-browser defects.
// Fresh list חלב ושקיות אשפה/להתקשר לסבתא/צמיג באופניים/כרטיסים להצגה/ארון בגדים:
//  5/5 real images render; anchors וולי הרובוט/קלנועית/ג'יפ שטח/כרטיס כניסה
//  (literal)/מכונת תפירה. Explanations thin or tautological fallback
//  (מכונת תפירה had none stored). Thicken/add revealing texts.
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
  ['וולי הרובוט', null, 'אשפה', 'וולי דוחס את האשפה לקוביות מסודרות ומערים אותן למגדלים, רובוט אחד שמנקה כוכב שלם'],
  ['קלנועית', null, 'סבתא', 'סבתא מגיעה לביקור בקלנועית לאט לאט, והסל שלה מלא עוגיות לכל הנכדים'],
  ["ג'יפ שטח", null, 'צמיג', "צמיגי השטח הענקיים של הג'יפ בולעים סלעים, וצמיג אחד שלהם שוקל כמו אופניים שלמים"],
  ['כרטיס כניסה', null, 'כרטיסי הצגה', 'כרטיסי ההצגה נקרעים בכניסה לאולם החשוך, והחצי שנשאר בכיס הוא הוכחה שהיית שם'],
  ['מכונת תפירה', null, 'בגדים', 'מכונת התפירה רצה על הבגדים ומחברת קרעים, המחט עולה ויורדת כמו לב פועם'],
  ['מכונת תפירה', null, 'תיקון', 'התיקון במכונת התפירה סוגר חור בגרב תוך דקה, והבד חוזר להיות שלם'],
  ['מכונת תפירה', null, 'בד', 'הבד מחליק מתחת למחט המכונה, ושורת תפרים ישרה נולדת מאחוריו'],
  ['מכונת תפירה', null, 'חוט', 'החוט נמתח מהסליל אל המחט, וכל תפר קושר שני צדדים של בד אחד'],
  ['מכונת תפירה', 'ארון', 'ארון', 'הבגדים שתוקנו במכונת התפירה חוזרים לארון מקופלים, כל אחד למדף שלו'],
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
console.log(`live fixes 17:46: ${changed} changes`);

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

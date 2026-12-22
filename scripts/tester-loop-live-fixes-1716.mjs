// Tester loop 2026-12-22 (17:16 run): live-browser defects.
// Fresh list סוללות/תור לספר/חשבון גז/מתנה לאחותי/ברז במטבח:
//  - לוח שנה chosen for תור with NO explanation (keyword existed, no text)
//  - קבלה מודפסת/תשלום explanation claimed rent, task was gas bill
//  - ברז מטפטף had explanations only for אינסטלטור; live fallback was
//    apologetic (מזכיר). Add revealing texts for its other keywords.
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
  ['לוח שנה', null, 'תור', 'התור מסומן בלוח השנה בעיגול אדום, והיום כולו מסתדר סביב השעה הזאת'],
  ['לוח שנה', null, 'תאריך', 'התאריך החשוב מוקף בלוח השנה, וכל הימים שלפניו הם ספירה לאחור'],
  ['לוח שנה', null, 'תזכורת', 'התזכורת כתובה בלוח השנה באותיות גדולות, כדי ששום דבר לא ייפול בין הימים'],
  ['לוח שנה', null, 'זמן', 'לוח השנה חותך את הזמן למשבצות, וכל משבצת מחכה שימלאו אותה'],
  ['לוח שנה', null, 'חופשה', 'ימי החופשה צבועים בלוח השנה בצהוב, והעבודה מסביבם נראית אפורה יותר'],
  ['קבלה מודפסת', null, 'תשלום', 'הקבלה המודפסת היא ההוכחה שהתשלום עבר, שחור על לבן עם חותמת'],
  ['קבלה מודפסת', 'גז', 'גז', 'הקבלה על חשבון הגז מתקפלת לארנק, והלהבה הכחולה בכיריים כבר שולמה'],
  ['קבלה מודפסת', null, 'קניות', 'קבלה ארוכה מהקניות משתלשלת מהקופה כמו סרט נייר שלא נגמר'],
  ['קבלה מודפסת', null, 'החלפה', 'בלי הקבלה אין החלפה: הנייר הקטן הוא הכרטיס חזרה לחנות'],
  ['קבלה מודפסת', null, 'הדפסה', 'ההדפסה על הקבלה דוהה עם הזמן, והאותיות נעלמות כמו דיו סודי'],
  ['קבלה מודפסת', null, 'מחירים', 'המחירים על הקבלה מסתדרים בשורה, ובסוף מחכה הסכום שמכה בלב'],
  ['ברז מטפטף', null, 'נזילה', 'הנזילה מטפטפת מהברז טיפה אחרי טיפה, והדלי מתחת מתמלא בלילה'],
  ['ברז מטפטף', null, 'צנרת', 'הצנרת מאחורי הקיר מזמזמת, והברז המטפטף הוא הקצה הגלוי שלה'],
  ['ברז מטפטף', null, 'תיקון', 'התיקון מתחיל בסגירת המים, והברז המטפטף סוף סוף שותק'],
  ['ברז מטפטף', null, 'מים', 'המים בורחים מהברז המטפטף בלי הפסקה, טיפה שהופכת לנהר בחשבון'],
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
console.log(`live fixes 17:16: ${changed} changes`);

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

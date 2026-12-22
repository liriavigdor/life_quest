// Tester loop 2026-12-22 (18:46 run): live-browser defects.
// Fresh list להזמין מונית לשדה התעופה/לארוז מזוודה לחופשה/לקנות מטען מהיר
//  לטלפון/להחליף נורה בסלון/להחזיר חבילה בדואר:
//  5/5 real images render, paste did not collapse; anchors ריקשה/דרכון
//  ביומטרי/שקע חשמל/מתג תאורה/ארגז קרטון, all associative.
//  Defects: מתג תאורה showed NO explanation live (local seed already has
//  נורה text from 16:16 fix, unpublished — live lags local); דרכון/מזוודה
//  text claimed a packed suitcase beside it though photo is 4 passports;
//  שקע/מטען and דרכון/טיסה thin. Story 8 words but enumeration + order
//  2-1-3-4-5 + "דרכון הביומטרי" smichut (known engine residuals).
//  Thicken/rewrite revealing texts to match photo and task.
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
  ['דרכון ביומטרי', null, 'מזוודה', 'ארבעה דרכונים צבעוניים פרושים כמו מניפה, וכל אחד מהם דורש מזוודה ארוזה משלו'],
  ['דרכון ביומטרי', null, 'טיסה', 'הדרכון הביומטרי נפתח בדלפק, והטיסה כולה תלויה בחותמת אחת קטנה'],
  ['דרכון ביומטרי', null, 'חופשה', 'הדרכון הביומטרי הוא כרטיס הכניסה לחופשה, בלעדיו המזוודה נשארת בבית'],
  ['שקע חשמל', null, 'מטען', 'השקע הלבן בקיר פוער שני חורים ומחכה לתקע של המטען המהיר'],
  ['שקע חשמל', null, 'שקע', 'השקע בקיר הוא הפה שמאכיל את כל המכשירים בבית בחשמל'],
  ['שקע חשמל', null, 'טעינה', 'הטעינה מתחילה בשקע אחד קטן בקיר ומסתיימת בסוללה מלאה עד הבוקר'],
  ['מתג תאורה', null, 'שקע', 'המתג והשקע שכנים לבנים בקיר, אחד מדליק אור והשני מאכיל מכשירים'],
  ['מתג תאורה', null, 'חלון', 'לחיצה על המתג פותחת אור בחדר כמו חלון שנפתח אל הבוקר'],
  ['מתג תאורה', null, 'תאורה', 'המתג הקטן בקיר שולט על כל התאורה בחדר בלחיצה אחת בלבד'],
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
console.log(`live fixes 18:46: ${changed} changes`);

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

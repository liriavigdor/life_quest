// Tester loop 2026-12-22 (16:16 run): fixes from live browser check
// (מטרייה/נורה/מונית/ארנונה/עוגת שוקולד). Live defects: מתג תאורה chosen
// for להחליף נורה בסלון with NO explanation (branch נורה missing from
// keywords/explanations); תיקיית מסמכים explanation said כחולה while photo
// is yellow; עוגת יום הולדת explanation said dark chocolate while photo is
// a light cake. Idempotent: re-run changes 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED } from '../src/data/curatedUserRepositorySeed.js';

const byTitle = new Map(CURATED_USER_REPOSITORY_SEED.map(i => [i.title, i]));
let changed = 0;
function setExpl(title, key, sentence) {
  const item = byTitle.get(title);
  if (!item) throw new Error(`title not found: ${title}`);
  item.contextExplanations = item.contextExplanations || {};
  if (item.contextExplanations[key] !== sentence) { item.contextExplanations[key] = sentence; changed++; }
}
const sw = byTitle.get('מתג תאורה');
if (!sw.keywords.includes('נורה')) { sw.keywords.push('נורה'); changed++; }
setExpl('מתג תאורה', 'נורה', 'מתג התאורה מקיש בקיר והנורה בסלון נדלקת בבת אחת כמו שמש קטנה');
setExpl('מתג תאורה', 'מנורה', 'לחיצה אחת על מתג התאורה והמנורה שופכת אור חם על כל החדר');
setExpl('מתג תאורה', 'אור', 'המתג מקיש והאור מציף את החדר החשוך בפעם אחת, בלי אזהרה');
setExpl('מתג תאורה', 'הדלקה', 'הדלקה אחת של מתג התאורה מעירה את כל הבית מהחושך');
setExpl('מתג תאורה', 'חשמל', 'החשמל זורם בחוטים שבקיר עד מתג התאורה שמחכה ללחיצה אחת');
setExpl('תיקיית מסמכים', 'ארנונה', 'חשבון הארנונה מקופל בתיקיית המסמכים הצהובה, בין הקבלות של כל השנה');
setExpl('עוגת יום הולדת', 'שוקולד', 'הנרות על עוגת יום ההולדת דולקים, וריח השוקולד מהמטבח מבטיח פרוסה מתוקה');
setExpl('ריקשה', 'מונית', 'הריקשה הצהובה היא מונית של שלושה גלגלים שמתפתלת בין המכוניות בצפצופים');
console.log(`live-browser fixes: ${changed} changes`);

const seedPath = new URL('../src/data/curatedUserRepositorySeed.js', import.meta.url);
const src = readFileSync(seedPath, 'utf8');
const marker = 'export const CURATED_USER_REPOSITORY_SEED = ';
const arrStart = src.indexOf('[', src.indexOf(marker));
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

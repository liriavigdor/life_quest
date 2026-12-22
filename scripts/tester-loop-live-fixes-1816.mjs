// Tester loop 2026-12-22 (18:16 run): live-browser defects.
// Fresh list פיצה לארוחת ערב/כלב לטיול/מייל לבוס/נעליים חדשות/לגהץ חולצה:
//  5/5 real images render; anchors מצנם פרוסות לחם/סקובי דו/מעטפה עם כנפיים/
//  עקבות בחול הים (photo is actually a Moon bootprint)/מגהץ (literal).
//  Defects: מצנם explanation claimed breakfast toast for a dinner task;
//  מעטפה explanation sent the mail "ללקוח" though task was to the boss;
//  עקבות explanation claimed beach sand vs Moon photo; סקובי/מגהץ thin.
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
  ['מצנם פרוסות לחם', 'פיצה', 'פיצה', 'המצנם קולה פרוסות עם גבינה נמסה כמו פיצה קטנה, עד שהפיצה האמיתית תגיע'],
  ['מצנם פרוסות לחם', null, 'ארוחה', 'פרוסות הלחם קופצות מהמצנם זהובות ופריכות, פתיחה חמה לכל ארוחה'],
  ['סקובי דו', null, 'כלב', 'סקובי דו הוא הכלב המדבר שמפחד מכל צל, אבל בשביל חטיף הוא ירוץ לכל טיול'],
  ['מעטפה עם כנפיים', null, 'מייל', 'המעטפה פורשת כנפיים ועפה מעל הגגות, המייל כבר בדרך למי שמחכה לו'],
  ['עקבות בחול הים', null, 'נעליים', 'טביעת הנעל על אבק הירח נשארת שם לנצח, כי אין רוח שתמחק אותה'],
  ['עקבות בחול הים', null, 'חול', 'העקבות בחול האפור של הירח חדות כמו ביום הראשון, בלי גל אחד שימחק'],
  ['מגהץ', null, 'גיהוץ', 'המגהץ החם מחליק על החולצה ומוחק כל קמט, עד שהבד נראה חדש מהחנות'],
  ['מגהץ', null, 'חולצה', 'החולצה שוכבת מתחת למגהץ המהביל, והקמטים נעלמים אחד אחד לפני מחר'],
  ['מגהץ', null, 'כביסה', 'אחרי הכביסה המגהץ מחזיר לבגדים את הצורה, קו חד במכנסיים וחולצה חלקה'],
  ['מגהץ', null, 'בגדים', 'הבגדים המקומטים מחכים בתור למגהץ, ויוצאים ממנו ישרים כמו חיילים'],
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
console.log(`live fixes 18:16: ${changed} changes`);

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

// Tester loop 2026-12-22 (22:16 run): live-browser defects + too_short
// eye-check. PREPARED, NOT APPLIED: tree was dirty on arrival
// (src/utils/theAuthorStoryEngine.js, concurrent agent, untouched since
// 22:13 IST) and seed is inside ENGINE_SOURCE_HASH, so applying seed
// fixes now would collide with that work. Next run: if tree clean,
// run this, bump ENGINE_VERSION + hash, regressions + build.
//
// Live check (fresh list להזמין שולחן במסעדה לערב שישי/לקנות נעליים
// לריצה/לחדש את ביטוח הרכב/ללמוד לנגן בגיטרה/להזמין כרטיסים
// להופעה): paste 5/5, 5/5 real images render, anchors מגש סושי/
// אוזניות קשת/רישיון נהיגה (foreign SPECIMEN card — known residual)/
// פסנתר כנף/שטיח אדום, all associative. Defects: מגש סושי text
// reveals מסעדה but not שולחן/ערב שישי/הזמנה; אוזניות text reveals
// ריצה but not נעליים/לקנות. Story live: "ניגנתי בפסנתר עם המגש,
// האוזניות, הרישיון והשטיח האדום." 8 words, עם-enumeration, order
// 4-1-2-3-5 — local .11 fix unpublished, re-verify after publish.
//
// too_short eye-check (stored explanations <=3 words, 10 found):
// several are literal restatements (פופקורן/מטריה/מקרר/חיתולים).
// Rewritten revealing below. Stored tester this run: 3085/3086 ok,
// 1 apologetic = false positive (בלון "קשור בחוט" = physically tied),
// live-chosen 1200/1200 ok.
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
  // live defects 22:16
  ["מגש סושי", null, "מסעדה",
   "מגש הסושי מסתובב על המסוע ומחכה לשולחן שהזמנת במסעדה לערב שישי"],
  ["אוזניות קשת", null, "ריצה",
   "האוזניות קופצות על האוזניים בריצה, והנעליים החדשות שרצית לקנות דופקות מתחתיהן בקצב"],
  // too_short rewrites
  ["פופקורן", null, "פופקורן",
   "הפופקורן מתפוצץ בקערה החמה, גרגירי תירס הופכים לעננים לבנים"],
  ["מטרייה", null, "מטריה",
   "המטרייה נפתחת מעל הראש וטיפות הגשם מתגלגלות ממנה כמו מפל קטן"],
  ["צינור השקיה", null, "עציץ",
   "הצינור משקה את העציץ במרפסת עד שהאדמה כהה והעלים מרימים ראש"],
  ["מקרר", null, "מקרר",
   "המקרר במטבח מלא מצרכים קרים, והדלת נסגרת על כל ארוחות השבוע"],
  ["צמיג רכב", null, "פנצ'ר",
   "הפנצ'ר הוציא לצמיג את כל האוויר, והוא רפוי על האספלט החם"],
  ["חיתול", null, "חיתולים",
   "חיתולים נקיים בערמה ליד התינוק, מחכים להחלפה הבאה באמצע הלילה"],
  ["מצלמת אבטחה", null, "צלם",
   "הצלם של מצלמת האבטחה לא ממצמץ לעולם — הוא מצלם את החצר כל הלילה"],
  ["מטריית מרי פופינס", null, "מטרייה",
   "מטריית מרי פופינס נפתחת והרוח מרימה אותה מעל גגות לונדון"],
  ["מטריית מרי פופינס", null, "שמשייה",
   "השמשייה של מרי פופינס עפה מעל הגגות במקום להצל על החוף"],
  ["סנופי הכלב", null, "חטיפי כלב",
   "סנופי מריח את חטיפי הכלב בכיס וזנבו מכשכש כמו מטרונום"],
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
console.log(`live fixes 22:16 + too_short: ${changed} changes`);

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

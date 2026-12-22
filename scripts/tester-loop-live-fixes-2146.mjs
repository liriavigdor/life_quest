// Tester loop 2026-12-22 (21:46 run): live-browser defects.
// Live check (fresh list מונית לנמל התעופה/מתנה ליום ההולדת של
// אחותי/לתקן את הברז במטבח/לשלוח קורות חיים לחברה/פגישה עם רופא
// השיניים): paste 5/5, 5/5 real images render, anchors ריקשה/בלון
// הליום/מפתח צינורות אדום/תעודת סיום מגולגלת בסרט/לוח מחיק משרדי.
// Defects: explanations reveal only half the task (מונית בלי נמל
// התעופה, מתנה בלי אחות/יום הולדת, מפתח בלי ברז/מטבח, קורות חיים
// בלי שליחה/חברה); תעודה explanation claims rolled-with-ribbon but
// the photo is a framed diploma with a red seal; לוח מחיק had no
// dentist at all — root cause was extraction (generic פגישה beat
// רופא שיניים), fixed in mnemonicPipelineOrchestrator same run.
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
  ["ריקשה", null, "מונית",
   "הריקשה הצהובה היא מונית של שלושה גלגלים — היא תביא אותך לנמל התעופה בצפצופים, בין כל המכוניות"],
  ["ריקשה", "נמל התעופה", "נמל התעופה",
   "בנמל התעופה מחכה מטוס, אבל הדרך לשם מתחילה בריקשה צהובה שמתפתלת בין המכוניות"],
  ["בלון הליום", null, "מתנה",
   "הבלון מרחף מעל קופסת המתנה של אחותך ומושך אותה לשמיים — ככה לא שוכחים את יום ההולדת שלה"],
  ["בלון הליום", null, "יום הולדת",
   "בלוני ההליום עולים לשמיים כמו ביום הולדת של אחותך, וקופסת המתנה תלויה מתחתיהם בחוט ארוך"],
  ["בלון הליום", "אחות", "אחות",
   "הבלון קשור בחוט לקופסת המתנה של אחותך, ומרחף מעליה עד יום ההולדת"],
  ["מפתח צינורות אדום", null, "ברז",
   "מפתח הצינורות האדום מסובב את הברז במטבח בכוח, עד שהטפטוף נעצר"],
  ["מפתח צינורות אדום", "מטבח", "מטבח",
   "במטבח מפתח הצינורות האדום נועל את הברז המטפטף כמו שומר בשער"],
  ["תעודת סיום מגולגלת בסרט", null, "קורות חיים",
   "התעודה הממוסגרת עם החותם האדום היא קורות החיים שלך בתמונה אחת — שלח אותה לחברה לפני שהמסגרת מתמלאת אבק"],
  ["תעודת סיום מגולגלת בסרט", "חברה", "חברה",
   "בחברה החדשה יתלו את התעודה הממוסגרת עם החותם האדום על הקיר, אם תשלח את קורות החיים בזמן"],
  ["לוח מחיק משרדי", "שיניים", "שיניים",
   "על הלוח המחיק מצוירת שן ענקית — ככה רופא השיניים מסביר מה הוא הולך לעשות בפגישה"],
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
console.log(`live fixes 21:46: ${changed} changes`);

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

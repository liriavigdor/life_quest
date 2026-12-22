// Tester loop 2026-12-22 (21:16 run): near-duplicate merges + thin-root
// thickening + live-browser defects.
// Live check (fresh list תור לרופא עיניים/סבון כלים וספוגים/להחזיר מטען
// לחבר/חשבון מים/פגישה עם המורה): paste 5/5, 5/5 real images render,
// anchors שליחות קטלנית/מכונת שטיפת רכבים/שקע חשמל/רחפת/לוח מחיק
// משרדי — all associative, none literal. Defects: explanations reveal
// only half the task (עיניים בלי תור, סבון בלי כלים/ספוגים, מטען בלי חבר,
// מים בלי חשבון, פגישה בלי מורה). Story 8 words but enumeration under
// הפלגתי, order 4-1-2-3-5 (engine residual, not this batch).
// Bank audit: 51 title-containment pairs, of which 5 are the same subject
// twice (החומה הסינית=החומה הגדולה, סטטוסקופ=סטטוסקופ רפואי,
// אריה=אריה שואג, טורנדו=סופת טורנדו, שחמט whose image is a pawn and
// whose keywords are a subset of כלי שחמט). Merged reversibly: union of
// keywords+explanations into keeper, discarded id -> DISCARDED_STAGED_IDS
// (seed entry + image asset stay). Remaining containment pairs are distinct
// subjects (ארנב/ארנב מהאגדות, מגדלור/מגדלור בים סוער...) — left alone.
// Thin roots (<=2 keywords): שרק/סקובי דו/הקוליסאום/דרקון אדום get
// associative branches with revealing explanations (החומה הסינית merged).
// Idempotent: re-run changes 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byId = new Map(CURATED_USER_REPOSITORY_SEED.map(r => [r.id, r]));
const byTitle = new Map();
for (const r of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(r.id)) continue;
  if (!byTitle.has(r.title)) byTitle.set(r.title, r);
}

// keeper id -> discarded id (same subject twice)
const MERGES = {
  'great_wall_china': 'item_444_החומה_הסינית',
  'stethoscope_medical_curated': 'item_420_סטטוסקופ',
  'item_255_אריה': 'item_458_אריה',
  'item_286_סופת_טורנדו': 'item_454_טורנדו___מערבולת',
  'item_476_שחמט__כלי_המלך_או_הרץ_': 'item_326_חייל_שחמט',
};

// [title, keywordToAdd|null, explanationKey, explanationText]
const FIXES = [
  // live-browser defects: explanation must reveal the whole task
  ["שליחות קטלנית", "עיניים", "עיניים",
   "משקפי השמש השחורים מסתירים את עיני הרובוט, ובתור לרופא העיניים דווקא בודקים מה מסתתר מאחוריהם"],
  ["שליחות קטלנית", "תור", "תור",
   "השליחות הקטלנית לא מחכה בתור לאף אחד — אבל תור לרופא העיניים קובעים מראש, לפני שהרובוט מגיע"],
  ["מכונת שטיפת רכבים", "כלים", "כלים",
   "קצף הסבון שמכסה את הרכב הוא בדיוק הקצף שצריך בכיור, על ערימת הכלים"],
  ["מכונת שטיפת רכבים", "ספוגים", "ספוגים",
   "המברשות הענקיות סופגות מים וסבון כמו ספוגים, ומשאירות את הרכב מבריק"],
  ["שקע חשמל", "חבר", "חבר",
   "השקע מחכה לתקע של המטען, והחבר מחכה שתחזיר לו אותו — בלי חורים בקיר"],
  ["רחפת", "חשבון", "חשבון",
   "הרחפת גולשת מעל המים בלי לשלם עליהם, אבל חשבון המים בבית מחכה לתשלום"],
  ["לוח מחיק משרדי", "מורה", "מורה",
   "המורה כותבת על הלוח המחיק את מה שיידון בפגישה, ואז מוחקת הכול בסוף השיעור"],
  // merged keepers: explanations for inherited branches that had none
  ["החומה הגדולה", null, "טיול",
   "לטיול על החומה הגדולה עולים במדרגות אבן תלולות, והנוף נפתח עד האופק"],
  ["אריה", null, "שאגה",
   "שאגת האריה מרעידה את הסוואנה כולה, וכל החיות יודעות מי המלך"],
  ["אריה", null, "ספארי",
   "בספארי האריה שוכב בצל העץ ומתעלם מהג'יפים שעוברים לידו"],
  ["סופת טורנדו", null, "מערבולת",
   "המערבולת של סופת הטורנדו שואבת גגות ועצים לתוך משפך אחד מסתובב"],
  ["סופת טורנדו", null, "הרס",
   "אחרי סופת הטורנדו נשאר הרס אחד גדול: בתים בלי גג ורחובות בלי שלטים"],
  ["כלי שחמט", null, "משחק",
   "במשחק השחמט כל כלי זז אחרת, והמלך הוא היחיד שאסור לו ליפול"],
  ["כלי שחמט", null, "לוח",
   "על הלוח המשובץ כלי השחמט עומדים בשורות, מחכים למהלך הראשון"],
  // thin roots (<=2 keywords): associative branches, revealing sentences
  ["שרק", "בצל", "בצל",
   "שרק אומר שעוגים הם כמו בצל: שכבות על שכבות, וכל שכבה מקלפים בדמעות"],
  ["שרק", "שכבות", "שכבות",
   "לשרק יש שכבות כמו לבצל — מבחוץ מפלצת ירוקה, מבפנים לב רך"],
  ["שרק", "ביצה", "ביצה",
   "שרק גר בביצה מסריחה ומגרש ממנה כל אורח שלא הוזמן"],
  ["שרק", "מפלצת", "מפלצת",
   "המפלצת הירוקה עם אוזני החצוצרה היא שרק, ולא כל מפלצת היא רעה"],
  ["סקובי דו", "תעלומה", "תעלומה",
   "סקובי דו פותר כל תעלומה רק אחרי שמבטיחים לו חטיף גדול במיוחד"],
  ["סקובי דו", "רוח רפאים", "רוח רפאים",
   "סקובי דו רועד מרוח רפאים אחת, ואז מוריד לה את המסכה מהפנים"],
  ["הקוליסאום", "גלדיאטור", "גלדיאטור",
   "בקוליסאום הגלדיאטור נלחם מול קהל של עשרות אלפים, בלי כרטיס חזור"],
  ["הקוליסאום", "חורבות", "חורבות",
   "הקוליסאום הוא חורבות ענק בלב רומא, עם קשתות שבורות הפתוחות לשמיים"],
  ["דרקון אדום", "אוצר", "אוצר",
   "הדרקון האדום ישן על ערימת אוצר זהב ולא נותן לאף אביר להתקרב"],
  ["דרקון אדום", "מערה", "מערה",
   "במערה החשוכה הדרקון האדום נושף אש על כל מי שמעז להיכנס"],
  ["דרקון אדום", "אביר", "אביר",
   "האביר מרים מגן מול להבת הדרקון האדום, והחרב שלו כבר לוהטת"],
];

let changed = 0;
const newDiscarded = [...(DISCARDED_STAGED_IDS || [])];
for (const [keeperId, dropId] of Object.entries(MERGES)) {
  const keeper = byId.get(keeperId);
  const drop = byId.get(dropId);
  if (!keeper || !drop) throw new Error(`merge root not found: ${keeperId} / ${dropId}`);
  keeper.keywords = keeper.keywords || [];
  keeper.contextExplanations = keeper.contextExplanations || {};
  for (const k of drop.keywords || []) {
    if (!keeper.keywords.includes(k)) { keeper.keywords.push(k); changed++; }
  }
  for (const [k, v] of Object.entries(drop.contextExplanations || {})) {
    if (!(k in keeper.contextExplanations)) { keeper.contextExplanations[k] = v; changed++; }
  }
  if (!newDiscarded.includes(dropId)) { newDiscarded.push(dropId); changed++; }
}
for (const [title, keyword, key, text] of FIXES) {
  const item = byTitle.get(title);
  if (!item) throw new Error(`root not found: ${title}`);
  item.keywords = item.keywords || [];
  item.contextExplanations = item.contextExplanations || {};
  if (keyword && !item.keywords.includes(keyword)) { item.keywords.push(keyword); changed++; }
  if (item.contextExplanations[key] !== text) { item.contextExplanations[key] = text; changed++; }
}
console.log(`near-dup/thin/live 21:16: ${changed} changes`);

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
let out = src.slice(0, arrStart) + JSON.stringify(CURATED_USER_REPOSITORY_SEED, null, 2) + src.slice(end + 1);
const dMarker = 'export const DISCARDED_STAGED_IDS = ';
const dStart = out.indexOf(dMarker);
const dArrStart = out.indexOf('[', dStart);
depth = 0; end = -1; inStr = false; esc = false;
for (let i = dArrStart; i < out.length; i++) {
  const c = out[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '[') depth++;
  else if (c === ']') { depth--; if (depth === 0) { end = i; break; } }
}
if (end < 0) throw new Error('discarded array end not found');
out = out.slice(0, dArrStart) + JSON.stringify(newDiscarded, null, 2) + out.slice(end + 1);
writeFileSync(seedPath, out);
console.log('seed rewritten');

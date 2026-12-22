// Mega harness 2026-12-22 night: everyday nouns with zero/weak bank
// coverage (set A worst nouns) connected to existing associative roots,
// each with a revealing explanation (bridge rule). Idempotent.
// Run: node scripts/tester-mega-branch-connections.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

// [branch, [[root title, revealing explanation], ...]]
const CONNECTIONS = [
  ['ארנק', [
    ['שק כסף', 'שק הכסף התפוח מחכה להיכנס לארנק'],
    ['כרטיס אשראי', 'כרטיס האשראי מחליק לתוך הארנק'],
    ['קופה רושמת', 'הקופה הרושמת מרוקנת את הארנק'],
    ['מזוודת כסף', 'מזוודת הכסף היא ארנק ענקי'],
  ]],
  ['מברג', [
    ['חשמלאי עם קסדה צהובה', 'החשמלאי מסובב מברג בתוך הלוח'],
    ['מפתח ברגים', 'מפתח הברגים והמברג עובדים יחד'],
    ['מנעול ומפתח', 'המברג פותח את המנעול התקוע'],
  ]],
  ['עיסוי', [
    ['נר דולק בשעווה', 'נר דולק ליד מיטת העיסוי'],
    ['פסל בודהה', 'בודהה רגוע כמו אחרי עיסוי'],
    ['ערסל', 'הערסל מעסה את הגב בתנועה'],
    ['ספה בסלון', 'הספה מחבקת כמו עיסוי ארוך'],
  ]],
  ['דבק', [
    ['סלוטייפ', 'הסלוטייפ מדביק כמו דבק שקוף'],
    ['אטב נייר', 'אטב הנייר מחזיק בלי דבק'],
    ['מטוס נייר מקופל', 'מטוס הנייר מודבק בכנפיים בדבק'],
    ['נעץ משרדי אדום', 'הנעץ תוקע במקום דבק'],
  ]],
  ['עטים', [
    ['מחברת', 'העטים ממלאים את המחברת בכתב'],
    ['מעטפה חתומה', 'העטים חותמים את המעטפה בשם'],
    ['ספר פתוח', 'העטים מסמנים שורות בספר הפתוח'],
  ]],
  ['אופטיקאי', [
    ['משקפי ראייה', 'האופטיקאי מכוון את משקפי הראייה'],
    ['משקפי קריאה', 'האופטיקאי בודק משקפי קריאה חדשים'],
    ['משקפת שדה', 'האופטיקאי מנקה את עדשות המשקפת'],
  ]],
  ['שקיות', [
    ['שקית קניות מלאה', 'שקית הקניות מלאה בשקיות נוספות'],
    ['שקית אשפה שחורה', 'שקיות האשפה נערמות ליד הפח'],
    ['סל כביסה', 'השקיות נדחסות לתוך סל הכביסה'],
  ]],
  ['מלפפונים', [
    ['סלסלת ירקות טריים', 'המלפפונים הירוקים בולטים בסלסלת הירקות'],
    ['אשכול עגבניות על הגבעול', 'מלפפונים ליד אשכול העגבניות בסלט'],
    ['קלשון גינה', 'הקלשון חופר ליד ערוגת המלפפונים'],
  ]],
  ['מכנסיים', [
    ['סל כביסה', 'המכנסיים מקופלים מעל סל הכביסה'],
    ['מכונת כביסה', 'המכנסיים מסתובבים במכונת הכביסה'],
    ['אטב כביסה', 'אטב הכביסה תופס את המכנסיים בחבל'],
  ]],
  ['מספריים', [
    ['מחט וחוט', 'המספריים חותכים את החוט מהמחט'],
    ['סליל חוטים צבעוני', 'המספריים גוזרים חוט מהסליל הצבעוני'],
    ['מטוס נייר מקופל', 'המספריים גזרו את מטוס הנייר'],
  ]],
  ['דשן', [
    ['עציץ', 'הדשן מפוזר סביב העציץ'],
    ['משפך השקיה', 'הדשן נמס במי המשפך'],
    ['חמנייה', 'החמנייה גדלה גבוה מהדשן'],
  ]],
  ['נייר', [
    ['מטוס נייר מקופל', 'מטוס הנייר מקופל מדף אחד'],
    ['אטב נייר', 'אטב הנייר תופס ערימת דפים'],
    ['מעטפה חתומה', 'הנייר מקופל בתוך המעטפה החתומה'],
    ['ספר פתוח', 'דפי הנייר של הספר הפתוח'],
  ]],
  ['בירה', [
    ['הומר סימפסון', 'הומר מרים כוס בירה קרה'],
    ['שתי כוסות יין אדום', 'כוסות היין מחכות לבירה בצד'],
    ['בקבוק שמפניה נפתח', 'בקבוק השמפניה נפתח כמו בירה חגיגית'],
  ]],
  ['פטיש', [
    ['פטיש שופטים', 'פטיש השופטים דופק כמו פטיש כבד'],
    ['בית משפט', 'הפטיש מכריז על פסק הדין בבית המשפט'],
    ['מסור', 'המסור והפטיש בונים יחד'],
    ['מפתח שוודי', 'המפתח השוודי והפטיש בארגז הכלים'],
  ]],
  ['צבע', [
    ['פלטת צבעים ומכחול', 'המכחול טובל בצבע על הפלטה'],
    ['זר פרחים צבעוני', 'זר הפרחים מתפוצץ בצבע'],
    ['אוטובוס צבעוני', 'האוטובוס הצבעוני צבוע בקשת'],
    ['סליל חוטים צבעוני', 'סליל החוטים צבוע בכל צבע'],
  ]],
  ['עץ', [
    ['עץ דקל', 'עץ הדקל מתנשא מעל החוף'],
    ['עץ אלון', 'עץ האלון העתיק מצל על השביל'],
    ['עץ בחורף', 'העץ בחורף עומד בלי עלים'],
    ['מסור', 'המסור חותך ענף מהעץ'],
  ]],
  ['גבול', [
    ['כרטיס אדום', 'הכרטיס האדום מסמן גבול שאין לחצות'],
  ]],
  ['תור', [
    ['שעון קיר עגול', 'שעון הקיר סופר את ההמתנה בתור'],
    ['שעון מעורר', 'השעון המעורר מצלצל לפני התור'],
  ]],
  ['תעודת זהות', [
    ['מצלמת אבטחה', 'מצלמת האבטחה בודקת את תעודת הזהות'],
  ]],
  ['אוכל', [
    ['משולש פיצה', 'משולש הפיצה החם הוא אוכל מוכן'],
  ]],
  ['זיכרון', [
    ['פיל', 'הפיל לא שוכח — זיכרון ענקי'],
  ]],
  ['עטים', [
    ['עט כדורי', 'העט הכדורי מוביל את חבורת העטים'],
    ['עט נובע', 'העט הנובע מטפטף דיו על העטים'],
  ]],
  ['מונית', [
    ['אוטובוס צבעוני', 'האוטובוס הצבעוני גדול מהמונית'],
    ['כרטיס רכבת', 'כרטיס הרכבת מחליף נסיעת מונית'],
    ["ג'יפ שטח", "ג'יפ השטח עוקף את המונית"],
  ]],
];

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(item.id)) continue;
  if (!byTitle.has(item.title)) byTitle.set(item.title, []);
  byTitle.get(item.title).push(item);
}

let added = 0, explained = 0;
for (const [branch, roots] of CONNECTIONS) {
  for (const [title, explanation] of roots) {
    const items = byTitle.get(title);
    if (!items) throw new Error(`root title not found: ${title} (branch ${branch})`);
    for (const item of items) {
      item.keywords = item.keywords || [];
      if (!item.keywords.includes(branch)) { item.keywords.push(branch); added++; }
      item.contextExplanations = item.contextExplanations || {};
      if (!item.contextExplanations[branch]) { item.contextExplanations[branch] = explanation; explained++; }
    }
  }
}
console.log(`branch connections added: ${added}, explanations added: ${explained}`);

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

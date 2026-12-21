// Install judged Wikimedia Commons images (free license, attribution recorded)
// + connect remaining missing branches to existing roots. Idempotent-ish.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED } from '../src/data/curatedUserRepositorySeed.js';

const pool = new URL('../public/staged_images/pool/', import.meta.url).pathname;
// [srcFile, poolName, replaceTitleSubstring|null, newRoot|null]
const INSTALL = [
  ['/tmp/commons2/exam.jpg', 'commons_exam_handwriting.jpg', 'שעון חול על דף מבחן'],
  ['/tmp/commons2/electrician.jpg', 'commons_electrician_working.jpg', 'חשמלאי עם קסדה'],
  ['/tmp/commons3/tomatoes1.jpg', 'commons_tomato_vine.jpg', 'אשכול עגבניות'],
  ['/tmp/commons3/steak0.jpg', 'commons_steak_board.jpg', 'סטייק על קרש'],
  ['/tmp/commons/chocolate.jpg', 'commons_chocolate_bar.jpg', null,
    { id: 'commons_chocolate', title: 'שוקולד שבור', keywords: ['שוקולד', 'מתוק', 'קינוח', 'סוכר'], expl: { 'שוקולד': 'קוביות שבורות — מתוק שנשבר לחתיכות' } }],
  ['/tmp/commons2/bus.jpg', 'commons_colorful_bus.jpg', null,
    { id: 'commons_bus', title: 'אוטובוס צבעוני', keywords: ['אוטובוס', 'נסיעה', 'תחבורה'], expl: { 'אוטובוס': 'אוטובוס צבוע כולו — אי אפשר לפספס אותו בתחנה' } }],
  ['/tmp/commons3/lemon1.jpg', 'commons_lemon_half.jpg', null,
    { id: 'commons_lemon', title: 'לימון חצוי', keywords: ['לימון', 'לימונים', 'חמוץ', 'סלט'], expl: { 'לימון': 'חצי לימון חשוף — החמיצות קופצת לעין' } }],
  ['/tmp/commons3/piano0.jpg', 'commons_grand_piano.png', null,
    { id: 'commons_piano', title: 'פסנתר כנף', keywords: ['פסנתר', 'נגינה', 'מוזיקה', 'קונצרט'], expl: { 'פסנתר': 'כנף פתוחה — המוזיקה עפה החוצה' } }],
  ['/tmp/commons3/pizza1.jpg', 'commons_pizza.jpg', null,
    { id: 'commons_pizza', title: 'פיצה שלמה', keywords: ['פיצה', 'אוכל', 'ארוחה'], expl: { 'פיצה': 'עיגול שלם שמחכה לחיתוך למשולשים' } }],
  ['/tmp/commons3/vitamins1.jpg', 'commons_vitamin_c.jpg', null,
    { id: 'commons_vitamins', title: 'טבליות ויטמין C', keywords: ['ויטמינים', 'בריאות', 'תרופות'], expl: { 'ויטמינים': 'צינור טבליות תוססות — בריאות בבועות' } }],
];
let replaced = 0, added = 0;
for (const [src, poolName, replaceTitle, newRoot] of INSTALL) {
  copyFileSync(src, pool + poolName);
  const url = '/staged_images/pool/' + poolName;
  if (replaceTitle) {
    const item = CURATED_USER_REPOSITORY_SEED.find(i => (i.title || '').includes(replaceTitle));
    if (item) { item.imageUrl = url; delete item.isPlaceholder; replaced++; }
  } else if (newRoot && !CURATED_USER_REPOSITORY_SEED.some(i => i.id === newRoot.id)) {
    CURATED_USER_REPOSITORY_SEED.push({
      id: newRoot.id, name: newRoot.title, title: newRoot.title, imageUrl: url,
      keywords: newRoot.keywords, association: newRoot.keywords.join(', '),
      domain: 'daily_life', category: '🌐 Wikimedia Commons', isUserApproved: true,
      isCuratedSeed: true, contextExplanations: newRoot.expl, createdAt: Date.now(),
    });
    added++;
  }
}

// Remaining missing branches -> existing roots (salient feature / metaphor)
const MAP = {
  'מחשבון כיס': ['מתמטיקה', 'חשבון', 'תקציב'],
  'לוח שנה': ['זמן', 'תאריך', 'יומן'],
  'לחיצת ידיים': ['אמון', 'הבטחה', 'פגישה', 'חברים'],
  'שק כסף': ['הלוואה', 'כסף', 'מחירים', 'מנוי'],
  'מזוודת כסף': ['הלוואה', 'מחירים'],
  'כלב דלמטי': ['כלב', 'רצועה', 'ווטרינר'],
  'כלב נחייה': ['כלב', 'רצועה'],
  'אוטובוס קומותיים': ['אוטובוס', 'נסיעה'],
  'אוטובוס עירוני': ['אוטובוס', 'נסיעה'],
  'מיטה זוגית': ['שינה', 'פיגמה', 'מנוחה'],
  'לולאת חבל': ['גבול', 'קשר'],
  'פסל דוד': ['דוד'],
  'ספר פתוח': ['אנגלית', 'שפה', 'מאמר', 'היסטוריה', 'סיפור'],
  'גארי קספרוב': ['מתמטיקה', 'אסטרטגיה'],
  'מחברת': ['משימות', 'רשימה', 'פרוטוקול', 'סיכום'],
  'לוח מחיק': ['משימות', 'צוות', 'פרוטוקול'],
  'מכונת צילום': ['מסמכים', 'סריקה', 'תיקיות'],
  'כספת ענקית': ['אמון', 'הבטחה'],
  'זכוכית מגדלת': ['מפה', 'בדיקה'],
  'קופסה': ['קובץ', 'תיקיות'],
  'ארגז קרטון': ['קובץ', 'חבילה', 'אריזה'],
  'מעטפה חתומה': ['מכתב', 'הזמנה'],
  'טבעת': ['נישואין', 'הבטחה', 'חתונה'],
  'חבל': ['גבול'],
  'מיקרופון': ['ראיון', 'מצגת', 'הופעה'],
  'זר פרחים': ['פרחים', 'תודה', 'הורים', 'אמא'],
  'מצלמה דיגיטלית': ['תמונה', 'תמונות', 'צלם'],
  'לולאת חבל': ['סיכון', 'גבול'],
  'משקולת יד': ['פיזיותרפיה', 'שרירים'],
  'קוד מחשב': ['אקסל', 'מחשב', 'תוכנה'],
  'קלסר משרדי': ['קורות חיים', 'משרד', 'עבודה', 'תיקיות'],
  'נעץ משרדי': ['משרד', 'עבודה'],
  'פו הדב': ['הורים', 'אמא', 'חברים'],
  'קופידון': ['רגשות', 'אהבה'],
  'לב שבור': ['רגשות'],
  'ורד': ['רגשות', 'תודה', 'הורים'],
  'מגדלור': ['חלון', 'אור'],
  'מתג תאורה': ['חלון', 'אור'],
  'מחברת': ['קורות חיים', 'משימות'],
  'ספר פתוח': ['בר מצווה', 'סיפור'],
  'שוקולד שבור': ['סוכר', 'שוקולד', 'מתוק'],
  'בלנדר שייקים': ['תבלינים', 'מיץ'],
  'קערת איטריות': ['תבלינים', 'מרק'],
  'ערסל': ['מגבת', 'מנוחה'],
  'ברווז שוחה': ['מגבת', 'בריכה'],
  'אפוד זוהר': ['עבודה', 'בטיחות'],
  'האלק': ['עישון', 'שרירים'],
  'דרקולה': ['עישון', 'שיניים'],
  'אוזניות קשת': ['הקשבה', 'מוזיקה', 'שיחה'],
  'שפופרת טלפון': ['שיחה', 'הקשבה'],
  'טלפון חוגה': ['שיחה', 'טלפון'],
};
let conn = 0;
for (const item of CURATED_USER_REPOSITORY_SEED) {
  for (const [sub, branches] of Object.entries(MAP)) {
    if ((item.title || '').includes(sub)) {
      item.keywords = item.keywords || [];
      for (const b of branches) if (!item.keywords.includes(b)) { item.keywords.push(b); conn++; }
    }
  }
}
console.log(`images replaced: ${replaced}, new roots: ${added}, branch connections: ${conn}`);

const seedPath = new URL('../src/data/curatedUserRepositorySeed.js', import.meta.url);
const src = readFileSync(seedPath, 'utf8');
const arrStart = src.indexOf('[', src.indexOf('export const CURATED_USER_REPOSITORY_SEED = '));
let depth = 0, end = -1, inStr = false, esc = false;
for (let i = arrStart; i < src.length; i++) {
  const c = src[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '[') depth++;
  else if (c === ']') { depth--; if (depth === 0) { end = i; break; } }
}
writeFileSync(seedPath, src.slice(0, arrStart) + JSON.stringify(CURATED_USER_REPOSITORY_SEED, null, 2) + src.slice(end + 1));
console.log('seed rewritten, roots:', CURATED_USER_REPOSITORY_SEED.length);

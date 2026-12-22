// Tester loop 2026-12-22 (chosen-anchor quality): the 20 forced pairs flagged
// in tester-loop-live-explanations.mjs plus held-out-4 residuals were still
// being CHOSEN across all 840 harness items (קפה->עיתון x4, תשלום->כרטיס
// רכבת x5, ניקיון->מכסחת דשא x5, חלון->מתג תאורה x3...). Root cause: every
// explicit branch connection scores 520 and ties broke by bank order.
// Mechanism fix in userImageRepository.js: literal-title tiebreak within
// equal score only. This script removes the forced branch keywords so the
// better root already in the pool wins, and connects a better root where
// the pool had none (ספל קפה ל'קפה', תעודת זהות לעצמה). Idempotent +
// reversible: REMOVALS/ADDITIONS below are the whole change.
// Run: node scripts/tester-loop-chosen-quality.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

// branch -> [[root title, revealing explanation], ...]
const ADDITIONS = {
  'קפה': [['ספל קפה הפוך', 'ספל קפה הפוך על השולחן']],
  'חלון': [['זכוכית מגדלת', 'זכוכית החלון מבריקה כמו זכוכית מגדלת'], ['מראה', 'מראה במסגרת כמו חלון']],
  'חיסון': [['מזרק', 'מזרק החיסון מוכן'], ['פלסטר', 'פלסטר על מקום החיסון'], ['מיטת בית חולים', 'חיסון במרפאה ליד המיטה']],
  // כובע שף נשאר מועמד שלישי בלבד (תרנגול ותבנית הביצים באותה משפחת צללית).
  'עוף': [['תרנגול', 'תרנגול בלול — זה העוף'], ['תבנית ביצים עם אפרוח', 'אפרוח שיהיה עוף'], ['סיר בישול על הכיריים', 'עוף מתבשל בסיר'], ['כובע שף לבן', 'שף צולה עוף בתנור']],
  'תה': [['קומקום חשמלי', 'קומקום רותח לתה'], ['לימון חצוי', 'תה עם לימון חצוי']],
  'כרטיסים': [['כרטיס רכבת', 'כרטיס ביד — כרטיסים להופעה'], ['שטיח אדום', 'כרטיסים לפרמיירה על השטיח האדום']],
  'רישיון': [['רישיון נהיגה', 'רישיון נהיגה חדש ביד'], ['צרור מפתחות', 'מפתחות הרכב אחרי הרישיון'], ['מכונית חיפושית', 'מכונית ראשונה עם הרישיון']],
  'תעודת זהות': [['טביעת אצבע', 'טביעת אצבע על תעודת הזהות'], ['דרכון ביומטרי', 'דרכון ותעודת זהות במגירה']],
  // חזית מוזיאון נשארת מועמד שלישי בלבד (בניין ציבור עם עמודים).
  'עירייה': [['הבית הלבן', 'בניין ממשל כמו עירייה'], ['בית משפט', 'בניין ציבור עם עמודים כמו עירייה'], ['חזית מוזיאון עם עמודים', 'חזית עם עמודים כמו בניין עירייה']],
  'מפגש': [['לחיצת ידיים', 'לחיצת ידיים בתחילת המפגש'], ['ספל קפה הפוך', 'קפה עם חבר במפגש']],
  'היסטוריה': [['הפירמידות בגיזה', 'פירמידות בנות אלפי שנים — ההיסטוריה עצמה באבן'], ['ציור מערות', 'ציור מערות מלפני אלפי שנים — תחילת ההיסטוריה'], ['ספר פתוח', 'ספר היסטוריה פתוח']],
  'ווטרינר': [['קערת אוכל לכלב', 'קערת אוכל אצל הווטרינר'], ['כלב דלמטי', 'כלב דלמטי בבדיקת ווטרינר']],
  'שיעור': [['לוח מחיק משרדי', 'לוח מחיק מלא חומר מהשיעור']],
  'מסך': [['מחשב נייד', 'מסך המחשב הנייד מול העיניים']],
  'אפליקציה': [['מחשב נייד', 'אפליקציה פתוחה על המסך']],
  'ניקיון': [['וולי הרובוט', 'וולי הרובוט מנקה את הבית'], ['ראש מקלחת זורם', 'מקלחת זורמת — ניקיון']],
  'תשלום': [['קופה רושמת', 'קופה רושמת מקבלת תשלום']],
  'יומן': [['לוח שנה', 'לוח שנה כמו יומן פתוח'], ['מחברת', 'מחברת יומן לכתיבה']],
  // בונקר נשאר מועמד שלישי בלבד; החומה הגדולה מנצחת בשובר־השוויון המילולי.
  'חומה': [['החומה הגדולה', 'החומה הגדולה נמתחת לאופק'], ['טירת נוישוונשטיין', 'חומת הטירה גבוהה'], ['בונקר מבוצר', 'קיר בונקר עבה כמו חומה']],
};

// Forced branch keywords: the root does not show the branch (עיתון אינו קפה,
// מתג אינו חלון, מכסחת אינה חומרי ניקיון, סטטוסקופ אינו חיסון/ווטרינר,
// שעון אינו יומן, כובע שף/ברווז אינם עוף, ספל קפה אינו תה/חברים,
// מדונה אינה כרטיסים, מיקרופון אינו שיעור/סופר, אופניים אינם נעליים,
// בונקר אינו חומה, דרכון/כרטיס רכבת אינם רישיון, רישיון אינו תעודת זהות,
// חזית מוזיאון אינה עירייה, עגלת קניות אינה סופר־סופר).
const REMOVALS = {
  'עיתון יומי מקופל': ['קפה'],
  'מתג תאורה': ['חלון'],
  'מגדלור בים סוער': ['חלון'],
  'מכסחת דשא': ['ניקיון'],
  'כרטיס רכבת': ['תשלום', 'רישיון'],
  'שלט קונסולת משחקים': ['אפליקציה', 'מסך'],
  'לוח מחיק משרדי': ['מסך'],
  'סטטוסקופ רפואי': ['חיסון', 'ווטרינר'],
  'קפסולת תרופה': ['חיסון'],
  'סקובי דו': ['חיסון', 'וטרינר'],
  'ארגז חול לחתול': ['ווטרינר', 'וטרינר', 'ניקיון'],
  'שעון קיר עגול': ['יומן', 'מפגש'],
  'ברווז שוחה באגם': ['עוף'],
  'ספל קפה הפוך': ['תה', 'חברים'],
  'מדונה': ['כרטיסים'],
  'מיקרופון': ['שיעור', 'סופר', 'שיעור תורה'],
  'אופני הרים': ['נעליים'],
  'דרכון ביומטרי': ['רישיון'],
  'רישיון נהיגה': ['תעודת זהות'],
  'מדחן חניה': ['עירייה'],
  'תעודת זהות': ['עירייה'],
  'עגלת קניות': ['סופר'],
  // נחשפו כששובר־השוויון המרכזי הופעל: ארגז חול אינו ניקיון, עט אינו יומן,
  // מזרק אינו ווטרינר (הוא חיסון), קוד מחשב אינו מסך.
  'עט כדורי': ['יומן'],
  'מזרק': ['ווטרינר'],
  'קוד מחשב': ['מסך'],
};

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(item.id)) continue;
  if (!byTitle.has(item.title)) byTitle.set(item.title, []);
  byTitle.get(item.title).push(item);
}

let addedKw = 0, addedExpl = 0;
const touched = new Set();
for (const [branch, pairs] of Object.entries(ADDITIONS)) {
  for (const [title, sentence] of pairs) {
    const items = byTitle.get(title);
    if (!items) throw new Error(`root title not found in bank: ${title} (branch ${branch})`);
    for (const item of items) {
      item.keywords = item.keywords || [];
      if (!item.keywords.includes(branch)) { item.keywords.push(branch); addedKw++; touched.add(item.title); }
      item.contextExplanations = item.contextExplanations || {};
      if (!item.contextExplanations[branch]) { item.contextExplanations[branch] = sentence; addedExpl++; }
    }
  }
}
let removedKw = 0;
for (const [title, branches] of Object.entries(REMOVALS)) {
  for (const item of byTitle.get(title) || []) {
    item.keywords = (item.keywords || []).filter(k => !branches.includes(k) || (removedKw++, false));
  }
}
console.log(`keywords added: ${addedKw}, explanations added: ${addedExpl}, roots touched: ${touched.size}, keywords removed: ${removedKw}`);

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

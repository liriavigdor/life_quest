// Tester loop 2026-12-22 (bank quality + rejection-enforcement preparation).
// Measured before (live bank = seed minus DISCARDED_STAGED_IDS, 626 roots):
// 16 exact duplicate-title pairs, 4 duplicate-image pairs (same imageUrl,
// different title), 0 passive-branch keywords left, 556 thin branches (n=1),
// שיעור top candidate was כספת ברזל מאובטחת (forced keyword on a duplicate
// image copy). This script, idempotently and reversibly:
//  1. Merges each duplicate pair: union of keywords + explanations into the
//     keeper, and adds the other id to DISCARDED_STAGED_IDS (seed entry and
//     image asset stay; removing the id from the list undoes the merge).
//     Forced keywords on the discarded copy are NOT transferred (DROP_ON_MERGE).
//  2. Removes a few evidence-based forced/trivia keywords (חתול on a dog
//     bowl, עץ as material trivia on מחבט/ינשוף/מדף).
//  3. Thickens thin everyday branches (n=1) with apt existing roots, each
//     with a revealing sentence (bridge rule), incl. country branches whose
//     sole candidate was a landmark (צרפת->אייפל gets מונה ליזה as second).
// Single-source-of-truth / rejection enforcement itself is לירי's decision
// (see hidden_files decision doc); this script does not merge parallel banks.
// Run: node scripts/tester-loop-bank-quality.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

// keeper id -> discarded id. Exact-title pairs first, then same-image pairs.
const MERGES = {
  // exact duplicate titles (16)
  'darth_vader': 'item_401_דארת__ויידר',
  'shrek': 'item_405_שרק',
  'pac_man': 'item_404_פאקמן',
  'hello_kitty': 'item_406_הלו_קיטי',
  'dracula': 'bela_lugosi_dracula_curated',
  'ronald_mcdonald': 'item_407_שפם_הליצן_של_רונלד_מקדונלד',
  'big_ben_london': 'item_439_הביג_בן',
  'the_white_house': 'item_445_הבית_הלבן',
  'item_155_זכוכית_מגדלת__מסמלת': 'item_431_זכוכית_מגדלת',
  'item_166_שעון_חול__חצי_מלא___מסמל': 'item_424_שעון_חול',
  'item_191_עגלת_קניות_מסורתית__מסמלת': 'item_421_עגלת_קניות',
  'item_259_הר_געש_מתפרץ': 'item_455_הר_געש_מתפרץ',
  'item_260_קרחון_בלב_ים': 'item_465_קרחון__iceberg_',
  'item_264_קורי_עכביש': 'item_463_קורי_עכביש',
  'item_295_זיקית_על_ענף': 'item_456_זיקית',
  'item_297_עקרב': 'item_457_עקרב',
  // same imageUrl, different title (4)
  'new_007_passport_booklet_curated': 'new_007_passport_booklet',
  'new_013_cardboard_box': 'new_013_cardboard_box_curated',
  'new_086_safe_box': 'new_086_safe_box_curated',
  'new_148_bookshelf': 'new_148_bookshelf_curated',
};
// Forced keywords that must not ride the union into the keeper:
// כספת אינה שיעור/מבחן/כלכלה (שיעור top candidate before this run),
// מדף ספרים 'עץ' is material trivia.
const DROP_ON_MERGE = {
  'new_086_safe_box_curated': ['שיעור', 'מבחן', 'בחינה', 'כלכלה', 'מיקרו כלכלה'],
  'new_148_bookshelf_curated': ['עץ'],
};
// Forced/trivia keywords on live roots (root does not show the branch).
const REMOVALS = {
  'קערת אוכל לכלב': ['חתול'],
  'עמוד ספרים מסתובב': ['מדף'],
  'ברק': ['ברק'],
  'מגהץ': ['מגהץ'],
  'מטרייה': ['מטריה'],
  // בעלי חיים אינם בגדי ים; גם שבר את batch1 (בגדי ים weak ב-HEAD).
  'צב': ['בגדי ים'],
  'כוכב ים': ['בגדי ים'],
  'סרטן': ['בגדי ים'],
  'מחבט בייסבול': ['עץ'],
  'ינשוף לילה': ['עץ'],
};
// Thin everyday branches (n=1 before) -> apt existing roots + revealing sentence.
const ADDITIONS = {
  'קוד': [['קוד מחשב', 'קוד מחשב על המסך'], ['שבב אלקטרוני (צ\'יפ)', 'קוד צרוב בתוך שבב']],
  'קהל': [['אצטדיון ענק', 'קהל ממלא את האצטדיון'], ['מגפון כריזה', 'מגפון מול הקהל']],
  'להקה': [['גיטרה אקוסטית', 'גיטרה של הלהקה'], ['מיקרופון', 'סולן הלהקה עם מיקרופון']],
  'חיישן': [['מצלמת אבטחה', 'חיישן תנועה במצלמת אבטחה'], ['שבב אלקטרוני (צ\'יפ)', 'חיישן על שבב']],
  'נגר': [['מסור', 'מסור של נגר'], ['פטיש', 'פטיש נגר על קרש'], ['מקדחה', 'מקדחת נגר']],
  'אורחים': [['ספה בסלון', 'אורחים על הספה'], ['שתי כוסות יין אדום', 'יין לאורחים'], ['ערימת מגבות נקיות', 'מגבות נקיות לאורחים']],
  'חלום': [['מיטה זוגית מוצעת', 'חלום במיטה'], ['ירח וכוכב', 'חלום תחת ירח וכוכב']],
  'ניווט': [['מגדלור', 'מגדלור לניווט בים'], ['צלחת לוויין', 'ניווט לווייני מצלחת']],
  'מכירות': [['קופה רושמת', 'מכירות בקופה הרושמת'], ['מקרן עם גרף עולה', 'גרף מכירות עולה']],
  // עמוד ספרים מסתובב הוא עמוד ספרים (barber pole), לא מדף ספרים — לא לחבר.
  'מדף': [['סולם', 'סולם למדף גבוה']],
  'סולם': [['כבאית אש', 'סולם הכבאית נפרש'], ['חשמלאי עם קסדה צהובה', 'חשמלאי על סולם']],
  'חובש': [['אמבולנס', 'חובש באמבולנס'], ['עזרה ראשונה', 'חובש עם ערכת עזרה ראשונה']],
  'טייס': [['מטוס ג\'מבו', 'טייס בתא מטוס ג\'מבו'], ['מסוק קרב', 'טייס במסוק קרב']],
  'עציץ': [['משפך השקיה', 'השקיית עציץ במשפך'], ['צינור השקיה', 'צינור משקה עציצים']],
  'משתלה': [['מריצה', 'מריצה במשתלה'], ['עציץ', 'עציצים במשתלה']],
  'חסה': [['סלסלת ירקות טריים', 'חסה בסלסלת ירקות'], ['צב', 'צב אוכל חסה']],
  'חידה': [['סימן שאלה', 'סימן שאלה של חידה'], ['קובייה הונגרית', 'חידת קובייה הונגרית']],
  'מטוס': [['מטוס נייר מקופל', 'מטוס נייר מקופל']],
  'מסמר': [['פטיש', 'פטיש דופק מסמר'], ['ארגז כלים', 'מסמרים בארגז כלים']],
  'טונה': [['קופסת שימורים', 'קופסת טונה בשימורים'], ['חכת דיג', 'טונה על חכת דיג']],
  'מזווה': [['קופסת שימורים', 'שימורים במזווה'], ['סלסלת ירקות טריים', 'ירקות במזווה']],
  'גז': [['סיר בישול על הכיריים', 'סיר על להבת גז'], ['מצית', 'מצית גז קטנה']],
  'רשימה': [['מחברת', 'רשימה במחברת'], ['עט כדורי', 'עט כותב רשימה']],
  'מחק': [['עיפרון', 'עיפרון ומחק'], ['מחדד', 'מחדד ומחק בקלמר']],
  'קיפול': [['מטוס נייר מקופל', 'קיפול מטוס נייר'], ['ערימת מגבות נקיות', 'קיפול מגבות נקיות']],
  'שתילה': [['עציץ', 'שתילה בעציץ'], ['קלשון גינה', 'קלשון לשתילה']],
  'השקיה': [['משפך השקיה', 'משפך להשקיה'], ['עציץ', 'השקיית עציץ']],
  'הדבקה': [['פלסטר', 'הדבקת פלסטר על פצע']],
  'חרב': [['פסל פרש', 'חרב הפרש מונפת'], ['דארת\' ויידר', 'חרב אור של דארת\' ויידר']],
  'פחית': [['קוקה קולה', 'פחית קוקה קולה'], ['קופסת שימורים', 'פחית שימורים']],
  'קוף': [['טרזן', 'קוף עם טרזן'], ['ג\'ונגל', 'קוף בג\'ונגל']],
  'תחזית': [['ברק', 'תחזית ברקים'], ['קשת בענן', 'תחזית לקשת אחרי גשם']],
  'משקל': [['משקולת', 'משקולת כבדה על המשקל'], ['מאזני משפט', 'מאזניים שוקלים']],
  'דגל': [['מגן דוד כחול', 'מגן דוד כחול על דגל'], ['קפטן אמריקה', 'דגל על מגן הקפטן']],
  'אנרגיה': [['נורת חשמל', 'אנרגיית חשמל בנורה'], ['ברק', 'אנרגיית ברק בשמיים']],
  'ניסוי': [['זכוכית מגדלת', 'ניסוי תחת זכוכית מגדלת'], ['אטום', 'ניסוי באטום']],
  'כימיה': [['מבחנות מעבדה', 'מבחנות כימיה במעבדה'], ['אטום', 'אטום בכימיה']],
  'רמקול': [['אוזניות קשת', 'רמקול באוזניות'], ['מגפון כריזה', 'מגפון כרמקול נייד']],
  'בניין': [['מגדלי עזריאלי', 'בניין עזריאלי גבוה'], ['מנוף בנייה', 'מנוף בונה בניין']],
  'מספר': [['מחשבון כיס', 'מספרים במחשבון כיס'], ['טלפון חוגה', 'מספר בטלפון חוגה']],
  'שוקו': [['קרטון חלב', 'שוקו מקרטון חלב'], ['שוקולד שבור', 'שוקו משוקולד שבור']],
  'דיו': [['עט נובע', 'עט נובע מלא דיו'], ['חותמת דיו', 'חותמת בדיו']],
  'תאריך': [['מחברת', 'תאריך כתוב במחברת']],
  'סוללה': [['פנס', 'סוללות בפנס'], ['שעון מעורר', 'סוללה בשעון מעורר']],
  'כיבוי': [['כבאית אש', 'כבאית לכיבוי אש'], ['מתג תאורה', 'כיבוי אור במתג']],
  'רצפה': [['מגב ודלי', 'שטיפת רצפה במגב'], ['שואב אבק', 'שואב אבק על הרצפה']],
  'חלונות': [['בקבוק תרסיס ניקוי', 'ניקוי חלונות בתרסיס'], ['מגב ודלי', 'מגב מנקה חלונות']],
  'כדורים': [['קפסולת תרופה', 'כדורי תרופה בקפסולה'], ['טבליות ויטמין C', 'טבליות ככדורים']],
  'חבישה': [['פלסטר', 'חבישה בפלסטר'], ['יד מגובסת', 'חבישת גבס על יד']],
  'שבר': [['קביים', 'קביים אחרי שבר'], ['אמבולנס', 'אמבולנס לשבר']],
  'שקילה': [['מאזני משפט', 'שקילה במאזניים'], ['משקולת', 'שקילת משקולת']],
  'אשפוז': [['אמבולנס', 'אמבולנס לאשפוז'], ['סטטוסקופ רפואי', 'סטטוסקופ באשפוז']],
  'קנס': [['כרטיס אדום', 'כרטיס אדום כקנס'], ['בית משפט', 'קנס בבית משפט']],
  // ברק היחיד לפני כן היה מכונת שטיפת רכבים (ברק=shine); הסופה היא הברק.
  'ברק': [['סופת ברקים', 'סופת ברקים בשמיים']],
  'שבת': [['מנורת שבעת הקנים', 'נרות שבת במנורה'], ['הכותל המערבי בירושלים', 'שבת בכותל המערבי']],
  'אזעקה': [['מצלמת אבטחה', 'אזעקת מצלמת אבטחה'], ['ניידת משטרה', 'ניידת מגיעה לאזעקה']],
  'מגהץ': [['סל כביסה', 'כביסה למגהץ']],
  'מתכון': [['ספר פתוח', 'ספר מתכונים פתוח'], ['כובע שף לבן', 'מתכון של שף']],
  'חימום': [['מזגן', 'חימום במזגן'], ['מדורה', 'חימום ליד מדורה']],
  'משפחה': [['ספה בסלון', 'משפחה על הספה'], ['אוהל קמפינג משפחתי', 'משפחה באוהל קמפינג']],
  'הפגנה': [['מגפון כריזה', 'מגפון בהפגנה'], ['אפוד זוהר', 'אפוד זוהר בהפגנה']],
  'אוורור': [['מזגן', 'אוורור במזגן']],
  'תרבות': [['חזית מוזיאון עם עמודים', 'תרבות במוזיאון'], ['קלאפר קולנוע', 'תרבות קולנוע בקלאפר']],
  'עורך דין': [['בית משפט', 'עורך דין בבית משפט'], ['מאזני משפט', 'מאזני צדק של עורך דין']],
  'מחקר': [['זכוכית מגדלת', 'מחקר בזכוכית מגדלת'], ['מבחנות מעבדה', 'מחקר במעבדה']],
  'פוליסה': [['מעטפה חתומה', 'פוליסה במעטפה חתומה'], ['תיקיית מסמכים', 'פוליסה בתיקיית מסמכים']],
  'מטריה': [['מרי פופינס', 'מטריית מרי פופינס']],
  'חיית מחמד': [['קערת אוכל לכלב', 'קערת אוכל לחיית מחמד'], ['ארגז חול לחתול', 'ארגז חול לחיית מחמד']],
  'גרף': [['לוח מחיק משרדי', 'גרף על לוח מחיק'], ['מחשב נייד', 'גרף על מסך מחשב']],
  'שקפים': [['מקרן עם גרף עולה', 'שקפים במקרן'], ['לוח מחיק משרדי', 'שקפים ליד לוח מחיק']],
  'שליחה': [['תיבת דואר אדומה', 'שליחה בתיבת דואר'], ['שליח על קטנוע', 'שליח לשליחה מהירה']],
  'קבצים': [['תיקיית מסמכים', 'קבצים בתיקיית מסמכים'], ['מחשב נייד', 'קבצים במחשב נייד']],
  'ענן': [['מטוס ג\'מבו', 'מטוס מעל ענן'], ['קשת בענן', 'קשת מעל ענן']],
  'שחזור': [['מחשב נייד', 'שחזור קבצים במחשב']],
  'קינוח': [['גביע גלידה', 'גלידה לקינוח'], ['עוגת יום הולדת', 'עוגה לקינוח']],
  'תחבורה': [['אוטובוס עירוני', 'תחבורה באוטובוס עירוני'], ['רכבת נוסעים', 'תחבורה ברכבת נוסעים']],
  'נגינה': [['פסנתר כנף', 'נגינה בפסנתר כנף'], ['מקלות תיפוף', 'נגינה במקלות תיפוף']],
  'בריאות': [['טבליות ויטמין C', 'ויטמין לבריאות'], ['סלסלת ירקות טריים', 'ירקות טריים לבריאות']],
  'בייביסיטר': [['עגלת תינוק', 'בייביסיטר עם עגלת תינוק'], ['מוצץ', 'מוצץ אצל בייביסיטר']],
  'מפתח': [['מנעול ומפתח', 'מפתח במנעול'], ['מפתח מכני גדול', 'מפתח מכני גדול ביד']],
  'פקיד': [['חותמת דיו', 'חותמת פקיד בדיו'], ['קלסר משרדי', 'קלסר של פקיד']],
  'טיפ': [['קופה רושמת', 'טיפ ליד הקופה'], ['שתי כוסות יין אדום', 'טיפ במסעדה עם יין']],
  'החלפה': [['קולב', 'החלפת בגד על קולב'], ['שקית קניות מלאה', 'החלפה בחנות עם שקית']],
  'מתיחות': [['מזרן יוגה מגולגל', 'מתיחות על מזרן יוגה'], ['נעלי ריצה ספורטיביות', 'מתיחות בנעלי ריצה']],
  'פן': [['מכונת תספורת', 'פן ליד מכונת תספורת'], ['מסרק', 'מסרק אחרי פן']],
  'חיות': [['ג\'ונגל', 'חיות בג\'ונגל'], ['פיל', 'פיל בין החיות']],
  'התנעה': [['צרור מפתחות', 'מפתח להתנעה'], ['מכונית חיפושית', 'התנעת מכונית חיפושית']],
  'פוליש': [['מכונת שטיפת רכבים', 'פוליש לרכב במכונת שטיפה'], ['בקבוק תרסיס ניקוי', 'תרסיס פוליש לניקוי']],
  // country branches: sole landmark candidate gets an apt second root
  'צרפת': [['מונה ליזה', 'מונה ליזה בצרפת']],
  'מצרים': [['הפירמידות בגיזה', 'פירמידות במצרים']],
  'אוסטרליה': [['קנגורו אוסטרלי', 'קנגורו באוסטרליה']],
  'קנדה': [['מפלי מים', 'מפלי ניאגרה בקנדה']],
  'אפריקה': [['ג\'ירפה', 'ג\'ירפה באפריקה']],
  'רוסיה': [['בובת מטריושקה מעץ', 'מטריושקה מרוסיה']],
  // explanations for pairs newly chosen after merges (held-out3/4 flips)
  'קסדה': [['אופנוע הארלי', 'קסדה על רוכב הארלי']],
  'משחק': [['דומינו', 'משחק דומינו בשורה']],
  'שפה': [['ספר פתוח', 'ספר פתוח בשפה החדשה']],
  'אריזה': [['סלוטייפ', 'סלוטייפ סוגר אריזה']],
  'גלאי עשן': [['אוהל טיפי אינדיאני', 'עשן יוצא מראש הטיפי — גלאי עשן']],
  // orphan explanations that are apt connections (bridge = connection)
  'קשרים': [['גשר הזהב בסן פרנסיסקו', 'גשר הזהב מחבר קשרים']],
};

const byId = new Map(CURATED_USER_REPOSITORY_SEED.map(x => [x.id, x]));
const discarded = [...DISCARDED_STAGED_IDS];
const discardedSet = new Set(discarded);
let mergedKw = 0, mergedExpl = 0, newlyDiscarded = 0;
for (const [keeperId, dropId] of Object.entries(MERGES)) {
  const keeper = byId.get(keeperId), drop = byId.get(dropId);
  if (!keeper || !drop) throw new Error(`merge pair missing: ${keeperId} <- ${dropId}`);
  const dropSet = new Set(DROP_ON_MERGE[dropId] || []);
  keeper.keywords = keeper.keywords || [];
  keeper.contextExplanations = keeper.contextExplanations || {};
  for (const kw of drop.keywords || []) {
    if (dropSet.has(kw)) continue;
    if (!keeper.keywords.includes(kw)) { keeper.keywords.push(kw); mergedKw++; }
    if (!keeper.contextExplanations[kw] && drop.contextExplanations?.[kw]) {
      keeper.contextExplanations[kw] = drop.contextExplanations[kw]; mergedExpl++;
    }
  }
  if (!discardedSet.has(dropId)) { discarded.push(dropId); discardedSet.add(dropId); newlyDiscarded++; }
}

const liveByTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (discardedSet.has(item.id)) continue;
  if (!liveByTitle.has(item.title)) liveByTitle.set(item.title, []);
  liveByTitle.get(item.title).push(item);
}
let addedKw = 0, addedExpl = 0;
for (const [branch, pairs] of Object.entries(ADDITIONS)) {
  for (const [title, sentence] of pairs) {
    const items = liveByTitle.get(title);
    if (!items) throw new Error(`root title not found live: ${title} (branch ${branch})`);
    for (const item of items) {
      item.keywords = item.keywords || [];
      if (!item.keywords.includes(branch)) { item.keywords.push(branch); addedKw++; }
      item.contextExplanations = item.contextExplanations || {};
      if (!item.contextExplanations[branch]) { item.contextExplanations[branch] = sentence; addedExpl++; }
    }
  }
}
let removedKw = 0;
for (const [title, branches] of Object.entries(REMOVALS)) {
  for (const item of liveByTitle.get(title) || []) {
    const before = (item.keywords || []).length;
    item.keywords = (item.keywords || []).filter(k => !branches.includes(k));
    removedKw += before - item.keywords.length;
  }
}
console.log(`merges: ${Object.keys(MERGES).length} pairs, keywords unioned ${mergedKw}, explanations unioned ${mergedExpl}, newly discarded ${newlyDiscarded}`);
console.log(`additions: keywords ${addedKw}, explanations ${addedExpl}; removals: ${removedKw}`);

const seedPath = new URL('../src/data/curatedUserRepositorySeed.js', import.meta.url);
let src = readFileSync(seedPath, 'utf8');
function replaceArray(src, marker, value) {
  const start = src.indexOf(marker);
  if (start < 0) throw new Error(`marker not found: ${marker}`);
  const arrStart = src.indexOf('[', start);
  let depth = 0, end = -1, inStr = false, esc = false;
  for (let i = arrStart; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === '[') depth++;
    else if (c === ']') { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) throw new Error(`array end not found: ${marker}`);
  return src.slice(0, arrStart) + JSON.stringify(value, null, 2) + src.slice(end + 1);
}
src = replaceArray(src, 'export const CURATED_USER_REPOSITORY_SEED = ', CURATED_USER_REPOSITORY_SEED);
src = replaceArray(src, 'export const DISCARDED_STAGED_IDS = ', discarded);
writeFileSync(seedPath, src);
console.log('seed rewritten');

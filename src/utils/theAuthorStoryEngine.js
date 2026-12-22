/**
 * The Author (הסופר) — מנוע סיפור דרך מהודק לפי תקן לירי
 * (.agents/rules/story-construction-rules.md):
 *
 * הסיפור הוא סיטואציה משולבת אחת, לא מניית תחנות ולא מניית
 * חפצים מוחזקים: העוגנים פועלים זה עם זה וזה על זה בתוך הסצנה
 * (אדם נוהג ברכב, חיה אוכלת, דמות מצלצלת בטלפון, חפצים בתוך
 * בקבוק/על שולחן). לפחות אינטראקציה אחת אמיתית בין עוגנים;
 * "החזקתי X, Y, Z" כמבנה יחיד הוא מנייה, לא סיטואציה — אסור.
 * העוגנים מתאחדים לתפקידים ומסודרים מחדש לטובת הסצנה: אנשים
 * יחד כנושא, רכב ככלי, מקום כרקע, טבע כתואר, חפץ כמושא/אביזר.
 * בלי פועל לכל תחנה, בלי הסבר שזור ובלי "ומיד נזכרת".
 *
 * תקן הזהב של לירי (2026-12-22):
 * עוגנים: פרארי, שמש, רונאלדו, ים, סטיב גובס
 * סיפור: "רונאלדו וסטיב גובס נהגו בפרארי בים השמשי" — 7 מילים.
 *
 * תקציב קשיח: כ-1.5 מילים לעוגן, עד ~9 מילים ל-5 עוגנים.
 * כל עוגן חייב להופיע בצורה מזוהה (שם מלא או מילתו המובהקת).
 * צירוף מובהק לא מקוצר למילת הראש הגנרית (טלפון חוגה לא "טלפון",
 * שעון חול לא "שעון"). מושא מיודע מקבל "את" ("הניחה את החוט,
 * המדחן והפופקורן"); כש"את" + יידוע היו חורגים מהתקציב או דוחקים
 * שם מובהק, הרשימה נשארת לא־מיודעת ותקינה ("הניחה חוט, מדחן
 * ופופקורן על שעון החול") — לעולם לא מושא מיודע בלי "את".
 * רשימה ארוכה מ-7 מתחלקת לסצנות קצרות באותו תקציב.
 */

import { getGeminiApiKey } from './geminiLiveEngine.js';

// ============================================================================
// תקציב מילים קשיח
// ============================================================================
export const STORY_BUDGET = {
  // כ-1.5 מילים לעוגן: העוגן עצמו + חלקו בפועל/מילת היחס המשותפים.
  WORDS_PER_ITEM: 1.5,
  // תקרה למשפט/סצנה בודדת (7 עוגנים).
  SENTENCE_CEILING: 12,
  // עד 7 עוגנים — סצנה אחת.
  MAX_ITEMS_PER_SENTENCE: 7,
  // מעל 7 — סצנות מאוזנות של כ-5.
  CHUNK_TARGET: 5,
};

// מחרוזות שאסור שיופיעו בסיפור: שרידי מנוע התחנות הישן והסבר שזור.
export const FORBIDDEN_STORY_STRINGS = ['ומיד נזכרת', 'הסימן החזותי', 'רואים אותו', 'המסע מתחיל ב'];

export function countStoryWords(text = '') {
  const clean = String(text || '').trim();
  return clean ? clean.split(/\s+/).length : 0;
}

// גדלי הצ'אנקים (מספר עוגנים לסצנה) לרשימה באורך n.
export function storyChunkSizes(n = 0) {
  if (!n || n < 1) return [];
  if (n <= STORY_BUDGET.MAX_ITEMS_PER_SENTENCE) return [n];
  const chunks = Math.ceil(n / STORY_BUDGET.CHUNK_TARGET);
  const base = Math.floor(n / chunks);
  const extra = n % chunks;
  return Array.from({ length: chunks }, (_, i) => base + (i < extra ? 1 : 0));
}

const GENERIC_HEADS = new Set([
  'קופסת', 'קופסה', 'בקבוק', 'כוס', 'ספל', 'צלחת', 'שקית', 'ארגז', 'צנצנת',
  'עץ', 'מגדל', 'הר', 'פסל', 'תמונת', 'תמונה', 'סמל', 'אייקון',
  'תבנית', 'אשכול', 'חריץ', 'קערת', 'סלסלת', 'זר', 'שק', 'חבילת', 'מכונת', 'תיקיית', 'מד',
]);
// צירופים שהמילה השנייה בהם היא הזהות: קיצור למילת הראש מטשטש
// את העוגן (טלפון חוגה -> "טלפון", שעון חול -> "שעון") ואסור.
const KEEP_COMPOUND_REGEX = /^(משקפי שמש|בית חולים|בית קפה|כדור פורח|לחיצת ידיים|שעון מעורר|שעון חול|שעון יד|שעון קיר|שעון כיס|טלפון חוגה|טלפון נייד|מברשת שיניים|מכונת כביסה|כרטיס אשראי|מפתח ברגים|סכין גילוח|חכת דיג|שק שינה|נייר דבק|ארגז כלים|בדיקת דם|סדרת אנימציה|הבית הלבן|הכותל המערבי|החומה הסינית|גביע זהב|שטיח אדום|לב שבור|בועת מחשבה|סימן שאלה|שלט עצור|מד חום)/;

// הצורה הקצרה המובהקת של עוגן: "קופסת שימורים" -> "שימורים",
// "מקרן עם גרף עולה" -> "מקרן", "עץ דקל" -> "דקל".
// דמות נשארת בשמה המלא (עד 2 מילים) — היא נושא הסצנה.
export function shortAnchorForm(label = '', role = '') {
  const words = String(label || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words[0] || '';
  if (role === 'actor') return words[1] === 'עם' ? words[0] : words.slice(0, 2).join(' ');
  if (KEEP_COMPOUND_REGEX.test(words.join(' '))) return words.slice(0, 2).join(' ');
  if (GENERIC_HEADS.has(words[0])) return words[1];
  return words[0];
}

// תקציב המילים לסצנה אחת: כ-1.5 לעוגן + פועל, אך לא פחות
// מהצורות הקצרות של העוגנים עצמם + פועל — עוגן לא נעלם לעולם.
export function storyWordBudget(labels = []) {
  const n = labels.length;
  if (!n) return 0;
  const shortWords = labels.reduce(
    (sum, label) => sum + countStoryWords(shortAnchorForm(label, classifyLabel(label))), 0);
  return Math.max(shortWords + 1, Math.min(STORY_BUDGET.SENTENCE_CEILING, Math.ceil(STORY_BUDGET.WORDS_PER_ITEM * n) + 1));
}

export function splitStorySentences(story = '') {
  return String(story || '').split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
}

// אכיפת התקציב: מספר סצנות כנדרש, וכל סצנה בתקציב הצ'אנק שלה.
export function validateStoryBudget(story = '', labels = []) {
  labels = dedupeAnchorLabels(labels);
  const sentences = splitStorySentences(story);
  const sizes = storyChunkSizes(labels.length);
  if (sentences.length !== sizes.length) return false;
  let offset = 0;
  for (let i = 0; i < sizes.length; i++) {
    const chunkLabels = labels.slice(offset, offset + sizes[i]);
    if (countStoryWords(sentences[i]) > storyWordBudget(chunkLabels)) return false;
    offset += sizes[i];
  }
  return true;
}

export function hasForbiddenStoryString(story = '') {
  const text = String(story || '');
  return FORBIDDEN_STORY_STRINGS.some(s => text.includes(s));
}

const COMPOUND_KEEP_REGEX = /סדרת אנימציה|בדיקת דם|בית חולים|הבית הלבן|שק כסף|לחיצת ידיים|קפה חם|פחית קולה|כיכר לחם|כרטיס אשראי|פנקס המחאות|מגדל פיזה|מגדל אייפל|הכותל המערבי|החומה הסינית|מכונת כביסה|משאבת דלק|סכין גילוח|שקע חשמל|רולר צביעה|שעון מעורר|שעון חול|שעון קיר|טלפון חוגה|שטיח אדום|גביע זהב|שלט עצור|סימן שאלה|בועת מחשבה|לב שבור|בוגר אוניברסיטה|ארגז כלים|מברשת שיניים|מפתח ברגים|מד חום|אופנוע הארלי|מטוס ג'מבו|כדור פורח|גולגולת ועצמות|נייר דבק|חכת דיג|שק שינה|סופר מריו|הענק הירוק|מר בין|צ'רלי צ'פלין|מייקל ג'ורדן|פרדי מרקיורי|ביל גייטס|בובספוג|פו הדב|מיקי מאוס|דונלד דאק|קפטן אמריקה|איירון מן|הומר סימפסון|איש העטלף|איש הפלדה|הר פוג'י|פסל דוד|פסל החושב/;

export function simplifyMnemonicTerm(raw = '') {
  let text = String(raw || '').trim();
  if (!text) return '';

  text = text
    .replace(/\([^)]*\)/g, '')
    .replace(/דמויות\s*תרבות.*/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';

  if (/סדרת\s*אנימציה/.test(text)) return 'סדרת אנימציה';
  if (/מונית\s*פנויה/.test(text)) return 'מונית פנויה';
  if (/עבדים|פירמידות|פירמידה/.test(text)) return 'פירמידות';
  if (/בדיקת\s*דם/.test(text)) return 'בדיקת דם';
  if (/ארגז\s*כלים/.test(text)) return 'ארגז כלים';
  if (/כיכר\s*לחם/.test(text)) return 'לחם';
  if (/כרטיס\s*אשראי/.test(text)) return 'אשראי';
  if (/פנקס\s*המחאות|צ'קים/.test(text)) return "צ'קים";
  if (/שעון\s*מעורר/.test(text)) return 'שעון מעורר';
  // צירוף מובהק נשמר שלם: שעון חול לא "שעון", טלפון חוגה לא "טלפון".
  if (/שעון\s*חול/.test(text)) return 'שעון חול';
  if (/שעון\s*קיר/.test(text)) return 'שעון קיר';
  if (/טלפון\s*חוגה/.test(text)) return 'טלפון חוגה';
  if (/נייר\s*דבק|סלוטייפ|מסקינטייפ/.test(text)) return 'נייר דבק';
  if (/מגדל\s*פיזה/.test(text)) return 'פיזה';
  if (/מגדל\s*אייפל/.test(text)) return 'אייפל';
  if (/הכותל\s*המערבי/.test(text)) return 'הכותל';
  if (/החומה\s*הסינית/.test(text)) return 'החומה הסינית';
  if (/אופנוע\s*הארלי/.test(text)) return 'אופנוע';

  if (COMPOUND_KEEP_REGEX.test(text)) {
    return text;
  }

  const words = text.split(/\s+/).filter(Boolean);
  const sliced = words.slice(0, 2);
  // לעולם לא לחתוך ביטוי כך שיסתיים במילת יחס תלויה (כמו "פאזל עם" מתוך "פאזל עם חתיכה חסרה")!
  const DANGLING_PREPS = new Set(['עם', 'של', 'על', 'את', 'אל', 'מן', 'ללא', 'בלי', 'בתוך', 'ליד', 'בין', 'תחת', 'מעל', 'מול', 'אצל', 'כמו']);
  if (sliced.length === 2 && DANGLING_PREPS.has(sliced[1])) {
    return sliced[0];
  }
  return sliced.join(' ');
}

// ============================================================================
// זיהוי תפקידים: לכל עוגן תפקיד תחבירי שונה ככל האפשר
// ============================================================================
// ============================================================================
// תפקידים בסצנה: נושא / כלי / רקע / תואר / מושא
// ============================================================================
const ACTOR_REGEX = /בובספוג|דרקולה|סופר\s*מריו|מריו|סוניק|פיקאצ'ו|מר\s*בין|צ'רלי\s*צ'פלין|צפלין|איינשטיין|הענק\s*הירוק|האלק|שוורצנגר|מייקל\s*ג'ורדן|ג'ורדן|באטמן|איש\s*העטלף|סופרמן|איש\s*הפלדה|ספיידרמן|איירון\s*מן|קפטן\s*אמריקה|שרק|דונלד\s*דאק|מיקי\s*מאוס|פו\s*הדב|פינוקיו|מיניונים|סקובי|גולום|ברבי|הומר\s*סימפסון|רונלד\s*מקדונלד|הלו\s*קיטי|פרדי\s*מרקיורי|ביל\s*גייטס|גייטס|מרילין\s*מונרו|הארי\s*פוטר|דמבלדור|הגרינץ'|ג'וקר|דדפול|וונדר\s*וומן|סטיב\s*ג'ובס|סטיב\s*גובס|ג'ובס|גובס|אלביס|טראמפ|אובמה|ביבי|הרצל|נפוליאון|שייקספיר|שרלוק|פרנקנשטיין|טרזן|פופאי|באגס\s*באני|מסי|רונאלדו|רונלדו|מרי\s*פופינס|פופינס|(?:^|\s)(?:לוחם|אביר|חייל|חיילת|שוטר|שוטרת|רופא|רופאה|תינוק|צנחן|ליצן|מתאגרף|תרמילאי|מלאך|הורים|אינסטלטור|חשמלאי|נגר|שף|טבח|נהג|טייס|קברניט|מורה|מוזיקאי|זמר|זמרת|שחקן|ילד|ילדה|איש|אישה)(?:\s|$)/;
const FEMALE_ACTOR_REGEX = /ברבי|מרילין|וונדר\s*וומן|הלו\s*קיטי|חיילת|שוטרת|רופאה|זמרת|ילדה|אישה|מיני\s*מאוס|פופינס|^(פרה|ג'ירפה|יונה|זיקית|חיפושית|צפרדע|תרנגולת)(\s|$)/;

const ANIMAL_REGEX = /(?:^|\s)(?:תרנגול|צפרדע|דרקון|אריה|נמר|כריש|דולפין|לווייתן|ינשוף|נשר|יונה|גמל|סוס|ג'ירפה|פיל|קוף|כלב|חתול|זיקית|חיפושית|עקרב|נחש|צב|דוב|פרה|שועל|זאב|פינגווין|תוכי|עטלף|דג|ציפור|פרפר|דבורה|עכביש|ארנב|עכבר)(?:ים|ות|ה)?(?:\s|$)/;
const MOUNT_REGEX = /סוס|גמל|פיל|דרקון/;

const VEHICLE_AIR_REGEX = /מטוס|מסוק|חללית|טיל|כדור\s*פורח|שאטל/;
const VEHICLE_SEA_REGEX = /ספינה|אונייה|אוניה|יאכטה|סירה|גונדולה|צוללת|ג'ט\s*סקי/;
const VEHICLE_LAND_REGEX = /פרארי|למבורגיני|פורשה|טסלה|מכונית|רכב|אופנוע|אופניים|רכבת|משאית|ג'יפ|מונית|קורקינט|כרכרה|דחפור|אוטובוס|טרקטור/;
const VEHICLE_RIDE_REGEX = /אופנוע|אופניים|קורקינט/;
const VEHICLE_DRIVE_REGEX = /פרארי|למבורגיני|פורשה|טסלה|מכונית|ג'יפ|מונית/;

// טבע שהופך לתואר של המקום: ים + שמש -> "בים השמשי".
const NATURE_ADJECTIVES = {
  'שמש': ['שמשי', 'שמשית'],
  'גשם': ['גשום', 'גשומה'],
  'שלג': ['מושלג', 'מושלגת'],
  'קרח': ['קפוא', 'קפואה'],
  'ענן': ['מעונן', 'מעוננת'],
  'עננים': ['מעונן', 'מעוננת'],
  'כוכב': ['מנצנץ', 'מנצנצת'],
  'כוכבים': ['מנצנץ', 'מנצנצת'],
  'ירח': ['מואר', 'מוארת'],
  'אש': ['בוער', 'בוערת'],
  'להבה': ['בוער', 'בוערת'],
  'רוח': ['סוער', 'סוערת'],
};
const NATURE_NOUN_REGEX = /^(קשת|ברק|רעם|רעמים|ערפל|שקיעה|זריחה|חושך|אור)$/;

const LOCATION_REGEX = /(?:^|\s)(?:פירמידות|הבית\s*הלבן|פיזה|אייפל|קוליסאום|הכותל|החומה\s*הסינית|עזריאלי|טירה|ארמון|מוסך|בנק|מרפאה|בית\s*חולים|בית\s*קפה|סופר|מספרה|חוף|מדבר|יער|ג'ונגל|גינה|פארק|ים|אגם|נהר|מפל|מפלי|אי|עיר|כפר|רחוב|כביש|שוק|חנות|תחנה|נמל|שדה|משרד|כיתה|אולם|חדר|בית|מערה|מנהרה|איגלו|מגדלור|גשר|הר|גבעה|בריכה|מסעדה|מאפייה|קרח|שלג)(?:\s|$)/;
const TREE_REGEX = /^(עץ|דקל|אלון|אורן|תמר|ברוש|זית)(\s|$)/;
const EVENT_REGEX = /^(ישיבה|פגישה|הרצאה|שיעור|כנס|טקס|חתונה|מסיבה|הופעה|קונצרט|אספה|מבחן)(\s|$)/;
const WEARABLE_REGEX = /משקפי|משקפיים|כובע|חולצה|מעיל|שמלה|מכנס|נעליים|נעל|גרביים|צעיף|כפפות|שעון\s*יד|צמיד|שרשרת|טבעת|עניבה|מדליה|כתר|מגבת/;
const INSTRUMENT_REGEX = /גיטרה|כינור|פסנתר|חליל|תוף|חצוצרה|מפוחית|אקורדיון/;
const FOOD_REGEX = /(?:^|\s)(?:לחם|חלה|פיצה|המבורגר|פסטה|ספגטי|שניצל|עוגה|שוקולד|גלידה|תפוח|בננה|דונאט|סלט|גבינה|סטייק|בשר|עגבניות|ביצים|פירות|ירקות)(?:\s|$)/;
const DRINK_REGEX = /(?:^|\s)(?:קפה|אספרסו|מרק|תה|מים|יין|בירה|פחית|קולה|מיץ|שייק)(?:\s|$)/;
const CONTAINER_REGEX = /^(תיק|מזוודה|תרמיל|ילקוט|קופסת|קופסה|ארגז|צנצנת|שקית|תיקייה|קלסר)(\s|$)/;

function classifyLabel(label = '', category = '') {
  const cat = String(category || '');
  const words = String(label || '').trim().split(/\s+/).filter(Boolean);
  const head = GENERIC_HEADS.has(words[0]) && words[1] ? words[1] : (words[0] || '');
  if (/^(כובע|חולצה|מעיל|שמלה|משקפי|משקפיים)/.test(label)) return 'wearable';
  if (ACTOR_REGEX.test(label) || /דמויות|אישים|סלבס|אינטראקציות/.test(cat)) return 'actor';
  if (VEHICLE_AIR_REGEX.test(head) || VEHICLE_SEA_REGEX.test(head) || VEHICLE_LAND_REGEX.test(head) || /^כדור פורח/.test(label) || /כלי\s*תחבורה/.test(cat)) return 'vehicle';
  if (ANIMAL_REGEX.test(label)) return 'animal';
  if (words.length === 1 && (NATURE_ADJECTIVES[head] || NATURE_NOUN_REGEX.test(head))) return 'nature';
  if (TREE_REGEX.test(label)) return 'place';
  if (EVENT_REGEX.test(label)) return 'event';
  if (INSTRUMENT_REGEX.test(label)) return 'instrument';
  if (WEARABLE_REGEX.test(label)) return 'wearable';
  if (DRINK_REGEX.test(head)) return 'drink';
  if (FOOD_REGEX.test(head) || /(סושי|חביתה|כריך|טוסט)/.test(label) || /^(לימון|תפוז|אבטיח|מלון|אגס|אפרסק|ענבים|תות|אננס|מנגו|אבוקדו|מלפפון|גזר|תירס|אורז|ביצה|חביתה|כריך|טוסט|סושי|גלידה)$/.test(head) || /מאכלים\s*ומאפים/.test(cat)) return 'food';
  if (LOCATION_REGEX.test(label) || /מבנים,\s*אתרים\s*וציוני\s*דרך/.test(cat)) return 'location';
  return 'object';
}

// רמזי פועל לחפץ: [regex, גוף ראשון, יחיד, רבים, מילת יחס למושא]
const CLAUSE_HINTS = [
  [/משקפי|משקפיים/, 'הרכבתי', 'הרכיב', 'הרכיבו', ''],
  [/כובע|חולצה|מעיל|שמלה|מכנס|נעליים|נעל|גרביים|צעיף|כפפות/, 'לבשתי', 'לבש', 'לבשו', ''],
  [/שעון\s*יד|צמיד|שרשרת|טבעת|עניבה|מדליה|כתר/, 'ענדתי', 'ענד', 'ענדו', ''],
  [/מגבת/, 'התנגבתי', 'התנגב', 'התנגבו', 'ב'],
  [/מטרייה/, 'פתחתי', 'פתח', 'פתחו', ''],
  [/תיקייה|קלסר|מסמכים/, 'תייקתי', 'תייק', 'תייקו', 'ב'],
  [/תיק|מזוודה|תרמיל|ילקוט/, 'נשאתי', 'נשא', 'נשאו', ''],
  [/קופסת|קופסה|ארגז|צנצנת/, 'פתחתי', 'פתח', 'פתחו', ''],
  [/שירה|מוזיקה|מנגינה/, 'שמעתי', 'שמע', 'שמעו', ''],
  [/^(שיר)(\s|$)/, 'שמעתי', 'שמע', 'שמעו', ''],
  [/שיחה/, 'ניהלתי', 'ניהל', 'ניהלו', ''],
  [/חופשה|טיול/, 'יצאתי', 'יצא', 'יצאו', 'ל'],
  [/פרח|ורד|חמנייה|חמניות/, 'הרחתי', 'הריח', 'הריחו', ''],
  [/צמח|עציץ/, 'השקיתי', 'השקה', 'השקו', ''],
  [/מספריים/, 'גזרתי', 'גזר', 'גזרו', 'ב'],
  [/מפתח\s*שוודי|מברג|פטיש|מסור|מקדחה|מפתח\s*ברגים/, 'השתמשתי', 'השתמש', 'השתמשו', 'ב'],
  [/מצלמה/, 'צילמתי', 'צילם', 'צילמו', 'ב'],
  [/טלפון|סמארטפון/, 'צלצלתי', 'צלצל', 'צלצלו', 'ב'],
  [/מקרן/, 'הקרנתי', 'הקרין', 'הקרינו', 'ב'],
  [/מעטפה/, 'שלחתי', 'שלח', 'שלחו', ''],
  [/כפתור/, 'תפרתי', 'תפר', 'תפרו', ''],
  [/(?:^|\s)(?:עט|עיפרון)(?:\s|$)/, 'כתבתי', 'כתב', 'כתבו', 'ב'],
  [/לוח/, 'כתבתי', 'כתב', 'כתבו', 'על'],
  [/מקלדת/, 'הקלדתי', 'הקליד', 'הקלידו', 'ב'],
  [/מחשבון/, 'חישבתי', 'חישב', 'חישבו', 'ב'],
  [/מחשב|לפטופ/, 'עבדתי', 'עבד', 'עבדו', 'על'],
  [/מחברת/, 'כתבתי', 'כתב', 'כתבו', 'ב'],
  [/^(ספר)(\s|$)|עיתון|מגזין/, 'קראתי', 'קרא', 'קראו', 'ב'],
  [/כדור/, 'שיחקתי', 'שיחק', 'שיחקו', 'ב'],
  [/מיקרופון/, 'שרתי', 'שר', 'שרו', 'ב'],
  [/מטאטא/, 'טאטאתי', 'טאטא', 'טאטאו', 'ב'],
  [/מגהץ/, 'גיהצתי', 'גיהץ', 'גיהצו', 'ב'],
  [/מכונת\s*כביסה|מכונת\s*תפירה/, 'הפעלתי', 'הפעיל', 'הפעילו', ''],
  [/מחט/, 'תפרתי', 'תפר', 'תפרו', 'ב'],
  [/סכין\s*גילוח/, 'התגלחתי', 'התגלח', 'התגלחו', 'ב'],
  [/מברשת\s*שיניים/, 'צחצחתי', 'צחצח', 'צחצחו', 'ב'],
  [/שעון\s*מעורר/, 'התעוררתי', 'התעורר', 'התעוררו', 'מ'],
  [/שעון/, 'הבטתי', 'הביט', 'הביטו', 'ב'],
  [/מיטה/, 'נרדמתי', 'נרדם', 'נרדמו', 'ב'],
  [/כרית/, 'ישנתי', 'ישן', 'ישנו', 'על'],
  [/אוהל|שק\s*שינה/, 'ישנתי', 'ישן', 'ישנו', 'ב'],
  [/סולם/, 'טיפסתי', 'טיפס', 'טיפסו', 'על'],
  [/חכת\s*דיג|חכה/, 'דגתי', 'דג', 'דגו', 'ב'],
  [/מכחול|רולר\s*צביעה|צבע/, 'צבעתי', 'צבע', 'צבעו', 'ב'],
  [/חותמת/, 'החתמתי', 'החתים', 'החתימו', 'ב'],
  [/כספומט/, 'משכתי', 'משך', 'משכו', 'מ'],
  [/אשראי|כרטיס/, 'שילמתי', 'שילם', 'שילמו', 'ב'],
  [/מזרק|סטטוסקופ|מדחום|מד\s*חום/, 'נבדקתי', 'נבדק', 'נבדקו', 'ב'],
  [/סבון|שמפו/, 'התקלחתי', 'התקלח', 'התקלחו', 'עם'],
  [/מפה|מצפן/, 'ניווטתי', 'ניווט', 'ניווטו', 'ב'],
  [/משקפת/, 'השקפתי', 'השקיף', 'השקיפו', 'ב'],
  [/דרכון/, 'טסתי', 'טס', 'טסו', 'עם'],
  [/משאבת\s*דלק/, 'תדלקתי', 'תדלק', 'תדלקו', 'ב'],
  [/תחמושת/, 'טענתי', 'טען', 'טענו', ''],
  [/חרב|רובה|אקדח|מגן/, 'אחזתי', 'אחז', 'אחזו', 'ב'],
  [/בלון/, 'ניפחתי', 'ניפח', 'ניפחו', ''],
  [/מצית/, 'הדלקתי', 'הדליק', 'הדליקו', ''],
  [/רמזור|תמרור/, 'הדלקתי', 'הדליק', 'הדליקו', ''],
  [/לחיצת ידיים/, 'לחצתי', 'לחץ', 'לחצו', ''],
  [/קלפי/, 'שיחקתי', 'שיחק', 'שיחקו', 'ב'],
  [/מגש/, 'הגשתי', 'הגיש', 'הגישו', ''],
  [/^(נר)(\s|$)|פנס|מנורה|מנורת|גפרור/, 'הדלקתי', 'הדליק', 'הדליקו', ''],
  [/מטען/, 'חיברתי', 'חיבר', 'חיברו', ''],
  [/שקע/, 'חיברתי', 'חיבר', 'חיברו', 'ל'],
  [/מפתח/, 'השתמשתי', 'השתמש', 'השתמשו', 'ב'],
  [/דלת|חלון|שער/, 'פתחתי', 'פתח', 'פתחו', ''],
  [/כיסא|ספסל/, 'ישבתי', 'ישב', 'ישבו', 'על'],
  [/שולחן/, 'ישבתי', 'ישב', 'ישבו', 'ליד'],
  [/גשר/, 'חציתי', 'חצה', 'חצו', ''],
  [/בריכה|אגם/, 'שחיתי', 'שחה', 'שחו', 'ב'],
  [/מדורה/, 'התחממתי', 'התחמם', 'התחממו', 'ליד'],
  [/בקבוק/, 'פתחתי', 'פתח', 'פתחו', ''],
  [/מקרר/, 'פתחתי', 'פתח', 'פתחו', ''],
  [/מכונת|מצנם|טוסטר|תנור|מיקרוגל|קומקום/, 'הפעלתי', 'הפעיל', 'הפעילו', ''],
  [/מצבר|סוללה|סוללות/, 'החלפתי', 'החליף', 'החליפו', ''],
];

function hintFor(label) {
  for (const [test, first, sing, plural, prep] of CLAUSE_HINTS) {
    if (test.test(label)) return { first, sing, plural, prep };
  }
  return null;
}

const FEMALE_VERB = {
  'נהג': 'נהגה', 'נסע': 'נסעה', 'טס': 'טסה', 'הפליג': 'הפליגה', 'רכב': 'רכבה',
  'אכל': 'אכלה', 'שתה': 'שתתה', 'לבש': 'לבשה', 'הרכיב': 'הרכיבה', 'ניגן': 'ניגנה',
  'ביקר': 'ביקרה', 'נכנס': 'נכנסה', 'הלך': 'הלכה', 'עמד': 'עמדה', 'רץ': 'רצה',
  'שמע': 'שמעה', 'קרא': 'קראה', 'נשא': 'נשאה', 'יצא': 'יצאה', 'ישב': 'ישבה',
  'החזיק': 'החזיקה', 'פגש': 'פגשה', 'ליטף': 'ליטפה', 'נשען': 'נשענה', 'לקח': 'לקחה', 'פתח': 'פתחה',
  'צלצל': 'צלצלה', 'הקרין': 'הקרינה', 'שלח': 'שלחה', 'תפר': 'תפרה', 'כתב': 'כתבה', 'הפעיל': 'הפעילה', 'הניח': 'הניחה',
  'שיחק': 'שיחקה', 'צילם': 'צילמה', 'שר': 'שרה', 'השתמש': 'השתמשה', 'עבד': 'עבדה', 'חישב': 'חישבה',
};

function pickVerb(forms, mode) {
  if (mode === 'first') return forms.first;
  if (mode === 'plural') return forms.plural;
  if (mode === 'fem') return FEMALE_VERB[forms.sing] || `${forms.sing}ה`;
  return forms.sing;
}

// הפועל העיקרי של הסצנה ומילת היחס למושא שלו, לפי תפקיד העוגן הראשי.
function primaryVerb(node, mode) {
  const { label, role } = node;
  let forms = null;
  let prep = '';
  if (role === 'vehicle' || node.mount) {
    if (VEHICLE_AIR_REGEX.test(label)) forms = { first: 'טסתי', sing: 'טס', plural: 'טסו' };
    else if (VEHICLE_SEA_REGEX.test(label)) forms = { first: 'הפלגתי', sing: 'הפליג', plural: 'הפליגו' };
    else if (node.mount || VEHICLE_RIDE_REGEX.test(label)) forms = { first: 'רכבתי', sing: 'רכב', plural: 'רכבו' };
    else if (VEHICLE_DRIVE_REGEX.test(label)) forms = { first: 'נהגתי', sing: 'נהג', plural: 'נהגו' };
    else forms = { first: 'נסעתי', sing: 'נסע', plural: 'נסעו' };
    prep = (node.mount || VEHICLE_RIDE_REGEX.test(label)) ? 'על' : 'ב';
  } else if (role === 'instrument') {
    forms = { first: 'ניגנתי', sing: 'ניגן', plural: 'ניגנו' }; prep = 'ב';
  } else if (role === 'drink') {
    forms = { first: 'שתיתי', sing: 'שתה', plural: 'שתו' };
  } else if (role === 'food') {
    forms = { first: 'אכלתי', sing: 'אכל', plural: 'אכלו' };
  } else if (role === 'wearable') {
    const hint = hintFor(label);
    forms = hint || { first: 'לבשתי', sing: 'לבש', plural: 'לבשו' };
    prep = hint ? hint.prep : '';
  } else if (role === 'event') {
    forms = { first: 'נכנסתי', sing: 'נכנס', plural: 'נכנסו' }; prep = 'ל';
  } else if (role === 'location') {
    forms = { first: 'ביקרתי', sing: 'ביקר', plural: 'ביקרו' }; prep = 'ב';
  } else if (role === 'place') {
    forms = { first: 'נשענתי', sing: 'נשען', plural: 'נשענו' }; prep = 'על';
  } else if (role === 'nature') {
    forms = { first: 'עמדתי', sing: 'עמד', plural: 'עמדו' }; prep = 'ב';
  } else if (role === 'animal') {
    forms = { first: 'ליטפתי', sing: 'ליטף', plural: 'ליטפו' }; prep = 'את';
  } else if (role === 'actor') {
    forms = { first: 'פגשתי', sing: 'פגש', plural: 'פגשו' }; prep = 'את';
  } else {
    const hint = hintFor(label);
    if (hint) { forms = hint; prep = hint.prep; }
    else forms = { first: 'לקחתי', sing: 'לקח', plural: 'לקחו' };
  }
  return { verb: pickVerb(forms, mode), prep };
}

// חפצים קבועים/גדולים אינם מוחזקים ביד — עומדים לידם.
const FIXED_OBJECT_REGEX = /^(חלון|דלת|שולחן|כיסא|ספסל|מיטה|מקרר|תנור|ארון|מדף|גדר|שער|סולם|מראה|אמבטיה|כיור|אסלה|פסנתר)(\s|$)/;
function isPortable(node) {
  return ['object', 'drink', 'food'].includes(node.role) && !FIXED_OBJECT_REGEX.test(node.label);
}
// צורת החזקה: שותים מים, אבל מחזיקים בקבוק מים.
function heldForm(node) {
  const words = node.label.split(/\s+/).filter(Boolean);
  if (['בקבוק', 'כוס', 'ספל', 'פחית'].includes(words[0]) && words[1]) return `${words[0]} ${words[1]}`;
  return node.display;
}
// טבע כרקע בצורה תקינה: לאור הירח / תחת הכוכבים / ליד האש, לא "בירח".
function naturePhrase(node) {
  const head = node.display.split(/\s+/)[0];
  if (head === 'ירח') return 'לאור הירח';
  if (head === 'כוכב' || head === 'כוכבים') return 'תחת הכוכבים';
  if (head === 'אש' || head === 'להבה') return 'ליד האש';
  return renderPrep('ב', node.display);
}

// מילת היחס של עוגן שאינו המושא הראשי — לפי תפקידו הסמנטי בסצנה:
// לבוש נלבש (בכובע), כלי/חפץ מלווה (עם), קבוע עומד לידו, מקום רקע (ב).
// חפץ לעולם לא נכנס לשרשור "ב־" רק כי יש לו רמז פועל עם ב.
function backgroundPrep(node) {
  const { label, role } = node;
  if (role === 'vehicle') return VEHICLE_RIDE_REGEX.test(label) ? 'על' : 'ב';
  if (node.mount) return 'על';
  if (role === 'location' || role === 'event') return 'ב';
  if (role === 'place' || role === 'instrument') return 'ליד';
  if (role === 'wearable') return 'ב';
  if (role === 'object' && FIXED_OBJECT_REGEX.test(label)) return 'ליד';
  return 'עם'; // object / food / drink / actor / animal
}

// יידוע תקין: שם יחיד מקבל ה; סמיכות מיודעת בשם השני בלבד
// (שעון החול, טלפון החוגה, משקפי השמש, פסנתר הכנף — לא "השעון חול");
// שם + תואר מיודעים שניהם (הפרה ההולנדית, השעון המעורר).
// שם פרטי של דמות לא מקבל ה (עם סטיב גובס, לא "הסטיב גובס").
const CONSTRUCT_COMPOUNDS = new Set([
  'שעון חול', 'שעון יד', 'שעון קיר', 'שעון כיס', 'טלפון חוגה',
  'משקפי שמש', 'בית חולים', 'בית קפה', 'מברשת שיניים', 'מכונת כביסה',
  'מכונת תפירה', 'כרטיס אשראי', 'מפתח ברגים', 'סכין גילוח', 'חכת דיג',
  'שק שינה', 'נייר דבק', 'ארגז כלים', 'בדיקת דם', 'סדרת אנימציה',
  'גביע זהב', 'בועת מחשבה', 'סימן שאלה', 'שלט עצור', 'מד חום',
  'פסנתר כנף', 'בקבוק מים', 'בקבוק סירופ', 'בקבוק שמפו', 'ספל קפה',
  'צרור מפתחות', 'תיק מנהלים', 'קופסת שימורים', 'לחיצת ידיים',
]);
const ADJECTIVE_SECONDS = new Set([
  'הולנדית', 'מעורר', 'פורח', 'אדום', 'שבור', 'חם', 'נייד', 'לבן',
  'שחור', 'ירוק', 'כחול', 'צהוב', 'ורוד', 'סגול', 'חום', 'אפור',
  'גדול', 'קטן', 'חדש', 'ישן', 'מערבי', 'סינית', 'לבנה', 'חשמלי',
]);
const GENERIC_ACTOR_NOUNS = new Set([
  'לוחם', 'אביר', 'חייל', 'חיילת', 'שוטר', 'שוטרת', 'רופא', 'רופאה',
  'תינוק', 'צנחן', 'ליצן', 'מתאגרף', 'תרמילאי', 'מלאך', 'הורים',
  'אינסטלטור', 'חשמלאי', 'נגר', 'שף', 'טבח', 'נהג', 'טייס', 'קברניט',
  'מורה', 'מוזיקאי', 'זמר', 'זמרת', 'שחקן', 'ילד', 'ילדה', 'איש', 'אישה',
]);
// שם פעולה במקום מקור: עוגן שנקרא "ללכת" נכנס לסיפור כ"הליכה",
// לעולם לא "הללכת" (יידוע של מקור = שם שבור, נתפס אצל לירי 2026-12-22).
const INFINITIVE_NOUNS = {
  'ללכת': 'הליכה', 'לרוץ': 'ריצה', 'לשחות': 'שחייה', 'לרקוד': 'ריקוד',
  'לשיר': 'שירה', 'לקרוא': 'קריאה', 'לכתוב': 'כתיבה', 'ללמוד': 'לימוד',
  'לעבוד': 'עבודה', 'לישון': 'שינה', 'לאכול': 'אכילה', 'לשתות': 'שתייה',
  'לנסוע': 'נסיעה', 'לטוס': 'טיסה', 'לבשל': 'בישול', 'לנקות': 'ניקיון',
  'לסדר': 'סידור', 'לקנות': 'קנייה', 'לשלוח': 'שליחה', 'לקבל': 'קבלה',
  'לקחת': 'לקיחה', 'לראות': 'ראייה', 'לשמוע': 'שמיעה', 'לשחק': 'משחק',
};
function definite(display) {
  if (!display || display.startsWith('ה') || /['׳]/.test(display)) return display;
  if (INFINITIVE_NOUNS[display]) return `ה${INFINITIVE_NOUNS[display]}`;
  if (ACTOR_REGEX.test(display) && !GENERIC_ACTOR_NOUNS.has(display.split(/\s+/)[0])) return display;
  const words = display.split(/\s+/).filter(Boolean);
  if (words.length === 1) return `ה${words[0]}`;
  const [first, second, ...rest] = words;
  const tail = rest.length ? ` ${rest.join(' ')}` : '';
  if (second.startsWith('ו') && second.length > 2) {
    return `ה${first} וה${second.slice(1)}${tail}`;
  }
  // סמיכות מוכרת קודמת לתואר: מד חום -> מד החום, לא "המד החום".
  if (CONSTRUCT_COMPOUNDS.has(`${first} ${second}`)) {
    return `${first} ה${second}${tail}`;
  }
  if (ADJECTIVE_SECONDS.has(second) || second.endsWith('ית')) {
    return `ה${first} ה${second}${tail}`;
  }
  // סמיכות (כולל צורת נסמך בת־/־י: מכונת כביסה, משקפי שמש) וברירת
  // המחדל שם+שם: היידוע על השם השני.
  return `${first} ה${second}${tail}`;
}

// חיבור מילת יחס לעוגן: ב/ל נצמדות (בפרארי, בים, לישיבה),
// עם/על/ליד עומדות לפני שם מיודע (עם התיק, ליד הפסנתר).
// בלי מילת יחס: מושא לא־מיודע עומד לבדו (אכלה סטייק), ומושא
// מיודע מקבל "את" (פגשתי את הכותל) — לא מושא מיודע בלי "את".
function renderPrep(prep, display) {
  if (!prep) return display.startsWith('ה') ? `את ${display}` : display;
  if (prep === 'את') return `את ${definite(display)}`;
  if (prep === 'ב' || prep === 'ל') {
    const bare = display.startsWith('ה') ? display.slice(1) : display;
    return `${prep}${bare}`;
  }
  if (prep === 'מ') return `מ${definite(display)}`;
  return `${prep} ${definite(display)}`;
}

function joinCoordinated(names) {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} ו${names[1]}`;
  return `${names.slice(0, -1).join(', ')} ו${names[names.length - 1]}`;
}

function joinSubjects(names) {
  return joinCoordinated(names);
}

// רשימת מושא ישיר של פועל הנחה: מיודעת מקבלת "את" אחת השולטת
// ברשימה כולה ("הניחה את החוט, המדחן והפופקורן"), ולא־מיודעת
// עומדת בלי "את" ("הניחה חוט, מדחן ופופקורן"). הבחירה בין
// הצורות היא לפי תקציב — ראו buildChunkSentence. לעולם לא
// "הניחה החוט, המדחן והפופקורן".
function renderObjectList(names, objectForm) {
  return objectForm === 'definite'
    ? `את ${joinCoordinated(names.map(definite))}`
    : joinCoordinated(names);
}

// קיבוץ משלימים לפי מילת יחס: מילת יחס אחת שולטת ברשימה מתואמת
// ("עם המזוודה, הדרכון והקפה", "ליד הפסנתר והדקל") — בלי שרשור "ב־X וב־Y".
function renderComplements(items) {
  const groups = [];
  const byPrep = new Map();
  for (const item of items) {
    if (!byPrep.has(item.prep)) {
      const group = { prep: item.prep, displays: [] };
      byPrep.set(item.prep, group);
      groups.push(group);
    }
    byPrep.get(item.prep).displays.push(item.display);
  }
  return groups.map(({ prep, displays }) => {
    const [first, ...rest] = displays;
    let text = renderPrep(prep, first);
    rest.forEach((display, i) => {
      text += i === rest.length - 1 ? ` ו${definite(display)}` : `, ${definite(display)}`;
    });
    return text;
  });
}

// תבנית פסולה: שרשור מילות יחס ("בצרור ובמשקפי ובטלפון"), חזרת ליד/עם,
// פועל צריכה עם חפץ ב־ ("שתיתי מים בצרור"), או מושא מיודע בלי "את"
// אחרי פועל הנחה ("הניחה החוט, המדחן והפופקורן על השעון").
export function hasInvalidStoryPattern(story = '') {
  const text = String(story || '');
  // שרשור = שני משלימי ב/ל מתואמים באותו משפט ("ובמשקפי ובטלפון").
  // "ובקבוק" יחיד הוא תיאום שם תקין ברשימת החזקה, לא שרשור יחס.
  for (const sentence of splitStorySentences(text)) {
    const chained = sentence.split(/\s+/).filter(t => /^ו[בל]/.test(t));
    if (chained.length >= 2) return true;
    if ((sentence.match(/(?:^|\s)ליד\s/g) || []).length > 1) return true;
    if ((sentence.match(/(?:^|\s)עם\s/g) || []).length > 1) return true;
    // מושא מיודע בלי "את": פועל הנחה + שם מיודע, או רשימה שבה
    // פריט מתואם מיודע בלי "את" שולטת לפניה ("הנחתי שימורים והמקרן").
    if (/(?:^|\s)(?:הנחתי|הניח|הניחה|הניחו)\s+(?:ה\S+|\S+,\s+ה\S+|\S+\s+וה\S+|\S+,\s+\S+\s+וה\S+)/.test(sentence)) return true;
  }
  return false;
}

// מנייה־בלבד: פועל החזקה/לקיחה/נשיאה + רשימת חפצים מתואמת, בלי
// אינטראקציה בין העוגנים. "החזקתי צרור, כפתור, בקבוק מים וטלפון
// במשקפי שמש" אינו סיטואציה — העוגנים לא פועלים זה על זה.
// לעומת זאת "הנחתי שימורים ומקרן בתיק ליד הפסנתר" הוא סיטואציה:
// החפצים נמצאים בתוך התיק, ליד הפסנתר.
const ENUMERATION_VERB_REGEX = /^(?:החזקתי|החזיק|החזיקה|החזיקו|לקחתי|לקח|לקחה|לקחו|נשאתי|נשא|נשאה|נשאו|אחזתי|אחז|אחזה|אחזו)(?:\s|$)/;
export function hasEnumerationOnlyStory(story = '') {
  // מניית־הנחה בלי במה: רשימה מתואמת של 3+ שמות מיודעים אחרי פסיק
  // שמסתיימת ב"ליד" בלבד ("הקרנתי במקרן, ההליכה, הסרטן, הרוכסן
  // והמכסחת ליד השולחן") — העוגנים מונחים ברשימה. הנחה בתוך/על במה
  // ("התעודה, הקופה והקוד בתיק המנהלים") היא סיטואציה תקינה.
  const placedList = splitStorySentences(story).some(sentence => {
    const commaAt = sentence.indexOf(',');
    if (commaAt === -1 || !/\sליד\s/.test(sentence)) return false;
    const tail = sentence.slice(commaAt + 1);
    const definiteNouns = tail.split(/\s+/).filter(t => /^ו?ה[א-ת]{2,}/.test(t.replace(/[.,!?]/g, '')));
    return definiteNouns.length >= 3 && tail.includes(',');
  });
  if (placedList) return true;
  return splitStorySentences(story).some(sentence => {
    const tokens = sentence.split(/\s+/).filter(Boolean);
    const verbIndex = tokens.findIndex(t => ENUMERATION_VERB_REGEX.test(t));
    if (verbIndex === -1) return false;
    const afterVerbTokens = tokens.slice(verbIndex + 1, verbIndex + 4);
    const afterVerb = afterVerbTokens.join(' ');
    // רשימה מתואמת מיד אחרי הפועל: פסיק, או שני חפצים מחוברים ב-ו.
    // "נשאה תיק עם הענן והנחש" אינה מנייה — התיק נישא, השאר בתוכו/איתו.
    return afterVerb.includes(',') || /\S+\s+ו\S+/.test(afterVerb);
  });
}

function isFemininePlace(display) {
  return /(ה|ת)$/.test(display) || /^(עיר|ארץ|שמש|רוח|אש)$/.test(display);
}

// ============================================================================
// בניית סצנה אחת מצ'אנק עוגנים
// ============================================================================
function journeyNode(item) {
  if (!item) return null;
  if (typeof item === 'string') {
    const label = item.trim().replace(/׳/g, "'");
    return label ? { label, category: '' } : null;
  }
  const activeCandidate =
    Array.isArray(item.candidates) && typeof item.currentCandidateIndex === 'number'
      ? item.candidates[item.currentCandidateIndex]
      : null;
  const label = String(
    item.associationWord || activeCandidate?.anchorName || item.anchorName || item.card?.name || item.matchedCard?.name || item.title || item.itemTitle || ''
  ).trim().replace(/׳/g, "'").replace(/'+$/g, '');
  if (!label) return null;
  const category = item.category || activeCandidate?.category || item.card?.category || item.matchedCard?.category || '';
  return { label, category };
}

function enrichNode(node) {
  const role = classifyLabel(node.label, node.category);
  const words = node.label.split(/\s+/).filter(Boolean);
  const short = shortAnchorForm(node.label, role);
  // תצוגה התחלתית: שם מלא עד 2 מילים, אחרת הצורה המובהקת.
  let display = words.length <= 2 ? node.label : short;
  if (INFINITIVE_NOUNS[display]) display = INFINITIVE_NOUNS[display];
  if (role !== 'actor' && GENERIC_HEADS.has(words[0])) display = short;
  // צורת נסמך עומדת לבדה בצורת נפרד (חכת -> חכה), אבל בתוך צירוף
  // היא נשארת נסמך (חכת דיג, מכונת כביסה — לא "חכה דיג"/"מכונה כביסה").
  const CONSTRUCT_FIX = { 'מנורת': 'מנורה', 'תיקיית': 'תיקייה', 'עוגת': 'עוגה', 'כרכרת': 'כרכרה', 'מגלשת': 'מגלשה', 'רצועת': 'רצועה', 'מצלמת': 'מצלמה', 'תעודת': 'תעודה', 'נעלי': 'נעליים', 'קופסת': 'קופסה', 'קערת': 'קערה', 'סלסלת': 'סלסלה', 'חבילת': 'חבילה', 'מכונת': 'מכונה', 'תמונת': 'תמונה', 'חכת': 'חכה', 'ערימת': 'ערימה', 'מדליית': 'מדליה', 'קופת': 'קופה', 'חליפת': 'חליפה', 'תיבת': 'תיבה', 'לולאת': 'לולאה', 'ספינת': 'ספינה' };
  const absoluteForm = (text) => (text.includes(' ') ? text : (CONSTRUCT_FIX[text] || text));
  display = absoluteForm(display);
  // min הוא הצורה המובהקת הקצרה ביותר שעדיין מזהה את העוגן:
  // צירוף מובהק נשמר שלם (שעון חול, טלפון חוגה, משקפי שמש, מד חום)
  // ולא נחתך למילת הראש הגנרית. דמות מתקצרת לשמה המובהק
  // (סטיב גובס -> גובס, מיקי מאוס -> מיקי, סופר מריו -> מריו).
  let min = absoluteForm(short);
  const ACTOR_MIN = { 'סופר מריו': 'מריו', 'הלו קיטי': 'קיטי', 'סקובי דו': 'סקובי', 'מיקי מאוס': 'מיקי', 'דונלד דאק': 'דונלד', 'באגס באני': 'באגס', 'פו הדב': 'פו' };
  if (role === 'actor' && ACTOR_MIN[node.label]) {
    min = ACTOR_MIN[node.label];
  } else if (role === 'actor' && words.length >= 2 && !/^(מר|סופר|קפטן|איש|הענק|הלו|וונדר|מייקל|סקובי|מיקי|דונלד|באגס|פו)$/.test(words[0])) {
    min = words[1];
  }
  return { ...node, role, display, min, mount: false };
}

// objectForm: צורת רשימת המושא של פועל הנחה — 'definite' עם "את"
// או 'indefinite' בלי יידוע. buildChunkSentence בוחר לפי תקציב.
function buildScene(nodes, objectForm = 'definite') {
  const actors = nodes.filter(n => n.role === 'actor');
  const animals = nodes.filter(n => n.role === 'animal');
  const vehicles = nodes.filter(n => n.role === 'vehicle');
  const locations = nodes.filter(n => n.role === 'location' || n.role === 'place');
  const natures = nodes.filter(n => n.role === 'nature');
  const rest = nodes.filter(n => !['actor', 'animal', 'vehicle', 'location', 'place', 'nature'].includes(n.role));

  const mounts = actors.length ? animals.filter(n => MOUNT_REGEX.test(n.label)) : [];
  mounts.forEach(n => { n.mount = true; });
  const subjectAnimals = actors.length || vehicles.length ? [] : animals;
  const companionAnimals = animals.filter(n => !n.mount && !subjectAnimals.includes(n));

  const subjects = [...actors, ...subjectAnimals];
  const mode = subjects.length > 1 ? 'plural'
    : subjects.length === 1 && FEMALE_ACTOR_REGEX.test(subjects[0].label) ? 'fem'
    : subjects.length === 1 ? 'sing' : 'first';

  // טבע מתמזג כתואר למקום הראשון; בלי מקום הוא רקע בצורתו התקינה.
  let locationPhrase = null;
  const backgroundLocations = [...locations];
  const backgroundNatures = [...natures];
  if (locations.length && natures.length) {
    const loc = backgroundLocations.shift();
    const nat = backgroundNatures.find(n => NATURE_ADJECTIVES[n.display] || NATURE_ADJECTIVES[n.label.split(/\s+/)[0]]);
    if (nat) {
      backgroundNatures.splice(backgroundNatures.indexOf(nat), 1);
      const adj = (NATURE_ADJECTIVES[nat.display] || NATURE_ADJECTIVES[nat.label.split(/\s+/)[0]])[isFemininePlace(loc.display) ? 1 : 0];
      locationPhrase = `${renderPrep(loc.role === 'place' ? 'ליד' : 'ב', loc.display)} ה${adj}`;
    } else {
      backgroundLocations.unshift(loc);
    }
  }

  const wearables = rest.filter(n => n.role === 'wearable');
  const portables = rest.filter(isPortable);
  const hasVehicle = vehicles.length > 0 || mounts.length > 0;
  const hasInstrument = rest.some(n => n.role === 'instrument');

  // בלי נושא ועם מיכל: החפצים נכנסים לתוכו, השאר לידו — סצנה, לא מנייה.
  // מיכל אינו מקדים אינטראקציה: אם יש כלי נגינה או עוגן־פעולה עם פועל
  // מחבר (פסנתר/מקרן/טלפון), הסיטואציה נבנית סביבו, לא סביב הנחה בתיק.
  const hasActionAnchor = rest.some(n => n.role === 'object' && hintFor(n.label));
  const container = !subjects.length && !hasVehicle && !hasInstrument && !hasActionAnchor
    ? rest.filter(n => CONTAINER_REGEX.test(n.label))
        .sort((a, b) => (/^(תיק|מזוודה|תרמיל|ילקוט)/.test(b.label) ? 1 : 0) - (/^(תיק|מזוודה|תרמיל|ילקוט)/.test(a.label) ? 1 : 0))[0] || null
    : null;
  if (container) {
    const loose = rest.filter(n => n !== container);
    const insidePool = loose.filter(n => isPortable(n) && n.role === 'object');
    if (insidePool.length >= 1 && loose.length >= 2) {
      const inside = insidePool.slice(0, 2);
      const beside = loose.filter(n => !inside.includes(n));
      const parts = ['הנחתי', renderObjectList(inside.map(n => n.display), objectForm)];
      parts.push(renderPrep('ב', container.display));
      const tailItems = beside.map(n => ({
        prep: n.role === 'wearable' ? 'ב' : 'ליד',
        display: n.display,
      }));
      companionAnimals.forEach(n => tailItems.push({ prep: 'עם', display: n.display }));
      backgroundLocations.filter(n => n.role === 'place')
        .forEach(n => tailItems.push({ prep: 'ליד', display: n.display }));
      const tail = renderComplements(tailItems);
      backgroundNatures.forEach(n => tail.push(naturePhrase(n)));
      if (locationPhrase) tail.push(locationPhrase);
      backgroundLocations.filter(n => n.role !== 'place')
        .forEach(n => tail.push(renderPrep('ב', n.display)));
      return `${[...parts, ...tail].join(' ')}.`;
    }
  }

  // סיטואציה משולבת (תקן לירי, 2026-12-22): שלושה חפצים ניידים
  // ומעלה אינם מוחזקים ברשימה — הם פועלים זה על זה. עוגן־פעולה
  // אחד מוביל בפועל מחבר (צלצלתי בטלפון / אכלה סטייק / הקרנתי
  // במקרן), עוגן־במה אחד קולט את השאר בתוכו או עליו (הצרור
  // והכפתור בבקבוק המים / הקפה והמחברת על הכיסא), לבוש נלבש,
  // מקום וטבע הם רקע הסיטואציה.
  const interactionMode = !hasVehicle && !hasInstrument && portables.length >= 3;
  if (interactionMode) {
    const INSIDE_STAGE_REGEX = /^(תיק|מזוודה|תרמיל|ילקוט|קופסת|קופסה|ארגז|צנצנת|שקית|תיקייה|קלסר|בקבוק|כוס|ספל|פחית|אמבטיה|כיור|קומקום)(\s|$)/;
    const ON_STAGE_REGEX = /^(שולחן|כיסא|ספסל|מיטה|מדף|כוננית|מזרן|שחמט|טיימר|שעון|צמיג|ספר|מחברת|לוח|מצנם|טוסטר|מדפסת|מקרר|תנור|מיקרוגל|פסנתר|מגלשה|מגלשת|סולם|ארון)(\s|$)/;
    const stageKind = (n) => {
      if (CONTAINER_REGEX.test(n.label) || INSIDE_STAGE_REGEX.test(n.label)) return 'inside';
      if (FIXED_OBJECT_REGEX.test(n.label) || ON_STAGE_REGEX.test(n.label)) return 'on';
      return null;
    };
    // במה גדולה (תיק/אמבטיה) לפני כלי קטן (בקבוק/ספל), וזה לפני משטח.
    const stageRank = (n) => {
      if (CONTAINER_REGEX.test(n.label) || /^(אמבטיה|כיור)(\s|$)/.test(n.label)) return 0;
      if (stageKind(n) === 'inside') return 1;
      return 2;
    };
    const stageCandidates = rest
      .filter(n => stageKind(n))
      .sort((a, b) => stageRank(a) - stageRank(b));
    const ACTION_RANK = [/טלפון/, /מצלמה/, /מיקרופון/, /מקרן/, /מחשב|מקלדת/, /כדור/, /חכה|חכת/, /מספריים/, /מטרייה/, /ספר|עיתון/, /מחברת|עט|עיפרון|לוח/, /מפה|מצפן/, /פרח|ורד/, /מעטפה/, /כפתור/, /מפתח/, /מברג|פטיש|מסור|מקדחה/, /מזרק|סטטוסקופ|מד\s*חום|מדחום/, /מצית|נר|פנס|מנורה/];
    const actionRank = (n) => {
      const i = ACTION_RANK.findIndex(r => r.test(n.label));
      return i === -1 ? ACTION_RANK.length : i;
    };
    const hinted = rest.filter(n => n.role === 'object' && hintFor(n.label))
      .sort((a, b) => actionRank(a) - actionRank(b));
    const consumables = [
      ...rest.filter(n => n.role === 'food'),
      ...rest.filter(n => n.role === 'drink'),
    ];
    // עם נושא חי האכילה/השתייה היא האינטראקציה; בגוף ראשון כלי
    // עם פועל מחבר מוביל, והאוכל נכנס לסיטואציה על הבמה.
    const actionCandidates = subjects.length
      ? [...consumables, ...hinted]
      : [...hinted, ...consumables];
    let stage = stageCandidates.find(n => n !== actionCandidates[0]) || stageCandidates[0] || null;
    let action = actionCandidates.find(n => n !== stage) || null;
    if (!action) {
      // אין פועל מחבר מוכר: ההנחה על/בתוך הבמה היא הסיטואציה,
      // ובלי במה משחקים בעוגן הראשון והשאר נערמים עליו.
      action = rest.find(n => n !== stage && n.role !== 'wearable' && n.role !== 'event') || null;
    }
    if (action) {
      const wornPhrases = renderComplements(
        wearables.map(n => ({ prep: 'ב', display: n.display })));
      const remaining = rest.filter(n =>
        n !== action && n !== stage && n.role !== 'wearable' && n.role !== 'event');
      let verbPhrase;
      let placementVerb = false;
      if (hintFor(action.label) || ['food', 'drink', 'object'].includes(action.role)) {
        const spec = primaryVerb(action, mode);
        // פועל החזקה/לקיחה גנרי אינו אינטראקציה — מניחים על הבמה.
        if (/^(החזקתי|החזיק|לקחתי|לקח|נשאתי|נשא)/.test(spec.verb) && stage) {
          placementVerb = true;
          verbPhrase = pickVerb({ first: 'הנחתי', sing: 'הניח', plural: 'הניחו' }, mode);
        } else if (/^(החזקתי|החזיק|לקחתי|לקח|נשאתי|נשא)/.test(spec.verb)) {
          verbPhrase = `${pickVerb({ first: 'שיחקתי', sing: 'שיחק', plural: 'שיחקו' }, mode)} ${renderPrep('ב', action.display)}`;
        } else {
          verbPhrase = `${spec.verb} ${renderPrep(spec.prep, action.display)}`;
        }
      } else {
        placementVerb = true;
        verbPhrase = pickVerb({ first: 'הנחתי', sing: 'הניח', plural: 'הניחו' }, mode);
      }
      const mainParts = [];
      if (subjects.length) mainParts.push(joinSubjects(subjects.map(n => n.display)));
      mainParts.push(verbPhrase, ...wornPhrases);

      const tailPhrases = [];
      if (remaining.length || placementVerb) {
        let placementStage = stage;
        let placed = placementVerb ? [action, ...remaining] : remaining;
        let relation = null;
        if (placementStage) {
          relation = stageKind(placementStage) === 'inside'
            ? renderPrep('ב', definite(heldForm(placementStage)))
            : `על ${definite(placementStage.min)}`;
          // בצורה המהודקת חיית הליווי מצטרפת לרשימה על הבמה
          // ("הברז והפרה על שעון החול") במקום משפט "עם הפרה" נוסף.
          if (objectForm === 'indefinite' && companionAnimals.length) {
            placed = [...placed, ...companionAnimals];
            companionAnimals.length = 0;
          }
        } else if (placed.length >= 2 && companionAnimals.length) {
          relation = `עם ${definite(companionAnimals[0].min)}`;
          companionAnimals.splice(0, 1);
        } else if (placed.length >= 2 && ['food', 'drink'].includes(action.role)) {
          placementStage = placed[placed.length - 1];
          placed = placed.slice(0, -1);
          relation = `על ${definite(placementStage.min)}`;
        }
        // בלי במה ובלי יחס: השאר מלווים את הפעולה ("דגתי בחכת דיג,
        // עם הירקות, הפירות והביצים") — לא חוזרים על עוגן הפעולה
        // ב"ליד חכת הדיג", כפילות שגם שוברת תקציב בצירוף מובהק.
        // בהנחה הרשימה היא מושא ישיר: מיודעת עם "את" או לא־מיודעת,
        // לפי תקציב. אחרת היא נושא של פסוקית שמנית מיודעת
        // ("החוט והכפתור על השולחן") ואין לפניה "את".
        if (relation) {
          const placedList = placementVerb
            ? renderObjectList(placed.map(n => n.min), objectForm)
            : joinCoordinated(placed.map(n => definite(n.min)));
          tailPhrases.push(`${placedList} ${relation}`);
        } else if (placementVerb) {
          tailPhrases.push(renderObjectList(placed.map(n => n.min), objectForm));
        } else {
          tailPhrases.push(`עם ${joinCoordinated(placed.map(n => definite(n.min)))}`);
        }
      } else if (stage) {
        tailPhrases.push(stageKind(stage) === 'inside'
          ? renderPrep('ב', definite(heldForm(stage)))
          : `ליד ${definite(stage.display)}`);
      }
      companionAnimals.forEach(n => tailPhrases.push(`עם ${definite(n.display)}`));
      rest.filter(n => n.role === 'event')
        .forEach(n => tailPhrases.push(renderPrep('ב', n.display)));
      backgroundNatures.forEach(n => tailPhrases.push(naturePhrase(n)));
      if (locationPhrase) tailPhrases.push(locationPhrase);
      backgroundLocations.forEach(n => {
        tailPhrases.push(renderPrep(n.role === 'place' ? 'ליד' : 'ב', n.display));
      });
      const main = mainParts.join(' ');
      if (!tailPhrases.length) return `${main}.`;
      return placementVerb
        ? `${main} ${tailPhrases.join(' ')}.`
        : `${main}, ${tailPhrases.join(' ')}.`;
    }
  }

  // בחירת פועל לפי כיסוי סמנטי: רכב/נגינה מובילים סצנה; אחרת
  // צריכה/לבישה/אירוע/חפץ עם פועל מחבר טבעי.
  let primary = null;
  let verb = '';
  let primaryPhrase = '';
  const consumed = new Set();
  {
    const primaryPool = [
      ...vehicles, ...mounts,
      ...rest.filter(n => n.role === 'instrument'),
      ...rest.filter(n => n.role === 'drink' || n.role === 'food'),
      ...wearables,
      ...rest.filter(n => n.role === 'event'),
      ...rest.filter(n => n.role === 'object' && hintFor(n.label)),
      ...backgroundLocations,
      ...rest.filter(n => n.role === 'object'),
      ...backgroundNatures,
      ...companionAnimals,
    ];
    primary = primaryPool[0] || null;
    if (primary) {
      const spec = primaryVerb(primary, mode);
      verb = spec.verb;
      primaryPhrase = primary.role === 'nature'
        ? naturePhrase(primary)
        : renderPrep(spec.prep, primary.display);
      consumed.add(primary);
      if (backgroundLocations.includes(primary)) backgroundLocations.splice(backgroundLocations.indexOf(primary), 1);
      if (backgroundNatures.includes(primary)) backgroundNatures.splice(backgroundNatures.indexOf(primary), 1);
    } else if (subjects.length) {
      verb = pickVerb({ first: 'הלכתי', sing: 'הלך', plural: 'הלכו' }, mode);
    }
  }

  // משלימים לפי תפקיד: לבוש צמוד לפועל, אחריו מלווה/ליד, רקע בסוף.
  const wornItems = wearables.filter(n => !consumed.has(n))
    .map(n => ({ prep: 'ב', display: n.display }));
  const wornPhrases = renderComplements(wornItems);

  const complementItems = [];
  [...vehicles, ...mounts].forEach(n => {
    if (!consumed.has(n)) complementItems.push({ prep: backgroundPrep(n), display: n.display });
  });
  rest.forEach(n => {
    if (consumed.has(n) || n.role === 'wearable') return;
    complementItems.push({ prep: backgroundPrep(n), display: heldForm(n) });
  });
  companionAnimals.forEach(n => {
    if (!consumed.has(n)) complementItems.push({ prep: 'עם', display: n.display });
  });
  const prepRank = { 'עם': 0, 'ליד': 1, 'על': 2, 'ב': 3 };
  complementItems.sort((a, b) => (prepRank[a.prep] ?? 4) - (prepRank[b.prep] ?? 4));
  const complementPhrases = renderComplements(complementItems);
  backgroundNatures.forEach(n => complementPhrases.push(naturePhrase(n)));
  if (locationPhrase) complementPhrases.push(locationPhrase);
  backgroundLocations.forEach(n => {
    complementPhrases.push(renderPrep(n.role === 'place' ? 'ליד' : 'ב', n.display));
  });

  const parts = [];
  if (subjects.length) parts.push(joinSubjects(subjects.map(n => n.display)));
  if (verb) parts.push(verb);
  // לבוש לפני מושא רכב/נגינה ("רכב בכובע על האופניים"), אחרי רשימת החזקה.
  const wornFirst = primary && (primary.role === 'vehicle' || primary.role === 'instrument' || primary.mount);
  if (wornFirst) {
    parts.push(...wornPhrases);
    if (primaryPhrase) parts.push(primaryPhrase);
  } else {
    if (primaryPhrase) parts.push(primaryPhrase);
    parts.push(...wornPhrases);
  }
  parts.push(...complementPhrases);
  return `${parts.join(' ')}.`;
}

function buildChunkSentence(rawNodes) {
  const nodes = rawNodes.map(enrichNode);
  if (nodes.length === 1) {
    const node = nodes[0];
    if (node.role === 'actor' || node.role === 'animal') return `${node.display} ${pickVerb({ first: 'הלכתי', sing: 'הלך', plural: 'הלכו' }, FEMALE_ACTOR_REGEX.test(node.label) ? 'fem' : 'sing')}.`;
    const spec = primaryVerb(node, 'first');
    return `${spec.verb} ${renderPrep(spec.prep, node.display)}.`;
  }
  const ceiling = storyWordBudget(nodes.map(n => n.label));
  const budget = Math.max(4, ceiling - 1); // שואפים מתחת לתקרה
  const fullDisplays = nodes.map(n => n.display);
  // דחיסה: מקצרים תצוגות ארוכות לצורה המובהקת עד התקציב. תואר
  // מובהק של חיה (פרה הולנדית) לא נזרק רק כדי לרדת מתחת ליעד
  // כשהסיפור כבר בתוך התקרה — הוא נזרק רק בחריגה מהתקרה עצמה.
  const compress = (objectForm) => {
    nodes.forEach((n, i) => { n.display = fullDisplays[i]; });
    let story = buildScene(nodes, objectForm);
    while (countStoryWords(story) > budget) {
      const shrinkable = nodes
        .filter(n => countStoryWords(n.display) > countStoryWords(n.min))
        .filter(n => n.role !== 'animal' || countStoryWords(story) > ceiling)
        .sort((a, b) => ((a.role === 'actor') * 2 + (a.role === 'wearable')) - ((b.role === 'actor') * 2 + (b.role === 'wearable')) || countStoryWords(b.display) - countStoryWords(a.display))[0];
      if (!shrinkable) break;
      shrinkable.display = shrinkable.min;
      story = buildScene(nodes, objectForm);
    }
    return story;
  };
  // מושא מיודע עם "את" הוא ברירת המחדל. אם "את" דוחק את הסיפור
  // מעל היעד, הרשימה הלא־מיודעת שומרת את שמות העוגנים המלאים
  // בתוך התקציב ("פרה הולנדית הניחה חוט, מדחן ופופקורן על שעון
  // החול", 9) במקום לקצר שם מובהק או לחרוג מהתקרה.
  // שרשור עם/ליד שני ("טסתי עם הדרכון, עם הביצה") מתמזג לרשימה אחת
  const mergePrepChains = (story) => {
    let out = story;
    for (const prep of ['עם', 'ליד']) {
      const first = out.indexOf(` ${prep} `);
      if (first === -1) continue;
      const second = out.indexOf(`, ${prep} `, first + 1);
      if (second !== -1) out = `${out.slice(0, second)} ו${out.slice(second + prep.length + 3)}`;
    }
    return out;
  };
  const definiteStory = mergePrepChains(compress('definite'));
  if (countStoryWords(definiteStory) <= budget) return definiteStory;
  const indefiniteStory = mergePrepChains(compress('indefinite'));
  if (countStoryWords(indefiniteStory) <= ceiling) return indefiniteStory;
  return countStoryWords(indefiniteStory) < countStoryWords(definiteStory)
    ? indefiniteStory : definiteStory;
}

/**
 * הסיפור המקומי: סצנה אחת מהודקת לרשימה של עד 7 עוגנים;
 * רשימה ארוכה יותר מתחלקת לסצנות קצרות באותו תקציב.
 * ההסבר החושף אינו נכנס לכאן — הוא נשאר מתחת לתמונה.
 */
function dedupeAnchorLabels(labels = []) {
  const seen = new Set();
  return labels.filter((label) => {
    // אותו עוגן בשתי תחנות מופיע בסיפור פעם אחת — לא "במקרן ... ליד
    // המקרן", ולא "העט והעט" משני שמות שמתקצרים לאותה צורה מובהקת.
    const key = String(label || '').trim().toLowerCase();
    const shortKey = shortAnchorForm(label, classifyLabel(label)).toLowerCase();
    if (!key || seen.has(key) || seen.has(`short:${shortKey}`)) return false;
    seen.add(key);
    seen.add(`short:${shortKey}`);
    return true;
  });
}

export function journeyStationStory(items = []) {
  const allNodes = (Array.isArray(items) ? items : []).map(journeyNode).filter(Boolean);
  const keptLabels = dedupeAnchorLabels(allNodes.map(n => n.label));
  const keptCount = new Map();
  keptLabels.forEach(l => keptCount.set(l, (keptCount.get(l) || 0) + 1));
  const nodes = allNodes.filter(n => {
    const left = keptCount.get(n.label) || 0;
    if (!left) return false;
    keptCount.set(n.label, left - 1);
    return true;
  });
  if (!nodes.length) return '';
  const sentences = [];
  let offset = 0;
  for (const size of storyChunkSizes(nodes.length)) {
    sentences.push(buildChunkSentence(nodes.slice(offset, offset + size)));
    offset += size;
  }
  return sentences.join(' ');
}

// כל עוגן מופיע בצורה מזוהה: שם מלא, מילה מובהקת, או תואר טבע
// (שמש -> שמשי). הסדר חופשי — הסצנה מסדרת מחדש לטובת ההידוק.
export function validateStoryAnchors(story = '', labels = []) {
  const rawTokens = String(story || '')
    .replace(/[.,!?;:()"״]/g, ' ')
    .replace(/׳/g, "'")
    .split(/\s+/)
    .filter(Boolean);
  const tokens = [...new Set(rawTokens.flatMap(token => [
    token,
    token.replace(/^[ובלמה]/, ''),
    token.replace(/^ו[בלמה]/, ''),
    token.replace(/^ה/, ''),
    token.replace(/^מה/, ''),
  ]))];
  return labels.every(label => {
    const clean = String(label || '').trim().replace(/׳/g, "'");
    if (!clean) return true;
    const role = classifyLabel(clean);
    const candidates = new Set();
    // רק הצורה המובהקת נדרשת — זנב תיאורי ("חשמלאי עם מברג") לא חייב להופיע.
    shortAnchorForm(clean, role).split(/\s+/).forEach(w => {
      if (w.length < 2) return;
      candidates.add(w);
      if (w.startsWith('ה') && w.length >= 3) candidates.add(w.slice(1)); // הגל -> בגל
      if (w.endsWith('ת')) candidates.add(`${w.slice(0, -1)}ה`); // עוגת -> עוגה
      if (w.endsWith('ה')) candidates.add(`${w.slice(0, -1)}ת`);
    });
    candidates.add(clean.split(/\s+/)[0]);
    const head = clean.split(/\s+/)[0];
    if (NATURE_ADJECTIVES[head]) NATURE_ADJECTIVES[head].forEach(adj => candidates.add(adj));
    const commonPrefix = (a, b) => {
      let i = 0;
      while (i < a.length && i < b.length && a[i] === b[i]) i++;
      return i;
    };
    return [...candidates].some(word =>
      tokens.some(token => token === word || token.startsWith(word)
        || (token.length >= 3 && word.startsWith(token))
        // צורת סמיכות מול צורה נפרדת: מנורת/מנורה, מצלמת/מצלמה, תעודת/תעודה
        || commonPrefix(token, word) >= 4));
  });
}

// תאימות לאחור: פעם נדרש סדר תחנות, היום נדרשת נוכחות מזוהה בסצנה.
export const validateStoryOrder = validateStoryAnchors;

// שם שבור: יידוע של מקור ("הללכת") או צורת פועל מיודעת. סיפור כזה
// נדחה ונופל למנוע המקומי — גם אם Gemini כתב אותו.
const BROKEN_DEFINITE_REGEX = /(?:^|\s)(?:ה(?:ללכת|לקרוא|לכתוב|לשיר|לרקוד|לשחק|לעבוד|ללמוד|לישון|לאכול|לשתות|לנסוע|לטוס|לרוץ|לשחות|לבשל|לנקות|לסדר|לקנות|למכור|לשלוח|לקבל|לתת|לקחת|להביא|לראות|לשמוע)|וה(?:ללכת|לקרוא|לכתוב|לשיר|לרקוד|לשחק|לעבוד|ללמוד|לישון|לאכול|לשתות|לנסוע|לטוס|לרוץ|לשחות|לבשל|לנקות|לסדר|לקנות|לשלוח|לקבל|לקחת|לראות|לשמוע))(?:\s|$|[.,!?])/;
export function hasBrokenAnchorName(story = '') {
  return BROKEN_DEFINITE_REGEX.test(String(story || ''));
}

// כפילות עוגן: אותו שם תוכן פעמיים במשפט אחד ("הקרנתי במקרן, ...
// ליד המקרן") — בזבוז תקציב וסימן למנייה, לא סיטואציה.
export function hasDuplicateAnchorWord(story = '') {
  const STOP = new Set(['עם', 'על', 'ליד', 'את', 'של', 'היה', 'היו', 'אני']);
  for (const sentence of splitStorySentences(story)) {
    const seen = new Set();
    for (const raw of sentence.split(/\s+/).filter(Boolean)) {
      const token = raw.replace(/[.,!?;:()"]/g, '')
        .replace(/^ו[בלמה]/, '').replace(/^[ובלמה]/, '').replace(/^ה/, '');
      if (token.length < 3 || STOP.has(token)) continue;
      if (seen.has(token)) return true;
      seen.add(token);
    }
  }
  return false;
}

export function isDegenerateStory(story = '') {
  const text = String(story || '');
  if (!text.trim()) return true;
  if (hasForbiddenStoryString(text)) return true;
  if (hasInvalidStoryPattern(text)) return true;
  if (hasEnumerationOnlyStory(text)) return true;
  if (hasBrokenAnchorName(text)) return true;
  if (hasDuplicateAnchorWord(text)) return true;
  // סצנה ארוכה מהתקרה = מגילה, גם אם אין בה מחרוזת אסורה.
  return splitStorySentences(text).some(s => countStoryWords(s) > STORY_BUDGET.SENTENCE_CEILING);
}

export function authorWeaveStory(items = []) {
  if (!Array.isArray(items) || items.length === 0) return '';
  return journeyStationStory(items);
}

let lastStoryReasoning = '';

export function getLastStoryReasoning() {
  return lastStoryReasoning;
}

/**
 * הסופר ההיברידי: Gemini כותב באותו תקן בדיוק — סצנה אחת מהודקת
 * בתקציב של כ-1.5 מילים לעוגן, בלי הסברים. חריגה מהתקציב,
 * חסרון עוגן או מספר סצנות שגוי נדחים ונופלים למנוע המקומי.
 */
export async function authorWeaveStoryWithGemini(items = []) {
  lastStoryReasoning = '';
  const fallback = authorWeaveStory(items);
  if (!Array.isArray(items) || items.length < 2) return fallback;

  const apiKey = getGeminiApiKey();
  if (!apiKey || apiKey.length < 10) return fallback;

  const nodes = items.map(journeyNode).filter(Boolean);
  if (nodes.length < 2) return fallback;
  const labels = nodes.map(n => n.label);
  const sizes = storyChunkSizes(labels.length);
  const budgets = [];
  let offset = 0;
  for (const size of sizes) {
    budgets.push(storyWordBudget(labels.slice(offset, offset + size)));
    offset += size;
  }
  const totalBudget = budgets.reduce((a, b) => a + b, 0);
  const sentenceRule = sizes.length === 1
    ? `סצנה אחת בלבד, משפט אחד, עד ${budgets[0]} מילים בסך הכול.`
    : `${sizes.length} סצנות בלבד: ${sizes.map((size, i) => `סצנה ${i + 1} ל-${size} העוגנים הבאים, עד ${budgets[i]} מילים`).join('; ')}.`;

  const prompt = `אתה "הסופר" — כותב סיפור דרך מהודק בעברית לפי תקן לירי.
קיבלת עוגנים חזותיים:
${labels.map((label, i) => `${i + 1}. ${label}`).join('\n')}

חוקי ברזל:
1. **${sentenceRule}** כ-1.5 מילים לעוגן. סה"כ עד ${totalBudget} מילים. קצר בהרבה ממניית פריט-פריט.
2. **סיטואציה משולבת אחת, לא מנייה**: העוגנים פועלים זה עם זה וזה על זה בתוך סצנה אחת — לפחות אינטראקציה אחת אמיתית בין עוגנים (אדם נוהג ברכב, חיה אוכלת, דמות מצלצלת בטלפון, חפצים בתוך בקבוק או על שולחן). אחד את העוגנים לתפקידים וסדר אותם מחדש לטובת הסיטואציה — אנשים יחד כנושא, רכב ככלי, מקום כרקע, טבע כתואר (ים+שמש -> "בים השמשי"), חפץ כמושא או אביזר. **אסור** "החזקתי X, Y, Z" כמבנה יחיד — זו מניית חפצים, לא סיטואציה. שאר העוגנים נכנסים לתוך הסיטואציה (בתוך, על, ליד, עם) כחלק ממנה, לא כרשימה.
3. כל עוגן מופיע פעם אחת בלבד בצורה מזוהה — אסור לחזור על אותו עוגן פעמיים במשפט (לא "הקרנתי במקרן, ... ליד המקרן"), ואסור שם שבור כמו יידוע של מקור ("הללכת"; נכון: "הליכה"): שם מלא, או המילה המובהקת של שם ארוך ("קופסת שימורים" -> "שימורים"). צירוף מובהק לא מקוצר למילת הראש הגנרית: "טלפון חוגה" לא "טלפון", "שעון חול" לא "שעון".
4. **עברית תקינה וסיטואציה הגיונית**: פועל מחבר שמתאים לנושא ולמושא (נהגו בפרארי, צלצלתי בטלפון חוגה, אכלה סטייק, הקרנתי במקרן), מילות יחס נכונות לפי סוג העוגן, בלי שרשור "ב־X וב־Y וב־Z" של חפצים לא קשורים. מושא מיודע מקבל "את" ("הניחה את החוט, המדחן והפופקורן"); אם "את" חורג מהתקציב, הרשימה נשארת לא־מיודעת ("הניחה חוט, מדחן ופופקורן על שעון החול") — אסור מושא מיודע בלי "את" ("הניחה החוט"). שלושה חפצים ניידים ומעלה: אחד מוביל בפועל מחבר, השאר בתוך/על עוגן־במה (למשל "צלצלתי בטלפון חוגה במשקפי שמש, הצרור והכפתור בבקבוק המים").
5. **בלי הסברים**: אסור להסביר למה עוגן קשור לפריט, אסור "ומיד נזכרת", אסור רשימת מכולת.
6. אסור להמציא דמות או חפץ שלא ברשימה. עברית תקינה, אותיות עבריות בלבד, בלי אימוג'ים.

תקן הזהב — עוגנים: פרארי, שמש, רונאלדו, ים, סטיב גובס.
סיפור: "רונאלדו וסטיב גובס נהגו בפרארי בים השמשי" (7 מילים, כל חמשת העוגנים, סצנה אחת).

החזר אך ורק JSON תקין:
{
  "reasoning": "משפט קצר על הסצנה שבחרת",
  "story": "הסיפור המלא בעברית."
}`;

  const models = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.8-flash'];
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.45,
              responseMimeType: 'application/json'
            }
          }),
          signal: AbortSignal.timeout(25000)
        });

        if (res.ok) {
          const data = await res.json();
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw.replace(/```json/g, '').replace(/```/g, '').trim());
            const story = String(parsed.story || '').replace(/\s+/g, ' ').trim();
            const hasForeignScript = /[\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF]/.test(story);
            // ולידציה קשיחה: תקציב מילים, מספר סצנות, כל עוגן מזוהה, בלי מחרוזות אסורות.
            // חריגה בכל אחד מהם דוחה את סיפור Gemini ונופלת למקומי.
            if (!hasForeignScript && story.length >= 8 && /[\u0590-\u05FF]/.test(story)
              && validateStoryAnchors(story, labels)
              && validateStoryBudget(story, labels)
              && !hasForbiddenStoryString(story)
              && !hasInvalidStoryPattern(story)
              && !hasEnumerationOnlyStory(story)
              && !isDegenerateStory(story)) {
              lastStoryReasoning = String(parsed.reasoning || '').trim();
              return story.endsWith('.') || story.endsWith('!') ? story : `${story}.`;
            }
          }
        } else if (res.status === 429 || res.status === 503) {
          await new Promise(r => setTimeout(r, 1200));
          continue;
        }
        break;
      } catch (_) {
        break;
      }
    }
  }

  return fallback;
}

export default authorWeaveStory;

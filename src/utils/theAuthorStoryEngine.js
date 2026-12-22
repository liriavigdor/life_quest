/**
 * The Author (הסופר) — מנוע סיפור מתומצת לפי קודקס הסיפורים
 * (.agents/rules/story-construction-rules.md):
 *
 * הסיפור הוא משפט אחד בלבד, פשוט, קולח ומהודק — לא מגילה.
 * עד 10 פריטים: משפט אחד. רשימה ארוכה יותר: צ'אנקים קצרים
 * (משפט לכל 5–7 פריטים) באותו תקציב מילים.
 *
 * כל עוגן מופיע בשמו ובסדר התחנות, בתפקיד תחבירי שונה ככל האפשר
 * (דמות שפוגשים, כלי שנוסעים בו, לבוש, מאכל, מקום שנכנסים אליו...),
 * בתוך סיטואציה הגיונית אחת של המספר. ההסבר החושף נשאר מתחת
 * לתמונה ואינו נארג לסיפור; אין "ומיד נזכרת" ואין פעולה מוזרה לתחנה.
 *
 * תקציב מילים קשיח (STORY_BUDGET) נאכף בקוד גם על הסיפור המקומי
 * וגם על סיפור Gemini: חריגה מהתקציב נדחית ונופלת למקומי.
 */

import { getGeminiApiKey } from './geminiLiveEngine.js';

// ============================================================================
// תקציב מילים קשיח
// ============================================================================
export const STORY_BUDGET = {
  // עד 4 מילים לפריט בממוצע (עוגן + פועל/מילת יחס), לא 25 כמו קודם.
  WORDS_PER_ITEM: 4,
  // תקרה למשפט בודד, גם כשהצ'אנק מלא (10 פריטים).
  SENTENCE_CEILING: 40,
  // עד 10 פריטים — משפט אחד.
  MAX_ITEMS_PER_SENTENCE: 10,
  // מעל 10 פריטים — צ'אנקים של עד 7 (בפועל 5–7, מאוזנים).
  CHUNK_TARGET: 7,
};

// מחרוזות שאסור שיופיעו בסיפור: שרידי מנוע התחנות הישן והסבר שזור.
export const FORBIDDEN_STORY_STRINGS = ['ומיד נזכרת', 'הסימן החזותי', 'רואים אותו', 'המסע מתחיל ב'];

export function countStoryWords(text = '') {
  const clean = String(text || '').trim();
  return clean ? clean.split(/\s+/).length : 0;
}

// גדלי הצ'אנקים (מספר פריטים למשפט) לרשימה באורך n.
export function storyChunkSizes(n = 0) {
  if (!n || n < 1) return [];
  if (n <= STORY_BUDGET.MAX_ITEMS_PER_SENTENCE) return [n];
  const chunks = Math.ceil(n / STORY_BUDGET.CHUNK_TARGET);
  const base = Math.floor(n / chunks);
  const extra = n % chunks;
  return Array.from({ length: chunks }, (_, i) => base + (i < extra ? 1 : 0));
}

// תקציב המילים לצ'אנק אחד, לפי שמות העוגנים שבו.
// התקרה יורדת רק כששמות העוגנים עצמם ארוכים ממנה — עוגן לא נחתך לעולם.
export function storyWordBudget(labels = []) {
  const n = labels.length;
  if (!n) return 0;
  const anchorWords = labels.reduce((sum, label) => sum + countStoryWords(label), 0);
  return Math.max(
    anchorWords,
    Math.min(STORY_BUDGET.SENTENCE_CEILING, Math.max(STORY_BUDGET.WORDS_PER_ITEM * n, anchorWords + n))
  );
}

export function splitStorySentences(story = '') {
  return String(story || '').split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
}

// אכיפת התקציב: מספר משפטים כנדרש, וכל משפט בתקציב הצ'אנק שלו.
export function validateStoryBudget(story = '', labels = []) {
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

const COMPOUND_KEEP_REGEX = /סדרת אנימציה|בדיקת דם|בית חולים|הבית הלבן|שק כסף|לחיצת ידיים|קפה חם|פחית קולה|כיכר לחם|כרטיס אשראי|פנקס המחאות|מגדל פיזה|מגדל אייפל|הכותל המערבי|החומה הסינית|מכונת כביסה|מכונת תפירה|משאבת דלק|סכין גילוח|שקע חשמל|רולר צביעה|שעון מעורר|שעון חול|שטיח אדום|גביע זהב|שלט עצור|סימן שאלה|בועת מחשבה|לב שבור|בוגר אוניברסיטה|ארגז כלים|מברשת שיניים|מפתח ברגים|מד חום|אופנוע הארלי|מטוס ג'מבו|כדור פורח|גולגולת ועצמות|נייר דבק|חכת דיג|שק שינה|סופר מריו|הענק הירוק|מר בין|צ'רלי צ'פלין|מייקל ג'ורדן|פרדי מרקיורי|ביל גייטס|בובספוג|פו הדב|מיקי מאוס|דונלד דאק|קפטן אמריקה|איירון מן|הומר סימפסון|איש העטלף|איש הפלדה|הר פוג'י|פסל דוד|פסל החושב/;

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
  if (/נייר\s*דבק|סלוטייפ|מסקינטייפ/.test(text)) return 'נייר דבק';
  if (/מגדל\s*פיזה/.test(text)) return 'פיזה';
  if (/מגדל\s*אייפל/.test(text)) return 'אייפל';
  if (/הכותל\s*המערבי/.test(text)) return 'הכותל';
  if (/החומה\s*הסינית/.test(text)) return 'החומה הסינית';
  if (/טלפון\s*חוגה/.test(text)) return 'טלפון';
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
const ACTOR_REGEX = /בובספוג|דרקולה|סופר\s*מריו|מריו|סוניק|פיקאצ'ו|מר\s*בין|צ'רלי\s*צ'פלין|צפלין|איינשטיין|הענק\s*הירוק|האלק|שוורצנגר|מייקל\s*ג'ורדן|ג'ורדן|באטמן|איש\s*העטלף|סופרמן|איש\s*הפלדה|ספיידרמן|איירון\s*מן|קפטן\s*אמריקה|שרק|דונלד\s*דאק|מיקי\s*מאוס|פו\s*הדב|פינוקיו|מיניונים|סקובי|גולום|ברבי|הומר\s*סימפסון|רונלד\s*מקדונלד|הלו\s*קיטי|פרדי\s*מרקיורי|ביל\s*גייטס|מרילין\s*מונרו|הארי\s*פוטר|הגרינץ'|ג'וקר|דדפול|וונדר\s*וומן|סטיב\s*ג'ובס|ג'ובס|אלביס|טראמפ|אובמה|ביבי|הרצל|נפוליאון|שייקספיר|שרלוק|פרנקנשטיין|טרזן|פופאי|באגס\s*באני|מסי|רונאלדו|רונלדו|(?:^|\s)(?:לוחם|אביר|חייל|חיילת|שוטר|שוטרת|רופא|רופאה|תינוק|צנחן|ליצן|מתאגרף|תרמילאי|מלאך|הורים|אינסטלטור|חשמלאי|ספר|נגר|שף|טבח|נהג|טייס|קברניט|מורה|מוזיקאי)(?:\s|$)/;

const ANIMAL_REGEX = /(?:^|\s)(?:תרנגול|צפרדע|דרקון|אריה|נמר|כריש|דולפין|לווייתן|ינשוף|נשר|יונה|גמל|סוס|ג'ירפה|פיל|קוף|כלב|חתול|זיקית|חיפושית|עקרב|נחש|צב|דוב|פרה|שועל|זאב|פינגווין|תוכי|עטלף)(?:ים|ות|ה)?(?:\s|$)/;

const PROPER_NAME_REGEX = /^(בובספוג|דרקולה|סופר מריו|סוניק|פיקאצ'ו|מר בין|צ'רלי צ'פלין|איינשטיין|שוורצנגר|מייקל ג'ורדן|באטמן|סופרמן|ספיידרמן|איירון מן|קפטן אמריקה|שרק|דונלד דאק|מיקי מאוס|פו הדב|פינוקיו|גולום|ברבי|הומר סימפסון|רונלד מקדונלד|הלו קיטי|פרדי מרקיורי|ביל גייטס|אלביס|נפוליאון|שייקספיר|שרלוק|פרנקנשטיין|טרזן|פופאי|באגס באני|מסי|רונאלדו|פיזה|אייפל)/;

const VEHICLE_AIR_REGEX = /מטוס|מסוק|חללית|טיל|כדור\s*פורח|שאטל/;
const VEHICLE_SEA_REGEX = /ספינה|אונייה|אוניה|יאכטה|סירה|גונדולה|צוללת|ג'ט\s*סקי/;
const VEHICLE_LAND_REGEX = /פרארי|למבורגיני|פורשה|טסלה|מכונית|רכב|אופנוע|אופניים|רכבת|משאית|ג'יפ|מונית|קורקינט|כרכרה|דחפור/;

const LOCATION_REGEX = /(?:^|\s)(?:פירמידות|הבית\s*הלבן|פיזה|אייפל|קוליסאום|הכותל|חומה\s*הסינית|צ'יצ'ן\s*איצה|עזריאלי|הר\s*פוג'י|כנסיית|טירת|טירה|ארמון|מוסך|בנק|מרפאה|בית\s*חולים|סופר|מספרה|חוף|מדבר|יער|ג'ונגל|גינה|ים|קרח|מגדלור|גשר|הר\s*געש|מפלי\s*מים|מסעדה|מאפייה)(?:\s|$)/;

const FOOD_DRINK_REGEX = /(?:^|\s)(?:קפה|אספרסו|לחם|חלה|פיצה|המבורגר|פסטה|ספגטי|שניצל|עוגה|מרק|פחית|שוקולד|גלידה|תפוח|בננה|דונאט|סלט|גבינה|יין|בירה|מים|תה|קולה)(?:\s|$)/;
const DRINK_REGEX = /(?:^|\s)(?:קפה|אספרסו|מרק|תה|מים|יין|בירה|פחית|קולה|מיץ|שייק)(?:\s|$)/;

function classifyNode(node) {
  const { label, category } = node;
  const cat = String(category || '');

  if (ACTOR_REGEX.test(label) || /דמויות|אישים|סלבס|אינטראקציות/.test(cat)) return 'actor';
  if (ANIMAL_REGEX.test(label)) return 'animal';
  if (VEHICLE_AIR_REGEX.test(label) || VEHICLE_SEA_REGEX.test(label) || VEHICLE_LAND_REGEX.test(label) || /כלי\s*תחבורה/.test(cat)) return 'vehicle';
  if (LOCATION_REGEX.test(label) || /מבנים,\s*אתרים\s*וציוני\s*דרך/.test(cat)) return 'location';
  if (FOOD_DRINK_REGEX.test(label) || /מאכלים\s*ומאפים/.test(cat)) return 'food';
  return 'object';
}

// רמזים סמנטיים: [regex, פועל בגוף ראשון, מילת יחס, פועל חלופי?]
// העוגן עצמו תמיד מופיע בשמו המלא — הפועל רק נותן לו תפקיד.
const CLAUSE_HINTS = [
  [/משקפי|משקפיים/, 'הרכבתי', ''],
  [/כובע|חולצה|מעיל|שמלה|מכנס|נעליים|נעל|גרביים|צעיף|כפפות/, 'לבשתי', ''],
  [/שעון\s*יד|צמיד|שרשרת|טבעת|עניבה|מדליה|כתר/, 'ענדתי', ''],
  [/מגבת/, 'התנגבתי', 'ב'],
  [/מטרייה/, 'פתחתי', ''],
  [/תיקייה|קלסר|מסמכים/, 'תייקתי', 'ב'],
  [/תיק|מזוודה|תרמיל|ילקוט/, 'נשאתי', ''],
  [/קופסת|קופסה|ארגז|צנצנת/, 'פתחתי', ''],
  [/ישיבה|פגישה|הרצאה|שיעור|אספה|כנס|טקס/, 'נכנסתי', 'ל', 'הגעתי'],
  [/שירה|מוזיקה|מנגינה|קונצרט/, 'שמעתי', ''],
  [/^(שיר)(\s|$)/, 'שמעתי', ''],
  [/שיחה/, 'ניהלתי', ''],
  [/חופשה|טיול/, 'יצאתי', 'ל'],
  [/^(עץ|דקל)(\s|$)/, 'נשענתי', 'על'],
  [/פרח|ורד|חמנייה|חמניות/, 'הרחתי', ''],
  [/צמח|עציץ/, 'השקיתי', ''],
  [/מספריים/, 'גזרתי', 'ב'],
  [/מפתח\s*שוודי|מברג|פטיש|מסור|מקדחה|מפתח\s*ברגים/, 'השתמשתי', 'ב'],
  [/מצלמה/, 'צילמתי', 'ב'],
  [/טלפון|סמארטפון/, 'דיברתי', 'ב'],
  [/מקלדת/, 'הקלדתי', 'ב'],
  [/מחשבון/, 'חישבתי', 'ב'],
  [/מחשב|לפטופ/, 'עבדתי', 'על'],
  [/^(ספר)(\s|$)|מחברת|עיתון|מגזין/, 'קראתי', 'ב'],
  [/גיטרה|כינור|פסנתר|חליל|תוף|חצוצרה/, 'ניגנתי', 'ב'],
  [/כדור/, 'שיחקתי', 'ב'],
  [/מיקרופון/, 'דיברתי', 'ב', 'שרתי'],
  [/מטאטא/, 'טאטאתי', 'ב'],
  [/מגהץ/, 'גיהצתי', 'ב'],
  [/מכונת\s*כביסה/, 'הפעלתי', ''],
  [/מכונת\s*תפירה|מחט/, 'תפרתי', 'ב'],
  [/סכין\s*גילוח/, 'התגלחתי', 'ב'],
  [/מברשת\s*שיניים/, 'צחצחתי', 'ב'],
  [/שעון\s*מעורר/, 'התעוררתי', 'מ'],
  [/שעון/, 'הבטתי', 'ב'],
  [/מיטה/, 'נרדמתי', 'ב'],
  [/כרית/, 'ישנתי', 'על'],
  [/אוהל|שק\s*שינה/, 'ישנתי', 'ב'],
  [/סולם/, 'טיפסתי', 'על'],
  [/חכת\s*דיג|חכה/, 'דגתי', 'ב'],
  [/מכחול|רולר\s*צביעה|צבע/, 'צבעתי', 'ב'],
  [/חותמת/, 'החתמתי', 'ב'],
  [/כספומט/, 'משכתי כסף', 'מ'],
  [/אשראי|כרטיס/, 'שילמתי', 'ב'],
  [/מזרק|סטטוסקופ|מדחום|מד\s*חום/, 'נבדקתי', 'ב'],
  [/סבון|שמפו/, 'התקלחתי', 'עם'],
  [/מפה|מצפן/, 'ניווטתי', 'ב'],
  [/משקפת/, 'השקפתי', 'ב'],
  [/דרכון/, 'טסתי', 'עם'],
  [/משאבת\s*דלק/, 'תדלקתי', 'ב'],
  [/תחמושת/, 'טענתי', ''],
  [/חרב|רובה|אקדח|מגן/, 'אחזתי', 'ב'],
  [/בלון/, 'החזקתי', ''],
  [/^(נר)(\s|$)|פנס|מנורה|מנורת|גפרור/, 'הדלקתי', ''],
  [/מטען/, 'חיברתי', ''],
  [/שקע/, 'חיברתי', 'ל'],
  [/מפתח/, 'השתמשתי', 'ב'],
  [/דלת|חלון|שער/, 'פתחתי', ''],
  [/כיסא|ספסל/, 'ישבתי', 'על'],
  [/שולחן/, 'ישבתי', 'ליד'],
  [/גשר/, 'חציתי', ''],
  [/^(הר|גבעה)(\s|$)/, 'טיפסתי', 'על'],
  [/בריכה|אגם|(^|\s)ים(\s|$)/, 'שחיתי', 'ב'],
  [/שלג|קרח/, 'החלקתי', 'על'],
  [/מדורה/, 'התחממתי', 'ליד'],
  [/גשם/, 'נרטבתי', 'ב'],
  [/שמש/, 'התחממתי', 'ב'],
  [/ירח|כוכב|ענן/, 'הבטתי', 'ב'],
  [/בקבוק/, 'פתחתי', ''],
];

// רוטציות תפקיד: פועל שונה לכל פריט ככל האפשר, בלי לחזור על אותו פועל במשפט.
const ROLE_ROTATIONS = {
  actor: [['פגשתי', 'את'], ['דיברתי', 'עם'], ['הצטרפתי', 'ל'], ['הלכתי', 'עם'], ['שיחקתי', 'עם'], ['צחקתי', 'עם']],
  animal: [['ליטפתי', 'את'], ['האכלתי', 'את'], ['קראתי', 'ל'], ['הבטתי', 'ב']],
  location: [['נכנסתי', 'ל'], ['הגעתי', 'ל'], ['טיילתי', 'ל'], ['חזרתי', 'ל']],
  drink: [['שתיתי', ''], ['לגמתי', '']],
  food: [['אכלתי', ''], ['טעמתי', '']],
  object: [['לקחתי', 'את'], ['הנחתי', 'את'], ['בדקתי', 'את'], ['שמרתי', 'את'], ['הרמתי', 'את'], ['פתחתי', 'את']],
};

function vehicleClauses(label) {
  if (VEHICLE_AIR_REGEX.test(label)) return [['טסתי', 'ב'], ['המראתי', 'ב']];
  if (VEHICLE_SEA_REGEX.test(label)) return [['הפלגתי', 'ב'], ['שטתי', 'ב']];
  if (/אופנוע|אופניים|קורקינט/.test(label)) return [['רכבתי', 'על'], ['דהרתי', 'על']];
  return [['נסעתי', 'ב'], ['דהרתי', 'ב']];
}

// רמזי ראש-שם שגוברים על סיווג כללי: "כובע שף" הוא לבוש ולא שף,
// "מצנם פרוסות לחם" הוא מכשיר ולא מאכל, "מצבר רכב" אינו כלי רכב.
const PRE_HINTS = [
  [/^(כובע|חולצה|מעיל|שמלה)/, 'לבשתי', ''],
  [/^משקפי|^משקפיים/, 'הרכבתי', ''],
  [/מכונת(?! תפירה)|מצנם|טוסטר|תנור|מיקרוגל|קומקום/, 'הפעלתי', ''],
  [/מקרר/, 'פתחתי', ''],
  [/מצבר|סוללה|סוללות/, 'החלפתי', ''],
];

function clauseOptions(node) {
  const { label } = node;
  for (const [test, verb, prep] of PRE_HINTS) {
    if (test.test(label)) return { options: [[verb, prep]], droppable: false };
  }
  const role = classifyNode(node);
  // דמות/חיה קודם לרמזים, כדי ש"נהג" לא יהפוך לכלי ו"סוס" יישאר חיה.
  if (role === 'actor') return { options: ROLE_ROTATIONS.actor, droppable: false };
  if (role === 'animal') {
    if (/סוס|גמל|דרקון|פיל/.test(label)) return { options: [['רכבתי', 'על']], droppable: false };
    return { options: ROLE_ROTATIONS.animal, droppable: false };
  }
  if (role === 'vehicle') return { options: vehicleClauses(label), droppable: false };
  if (role === 'food') {
    return { options: DRINK_REGEX.test(label) ? ROLE_ROTATIONS.drink : ROLE_ROTATIONS.food, droppable: false };
  }
  for (const [test, verb, prep, altVerb] of CLAUSE_HINTS) {
    if (test.test(label)) {
      const options = altVerb ? [[verb, prep], [altVerb, prep]] : [[verb, prep]];
      return { options, droppable: false };
    }
  }
  if (role === 'location') return { options: ROLE_ROTATIONS.location, droppable: false };
  return { options: ROLE_ROTATIONS.object, droppable: true };
}

// חיבור מילת יחס לעוגן בעברית תקינה, כשהעוגן נשאר בשמו המלא.
// "את" רק לפני שם מיודע/פרטי; לפני שם סתמי הוא מיותר ומבזבז תקציב.
function renderClause(verb, prep, anchor) {
  if (prep === 'את') {
    return PROPER_NAME_REGEX.test(anchor) || anchor.startsWith('ה')
      ? `${verb} את ${anchor}`
      : `${verb} ${anchor}`;
  }
  if (!prep) return `${verb} ${anchor}`;
  if (prep === 'ב' || prep === 'ל') {
    // ה' הידיעה נבלעת אחרי ב/ל (בישיבה, לא בהישיבה) — אז מפרידים במילת יחס מלאה.
    if (anchor.startsWith('ה')) return `${verb} ${prep === 'ב' ? 'בתוך' : 'אל'} ${anchor}`;
    return `${verb} ${prep}${anchor}`;
  }
  if (prep === 'מ') {
    return anchor.startsWith('ה') ? `${verb} מ${anchor}` : `${verb} מה${anchor}`;
  }
  return `${verb} ${prep} ${anchor}`;
}

function journeyNode(item) {
  if (!item) return null;
  if (typeof item === 'string') {
    const label = item.trim();
    return label ? { label, category: '' } : null;
  }
  const activeCandidate =
    Array.isArray(item.candidates) && typeof item.currentCandidateIndex === 'number'
      ? item.candidates[item.currentCandidateIndex]
      : null;
  const label = String(
    item.associationWord || activeCandidate?.anchorName || item.anchorName || item.card?.name || item.matchedCard?.name || item.title || item.itemTitle || ''
  ).trim().replace(/['׳]+$/g, '');
  if (!label) return null;
  const category = item.category || activeCandidate?.category || item.card?.category || item.matchedCard?.category || '';
  return { label, category };
}

// משפט אחד לצ'אנק: פסוקית קצרה לכל תחנה, בסדר, בתקציב.
// אם שמות העוגנים ארוכים מהתקציב, מוותרים קודם על "את" ואז על פועל
// של חפץ רגיל — העוגן עצמו לעולם לא נחתך ולא נעלם.
function buildChunkSentence(nodes) {
  const usedVerbs = new Set();
  const clauses = nodes.map(node => {
    const { options, droppable } = clauseOptions(node);
    const [verb, prep] = options.find(([v]) => !usedVerbs.has(v)) || options[0];
    usedVerbs.add(verb);
    const full = renderClause(verb, prep, node.label);
    const variants = [full];
    if (full.includes(' את ')) variants.push(full.replace(' את ', ' '));
    variants.push(node.label);
    return { variants, level: 0, droppable };
  });

  const budget = storyWordBudget(nodes.map(n => n.label));
  const totalWords = () => clauses.reduce((sum, c) => sum + countStoryWords(c.variants[c.level]), 0);
  // דחיסה מדורגת עד התקציב: חפצים רגילים קודם, אחר כך כל השאר (חוץ מהפסוקית הראשונה).
  for (const droppableOnly of [true, false]) {
    for (let i = clauses.length - 1; i >= 1 && totalWords() > budget; i--) {
      const clause = clauses[i];
      if (droppableOnly && !clause.droppable) continue;
      while (clause.level < clause.variants.length - 1 && totalWords() > budget) clause.level++;
    }
  }

  const parts = clauses.map(c => c.variants[c.level]);
  if (parts.length === 1) return `${parts[0]}.`;
  if (parts.length === 2) return `${parts[0]} ו${parts[1]}.`;
  return `${parts.slice(0, -1).join(', ')} ו${parts[parts.length - 1]}.`;
}

/**
 * הסיפור המקומי: משפט אחד מתומצת לרשימה של עד 10 פריטים;
 * רשימה ארוכה יותר מתחלקת לצ'אנקים קצרים באותו תקציב.
 * ההסבר החושף אינו נכנס לכאן — הוא נשאר מתחת לתמונה.
 */
export function journeyStationStory(items = []) {
  const nodes = (Array.isArray(items) ? items : []).map(journeyNode).filter(Boolean);
  if (!nodes.length) return '';
  const sentences = [];
  let offset = 0;
  for (const size of storyChunkSizes(nodes.length)) {
    sentences.push(buildChunkSentence(nodes.slice(offset, offset + size)));
    offset += size;
  }
  return sentences.join(' ');
}

export function validateStoryOrder(story = '', labels = []) {
  const text = String(story || '');
  let pos = -1;
  for (const label of labels) {
    const clean = String(label || '').trim();
    if (!clean) continue;
    // התאמה גמישה: התווית המלאה, או המילה המשמעותית הראשונה שלה (הטיה/יידוע מותרים)
    let idx = text.indexOf(clean, pos + 1);
    if (idx === -1) {
      const firstWord = clean.split(/\s+/)[0];
      idx = text.indexOf(firstWord, pos + 1);
    }
    if (idx === -1 || idx <= pos) return false;
    pos = idx;
  }
  return true;
}

export function isDegenerateStory(story = '') {
  const text = String(story || '');
  if (!text.trim()) return true;
  if (hasForbiddenStoryString(text)) return true;
  // משפט אחד ארוך מהתקרה = מגילה, גם אם אין בו מחרוזת אסורה.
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
 * הסופר ההיברידי: Gemini כותב באותו כלל בדיוק — משפט אחד מתומצת
 * בתקציב המילים, בלי הסברים. חריגה מהתקציב/מהסדר/ממספר המשפטים
 * נדחית והסיפור נופל למנוע המקומי.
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
    ? `משפט אחד בלבד, עד ${budgets[0]} מילים בסך הכול.`
    : `${sizes.length} משפטים בלבד: ${sizes.map((size, i) => `משפט ${i + 1} ל-${size} העוגנים הבאים, עד ${budgets[i]} מילים`).join('; ')}.`;

  const prompt = `אתה "הסופר" — כותב סיפור זיכרון קצר בעברית לפי קודקס הסיפורים.
קיבלת עוגנים חזותיים בסדר התחנות:
${labels.map((label, i) => `${i + 1}. ${label}`).join('\n')}

חוקי ברזל:
1. **${sentenceRule}** הסיפור לא צריך להיות מגילה — משפט מתומצת ביותר, פשוט, קולח ומהודק. סה"כ עד ${totalBudget} מילים.
2. סיטואציה אחת הגיונית ויומיומית. כל העוגנים מופיעים בשמם המדויק, פעם אחת כל אחד, בדיוק בסדר שניתן.
3. לכל עוגן תפקיד תחבירי שונה ככל האפשר: דמות שפוגשים, כלי שנוסעים בו, לבוש שלובשים, מאכל שאוכלים, מקום שנכנסים אליו. אסור לחזור על אותו פועל.
4. **בלי הסברים**: אסור להסביר למה עוגן קשור לפריט, אסור "ומיד נזכרת", אסור פעולה מוזרה לכל תחנה, אסור רשימת מכולת של שמות עצם בלי פעלים.
5. אסור להמציא דמות או חפץ שלא ברשימה. עברית תקינה, אותיות עבריות בלבד, בלי אימוג'ים.

דוגמת מופת ל-5 עוגנים (רונאלדו, סטיב ג'ובס, פרארי, משקפי שמש, בקבוק מים):
"רונאלדו וסטיב ג'ובס נסעו בפרארי, לבשו משקפי שמש ושתו בקבוק מים."

החזר אך ורק JSON תקין:
{
  "reasoning": "משפט קצר על הסיטואציה שבחרת",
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
            // ולידציה קשיחה: תקציב מילים, מספר משפטים, סדר עוגנים, בלי מחרוזות אסורות.
            // חריגה בכל אחד מהם דוחה את סיפור Gemini ונופלת למקומי.
            if (!hasForeignScript && story.length >= 8 && /[\u0590-\u05FF]/.test(story)
              && validateStoryOrder(story, labels)
              && validateStoryBudget(story, labels)
              && !hasForbiddenStoryString(story)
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

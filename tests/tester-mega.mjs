// Mega harness (לירי 2026-12-22 22:58): thousands of generated lists,
// no browser. Measures every channel on two disjoint vocabularies:
//   A = tuning nouns, B = held-out nouns (never used to fix against).
// Channels: extraction, candidates, chosen, literal anchor, explanation
// presence/reveal, image file, collisions, adjacent silhouette, story
// (empty/enumeration/budget/order/broken/transformations), timing.
// Usage: node tests/tester-mega.mjs [--lists 1000] [--set A|B|both] [--examples N]
import { readFileSync, existsSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey, universalFallbackAnchors } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList, silhouetteFamilyOf, isLiteralAnchor } from '../src/utils/candidateDiversity.js';
import {
  authorWeaveStory, hasEnumerationOnlyStory, hasBrokenAnchorName,
  countStoryWords, storyWordBudget, countStoryTransformations, validateStoryAnchors,
} from '../src/utils/theAuthorStoryEngine.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('export function extractTaskBranchKeyword');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const extractTaskBranchKeyword = eval('(' + orch.slice(fnStart, fnEnd).replace('export function', 'function') + ')');

// [noun, acceptable branch tokens] — everyday list vocabulary.
const NOUNS_A = [
  ['חלב'],['לחם'],['ביצים'],['גבינה'],['קפה'],['סוכר'],['אורז'],['פסטה'],['עגבניות'],['מלפפונים'],
  ['תרופות'],['ויטמינים'],['משקפיים'],['מטרייה'],['מפתחות','מפתח'],['ארנק'],['טלפון'],['מטען'],['אוזניות'],['מחשב'],
  ['ספר'],['מחברת'],['עטים','עט'],['נייר'],['דבק'],['מספריים'],['סוללות','סוללה'],['נורה'],['מברג'],['פטיש'],
  ['צבע'],['מברשת'],['מגבת'],['סבון'],['שמפו'],['משחת שיניים','שיניים'],['נייר טואלט','טואלט'],['שקיות','שקית'],['נרות','נר'],['גפרורים'],
  ['כרטיסים','כרטיס'],['דרכון'],['ביטוח'],['חשבון חשמל','חשמל'],['שכר דירה','דירה'],['מתנה'],['פרחים','פרח'],['עוגה'],['יין'],['בירה'],
  ['נעליים'],['גרביים'],['חולצה'],['מכנסיים'],['מעיל'],['כובע'],['צעיף'],['כפפות'],['תיק'],['מזוודה'],
  ['דלק'],['צמיג'],['שמן מנוע','מנוע'],['מים לרכב','רכב'],['חניה'],['רכבת'],['אוטובוס'],['מונית'],['טיסה'],['מלון'],
  ['רופא שיניים','שיניים'],['רופא עיניים','עיניים'],['פיזיותרפיה'],['בדיקת דם','דם'],['חיסון'],['מרשם'],['אופטיקאי'],['מספרה'],['מניקור'],['עיסוי'],
  ['שיעור פילאטיס','פילאטיס'],['אימון כושר','כושר'],['בריכה'],['ריצה'],['אופניים'],['יוגה'],['כדורגל'],['טניס'],['שחייה'],['טיפוס'],
  ['דוח'],['מצגת'],['ישיבה'],['מייל'],['חוזה'],['תקציב'],['משכורת'],['קורות חיים','חיים'],['ראיון'],['פרויקט'],
  ['כלב'],['חתול'],['דגים','דג'],['צמח'],['גינה'],['דשא'],['עץ'],['זרעים'],['דשן'],['עציץ'],
];
const NOUNS_B = [
  ['יוגורט'],['חמאה'],['דבש'],['ריבה'],['קמח'],['שמרים'],['תבלינים','תבלין'],['שמן זית','זית'],['חומץ'],['קטשופ'],
  ['טונה'],['סלמון'],['עוף'],['בשר'],['נקניקיות'],['חומוס'],['טחינה'],['פיתות','פיתה'],['קרקרים'],['שוקולד'],
  ['אקמול'],['פלסטרים','פלסטר'],['תחבושת'],['מד חום','חום'],['קרם הגנה','הגנה'],['דאודורנט'],['בושם'],['לק'],['מסרק'],['מייבש שיער','שיער'],
  ['מטאטא'],['יעה'],['דלי'],['סמרטוט'],['אקונומיקה'],['מרכך כביסה','כביסה'],['אבקת כביסה','כביסה'],['מגהץ'],['קולבים','קולב'],['ווילון','וילון'],
  ['שטיח'],['מנורה'],['כרית'],['שמיכה'],['סדין'],['מזרן'],['כיסא'],['שולחן'],['מדף'],['מראה'],
  ['שעון'],['יומן'],['לוח שנה','שנה'],['מפה'],['מצפן'],['פנס'],['אוהל'],['שק שינה','שינה'],['תרמיל'],['בקבוק מים','מים'],
  ['גיטרה'],['פסנתר'],['כינור'],['תופים','תוף'],['חליל'],['מיקרופון'],['רמקול'],['מצלמה'],['חצובה'],['עדשה'],
  ['סרט'],['הצגה'],['קונצרט'],['מוזיאון'],['ספרייה'],['גן חיות','חיות'],['חוף'],['פארק'],['שוק'],['קניון'],
  ['אינסטלטור'],['חשמלאי'],['מנעולן'],['צבעי'],['נגר'],['טכנאי'],['שליח'],['מורה'],['מאמן'],['יועץ'],
  ['חתונה'],['יום הולדת','הולדת'],['ברית'],['אזכרה'],['מסיבה'],['ארוחת ערב','ארוחה'],['פיקניק'],['טיול'],['סדנה'],['הרצאה'],
];

const NOUNS_C = [
  ['אבטיח'],['מנגו'],['אננס'],['תותים','תות'],['אפרסק'],['שזיף'],['ענבים'],['אגס'],['רימון'],['תמרים','תמר'],
  ['פטריות','פטרייה'],['בצל'],['שום'],['גזר'],['תפוחי אדמה','אדמה'],['בטטה'],['חציל'],['קישוא'],['פלפל'],['חסה'],
  ['שקדים'],['אגוזים','אגוז'],['צימוקים'],['גרנולה'],['קוואקר'],['עדשים'],['חיטה'],['בורגול'],['קינואה'],['כוסמת'],
  ['מזלג'],['כף'],['סכין'],['צלחת'],['קערה'],['כוס'],['בקבוק יין','יין'],['מחבת'],['סיר'],['תבנית'],
  ['וילון אמבטיה','אמבטיה'],['ברז'],['צינור'],['אסלה'],['כיור'],['אריחים','אריח'],['מלט'],['לבנים','לבנה'],['חול'],['חצץ'],
  ['אופנוע'],['קורקינט'],['גלגיליות'],['סקייטבורד'],['סירה'],['יאכטה'],['מטוס'],['מסוק'],['רכבל'],['מעבורת'],
  ['חליפה'],['שמלה'],['חצאית'],['עניבה'],['חגורה'],['תכשיטים','תכשיט'],['שרשרת'],['צמיד'],['טבעת'],['עגילים','עגיל'],
  ['מברשת שיניים','שיניים'],['חוט דנטלי','דנטלי'],['מי פה','פה'],['קרם ידיים','ידיים'],['שפתון'],['מסקרה'],['צללית'],['סומק'],['פודרה'],['איפור'],
  ['מחברת ציור','ציור'],['צבעי מים','צבעים'],['מכחולים','מכחול'],['בד קנבס','קנבס'],['חימר'],['פלסטלינה'],['חרוזים'],['חוט רקמה','רקמה'],['מחט'],['כפתורים','כפתור'],
  ['זרעים לגינה','זרעים'],['שתילים','שתיל'],['אדנית'],['מזמרה'],['כפפות גינה','גינה'],['מריצה'],['טורייה'],['מגרפה'],['צינור גינה','גינה'],['ממטרה'],
];

// Set D: fresh held-out vocab authored 2026-12-22 23:46 loop, never fitted.
const NOUNS_D = [
  ['אבוקדו'],['קיווי'],['אוכמניות'],['פטל'],['דובדבנים'],['סלק'],['כרובית'],['ברוקולי'],['אפונה'],['תירס'],
  ['מקלדת'],['מדפסת'],['סורק'],['כבל'],['משקפת'],['אקווריום'],['כלוב'],['רצועה'],['קולר'],['מקדחה'],
  ['מסור'],['פלס'],['ברגים','בורג'],['מסמרים','מסמר'],['דיבלים'],['אזיקונים'],['מסננת'],['קולפן'],['פומפייה'],['פותחן'],
  ['מגש'],['קנקן'],['תרמוס'],['צידנית'],['מטף'],['מנעול'],['שלט'],['אנטנה'],['ראוטר'],['מודם'],
  ['משקל'],['משאף'],['חיתולים'],['מגבונים'],['מוצץ'],['עגלה'],['קסדה'],['משקולות'],['גומייה'],['הליכון'],
  ['סולם'],['רולר'],['טפטפות'],['ארגז כלים','כלים'],['סרט מדידה','מדידה'],['ניילון נצמד','ניילון'],['תבנית אפייה','אפייה'],['מערוך'],['חולץ פקקים','פקקים'],['גלאי עשן','עשן'],
  ['כונן קשיח','כונן'],['מטען אלחוטי','מטען'],['שעון חכם','שעון'],['מד לחץ דם','לחץ'],['קרם לחות','לחות'],['מושב בטיחות','בטיחות'],['מגני ברכיים','ברכיים'],['חבל קפיצה','קפיצה'],['דלי צבע','צבע'],['נייר שיוף','שיוף'],
  ['משמש'],['נקטרינה'],['קולורבי'],['צנון'],['שעועית'],['אפרסמון'],['פסיפלורה'],['ליצי'],['חבוש'],['שסק'],
  ['מצקת'],['תרווד'],['מלקחיים'],['קרש חיתוך','חיתוך'],['סכין שף','סכין'],['מחבת גריל','גריל'],['סיר לחץ','לחץ'],['קומקום'],['טוסטר'],['מיקרוגל'],
  ['מקפיא'],['מייבש כביסה','כביסה'],['מדיח כלים','כלים'],['שואב אבק','שואב'],['מגהץ קיטור','קיטור'],['מאוורר'],['מזגן'],['תנור חימום','חימום'],['רדיאטור'],['דוד שמש','שמש'],
];

// Set E: fresh held-out vocab authored 2026-12-23 loop, never fitted.
const NOUNS_E = [
  ['מהדק'],['סיכות'],['טושים','טוש'],['קלסר'],['מעטפות','מעטפה'],['בולים','בול'],['חותמת'],['מחורר'],['סרגל'],['מחק'],
  ['מחדד'],['טיפקס'],['מדבקות','מדבקה'],['פנקס'],['מגנטים','מגנט'],['שעון קיר','שעון'],['מגבים','מגב'],['מצבר'],['מראות צד','מראה'],['גלגל חלופי','גלגל'],
  ['כבלי התנעה','התנעה'],['שמן גיר','גיר'],['נוזל קירור','קירור'],['מסנן אוויר','מסנן'],['עגלת תינוק','עגלה'],['כיסא אוכל','כיסא'],['סינר'],['מעבד מזון','מזון'],['בלנדר'],['מיקסר'],
  ['מכונת קפה','קפה'],['מקציף חלב','חלב'],['תבנית סיליקון','סיליקון'],['כפפות תנור','תנור'],['ספוג כלים','ספוג'],['משחת שרירים','שרירים'],['טיפות אוזניים','אוזניים'],['תרסיס גרון','גרון'],['פרוביוטיקה'],['סנפירים'],
  ['שנורקל'],['חליפת צלילה','צלילה'],['כדור יוגה','יוגה'],['גלגלת בטן','בטן'],['דבק מגע','דבק'],['צבע קיר','צבע'],['מברשת צבע','צבע'],['נייר זכוכית','זכוכית'],['אזמל'],['מפתח אלן','מפתח'],
  ['סרט בידוד','בידוד'],['חוט חשמל','חשמל'],['טופו'],['חלב שקדים','שקדים'],['חמאת בוטנים','בוטנים'],['שמן קוקוס','קוקוס'],['קמח מלא','קמח'],['סוכר חום','סוכר'],['מלח ים','מלח'],['עניבת פרפר','עניבה'],
  ['כפפות עור','עור'],['צעיף צמר','צמר'],['גרבי צמר','צמר'],['נעלי בית','נעליים'],['סנדלים'],['מגפיים'],['חולצת פשתן','פשתן'],['כונן חיצוני','כונן'],['זיכרון נייד','זיכרון'],['מצלמת רשת','רשת'],
  ['רמקול נייד','רמקול'],['סוללת גיבוי','גיבוי'],['כבל טעינה','טעינה'],['מתאם'],['עכבר אלחוטי','עכבר'],['מקלדת אלחוטית','מקלדת'],['אוזניות אלחוטיות','אוזניות'],['מטען נייד','מטען'],['מגן מסך','מסך'],['כיסוי טלפון','טלפון'],
  ['שקית קניות','שקית'],['סל קניות','סל'],['עגלת קניות','עגלה'],['מפת שולחן','מפה'],['מפיות','מפית'],['כוסות יין','יין'],['צלחות הגשה','צלחת'],['קערת סלט','סלט'],['מגש הגשה','מגש'],['קנקן מים','קנקן'],
  ['כרית נוי','כרית'],['שטיחון אמבטיה','שטיחון'],['מגבת חוף','מגבת'],['קרם שיזוף','שיזוף'],['משקפי קריאה','משקפיים'],['עדשות מגע','עדשות'],['תמיסת עדשות','עדשות'],['מברשת חשמלית','מברשת'],['משחת שיניים לילדים','שיניים'],['חוט דנטלי לילדים','דנטלי'],
];

// Set F: fresh held-out vocab authored 2026-12-23 00:46 loop, before any fix this run, never fitted.
const NOUNS_F = [
  ['חלבה'],['במבה'],['קרמבו'],['גלידה'],['סוכריות','סוכריה'],['מסטיק'],['פיצוחים'],['גרעינים'],['חטיף חלבון','חלבון'],['כרוב'],
  ['סלרי'],['פטרוזיליה'],['כוסברה'],['שמיר'],['נענע'],['לימון'],['תפוז'],['קלמנטינה'],['אשכולית'],['מסחטה'],
  ['ווק'],['נייר אפייה','אפייה'],['נייר כסף','כסף'],['קשיות','קשית'],['סלוטייפ'],['שדכן'],['חוצצים','חוצץ'],['לוח מחיק','לוח'],['טוש מחיק','טוש'],['אטבים','אטב'],
  ['גומיות','גומייה'],['דיו'],['טונר'],['כרטיס זיכרון','זיכרון'],['דיסק און קי','דיסק'],['מסך מחשב','מסך'],['מפתח שוודי','מפתח'],['ידית דלת','ידית'],['וו תלייה','תלייה'],['נוזל כלים','כלים'],
  ['מטליות','מטלית'],['שקיות זבל','זבל'],['נייר סופג','נייר'],['חומר חיטוי','חיטוי'],['מסיר שומנים','שומנים'],['בקבוק תינוק','תינוק'],['משאבת חלב','חלב'],['צעצוע'],['פאזל'],['לגו'],
  ['בובה'],['כדור'],['מזרן יוגה','יוגה'],['בקבוק ספורט','ספורט'],['מגבת ספורט','ספורט'],['נעלי ריצה','ריצה'],['בגד ים','ים'],['משקפי שחייה','שחייה'],['כובע שחייה','שחייה'],['משכך כאבים','כאבים'],
  ['טיפות עיניים','עיניים'],['גזה'],['נוזל שמשות','שמשות'],['מחזיק טלפון','טלפון'],['כיסוי מושב','מושב'],['תחתונים'],['גופייה'],['פיגמה'],['כפכפים'],['תעודת זהות','זהות'],
  ['רישיון נהיגה','רישיון'],['כרטיס אשראי','אשראי'],['חשבונית'],['קבלה'],['אישור רפואי','אישור'],['הפניה'],['אדמה לשתילה','שתילה'],['סוכך שמש','שמש'],['מחצלת'],['קרם לחות','לחות'],
  ['פנס ראש','פנס'],['מזרן שטח','מזרן'],['כילה'],['ערסל'],['מחבת פסים','מחבת'],['סיר אידוי','אידוי'],['קערת ערבוב','קערה'],['מסננת קמח','מסננת'],['משקל מטבח','משקל'],['טיימר'],
  ['שעון מעורר','שעון'],['מנורת לילה','מנורה'],['וילון'],['שטיח'],['כרית'],['שמיכה'],['סדין'],['מזרן'],['כיסא'],['שולחן'],
];

// Set G: fresh held-out vocab authored 2026-12-23 01:16 loop, before any fix
// this run, never fitted. Category-lexicon expansion this run must not
// contain G nouns/tokens; G measures morphology + pre-existing coverage.
const NOUNS_G = [
  ['ויסקי'],['שמפניה'],['אספרסו'],['קרואסון'],['בייגל'],['סופגניות'],['מצות'],['חרוסת'],['פנקייק'],['מילקשייק'],
  ['סייטן'],['טמפה'],['אצות'],['מיסו'],['רוטב סויה','סויה'],['חרדל'],['מיונז'],['פסטו'],['איולי'],['סחוג'],
  ['סחבה'],['פח אשפה','אשפה'],['מברשת אסלה','אסלה'],['נוזל רצפה','רצפה'],['ספריי חלונות','חלונות'],['מרכך שיער','שיער'],['קצף גילוח','גילוח'],['מברשת שיער','שיער'],['פן'],['מחליק שיער','שיער'],
  ['סרט שיער','שיער'],['קרם גוף','גוף'],['שמן גוף','גוף'],['מסכת פנים','פנים'],['פילינג'],['מי ורדים','ורדים'],['טייץ'],['חזייה'],['חגורת בטן','בטן'],['כובע מצחייה','מצחייה'],
  ['תיק צד','תיק'],['תיק גב','תיק'],['מזוודת טרולי','מזוודה'],['שקית בד','שקית'],['גיר'],['לוח גיר','גיר'],['ספר לימוד','ספר'],['חוברת עבודה','חוברת'],['קלמר'],['מערכת שעות','שעות'],
  ['גיליון ציונים','ציונים'],['מחשבון'],['אוכל לכלב','כלב'],['חול חתולים','חתולים'],['רצועת כלב','כלב'],['מזון לדגים','דגים'],['זרעי חמניות','חמניות'],['קומפוסט'],['מיכל מים','מים'],['כבל גרירה','גרירה'],
  ['משולש אזהרה','אזהרה'],['אפוד זוהר','אפוד'],['מפתח גלגלים','גלגלים'],['משאבת אוויר','אוויר'],['נוזל בלמים','בלמים'],['תיק עזרה ראשונה','עזרה'],['מד סטורציה','סטורציה'],['שקית קרח','קרח'],['כרית חימום','חימום'],['משחת עיניים','עיניים'],
  ['טיפות אף','אף'],['כדורי מציצה','מציצה'],['מגנזיום'],['אבץ'],['חבל כביסה','כביסה'],['מתקן ייבוש','ייבוש'],['ארגז אחסון','אחסון'],['קופסת אחסון','אחסון'],['שקית ואקום','ואקום'],['ידית ארון','ארון'],
  ['מנורת שולחן','מנורה'],['מגירת מטבח','מגירה'],['כיסא גלגלים','גלגלים'],['שולחן כתיבה','כתיבה'],['מדף ספרים','ספרים'],['ארון בגדים','בגדים'],['מראת גוף','מראה'],['שטיח כניסה','שטיח'],['וילון מקלחת','מקלחת'],['מגבת ידיים','ידיים'],
  ['סבון ידיים','ידיים'],['נייר מגבת','מגבת'],['שקית ניילון','ניילון'],['קופסת נעליים','נעליים'],['תיק איפור','איפור'],['מברשת איפור','איפור'],['ספוגית איפור','איפור'],['לק גל','לק'],['מסיר לק','לק'],['פצירת ציפורניים','ציפורניים'],
];

// Set H: fresh held-out vocab authored 2026-12-23 01:46 loop, before any
// fix this run, never fitted. Story-grammar batch must not fit H nouns.
const NOUNS_H = [
  ['טרמפולינה'],['נדנדה'],['מגלשה'],['קרוסלה'],['דוכן'],['קרקס'],['ליצן'],['קוסם'],['הליום'],['זיקוקים'],
  ['חצוצרה'],['סקסופון'],['קלרינט'],['נבל'],['מפוחית'],['אקורדיון'],['קסילופון'],['פעמונים'],['תוף מרים'],['בנגו'],
  ['אבטחה'],['תנועה'],['אינטרקום'],['שער'],['מחסום'],['רמזור'],['חציה'],['כיכר'],['מדרכה'],['גשר'],
  ['משלוח'],['מעקב'],['אריזה'],['קרטון'],['פצפצים'],['שליחות'],['תיבת דואר'],['חבילה'],['גלויה'],['מזכרת'],
  ['עובד'],['תלוש'],['השתלמות'],['פנסיה'],['הכנסה'],['החזר'],['הלוואה'],['משכנתא'],['חיסכון'],['תקציב משפחתי'],
  ['חנוכייה'],['סביבון'],['מגילה'],['מנות'],['לולב'],['אתרוג'],['סוכה'],['הגדה'],['שופר'],['סוכות'],
  ['מחזור'],['פלסטיק'],['במבוק'],['גירוד'],['מתגבש'],['פעמון'],['גלובוס'],['דגל'],['מטבע'],['שטר'],
  ['קסדת אופניים'],['מנעול אופניים'],['פנס אופניים'],['משאבת אופניים'],['מושב אופניים'],['צמיג אופניים'],['שרשרת אופניים'],['פעמון אופניים'],['סל אופניים'],['תיק אופניים'],
  ['ציפורים'],['חטיפי כלב'],['מיטת כלב'],['מתקן גירוד'],['אוכל לחתול'],['צעצוע לכלב'],['שמפו לכלב'],['ארגז חול'],['רצועת חתול'],['כלוב ציפורים'],
  ['מפת עולם'],['מדריך טיולים'],['מטבע זר'],['ארנק מטבעות'],['בול דואר'],['כוס רב פעמית'],['קש מתכת'],['סבון מוצק'],['שקית רב פעמית'],['פח מחזור'],
];

// Set I: fresh held-out vocab authored 2026-12-23 02:16 loop, before any
// fix this run, never fitted. Category expansion this run must not
// contain I nouns/tokens; I measures generalization of the expansion.
const NOUNS_I = [
  ['גשם'],['שלג'],['ערפל'],['ברד'],['קשת בענן','קשת'],['ברק'],['סופה'],['עננים','ענן'],['שמשייה'],['סערה'],
  ['שוטר'],['כבאי'],['חקלאי'],['דייג'],['טייס'],['מלצר'],['שף'],['רופאה'],['אחות'],['שופט'],
  ['בית משפט','משפט'],['משטרה'],['בית חולים','חולים'],['בית מרקחת','מרקחת'],['רציף'],['שדה תעופה','תעופה'],['נמל'],['מגדלור'],['מנהרה'],['חניון'],
  ['אופרה'],['בלט'],['תיאטרון'],['קולנוע'],['גלריה'],['פסטיבל'],['קרנבל'],['מצעד'],['תערוכה'],['מופע'],
  ['כדורסל'],['כדורעף'],['שחמט'],['אגרוף'],['גודו'],['קראטה'],['סיף'],['קשתות'],['מרתון'],['אולימפיאדה'],
  ['מרק'],['קציצות'],['שניצל'],['פירה'],['לחמניות'],['סמבוסק'],['גחנון'],['מלאווח'],['קובה'],['מוסקה'],
  ['תריסים'],['מזוזה'],['כורסה'],['שידה'],['מזנון'],['פרגוד'],['גגון'],['דלת הזזה','הזזה'],['חלון ראווה','ראווה'],['מעקה'],
  ['יער'],['מדבר'],['הר'],['עמק'],['אגם'],['מפל'],['מערה'],['אי'],['שמורת טבע','שמורה'],['קרחון'],
  ['פיל'],['גירפה'],['זברה'],['היפופוטם'],['קרנף'],['קוף'],['פינגווין'],['ינשוף'],['נשר'],['דולפין'],
  ['כתף'],['ברך'],['קרסול'],['מרפק'],['גב תחתון','גב'],['צוואר'],['סנטר'],['מצח'],['לחי'],['גבה'],
];

// Set J: fresh held-out vocab authored 2026-12-23 02:46 loop, before any
// fix this run, never fitted. Category expansion this run must not
// contain I/J nouns/tokens; I/J measure generalization of the expansion.
const NOUNS_J = [
  ['טלסקופ'],['שביט'],['מטאור'],['חללית'],['אסטרונאוט'],['לוויין'],['גלקסיה'],['מצנח'],['רחפן'],['מפרשית'],
  ['קיאק'],['חסקה'],['אבוב'],['עוגן'],['גלשן רוח','רוח'],['אופנוע ים','ים'],['מצוף הצלה','הצלה'],['משקפת צלילה','צלילה'],['בגד צלילה','צלילה'],['כובע ים','ים'],
  ['מקלות הליכה','הליכה'],['נעלי טיפוס','טיפוס'],['מזרן מתקפל','מתקפל'],['כרית מתנפחת','מתנפחת'],['פנס סולארי','סולארי'],['גנרטור'],['כבל מאריך','מאריך'],['נורת לד','לד'],['שעון חול','חול'],['מדרסים'],
  ['שרוכים'],['סוליות'],['משקולת יד','משקולת'],['גומיית התנגדות','התנגדות'],['שטיח יוגה','יוגה'],['בלוק יוגה','יוגה'],['כדור פילאטיס','פילאטיס'],['חישוק הולה','הולה'],['שק איגרוף','איגרוף'],['מגן שיניים','שיניים'],
  ['רולרבליידס'],['מד צעדים','צעדים'],['שעון ספורט','ספורט'],['חטיף אנרגיה','אנרגיה'],['אבקת חלבון','חלבון'],['מוזלי'],['שיבולת שועל','שועל'],['ממרח שוקולד','ממרח'],['ריבת תות','תות'],['סילאן'],
  ['טחינה גולמית','טחינה'],['חומץ בלסמי','בלסמי'],['פפריקה'],['כמון'],['כורכום'],['קינמון'],['זעפרן'],['וניל'],['אבקת אפייה','אפייה'],['שמרים יבשים','שמרים'],
  ['קמח כוסמין','כוסמין'],['סוכר קוקוס','קוקוס'],['שוקולד מריר','שוקולד'],['קקאו'],['קפה נמס','קפה'],['תה ירוק','תה'],['חליטת צמחים','חליטת'],['דבש טבעי','דבש'],['שמן אבוקדו','אבוקדו'],['מלח הימלאיה','הימלאיה'],
  ['מדחום דיגיטלי','מדחום'],['תחבושת אלסטית','תחבושת'],['אגד מדבק','אגד'],['צמר גפן','גפן'],['סירופ שיעול','שיעול'],['כדורי גרון','גרון'],['חיידקים ידידותיים','ידידותיים'],['ויטמין די','ויטמין'],['תרסיס אף','תרסיס'],['משחה אנטיביוטית','משחה'],
  ['מסרגות'],['אצבעון'],['סיכות תפירה','תפירה'],['שעון יד','שעון'],['משקפי שמש','שמש'],['ארנק עור','עור'],['כובע קש','קש'],['מחברת ספירלה','ספירלה'],['עט נובע','נובע'],['מרקרים'],
  ['מזחלת'],['נעלי סקי','סקי'],['כפפות סקי','סקי'],['משקפי סקי','סקי'],['פנס כיס','כיס'],['מנעול מספרים','מספרים'],['מפתח רזרבי','רזרבי'],['מטקות'],['מצופים'],['סנפירי צלילה','צלילה'],
];

// Set K: fresh held-out vocab authored 2026-12-23 03:16 loop, before any
// fix this run, zero overlap with A-J nouns/tokens (script-verified).
// Category expansion this run must not contain J/K nouns/tokens;
// J/K measure generalization of the I-domain expansion.
const NOUNS_K = [
  ['כימיה'],['פיזיקה'],['ביולוגיה'],['גיאוגרפיה'],['מתמטיקה'],['אנגלית'],['עברית'],['פסיכולוגיה'],['אזרחות'],['הנדסה'],
  ['אדום'],['תכלת'],['לבן'],['צהוב'],['סגול'],['כתום'],['ורוד'],['טורקיז'],['אפור'],['שחור'],
  ['טרפז'],['ריבוע'],['עיגול'],['מלבן'],['אליפסה'],['מחומש'],['משושה'],['מתומן'],['חרוט'],['גליל'],
  ['שמחה'],['עצב'],['כעס'],['פחד'],['גאווה'],['בושה'],['קנאה'],['אכזבה'],['התרגשות'],['רוגע'],
  ['אביב'],['סתיו'],['חורף'],['ינואר'],['פברואר'],['מרץ'],['אפריל'],['יוני'],['יולי'],['אוגוסט'],
  ['צפון'],['דרום'],['מזרח'],['קוטב'],['יבשת'],['אוקיינוס'],['מפרץ'],['מצר'],['רכס'],['מישור'],
  ['עיתונאי'],['סופר'],['משורר'],['פסל'],['צייר'],['שחקן'],['במאי'],['זמר'],['רקדן'],['צלם'],
  ['סלון'],['שירותים'],['מרתף'],['חצר'],['שביל'],['גדר'],['תקרה'],['פרקט'],['מדרגות'],['גג'],
  ['טרקטור'],['משאית'],['אמבולנס'],['טנדר'],['קרוואן'],['קטנוע'],['מיניבוס'],['גוררת'],['צוללת'],['דחפור'],
  ['אלון'],['אורן'],['דקל'],['ורד'],['סחלב'],['רקפת'],['כלנית'],['נרקיס'],['חבצלת'],['שושנה'],
];

// Set L: fresh held-out vocab authored 2026-12-23 03:46 loop, before any
// fix this run, zero overlap with A-K nouns/tokens (script-verified).
// Category expansion this run must not contain K/L nouns/tokens;
// K/L measure generalization of the J-domain expansion.
const NOUNS_L = [
  ['רוק'],['גאז'],['בלוז'],['טכנו'],['טראנס'],['רגאיי'],['פאנק'],['מטאל'],['קאנטרי'],['דיסקו'],
  ['טנגו'],['סלסה'],['ולס'],['סמבה'],['פלמנקו'],['ברייקדאנס'],['הורה'],['דבקה'],['צעד תימני','תימני'],['ריקודי עם','ריקודי'],
  ['קלפים'],['דמקה'],['ששבש'],['מונופול'],['רמי'],['ברידג'],['פוקר'],['דומינו'],['בינגו'],['סודוקו'],
  ['אינסטגרם'],['וואטסאפ'],['יוטיוב'],['טיקטוק'],['פייסבוק'],['גוגל'],['זום'],['ספוטיפיי'],['נטפליקס'],['אמזון'],
  ['פריז'],['לונדון'],['רומא'],['ברלין'],['מדריד'],['אמסטרדם'],['אתונה'],['קהיר'],['טוקיו'],['ניו יורק','יורק'],
  ['צרפתית'],['ספרדית'],['גרמנית'],['איטלקית'],['רוסית'],['ערבית'],['סינית'],['יפנית'],['פורטוגזית'],['הולנדית'],
  ['סבלנות'],['אומץ'],['חוכמה'],['נדיבות'],['ענווה'],['כנות'],['אחריות'],['עצמאות'],['ביטחון'],['חריצות'],
  ['חופש'],['צדק'],['שוויון'],['שלום'],['תקווה'],['אמונה'],['כבוד'],['אמת'],['יופי'],['חמלה'],
  ['סבא'],['סבתא'],['חמות'],['דודה'],['אחיין'],['אחיינית'],['גיס'],['גיסה'],['נכד'],['נכדה'],
  ['אפס'],['שתיים'],['שלוש'],['ארבע'],['חמש'],['שש'],['שבע'],['שמונה'],['תשע'],['עשר'],
];

// Set M: fresh held-out vocab authored 2026-12-23 04:16 loop, before any
// fix this run, zero overlap with A-L nouns/tokens (script-verified).
// Mechanism batch (Hebrew morphology class inference) must not fit M
// nouns; M/K/L measure generalization to unseen words.
const NOUNS_M = [
  ['היסטוריה'],['גיאומטריה'],['אלגברה'],['אנטומיה'],['פילוסופיה'],['סוציולוגיה'],['ארכיאולוגיה'],['בלשנות'],['אסטרולוגיה'],['מיתולוגיה'],
  ['פינית'],['נורווגית'],['שוודית'],['דנית'],['פולנית'],['צכית'],['הונגרית'],['יוונית'],['טורקית'],['פרסית'],
  ['בנאי'],['קוסמטיקאי'],['ספרן'],['גנן'],['שען'],['חייט'],['צורף'],['נפח'],['קדר'],['אופה'],
  ['עירייה'],['גלידרייה'],['פיצרייה'],['נגרייה'],['מסגרייה'],['סנדלרייה'],['מרפאה'],['מכבסה'],['חנות'],['מאפייה'],
  ['יצירתיות'],['גמישות'],['רגישות'],['סקרנות'],['עקשנות'],['נאמנות'],['דייקנות'],['זהירות'],['ערנות'],['התמדה'],
  ['שלווה'],['געגוע'],['נוסטלגיה'],['בדידות'],['שייכות'],['משמעות'],['השראה'],['מוטיבציה'],['ריכוז'],['משמעת'],
  ['מקלף'],['מגרדת'],['כותש'],['מועך'],['קוצץ'],['מטחנה'],['מקצפה'],['כפית'],['צלוחית'],['קערית'],
  ['אייל'],['צבי'],['דורבן'],['קיפוד'],['חפרפרת'],['עטלף'],['יונה'],['דרור'],['חסידה'],['שחרור'],
  ['קרה'],['זריחה'],['שקיעה'],['ליקוי'],['שלולית'],['בריזה'],['קפאון'],['הפשרה'],['סחף'],['גאות'],
  ['שרת'],['אתר'],['אפליקציה'],['תוכנה'],['חומרה'],['קוד'],['באג'],['גרסה'],['עדכון'],['סיסמה'],
];

// Set N: fresh held-out vocab authored 2026-12-23 04:46 loop, before any
// fix this run, zero overlap with A-M nouns/tokens (script-verified).
// Mechanism batch (concept-rule suffix-boundary hijack guard) must not
// fit N nouns; N/K/L/M measure generalization to unseen words.
const NOUNS_N = [
  ['פלאפל'],['שווארמה'],['סביח'],['שקשוקה'],['קבב'],['סטייק'],['המבורגר'],['סושי'],['ראמן'],['טאקו'],
  ['יהלום'],['אודם'],['ספיר'],['אזמרגד'],['פנינה'],['אלמוג'],['ענבר'],['טופז'],['קוורץ'],['נחושת'],
  ['ברזל'],['אלומיניום'],['בדיל'],['עופרת'],['פלדה'],['טיטניום'],['פלטינה'],['כספית'],['כספת'],['זהב'],
  ['סוס'],['חמור'],['גמל'],['כבשה'],['עז'],['תרנגול'],['ברווז'],['אווז'],['ארנב'],['צבוע'],
  ['זאב'],['דוב'],['אריה'],['נמר'],['קנגורו'],['מרפסת'],['מחסן'],['מעלית'],['ספה'],['מיטה'],
  ['הדום'],['שרפרף'],['גקט'],['סוודר'],['קפוצון'],['טרנינג'],['אפודה'],['מקרר'],['כיריים'],['קולט'],
  ['עצם'],['עורק'],['וריד'],['ריאה'],['כבד'],['כליה'],['מוח'],['דלקת'],['הזעה'],['צמרמורת'],
  ['מצוק'],['דיונה'],['ואדי'],['נחל'],['ביצה'],['לגונה'],['שונית'],['צדף'],['חורשה'],['אחו'],
  ['זווית'],['קוטר'],['היקף'],['משטח'],['צפיפות'],['מהירות'],['תאוצה'],['חיכוך'],['כבידה'],['מגנטיות'],
  ['רובוט'],['חיישן'],['שבב'],['מאגר'],['סייבר'],['האקר'],['מחבט'],['גביע'],['מדליה'],['ניצחון'],
];

// Set O: fresh held-out vocab authored 2026-12-23 05:16 loop, before any
// fix this run, zero overlap with A-N nouns/tokens (script-verified).
// Mechanism batch must not fit O nouns; O/L/K/M/N measure generalization.
const NOUNS_O = [
  ['מלחם'], ['צבת'], ['שפכטל'], ['אנך'], ['משחזת'], ['מברז'], ['מפסק'], ['נתיך'], ['איזמל'], ['מקצועה'],
  ['רוזמרין'], ['אורגנו'], ['טימין'], ['בזיליקום'], ['מרווה'], ['לבנדר'], ['אלוורה'], ['קקטוס'], ['סוקולנט'], ['בונסאי'],
  ['טירמיסו'], ['פבלובה'], ['מקרון'], ['אקלר'], ['בראוניז'], ['צורוס'], ['וופל'], ['קרפ'], ['פודינג'], ['מרנג'],
  ['קפוצינו'], ['לאטה'], ['אמריקנו'], ['מקיאטו'], ['צאי'], ['ערק'], ['מוקה'], ['אפוגטו'], ['פרפה'], ['שוקו'],
  ['הוברבורד'], ['ריקשה'], ['כרכרה'], ['טרקטורון'], ['באגי'], ['קארטינג'], ['סגווי'], ['מונורייל'], ['קרונית'], ['פוניקולר'],
  ['פפיון'], ['מטפחת'], ['כומתה'], ['בנדנה'], ['גרבונים'], ['חותלות'], ['של'], ['שכמייה'], ['ברדס'], ['מצנפת'],
  ['צונאמי'], ['הוריקן'], ['טורנדו'], ['שיטפון'], ['בצורת'], ['מפולת'], ['התפרצות'], ['לבה'], ['רעש'], ['געש'],
  ['תסכול'], ['התלהבות'], ['מבוכה'], ['חרטה'], ['סיפוק'], ['דאגה'], ['מתח'], ['שעמום'], ['הפתעה'], ['ציפייה'],
  ['אדריכל'], ['מהנדס'], ['רוקח'], ['וטרינר'], ['פסיכולוג'], ['מתורגמן'], ['שמאי'], ['חוקר'], ['בלש'], ['מתכנת'],
  ['חרגול'], ['דבורה'], ['נמלה'], ['חיפושית'], ['שפירית'], ['גחלילית'], ['עכביש'], ['חילזון'], ['צפרדע'], ['לטאה'],
];

const VERBS = ['לקנות','להזמין','להביא','לסדר','לבדוק','להכין','לשלוח','להחזיר','לתקן','לנקות','לרשום','לזכור'];
const PEOPLE = ['לאמא','לאבא','לדנה','ליוסי','למפקד','לשכן','לחבר','לאחות','לסבתא','למנהל'];
const TIMES = ['מחר','היום בערב','ביום שישי','בבוקר','אחרי העבודה','בשבוע הבא','לפני החג','בצהריים'];
const PREFIX = ['','אל תשכח ','חשוב: ','דחוף - ','תזכורת: ',''];

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

function makeTask(r, nouns) {
  const [noun, ...alts] = pick(r, nouns);
  const kind = r();
  let task, expected = [noun, ...alts];
  if (kind < 0.35) task = `${pick(r, VERBS)} ${noun}`;
  else if (kind < 0.5) task = `${pick(r, VERBS)} ${noun} ${pick(r, PEOPLE)}`;
  else if (kind < 0.62) task = `${pick(r, TIMES)} ${pick(r, VERBS)} ${noun}`;
  else if (kind < 0.72) { const [n2, ...a2] = pick(r, nouns); task = `${pick(r, VERBS)} ${noun} ו${n2}`; expected = [...expected, n2, ...a2]; }
  else if (kind < 0.82) task = `${noun} ${pick(r, TIMES)}`;
  else if (kind < 0.92) task = `להתקשר לגבי ${noun}`;
  else task = `${pick(r, PREFIX)}${pick(r, VERBS)} ${noun} ${pick(r, TIMES)}`;
  return { task, expected };
}

// Final letters + stacked prefixes (מהמזח, מצוף~מצופים) are the same
// lexeme to a reader; without normalizing them the reveals/extraction
// channels undercount (J reveals 97.5 was only מזחלת/מצופים artifacts).
const normFinal = (w) => w.replace(/ם/g,'מ').replace(/ן/g,'נ').replace(/ץ/g,'צ').replace(/ף/g,'פ').replace(/ך/g,'כ');
const variants = (w0) => {
  const w = normFinal(w0);
  const out = new Set([w]);
  let cur = w;
  for (let i = 0; i < 2; i++) {
    if (/^[והבלמשכ]/.test(cur) && cur.length - 1 >= 2) { cur = cur.slice(1); out.add(cur); }
    else break;
  }
  for (const f of [...out])
    for (const s of ['ימ','ות','ה','י','ת','מ','נ']) if (f.endsWith(s) && f.length - s.length >= 2) out.add(f.slice(0, -s.length));
  return out;
};
const tokenHit = (text, expected) => {
  const toks = String(text || '').split(/[\s,.\-–—!?()"']+/).filter(Boolean);
  return expected.some(e => e.split(' ').every(part =>
    toks.some(t => [...variants(t)].some(v => variants(part).has(v) || (Math.min(v.length, part.length) >= 4 && (v.includes(part) || part.includes(v)))))));
};

function imageExists(item) {
  if (!item?.imageUrl || item.imageUrl.startsWith('/')) return false;
  if (/^(https?:|data:|blob:)/.test(item.imageUrl)) return true;
  return existsSync(new URL('../public/' + item.imageUrl.replace(/^\.\//, ''), import.meta.url));
}

function candidatesFor(task, branch) {
  const isStrongRootMatch = (target, item) => {
    const tNorm = toCanonicalKey(target), rNorm = toCanonicalKey(item?.title || item?.name || '');
    if (!tNorm || !rNorm) return false;
    if (tNorm === rNorm) return true;
    if (String(target).includes(' ') && !String(item?.title || '').includes(' ')) return false;
    return tNorm.length >= 4 && rNorm.length >= 4 && rNorm.includes(tNorm) && Math.abs(rNorm.length - tNorm.length) <= 4;
  };
  const candidates = [], seen = new Set();
  const push = (hits) => { for (const h of hits) if (h?.imageUrl && !seen.has(h.imageUrl)) { seen.add(h.imageUrl); candidates.push(h); } };
  push(findBestUserImagesForTask(branch, 8, { mode: 'branches', minScore: 220 }));
  if (branch !== task) push(findBestUserImagesForTask(task, 8, { mode: 'branches', minScore: 220, explanationKeys: [branch] }));
  push(findBestUserImagesForTask(task, 3, { mode: 'roots', minScore: 300, explanationKeys: [branch] }).filter(h => isStrongRootMatch(task, h)));
  // Mirror live broadFallback/agent2: universal peg fills to 3, flagged.
  if (candidates.length < 3) push(universalFallbackAnchors(branch, 3 - candidates.length, seen));
  return candidates;
}

async function runSet(name, nouns, lists, seed, examples) {
  const r = rng(seed);
  const m = { items: 0, extractHit: 0, chosen: 0, clean: 0, weak: 0, missing: 0, literal: 0,
    explPresent: 0, explReveals: 0, imgOk: 0, collisions: 0, adjFam: 0,
    storyEmpty: 0, storyEnum: 0, storyOver: 0, storyBroken: 0, storyAnchorsOk: 0,
    storyWords: 0, storyTrans: 0, storyInversions: 0, lists: 0, storyLists: 0, peg: 0,
    storyPlay: 0, storyPlayRepeat: 0, storyVerbRepeat: 0, storyDoubleEt: 0, storyIntransEt: 0, pegTitles: new Set() };
  const fails = { extract: [], missing: [], weak: [], literal: [], noExpl: [], story: [] };
  const nounStats = new Map();
  const bump = (noun, key) => { const s = nounStats.get(noun) || { total: 0, missing: 0, weak: 0, noExpl: 0 }; s[key]++; nounStats.set(noun, s); };
  const t0 = performance.now();
  for (let li = 0; li < lists; li++) {
    const items = Array.from({ length: 5 }, () => makeTask(r, nouns));
    const stations = items.map(({ task, expected }) => {
      const branch = extractTaskBranchKeyword(task) || task;
      return { task, expected, branch, candidates: candidatesFor(task, branch) };
    });
    const assigned = assignAnchorsToList(stations);
    m.lists++;
    const titles = assigned.map(a => a.chosen?.title).filter(Boolean);
    if (new Set(titles).size !== titles.length) m.collisions++;
    for (let i = 1; i < assigned.length; i++) {
      const f1 = silhouetteFamilyOf(assigned[i - 1].chosen), f2 = silhouetteFamilyOf(assigned[i].chosen);
      if (f1 && f1 === f2) m.adjFam++;
    }
    assigned.forEach((a, i) => {
      const st = stations[i]; m.items++;
      bump(st.expected[0], 'total');
      if (tokenHit(st.branch, st.expected)) m.extractHit++;
      else if (fails.extract.length < examples) fails.extract.push(`"${st.task}" branch="${st.branch}" expected=${st.expected.join('/')}`);
      const n = st.candidates.length;
      if (!a.chosen || n === 0) { m.missing++; bump(st.expected[0],'missing'); if (fails.missing.length < examples) fails.missing.push(`"${st.task}" branch="${st.branch}"`); }
      else if (n < 3 || a.weakAnchor || a.chosen.universalPeg) { m.weak++; if (a.chosen.universalPeg) { m.peg++; m.pegTitles.add(a.chosen.title); } bump(st.expected[0],'weak'); if (fails.weak.length < examples) fails.weak.push(`"${st.task}" branch="${st.branch}" n=${n} -> ${a.chosen.title}`); }
      else m.clean++;
      if (a.chosen) {
        m.chosen++;
        if (isLiteralAnchor(a.chosen, `${st.branch} ${st.task}`)) { m.literal++; if (fails.literal.length < examples) fails.literal.push(`"${st.task}" -> ${a.chosen.title}`); }
        const expl = a.chosen.contextExplanations?.[st.branch] || a.chosen.explanation || '';
        if (expl) { m.explPresent++; if (tokenHit(expl, st.expected) || tokenHit(expl, [st.branch])) m.explReveals++; }
        else { bump(st.expected[0],'noExpl'); if (fails.noExpl.length < examples) fails.noExpl.push(`"${st.task}" branch="${st.branch}" -> ${a.chosen.title}`); }
        if (imageExists(a.chosen)) m.imgOk++;
      }
    });
    const labels = assigned.map(a => a.chosen?.title).filter(Boolean);
    if (labels.length === 5) {
      m.storyLists++;
      const story = authorWeaveStory(labels);
      if (!story) m.storyEmpty++;
      else {
        if (hasEnumerationOnlyStory(story)) { m.storyEnum++; if (fails.story.length < examples) fails.story.push(`ENUM [${labels.join('|')}] "${story}"`); }
        if (countStoryWords(story) > storyWordBudget(labels)) { m.storyOver++; if (fails.story.length < examples) fails.story.push(`OVER ${countStoryWords(story)}w [${labels.join('|')}] "${story}"`); }
        if (hasBrokenAnchorName(story)) m.storyBroken++;
        if (validateStoryAnchors(story, labels)) m.storyAnchorsOk++;
        m.storyWords += countStoryWords(story);
        m.storyTrans += countStoryTransformations(story, labels);
        // order inversions: first-mention positions of short forms
        const toks = story.replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
        const playCount = toks.filter(t => /^ו?שיחק/.test(t)).length;
        if (playCount) m.storyPlay++;
        if (playCount >= 2) m.storyPlayRepeat++;
        const verbToks = toks.filter(t => /^ו?[א-ת]+(תי|תה|ו)$/.test(t) && t.length >= 4)
          .map(t => t.replace(/^ו/, '').replace(/(תי|תה|ו)$/, ''));
        if (new Set(verbToks).size < verbToks.length) m.storyVerbRepeat++;
        { const etIdx = toks.map((t, i) => t === 'את' ? i : -1).filter(i => i >= 0);
          const clauseDouble = etIdx.some((ei, k) => k > 0
            && !toks.slice(etIdx[k - 1] + 1, ei).some(t => /^ו?\S+(תי|תה|ו)$/.test(t) && t.length >= 4));
          if (clauseDouble) { m.storyDoubleEt++; if (fails.story.length < examples) fails.story.push(`DOUBLE-ET [${labels.join('|')}] "${story}"`); } }
        { const intrans = new Set(['ישבתי','עמדתי','שכבתי','נרדמתי','הלכתי','רצתי','נסעתי','טסתי','הפלגתי','רכבתי','נהגתי','שחיתי','קפצתי','רקדתי','שרתי','ניגנתי','התקשרתי','צפיתי','הבטתי','אחזתי','שילמתי','שיחקתי','טיפסתי','נשענתי','נכנסתי','ביקרתי','נרטבתי']);
          const vi = toks.findIndex(t => intrans.has(t.replace(/^ו/, '')));
          const ei = vi >= 0 ? toks.indexOf('את', vi) : -1;
          const verbBetween = ei > vi && toks.slice(vi + 1, ei).some(t => /^ו.+תי$/.test(t));
          if (ei > vi && !verbBetween) { m.storyIntransEt++; if (fails.story.length < examples) fails.story.push(`INTRANS-ET [${labels.join('|')}] "${story}"`); } }
        const pos = labels.map(l => { const t = l.split(' ')[0]; const idx = story.indexOf(t.replace(/^ה/, '')); return idx; });
        for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (pos[i] >= 0 && pos[j] >= 0 && pos[i] > pos[j]) m.storyInversions++;
      }
    }
  }
  const ms = performance.now() - t0;
  const pc = (x, d) => `${x}/${d} (${(100 * x / Math.max(1, d)).toFixed(1)}%)`;
  console.log(`\n=== MEGA set ${name}: ${m.lists} lists, ${m.items} items, ${(ms / 1000).toFixed(1)}s (${(ms / m.items).toFixed(1)}ms/item) ===`);
  console.log(`extraction hit:      ${pc(m.extractHit, m.items)}`);
  console.log(`clean/weak/missing:  ${pc(m.clean, m.items)} / ${m.weak} (peg ${m.peg}, distinct peg titles ${m.pegTitles.size}) / ${m.missing}`);
  console.log(`literal chosen:      ${pc(m.literal, m.chosen)} (lower better)`);
  console.log(`explanation present: ${pc(m.explPresent, m.chosen)}  reveals branch: ${pc(m.explReveals, m.chosen)}`);
  console.log(`image file ok:       ${pc(m.imgOk, m.chosen)}`);
  console.log(`collisions: ${m.collisions} lists  adjacent silhouette: ${m.adjFam}`);
  console.log(`story grammar: double-את ${m.storyDoubleEt} intransitive-את ${m.storyIntransEt} (of ${m.storyLists})`);
  console.log(`story template: שיחק* ${m.storyPlay} play-repeat ${m.storyPlayRepeat} verb-repeat ${m.storyVerbRepeat} (of ${m.storyLists})`);
  console.log(`story: empty ${m.storyEmpty} enum ${m.storyEnum} over-budget ${m.storyOver} broken ${m.storyBroken} anchors-ok ${pc(m.storyAnchorsOk, m.storyLists)} avgWords ${(m.storyWords / Math.max(1,m.storyLists)).toFixed(2)} trans/list ${(m.storyTrans / Math.max(1,m.storyLists)).toFixed(2)} inversions/list ${(m.storyInversions / Math.max(1,m.storyLists)).toFixed(2)} (full lists ${m.storyLists}/${m.lists})`);
  const worst = [...nounStats.entries()].filter(([,s]) => s.missing + s.weak > 0)
    .sort((a,b) => (b[1].missing*2+b[1].weak) - (a[1].missing*2+a[1].weak)).slice(0, 30);
  console.log('-- worst nouns (missing/weak/noExpl of total):', worst.map(([n,s]) => `${n} ${s.missing}/${s.weak}/${s.noExpl}/${s.total}`).join(' · '));
  for (const [k, v] of Object.entries(fails)) if (v.length) { console.log(`-- ${k} examples:`); v.forEach(f => console.log('   ', f)); }
  return m;
}

await initUserImageRepository();
const lists = Number((process.argv.find(a => a.startsWith('--lists=')) || '--lists=1000').split('=')[1]);
const set = (process.argv.find(a => a.startsWith('--set=')) || '--set=both').split('=')[1];
const examples = Number((process.argv.find(a => a.startsWith('--examples=')) || '--examples=15').split('=')[1]);
if (set === 'D') await runSet('D (fresh held-out vocab)', NOUNS_D, lists, 42424242, examples);
else if (set !== 'B' && set !== 'C' && set !== 'E' && set !== 'F' && set !== 'G' && set !== 'H' && set !== 'I' && set !== 'J' && set !== 'K' && set !== 'L' && set !== 'M' && set !== 'N' && set !== 'O') await runSet('A (tuning vocab)', NOUNS_A, lists, 20261222, examples);
if (set !== 'A' && set !== 'C' && set !== 'D' && set !== 'E' && set !== 'F' && set !== 'G' && set !== 'H' && set !== 'I' && set !== 'J' && set !== 'K' && set !== 'L' && set !== 'M' && set !== 'N' && set !== 'O') await runSet('B (held-out vocab)', NOUNS_B, lists, 987654321, examples);
if (set === 'C' || set === 'both') await runSet('C (fresh held-out vocab)', NOUNS_C, lists, 555777999, examples);
if (set === 'both') await runSet('D (fresh held-out vocab)', NOUNS_D, lists, 42424242, examples);
if (set === 'E' || set === 'both') await runSet('E (fresh held-out vocab 2026-12-23)', NOUNS_E, lists, 135792468, examples);
if (set === 'F' || set === 'both') await runSet('F (fresh held-out vocab 2026-12-23 00:46)', NOUNS_F, lists, 246813579, examples);
if (set === 'G' || set === 'both') await runSet('G (fresh held-out vocab 2026-12-23 01:16)', NOUNS_G, lists, 112233445, examples);
if (set === 'H' || set === 'both') await runSet('H (fresh held-out vocab 2026-12-23 01:46)', NOUNS_H, lists, 998877665, examples);
if (set === 'I' || set === 'both') await runSet('I (fresh held-out vocab 2026-12-23 02:16)', NOUNS_I, lists, 314159265, examples);
if (set === 'J' || set === 'both') await runSet('J (fresh held-out vocab 2026-12-23 02:46)', NOUNS_J, lists, 271828182, examples);
if (set === 'K' || set === 'both') await runSet('K (fresh held-out vocab 2026-12-23 03:16)', NOUNS_K, lists, 161803398, examples);
if (set === 'L' || set === 'both') await runSet('L (fresh held-out vocab 2026-12-23 03:46)', NOUNS_L, lists, 141421356, examples);
if (set === 'M' || set === 'both') await runSet('M (fresh held-out vocab 2026-12-23 04:16)', NOUNS_M, lists, 173205080, examples);
if (set === 'N' || set === 'both') await runSet('N (fresh held-out vocab 2026-12-23 04:46)', NOUNS_N, lists, 223606797, examples);
if (set === 'O' || set === 'both') await runSet('O (fresh held-out vocab 2026-12-23 05:16)', NOUNS_O, lists, 264575131, examples);

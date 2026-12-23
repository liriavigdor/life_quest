/**
 * גרסת מנוע אחת לכל הנתונים הנגזרים (תחנות שמורות, סיפור, בחירת עוגן).
 *
 * שורש הכשלים של 2026-12-22: תחנות שמורות ב-localStorage היו נתון נגזר
 * שהתנהג כמקור אמת — גרסה סטטית ('v12_synergy_curated') החזירה אותן כמו
 * שהן לנצח, כולל עוגן שנבחר בחילוץ ישן (פסל הגואל ל"להרים שירה"), שם
 * שבור וסיפור שמור. תיקוני קוד לא הגיעו למשתמש.
 *
 * הכלל החדש:
 * - תחנות שמורות מתויגות בגרסת המנוע שיצרה אותן.
 * - אי־התאמת גרסה => התחנות מחושבות מחדש מהכותרות בנתיב השליפה היחיד,
 *   בלי ניקוי cache ידני. בחירת עוגן מפורשת של המשתמש (userChosenAnchor)
 *   נשמרת; כל השאר נגזר מחדש.
 * - הסיפור לעולם לא נשמר: הוא נגזר תמיד מהעוגנים הנוכחיים במנוע אחד.
 *
 * חובה להעלות גרסה בכל שינוי בחילוץ, בשליפה, במאגר או בסיפור.
 */
// 2026-12-22.3: שער תמונות אטום בכל נתיבי הבחירה (ניידת dreamstime),
// ניקוד אסוציאטיבי לפני מילולי־זהה, סיפור בלי שמות שבורים/כפילויות.
// 2026-12-22.4: סיפור בטרנספורמציה ורמיזה לפי דוגמאות לירי (תואר,
// בעל־מקצוע, פועל מרמז), מניית־הנחה נדחית כמבנה ראשי.
// 2026-12-22.5: סיפור מקומי בטרנספורמציה סמכותי מול Gemini, מניית־
// ליווי נדחית, סיפור AI מוצג רק בחתימת עוגנים תואמת.
// 2026-12-22.6: Pass1 עם עונש מילולי, מניית־הנחה אחרי פועל כלי.
// 2026-12-22.7: קודקס פרומפטים אחד (סוכן 1 יחיד+Batch, למטיזציה
// למות־בלבד, סופר בתקציב מחושב אחד + דוגמאות סיטואציה, Vision גשר).
// 2026-12-22.8: סגירת עקיפות קריטיות (חלק ב) — Pass1 broad-fallback
// בלי ReferenceError ועם קנס מילולי, טוקן־דור לרשימה, תחנות חלקיות
// לא מולבנות כגרסה נוכחית, סיפור מקומי עובר ולידציה, הסבר דליל/
// טאוטולוגי נדחה, seed מנצח localEdits, healing לא בולע כשל.
// 2026-12-22.9: הסברים שמורים 3056/3056 ok (סבב 13 אחרון + תיקוני
// 20:16 מהדפדפן החי: מטריה/פיצה/אופניים/דואר/ספר חושפים את המשימה).
// 2026-12-22.10: מיזוג 5 כפילויות־נושא (החומה/סטטוסקופ/אריה/טורנדו/
// שחמט), חיזוק שורשים דקים (שרק/סקובי/קוליסאום/דרקון), תיקוני הסבר
// מהדפדפן החי 21:16 (תור/כלים/ספוגים/חבר/חשבון/מורה).
// 2026-12-22.12: מלחין סצנות — מסגרות פעולה עם תפקיד לכל עוגן במקום
// פסוקית שמנית של עוגנים נותרים על במה (מרילין/מצפן/מערוך/מפלים/לוח
// ורחפת עם־רשימה, חיים 21:58); גלאי מנייה מבנית (זנב שמני, זוג־עם,
// רשימת פסיקים), נרמול צורת נסמך בהתאמה (מצלמת=מצלמה), שמות שבורים
// עומדים לבד נדחים, סיפור prewoven עובר אותו שער בתצוגה.
// 2026-12-22.11: מניית־ליווי אחרי רכב/נגינה נסגרה בבנייה ובגלאי
// ("הפלגתי ברחפת עם X, Y, Z ו-W" מהבדיקות החיות), קיצורים שבורים
// תוקנו (השטיפת/הפלטת/במגדלי/דרכון הביומטרי), פגישה גנרית לא
// חוטפת רופא שיניים, תיקוני הסבר מהדפדפן החי 21:46.
// 2026-12-22.13: תיקוני הסבר מהבדיקה החיה 22:16 (מגש סושי/שולחן
// במסעדה, אוזניות/נעליים לריצה) + שכתוב 10 הסברים קצרים־מדי חושפים.
// 2026-12-22.14: תיקוני הסבר מהבדיקה החיה 22:46 (בלון/אמא, אפוד/שמן
// מנוע, ארנב/עשר מילים בספרדית, פופקורן/כרטיסים לחמישי, תיק/מגירה).
// 2026-12-22.15: mega harness לילה — חילוץ בלי רעש זמן/דחיפות/אדם,
// אינדקס הפוך לשליפה, חיבורי ענפים ליומיומי, דחיית 5 תמונות סטוק.
// 2026-12-22.16: קשירת הסבר לפריט (משפט־סימן להסבר ענף־על/חסר) +
// עוגן־יתד אוניברסלי לשם שלא במאגר, במקום placeholder מילולי.
// 2026-12-23.18: תבנית "שיחקתי" נסגרה מהשורש — פועל סמנטי לפי
// מחלקת עוגן (אוכל/מכשיר/נייר/רהיט/ציון־דרך/טבע), שיחקתי רק
// למשחק אמיתי, קנס חזרת פועל בין מסגרות במלחין הסצנות.
// 2026-12-23.20: כיסוי קטגוריות יומיומי רחב (317 שמות) במקום יתד
// שרירותי, גבול־מילה לחוקי מושג (ויסקי/טמפה לא נחטפים), צורות
// נסמך/יחיד־ייה בשליפה, קשירת הסבר לצירוף המלא, סט G טרי במגה.
// 2026-12-23.19: חילוץ צירוף כללי לפי מבנה (לא רשימת ראשים מכווננת),
// חיתוך פריט שני מחובר ב־ו, נמען־אדם בלבד נאכל, יחידוּת לרבים
// במפת קטגוריות/ענפים, מחלקות־תחום חדשות, מאגר־יתד מלא במקום 60.
// 2026-12-23.21: דקדוק מושא בסיפור — מושא־את שני באותה פסוקית
// ואת אחרי פועל עומד נסגרו בבנייה ובוולידטור (באלק: double-את
// 26–73/400 בכל סט), בלי ערימת על־על ובלי מקור כפול; סט H טרי.
// 2026-12-23.23: הרחבת כיסוי קטגוריות בתחומי H (+135 שמות כלליים,
// בלי מילות I/J; ענף שעשועים חגיגה/ילדים לא משחק — שיחק* לא קופץ);
// סט J טרי במגה (בסיס חילוץ 97.5, נקי 83.2, reveals 97.5).
// 2026-12-23.24: הרחבת כיסוי קטגוריות בתחומי I (+170 שמות כלליים,
// בלי מילות J/K; ענף ספורט כושר/בריאות לא משחק — שיחק* 38->0);
// סט K טרי במגה (בסיס חילוץ 99.8, נקי 42.3, reveals 98.8).
// 2026-12-23.25: הרחבת כיסוי קטגוריות בתחומי J (+159 שמות כלליים,
// בלי מילות K/L; ענפים בלי משחק — שיחק* J 4->3); סט L טרי במגה
// (בסיס חילוץ 95.7, נקי 45.1, reveals 100). מדד reveals במגה תוקן
// (אותיות סופיות + תחיליות כפולות: J reveals 97.5 היה ארטיפקט).
// 2026-12-23.22: הרחבת כיסוי קטגוריות בתחומי G (+138 שמות כלליים,
// בלי מילות H/I); סט I טרי במגה (בסיס נקי 62.5%, תחומים חסרים).
// 2026-12-23.26: הסקת מחלקה סמנטית ממורפולוגיה עברית למילה לא־
// מוכרת (לוגיה/ייה/ות־מופשטת/ית/אי/ווה/מ־־כלי) במקום מילון מכוונן
// לסט־המבחן; מגן ה־שורשית בחילוץ (השראה/הונגרית לא נחתכות).
// סט M טרי במגה; K/L/M כולם עלו בלי תוספת לקסיקון.
// 2026-12-23.27: גבול־סיומת לחוקי מושג — מילה ארוכה שמתחילה בגזע
// מוכר אינה אותו מושג (מרקרים/מזחלת/סודוקו/צמרמורת/ברזל לא נחטפים
// למרק/מזח/סוד/צמר/ברז); סט N טרי במגה, חילוץ N/L/J עלה.
// 2026-12-23.28: הסקה מורפולוגית סבב 2 — משקלי סוכן (־לוג/מתקטל/
// מהקטל/קוטל) ומופשט (קיטול/קטול/הקטלה) לפני כלל ה־מ־כלי; פריט
// שהוא הומוגרף של מילת־עצירה (של) מקבל יתד במקום missing. סט O טרי.
// 2026-12-23.29: הסקה מורפולוגית סבב 3 — סיומות שאולות יצרניות
// (־יזם דוקטרינה, ־טיה/־כיה/־גיה/־זיה/־ציה מופשט, ־טורה תחום,
// ־סקופ/־מטר מכשיר, ־יסט אדם, סוכן ־ָן בלי ו/י — לא הקטנת ־ון,
// ־ציק הקטנת־אדם); סט P טרי במגה, בלי תוספת לקסיקון.
export const ENGINE_VERSION = '2026-12-23.29';

// חתימת מקורות המנוע (orchestrator/theAuthor/candidateDiversity/
// userImageRepository/seed/rejectedImages). שער מבני
// (tests/tester-structural.mjs, רץ ב-prebuild) מחשב hash מהקבצים
// ונכשל אם השתנו בלי bump של ENGINE_VERSION + עדכון החתימה כאן.
export const ENGINE_SOURCE_HASH = '7da14388f3f75fdd0a3d177c20f187fc87b59f2aacb81702cb7b375df610b3c6';

// גרסת מוצר אחת לכל התצוגות (כותרת, תחתית, מסכים) — לא מספרים קשיחים מפוזרים.
export const APP_VERSION = '7.0';

export const STATIONS_KEY = 'lifequest_active_practice_stations';
export const STATIONS_VERSION_KEY = 'lifequest_practice_stations_version';

// שדות נגזרים שלא נשמרים לעולם — הם מחושבים מהעוגנים בכל טעינה.
const DERIVED_FIELDS = ['grandFinaleStory', '_storySignature', 'quote', 'celebrationSubtitle', '_staleEngine'];

// תחנה חלקית (Pass1 שטרם הסתיים / stale / healing שנכשל) אינה גרסה
// נוכחית: היא נשמרת עם סמן partial כדי שהכותרות ישרדו reload, אבל
// בטעינה היא stale ומחושבת מחדש — לא מולבנת כתחנה גמורה.
export const PARTIAL_ENGINE_VERSION = `${ENGINE_VERSION}-partial`;

export function isPartialStation(station) {
  return Boolean(station?.isLoading || station?._staleEngine || station?._healingFailed);
}

export function stripDerivedStationFields(station) {
  if (!station || typeof station !== 'object') return station;
  const copy = { ...station };
  for (const field of DERIVED_FIELDS) delete copy[field];
  return copy;
}

export function tagStations(stations) {
  if (!Array.isArray(stations)) return stations;
  const version = stations.some(isPartialStation) ? PARTIAL_ENGINE_VERSION : ENGINE_VERSION;
  return stations.map((st) => ({ ...stripDerivedStationFields(st), _engineVersion: version }));
}

export function savePracticeStations(stations, storage = globalThis.localStorage) {
  if (!storage || !Array.isArray(stations)) return;
  try {
    const tagged = tagStations(stations);
    storage.setItem(STATIONS_KEY, JSON.stringify(tagged));
    storage.setItem(STATIONS_VERSION_KEY, tagged[0]?._engineVersion || ENGINE_VERSION);
  } catch (_) {}
}

/**
 * טוען תחנות שמורות ומדווח אם הן מגרסת מנוע ישנה (stale) ולכן חייבות
 * חישוב מחדש מהכותרות. תחנה בלי תיוג גרסה היא בהגדרה ישנה.
 */
import { isRejectedImageUrl } from '../data/rejectedImages.js';

export function loadPracticeStations(storage = globalThis.localStorage) {
  if (!storage) return { stations: null, stale: false, titles: [] };
  try {
    const raw = storage.getItem(STATIONS_KEY);
    if (!raw) return { stations: null, stale: false, titles: [] };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { stations: null, stale: false, titles: [] };
    }
    const stations = parsed.map(stripDerivedStationFields);
    const version = storage.getItem(STATIONS_VERSION_KEY);
    // שער איכות: תחנה שמורה עם תמונה פסולה (גם בגרסה נוכחית) היא stale
    // ומחושבת מחדש — סימן מים לא שורד טעינה.
    const hasRejectedImage = stations.some((st) =>
      isRejectedImageUrl(st?.imageUrl) || isRejectedImageUrl(st?.celebrationImage) ||
      (Array.isArray(st?.candidates) && st.candidates.some((c) => isRejectedImageUrl(c?.imageUrl))));
    const stale = version !== ENGINE_VERSION
      || stations.some((st) => st?._engineVersion !== ENGINE_VERSION)
      // תחנה שנטענה כ-isLoading (Pass1 חלקי שנשמר באמצע) היא stale
      // בהגדרה ומחושבת מחדש מהכותרת, גם אם תויגה בטעות כנוכחית.
      || stations.some(isPartialStation)
      || hasRejectedImage;
    const titles = stations.map((st) => st?.title || st?.itemTitle || '').filter(Boolean);
    return { stations, stale, titles };
  } catch (_) {
    return { stations: null, stale: false, titles: [] };
  }
}

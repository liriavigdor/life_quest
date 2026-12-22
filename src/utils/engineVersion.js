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
export const ENGINE_VERSION = '2026-12-22.7';

// חתימת מקורות המנוע (orchestrator/theAuthor/candidateDiversity/
// userImageRepository/seed/rejectedImages). שער מבני
// (tests/tester-structural.mjs, רץ ב-prebuild) מחשב hash מהקבצים
// ונכשל אם השתנו בלי bump של ENGINE_VERSION + עדכון החתימה כאן.
export const ENGINE_SOURCE_HASH = '1a69020e36d9516f5d69f47e26770c69d3959e7d5484cff44be7462d406c97a8';

// גרסת מוצר אחת לכל התצוגות (כותרת, תחתית, מסכים) — לא מספרים קשיחים מפוזרים.
export const APP_VERSION = '7.0';

export const STATIONS_KEY = 'lifequest_active_practice_stations';
export const STATIONS_VERSION_KEY = 'lifequest_practice_stations_version';

// שדות נגזרים שלא נשמרים לעולם — הם מחושבים מהעוגנים בכל טעינה.
const DERIVED_FIELDS = ['grandFinaleStory', '_storySignature', 'quote', 'celebrationSubtitle'];

export function stripDerivedStationFields(station) {
  if (!station || typeof station !== 'object') return station;
  const copy = { ...station };
  for (const field of DERIVED_FIELDS) delete copy[field];
  return copy;
}

export function tagStations(stations) {
  if (!Array.isArray(stations)) return stations;
  return stations.map((st) => ({ ...stripDerivedStationFields(st), _engineVersion: ENGINE_VERSION }));
}

export function savePracticeStations(stations, storage = globalThis.localStorage) {
  if (!storage || !Array.isArray(stations)) return;
  try {
    storage.setItem(STATIONS_KEY, JSON.stringify(tagStations(stations)));
    storage.setItem(STATIONS_VERSION_KEY, ENGINE_VERSION);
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
      || hasRejectedImage;
    const titles = stations.map((st) => st?.title || st?.itemTitle || '').filter(Boolean);
    return { stations, stale, titles };
  } catch (_) {
    return { stations: null, stale: false, titles: [] };
  }
}

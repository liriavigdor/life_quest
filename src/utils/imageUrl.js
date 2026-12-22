/**
 * resolveImageUrl — נקודת התיקון המרכזית לכתובות תמונה מקומיות.
 *
 * הבעיה: כל imageUrl ב-seed ובמאגרים הוא מוחלט מהשורש
 * ("/staged_images/pool/..."), אבל האתר החי יושב תחת /life_quest/
 * (GitHub Pages, vite base './'), אז הדפדפן ביקש
 * https://liriavigdor.github.io/staged_images/... וקיבל 404.
 *
 * הכלל: נתיב מקומי (מוחלט מהשורש, יחסי, או כבר "./...") מנורמל
 * לנתיב יחסי לעמוד ("./staged_images/pool/..."). האפליקציה היא
 * עמוד יחיד בלי ראוטר, ולכן "./" נפתר נכון גם ב-dev (העמוד ב-"/")
 * וגם בפרודקשן (העמוד ב-"/life_quest/"). אם אי פעם יוגדר base
 * מוחלט ב-vite (למשל "/life_quest/"), הוא ישמש כקידומת במקום "./".
 *
 * URL חיצוני (http/https, פרוטוקול-יחסי //), data: ו-blob: מוחזרים
 * כמות שהם. הפונקציה אידמפוטנטית, ולכן בטוח ליישם אותה גם על
 * ערך שכבר תוקן (למשל תחנה שמורה ב-localStorage) וגם באחסון:
 * הערך הנשמר ב-IndexedDB/localStorage הוא הצורה היחסית עצמה.
 */
export function resolveImageUrl(url) {
  if (!url || typeof url !== 'string') return url || '';
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(trimmed)) return trimmed; // http(s):// או //host
  if (/^(?:data|blob):/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('../')) return trimmed; // יחסי מפורש — לא לגעת

  const clean = trimmed.replace(/^\.\//, '').replace(/^\/+/, '');
  if (!clean) return trimmed;

  let base = '';
  try {
    base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '';
  } catch (_) {
    base = '';
  }
  // base './' (ההגדרה הנוכחית) או '/' (dev) -> יחסי לעמוד.
  // base מוחלט אמיתי ("/life_quest/") -> קידומת מוחלטת.
  const prefix = base && base !== './' && base !== '/'
    ? (base.endsWith('/') ? base : `${base}/`)
    : './';
  return `${prefix}${clean}`;
}

export default resolveImageUrl;

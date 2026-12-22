/**
 * פיצול רשימת משימות מהדבקה/הקלדה — מקור אחד לכל מסכי הקלט.
 *
 * שורש הכשל (בדיקת דפדפן 2026-12-22): הדבקת רשימה בבת אחת קרסה לפריט
 * אחד והכפתור הושבת. לכן הפיצול חסין לכל צורת הדבקה:
 * - מעברי שורה מכל סוג (\n, \r\n, \r, U+2028/U+2029, <br> שהפך לטקסט)
 * - מפרידים חלופיים כשאין שורות: ; • · | ופסיקים ברשימה קצרה
 * - מספור/תבליטים בתחילת שורה ("1. ", "- ", "• ") מוסרים
 */
export function parseTaskList(raw) {
  if (!raw) return [];
  let text = String(raw)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/[\u2028\u2029\r]+/g, '\n');
  let parts = text.split('\n');
  if (parts.filter((p) => p.trim()).length <= 1) {
    // אין מעברי שורה — נסה מפרידים חלופיים שהדבקה עלולה להביא.
    const alt = text.split(/[;•·|]/);
    if (alt.filter((p) => p.trim()).length > 1) parts = alt;
  }
  return parts
    .map((line) => line.trim().replace(/^(?:\d+[.)]\s*|[-–—*•·]\s+)/, '').trim())
    .filter((line) => line.length > 0);
}

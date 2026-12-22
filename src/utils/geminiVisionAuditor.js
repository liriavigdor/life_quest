/**
 * LifeQuest image ingestion engine.
 *
 * auditImageWithGeminiVision (ובעקבותיה fetchImageAsBase64 / VISION_MODELS)
 * נמחקה בניקוי 2026-12-22 — לא היה לה צרכן חי; ביקורת הראייה רצה בשרת
 * בתוך /api/ingest-image. נשארה רק ההטמעה הקבועה.
 */

import { getGeminiApiKey } from './geminiLiveEngine.js';

/**
 * מנגנון הורדה והטמעה קבועה (Self-Hosting Asset Ingestion)
 * 
 * מוריד את קובץ התמונה לשרת המקומי / למאגר הענן, מוודא שאינו נחסם ב-CORS / 403,
 * ושומר אותו בכתובת קבועה פנימית שמוצגת תמיד ללא תקלות.
 */
export async function ingestImagePermanently({
  imageUrl,
  anchorName = '',
  coreConcept = '',
  explanation = '',
  emoji = '⭐',
  apiKey = null
}) {
  if (!imageUrl || imageUrl.startsWith('data:image/svg')) {
    return { ok: false, error: 'Invalid or fallback image URL' };
  }

  // 1. קריאה ל-API הפנימי של השרת (/api/ingest-image) להורדה, ביקורת Vision ואחסון קבוע
  try {
    const res = await fetch('/api/ingest-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageUrl,
        anchorName,
        coreConcept,
        explanation,
        emoji,
        apiKey: apiKey || getGeminiApiKey()
      }),
      signal: AbortSignal.timeout(30000)
    });

    if (res.ok) {
      const data = await res.json();
      // אם ביקורת ה-Vision פסלה את התמונה — חובה להעביר את הפסילה הלאה ולעולם לא לאשר אותה!
      if (data && data.rejected) {
        return {
          ok: false,
          rejected: true,
          audit: data.audit || { approved: false, score: 0, reason: 'נפסל בביקורת ראייה' }
        };
      }
      if (data && data.ok && data.localImageUrl) {
        return {
          ok: true,
          localImageUrl: data.localImageUrl,
          audit: data.audit || null,
          source: 'ingested_permanent'
        };
      }
      // אם ההורדה או הבדיקה נכשלו בשרת — לא מתפשרים ולא מחזירים תמונה לא מאומתת
      return {
        ok: false,
        rejected: true,
        audit: data?.audit || { approved: false, score: 0, reason: data?.error || 'הורדת התמונה לבדיקה נכשלה' }
      };
    }
  } catch (err) {
    console.warn('Server-side ingestion endpoint unreachable or timed out:', err);
  }

  // 2. אם השרת המקומי אינו זמין (למשל Static Build) — לא מאשרים אוטומטית בלי בדיקה
  return {
    ok: false,
    rejected: true,
    audit: { approved: false, score: 0, reason: 'שרת ביקורת הראייה לא היה זמין' }
  };
}

export default {
  ingestImagePermanently
};

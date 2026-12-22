/**
 * LifeQuest Gemini API key storage.
 *
 * curateListWithLiveGemini נמחקה בניקוי 2026-12-22 — לא היה לה צרכן חי
 * (המסלול החי הוא mnemonicPipelineOrchestrator). נשאר רק ניהול המפתח.
 */

const STORAGE_KEY = 'lifequest_gemini_api_key';

export function getGeminiApiKey() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && saved.trim().length > 10) return saved.trim();
    }
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GEMINI_API_KEY) {
      return import.meta.env.VITE_GEMINI_API_KEY.trim();
    }
    if (typeof process !== 'undefined' && process.env && process.env.VITE_GEMINI_API_KEY) {
      return process.env.VITE_GEMINI_API_KEY.trim();
    }
  } catch (_) {}
  return '';
}

export function setGeminiApiKey(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (!key) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, String(key).trim());
      }
    }
  } catch (_) {}
}

export function hasGeminiApiKey() {
  return Boolean(getGeminiApiKey());
}

export default {
  getGeminiApiKey,
  setGeminiApiKey,
  hasGeminiApiKey
};

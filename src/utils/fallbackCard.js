/**
 * כרטיס fallback ויזואלי (SVG) לעוגן שאין לו תמונה במאגר.
 * זה כל מה שנשאר ממנוע הסיפור הדטרמיניסטי הישן: מנוע הסיפור היחיד
 * הוא theAuthorStoryEngine, ומאגר השליפה היחיד הוא ה-seed. המנוע
 * המקביל והמאגרים שגרר (associative/celebrity) הוסרו ב-2026-12-22
 * כי התבדרו מהמסלול החי וייצרו כשלים שהטסטר לא ראה.
 */

const WORD_EMOJI_MAP = {
  'כריש': '🦈', 'דג': '🐟', 'לווייתן': '🐋', 'דולפין': '🐬', 'אריה': '🦁', 'נמר': '🐅',
  'כלב': '🐕', 'חתול': '🐈', 'סוס': '🐎', 'פיל': '🐘', 'דוב': '🐻', 'קוף': '🐒',
  'ציפור': '🦅', 'נשר': '🦅', 'יונה': '🕊️', 'נחש': '🐍', 'צב': '🐢', 'עכבר': '🐁',
  'מטוס': '✈️', 'אוניה': '🚢', 'ספינה': '⛵', 'סירה': '🛶', 'רכבת': '🚂', 'מכונית': '🚗',
  'אופניים': '🚲', 'אופנוע': '🏍️', 'חללית': '🚀', 'טיל': '🚀', 'מסוק': '🚁',
  'פיצה': '🍕', 'המבורגר': '🍔', 'גלידה': '🍦', 'קפה': '☕', 'שוקולד': '🍫',
  'תפוח': '🍎', 'בננה': '🍌', 'לחם': '🍞', 'יין': '🍷', 'בירה': '🍺',
  'ספר': '📚', 'מחשב': '💻', 'טלפון': '📱', 'שעון': '⌚', 'מפתח': '🔑', 'חרב': '⚔️',
  'גיטרה': '🎸', 'כדור': '⚽', 'בית': '🏠', 'טירה': '🏰', 'גשר': '🌉',
  'שמש': '☀️', 'ירח': '🌙', 'כוכב': '⭐', 'ענן': '☁️', 'גשם': '🌧️', 'אש': '🔥',
  'לב': '❤️', 'יהלום': '💎', 'גביע': '🏆', 'מדליה': '🥇', 'מוזיקה': '🎵'
};

function resolveWordEmoji(text = '') {
  const clean = text.trim().toLowerCase();
  if (WORD_EMOJI_MAP[clean]) return WORD_EMOJI_MAP[clean];
  for (const [key, emoji] of Object.entries(WORD_EMOJI_MAP)) {
    if (clean.includes(key) || key.includes(clean)) return emoji;
  }
  return '📌';
}

/**
 * יצירת כרטיסייה ויזואלית עצמאית (SVG) עבור מילים שאינן במאגר
 * מבטיח שהמשתמש תמיד יראה את המילה המדויקת שלו ולא תמונת סלב שגויה!
 */
export function generateDynamicFallbackCard(word = '') {
  const cleanWord = String(word || 'עוגן זיכרון').trim();
  const iconEmoji = resolveWordEmoji(cleanWord);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1e1b4b"/>
        <stop offset="60%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1c1917"/>
      </linearGradient>
      <linearGradient id="borderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fbbf24"/>
        <stop offset="50%" stop-color="#d97706"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
    </defs>
    <rect width="400" height="300" rx="16" fill="url(#bgGrad)"/>
    <rect x="8" y="8" width="384" height="284" rx="12" fill="none" stroke="url(#borderGrad)" stroke-width="3"/>
    <circle cx="200" cy="95" r="38" fill="rgba(245, 158, 11, 0.15)" stroke="#fbbf24" stroke-width="2"/>
    <text x="200" y="110" font-size="36" text-anchor="middle">${iconEmoji}</text>
    <text x="200" y="175" font-size="28" font-family="Rubik, sans-serif" font-weight="bold" text-anchor="middle" fill="#ffffff">${cleanWord}</text>
    <text x="200" y="210" font-size="14" font-family="Rubik, sans-serif" text-anchor="middle" fill="#fde047">עוגן זיכרון בארמון</text>
    <line x1="120" y1="230" x2="280" y2="230" stroke="rgba(245, 158, 11, 0.4)" stroke-width="1.5"/>
    <text x="200" y="258" font-size="12" font-family="Rubik, sans-serif" text-anchor="middle" fill="#94a3b8">חבר את העוגן החזותי בדמיונך</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}


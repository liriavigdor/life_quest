// Life Quest batch 2 (approved in massive-improvement mandate, 2026-12-21):
// candidate diversity + in-list collision prevention.
// Pure functions, no I/O — unit-testable without the app.
import { isRejectedImageUrl } from '../data/rejectedImages.js';

const FAMILY_PATTERNS = [
  ['bottle', /בקבוק/],
  ['wrench-key', /מפתח (שוודי|ברגים|צינורות)|מפתח שוודי/],
  ['wall-landmark', /החומה (הגדולה|הסינית)/],
  ['clock', /שעון/],
  ['card', /כרטיס|קלף/],
  ['ball', /כדור(?!גל)/],
  ['suitcase', /מזווד/],
  ['book', /ספר(?!ייה)|מחברת|כוננית|מדף ספרים/],
  ['dog-character', /סקובי|סנופי/],
  ['snake', /נחש/],
  ['egg', /ביצ|תרנגול|אפרוח/],
  ['handshake', /לחיצת ידיים/],
  ['vampire', /דרקולה/],
  ['wall', /חומה/],
  ['iron-laundry', /מגהץ|קרש גיהוץ|קולב/],
];

export function silhouetteFamilyOf(candidate) {
  if (!candidate) return '';
  if (candidate.silhouetteFamily) return candidate.silhouetteFamily;
  const title = String(candidate.title || candidate.anchorName || candidate.name || '');
  for (const [family, re] of FAMILY_PATTERNS) {
    if (re.test(title)) return family;
  }
  return '';
}

// עיקרון העוגן (לירי, 2026-12-22): העוגן לא יציג מילולית את הפריט לזכור —
// הזיכרון נחרט מהפתעה אסוציאטיבית שההסבר חושף. כותרת עוגן שחולקת טוקן תוכן
// עם המשימה/הענף (רכבת למשימת רכבת, מקרר למקרר) היא תמונת הפריט עצמו,
// ולכן נענשת בדירוג: מועמד אסוציאטיבי בטווח של כמה מקומות מנצח אותה,
// אבל היא עדיין יכולה לנצח חלופה חלשה בהרבה.
export const LITERAL_ANCHOR_PENALTY = 4;
const LITERAL_STOP = new Set(['לקנות', 'לקחת', 'לשלוח', 'להכין', 'לעשות', 'ללכת', 'עם', 'של', 'את', 'על', 'מחר', 'היום', 'חדש', 'חדשה']);
// גרש תוך־מילי (הג'וקר/ג'מבו): מסירים אותו לפני הפיצול, אחרת
// שבר־טוקן (וקר) מתאים בקצה־תחילית למילת־הקשר (בוקר) ועוגן־
// צליל נספר מילולי ומוענש (סט AT טרי: גליציניה->הג'וקר).
const contentTokens = (x) => String(x || '').replace(/['׳’]/g, '').split(/[\s,.\-–—!?"()]+/)
  .filter(t => t.length >= 3 && !LITERAL_STOP.has(t));

export function isLiteralAnchor(candidate, contextText) {
  if (!candidate || !contextText) return false;
  const titleToks = contentTokens(candidate.title || candidate.anchorName || candidate.name || '');
  const ctxToks = contentTokens(contextText);
  // הכלה חייבת להיות מעוגנת־קצה (תחילית/סופית מורפולוגית: ספר/ספרים,
  // תינוק/התינוק). מחרוזת־משנה באמצע מילה היא חטיפת־תת־מחרוזת, לא
  // זהות: "מבו" (מתוך ג'מבו) בתוך "סימבוליזם" ספר מטוס כעוגן מילולי
  // לפריט סימבוליזם (סט AP טרי, 17/2000) וגם העניש אותו בשיבוץ.
  // קצה־תחילית: מה שלפני החלק המשותף חייב להיות אותיות־תחילית
  // עבריות (והבלמשכ, עד שתיים) — אחרת זה חרוז/משחק־מילים, לא זהות:
  // סמבו מסתיים במבו (ג'מבו) אבל ס אינה תחילית, ועוגן־הצליל נספר
  // מילולי והוענש בשיבוץ (סט AQ טרי: literal 15/2000, כולם זה).
  const edgeContains = (long, short) => long.startsWith(short)
    || (long.endsWith(short) && /^[והבלמשכ]{1,2}$/.test(long.slice(0, long.length - short.length)));
  return titleToks.some(t => ctxToks.some(b => t === b
    || (t.length > b.length && edgeContains(t, b))
    || (b.length > t.length && edgeContains(b, t))));
}

// קנס שיבוץ לגשר־צליל לפי מקור מילת־המשחק: כותרת/מפתח הם חיבור
// מחובר במאגר (3), מפתח־הסבר חלש יותר (5), וטוקן־טקסט־הסבר הוא
// המוצא האחרון לפני סצנת־סימן (7) — הוא מנצח סימן (6+מיקום מאוחר
// ברשימה) אבל לא דוחק גשר סמנטי אמיתי שמגיע כמה מקומות אחריו,
// אחרת כותרות־צליל ארוכות שוברות תקציב סיפור (AK/K/L over עלה).
// אבל מול סצנת־סימן הקנס לא חוצה מחלקה: סצנה־מנוחשת/יתד היא שכבה
// אחרונה תמיד (SCENE_SIGN_TIER), אחרת גשר־צליל חלש־expltext (קנס
// 10) הפסיד לסצנות במיקומים 1-3 (קנס 6+מיקום) והפריט נשאר עם
// "זה הסימן ל־X" אף שהיה גשר אמיתי בבריכה (סט AU טרי: נבג->נהג,
// פרנל->פרופיל, כל החלשים בסט). ההיררכיה סמנטי > צליל > סצנה היא
// כלל־מוצר, לא תוצאה מקרית של חשבון קנסות.
export const SCENE_SIGN_TIER = 100;
export function phoneticAssignPenalty(candidate) {
  if (!candidate?.phoneticBridge) return 0;
  // גשר־צליל חלש (דמיון <0.73: נתח־מוטמע/החלפת־עיצור) הוא
  // רזרבה מעל סצנת־סימן, לא תחליף לגשר סמנטי חזק שמגיע מאוחר
  // בבריכה — בלי מדרגה זו הוא דחק strong ב-L לא־מותאם.
  const weak = candidate.phoneticSim && candidate.phoneticSim < 0.73 ? 3 : 0;
  return weak + (candidate.phoneticSource === 'expltext' ? 7
    : candidate.phoneticSource === 'explkey' ? 5 : 3);
}

export function candidateKey(candidate) {
  return String(candidate?.title || candidate?.anchorName || candidate?.name || '')
    .trim().toLowerCase().replace(/["'״׳]/g, '');
}

// Distinct top-N: at most one candidate per silhouette family.
// If fewer than `limit` distinct candidates exist, return fewer (never pad
// with a third wrench) and let the caller flag the branch as thin.
export function diversifyCandidates(candidates = [], limit = 3, contextText = '') {
  // קנס מילוליות לפני החיתוך ל-top-N, אחרת שלוש רכבות ממלאות את החלון
  // והחלופה האסוציאטיבית כלל לא מגיעה לשיבוץ.
  const ordered = contextText
    ? candidates
        // עוגן סצנה־מנוחשת/יתד (sceneSign) הוא מילוי חלש: כל חלופה
        // עם גשר אמיתי קודמת לו גם אם הגיעה מאוחר יותר ברשימה.
        .map((c, i) => ({ c, rank: i + (isLiteralAnchor(c, contextText) ? LITERAL_ANCHOR_PENALTY : 0)
          + ((c.sceneSign || c.universalPeg) ? SCENE_SIGN_TIER : 0)
          + phoneticAssignPenalty(c) }))
        .sort((a, b) => a.rank - b.rank)
        .map(x => x.c)
    : candidates;
  const out = [];
  const seenKeys = new Set();
  const seenFamilies = new Set();
  const seenUrls = new Set();
  for (const c of ordered) {
    if (!c || isRejectedImageUrl(c.imageUrl)) continue; // שער איכות תמונות
    const key = candidateKey(c);
    const url = c.imageUrl || '';
    if (key && seenKeys.has(key)) continue;
    if (url && seenUrls.has(url)) continue;
    const family = silhouetteFamilyOf(c);
    if (family && seenFamilies.has(family)) continue;
    if (key) seenKeys.add(key);
    if (url) seenUrls.add(url);
    if (family) seenFamilies.add(family);
    out.push(family && !c.silhouetteFamily ? { ...c, silhouetteFamily: family } : c);
    if (out.length >= limit) break;
  }
  return out;
}

// Scarce-first in-list assignment.
// stations: [{ candidates: [...] }, ...] in list order.
// Returns array parallel to stations: { chosen, chosenIndex, weak, reason }
// Rules: same root/character never twice in one list; same silhouette family
// never in adjacent stations; non-adjacent family repeat heavily penalized.
// Assignment order is scarcest-branch-first; station order is preserved.
export function assignAnchorsToList(stations = []) {
  const result = new Array(stations.length).fill(null);
  const order = stations
    .map((st, idx) => ({ idx, count: (st.candidates || []).length }))
    .sort((a, b) => a.count - b.count || a.idx - b.idx);

  const usedKeys = new Set();
  const usedUrls = new Set();
  const usedTitleTokens = new Set();
  const familyAt = new Array(stations.length).fill('');

  for (const { idx } of order) {
    const station = stations[idx];
    const candidates = (station.candidates || []).filter(c => c && !isRejectedImageUrl(c.imageUrl)); // שער איכות
    const contextText = [station.task, station.title, station.branch, station.coreConcept]
      .filter(Boolean).join(' ');
    let best = null;
    for (let ci = 0; ci < candidates.length; ci++) {
      const c = candidates[ci];
      const key = candidateKey(c);
      const url = c.imageUrl || '';
      const family = silhouetteFamilyOf(c);
      // prefer earlier (higher-scored) candidates, penalize literal identity;
      // a candidate whose revealing explanation is missing shows the user
      // "התמונה עדיין לא הוסברה", so it also yields to an explained rival.
      const hasExplanation = Boolean(c.explanation
        || (station.branch && c.contextExplanations?.[station.branch]));
      // שני עוגנים שחולקים מילת כותרת (תינוק + עגלת תינוק) שוברים את
      // סיפור הדרך (מילה כפולה באותה סצנה) ומטשטשים את התחנות.
      const titleToks = contentTokens(c.title || c.anchorName || c.name || '');
      const repeatsTitleWord = titleToks.some(t => usedTitleTokens.has(t));
      let penalty = ci
        + (isLiteralAnchor(c, contextText) ? LITERAL_ANCHOR_PENALTY : 0)
        + (hasExplanation ? 0 : 2)
        + ((c.sceneSign || c.universalPeg) ? SCENE_SIGN_TIER : 0)
        + phoneticAssignPenalty(c)
        + (repeatsTitleWord ? 3 : 0);
      let hard = false;
      if ((key && usedKeys.has(key)) || (url && usedUrls.has(url))) hard = true;
      if (family) {
        if (familyAt[idx - 1] === family || familyAt[idx + 1] === family) hard = true;
        else if (familyAt.includes(family)) penalty += 100;
      }
      const entry = { chosen: c, chosenIndex: ci, weak: hard, penalty, hard };
      if (!best || (best.hard && !hard) || (best.hard === hard && penalty < best.penalty)) {
        best = entry;
      }
      if (!hard && penalty === 0) break; // unbeatable: top-ranked, associative, no collision
    }
    if (!best) {
      result[idx] = { chosen: null, chosenIndex: -1, weak: true, reason: 'no-candidates' };
      continue;
    }
    const key = candidateKey(best.chosen);
    if (key) usedKeys.add(key);
    for (const t of contentTokens(best.chosen.title || best.chosen.anchorName || best.chosen.name || '')) {
      usedTitleTokens.add(t);
    }
    if (best.chosen.imageUrl) usedUrls.add(best.chosen.imageUrl);
    familyAt[idx] = silhouetteFamilyOf(best.chosen);
    result[idx] = {
      chosen: best.chosen,
      chosenIndex: best.chosenIndex,
      weak: best.hard,
      reason: best.hard ? 'all-candidates-collide' : ''
    };
  }
  return result;
}

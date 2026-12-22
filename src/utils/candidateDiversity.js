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

export function candidateKey(candidate) {
  return String(candidate?.title || candidate?.anchorName || candidate?.name || '')
    .trim().toLowerCase().replace(/["'״׳]/g, '');
}

// Distinct top-N: at most one candidate per silhouette family.
// If fewer than `limit` distinct candidates exist, return fewer (never pad
// with a third wrench) and let the caller flag the branch as thin.
export function diversifyCandidates(candidates = [], limit = 3) {
  const out = [];
  const seenKeys = new Set();
  const seenFamilies = new Set();
  const seenUrls = new Set();
  for (const c of candidates) {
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
  const familyAt = new Array(stations.length).fill('');

  for (const { idx } of order) {
    const candidates = (stations[idx].candidates || []).filter(c => c && !isRejectedImageUrl(c.imageUrl)); // שער איכות
    let best = null;
    for (let ci = 0; ci < candidates.length; ci++) {
      const c = candidates[ci];
      const key = candidateKey(c);
      const url = c.imageUrl || '';
      const family = silhouetteFamilyOf(c);
      let penalty = ci; // prefer earlier (higher-scored) candidates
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
      if (!hard && ci === 0) break;
    }
    if (!best) {
      result[idx] = { chosen: null, chosenIndex: -1, weak: true, reason: 'no-candidates' };
      continue;
    }
    const key = candidateKey(best.chosen);
    if (key) usedKeys.add(key);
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

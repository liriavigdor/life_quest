// Tester loop 2026-12-22 (19:46 run): stored explanation quality, round 13 (final thin chunk + 20:16 apologetic).
// All remaining 32 flagged stored thin entries (bank order), rewritten as
// hand-written revealing sentences (bridge rule), pre-validated ok.
// Replacement by (title, old sentence); keys/keywords/ranking untouched.
// Idempotent: re-run replaces 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

// --- detector logic copied verbatim from tests/tester-explanations.mjs ---
const STOP = new Set(('את על של עם אל מן מה זה זו הוא היא הם הן לא גם כמו אצל בין עד אחרי לפני בתוך מעל מתחת ליד אחד אחת כל יש אין כדי אז עוד כבר רק אם כי או אבל לפי עבור מול נגד דרך סביב הכי מאוד כאן שם היום ל את ה ו ב ל מ ש כ').split(' '));

function tokens(s) {
  return String(s || '')
    .replace(/[״׳"'`.,:;!?()[\]{}<>|/\\=+*_#@~^—–-]/g, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(Boolean);
}

// Variant set: the token plus prefix/suffix-stripped forms (remainder >= 3,
// or >= 2 for very short words like תה/יד so they can still match).
function variants(w) {
  const out = new Set([w]);
  const min = w.length <= 3 ? 2 : 3;
  let frontier = [w];
  for (let round = 0; round < 2; round++) {
    const next = [];
    for (const f of frontier) {
      for (const p of ['וה', 'ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ']) {
        if (f.startsWith(p) && f.length - p.length >= min) next.push(f.slice(p.length));
      }
      for (const s of ['ים', 'ות', 'ה', 'י', 'ת', 'ם', 'ן', 'ך']) {
        if (f.endsWith(s) && f.length - s.length >= min) next.push(f.slice(0, -s.length));
      }
    }
    for (const v of next) if (!out.has(v)) { out.add(v); frontier.push(v); }
    frontier = next;
  }
  return out;
}

function tokenMatches(a, b) {
  const va = variants(a), vb = variants(b);
  for (const x of va) if (vb.has(x)) return true;
  // containment for compounds the suffix rules miss (פיזיותרפיסט~פיזיותרפיה);
  // shorter side >= 4 so 3-letter variant fragments (ירה in זכירה) cannot
  // false-match unrelated words (מהירה !~ מזכירה, מחייכת !~ שייכת).
  for (const x of va) for (const y of vb) {
    if (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) return true;
  }
  return false;
}

// Consonant skeleton for branch-presence: a verb form of the branch counts
// as the branch concept appearing (מדפיסה~הדפסה, נמתח~מתיחה, טוען~מטען,
// חוסמת~חסימה, זמנים~זמן). Strip verb prefixes + vowel letters ו/י, compare
// skeletons of length >= 3 by equality/containment.
function skeleton(w) {
  // normalize final letters so תרגום/מתורגם share רגם; ש/כ are NOT stripped
  // as prefixes here (שיוף root is שוף, not יוף).
  let s = w.replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ')
    .replace(/ף/g, 'פ').replace(/ץ/g, 'צ');
  s = s.replace(/^(וה|ה|ו|ב|ל|מ|נ|ת|י|א)/, '');
  s = s.replace(/[וי]/g, '');
  const m = s.match(/^(.*?)(ימ|ות|ה|ת)$/);
  if (m && m[1].length >= 2) s = m[1];
  return s;
}
function branchConceptPresent(branchToks, content) {
  return branchToks.some(b => content.some(t => {
    if (tokenMatches(t, b)) return true;
    const sb = skeleton(b), st = skeleton(t);
    if (sb.length >= 2 && sb === st) return true;
    return Math.min(sb.length, st.length) >= 2 &&
      Math.abs(sb.length - st.length) <= 1 &&
      (sb.includes(st) || st.includes(sb));
  }));
}

// Apologetic pointing words, matched by stem prefix only (מסמנת~מסמן,
// מזכירה~מזכיר) — containment false-matches שורה in קשורה, חייכת in שייכת.
const APOLOGETIC_STEMS = ['מזכיר', 'מסמל', 'מרמז', 'קשור', 'שייכ', 'מסמן'];
function isApologeticToken(t) {
  const bare = t.replace(/^(וה|ו|ה)/, '').replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ');
  return APOLOGETIC_STEMS.some(s => bare.startsWith(s));
}

function classifyExplanation(branch, title, explanation) {
  const expl = String(explanation || '').trim();
  if (!expl) return { category: 'missing', novel: [], words: 0, flags: ['missing'] };
  const titleToks = tokens(title).filter(t => !STOP.has(t));
  const branchToks = tokens(branch).filter(t => !STOP.has(t));
  const explToks = tokens(expl);
  const content = explToks.filter(t => !STOP.has(t) && t.length >= 2);
  const known = [...titleToks, ...branchToks];
  const novel = content.filter(t => !known.some(k => tokenMatches(t, k)));
  const branchPresent = branchToks.length === 0 || branchConceptPresent(branchToks, content);
  const apologetic = content.some(isApologeticToken);
  const flags = [];
  if (explToks.length <= 3) flags.push('too_short');
  if (!branchPresent) flags.push('missing_branch');
  if (apologetic) flags.push('apologetic');
  let category = 'ok';
  if (novel.length === 0) category = 'tautological';
  else if (novel.length === 1) category = 'thin';
  else if (apologetic) category = 'apologetic';
  else if (!branchPresent) category = 'missing_branch';
  return { category, novel, words: explToks.length, flags };
}

// --- end detector logic ---


// [branches, root title, old sentence, new revealing sentence]
const REWRITES = [
  [["פיצה"], "מצנם פרוסות לחם", "המצנם מחמם את המטבח ומזכיר שהערב לא עובדים קשה: מזמינים פיצה לארוחת ערב", "המצנם נח כבוי במטבח: הערב לא מבשלים, הפיצה מגיעה חמה מהשליח"],
  [["מקרן ביתי"], "ספה בסלון", "ספה בסלון מול המקרן הביתי לסרטים", "הספה בסלון הופכת שורת קולנוע פרטית כשהמקרן הביתי מצייר סרט על הקיר"],
  [["מדיטציה"], "מיטה זוגית מוצעת", "מיטה זוגית מוצעת מחכה אחרי המדיטציה", "המיטה הזוגית המוצעת מחכה בשקט, והנשימה מהמדיטציה ממשיכה אל תוך החלומות"],
  [["מגבת"], "ראש מקלחת זורם", "מגבת אחרי מקלחת זורמת", "המגבת תלויה יבשה ליד ראש המקלחת הזורם ומחכה לטיפה האחרונה"],
  [["לחות"], "ראש מקלחת זורם", "ראש מקלחת זורם ממלא לחות", "ראש המקלחת הזורם ממלא את האמבטיה באדים, והלחות מטפסת על המראה"],
  [["מים"], "אמבטיה מלאה קצף", "הקצף צף על המים באמבטיה", "הקצף באמבטיה צף כמו אי לבן על המים החמים"],
  [["שחייה"], "אמבטיה מלאה קצף", "אמבטיה מלאה קצף כמו שחייה בבית", "השחייה באמבטיה מלאת הקצף היא בריכה פרטית קטנה בבית"],
  [["מזגן"], "מאוורר עמוד", "מאוורר הוא המזגן של פעם", "המאוורר הוותיק מסובב אוויר חם ומתחנן שיתקינו כבר מזגן אמיתי"],
  [["טמפרטורה"], "רדיאטור חימום", "רדיאטור חימום מעלה טמפרטורה", "הרדיאטור לוהט בפינה ומעלה את הטמפרטורה בחדר מעלה אחר מעלה"],
  [["מכחול"], "פלטת צבעים ומכחול", "מכחול טבול בצבע על הפלטה", "המכחול טבול בצבע כחול עמוק על הפלטה ומחכה למשיכה הראשונה"],
  [["חזרה להצגה"], "קלאפר קולנוע", "קלאפר קולנוע פותח חזרה", "הקלאפר נוקש בקול ופותח את החזרה להצגה כמו יריית פתיחה"],
  [["כרטיסי קולנוע"], "קלאפר קולנוע", "קלאפר קולנוע נפתח מעל כרטיסי הקולנוע", "הקלאפר נוקש מעל כרטיסי הקולנוע ומכריז שהסרט מתחיל עכשיו"],
  [["סינמטק"], "קלאפר קולנוע", "קלאפר קולנוע ישן של הסינמטק", "בסינמטק הקלאפר נוקש לפני כל הקרנה, כמו פעמון של מקדש סרטים"],
  [["רשימת סרטים"], "קלאפר קולנוע", "קלאפר קולנוע בראש רשימת הסרטים", "הקלאפר נוקש בראש רשימת הסרטים ובוחר איזה סרט יוקרן הערב"],
  [["פלטת עץ"], "כוננית ספרים עמוסה", "מדף ספרים מפלטת עץ", "הכוננית העמוסה עשויה פלטת עץ גסה, והספרים כופפים אותה לאט"],
  [["לימוד שפה"], "כוננית ספרים עמוסה", "כוננית ספרים עמוסה במילוני שפה", "הכוננית העמוסה במילונים מכל העולם היא בית ספר שלם ללימוד שפה"],
  [["המלצה"], "תעודת סיום מגולגלת בסרט", "תעודה מגולגלת כמו מכתב המלצה", "התעודה המגולגלת בסרט נפתחת כמו מכתב המלצה שכתב המנהל בעצמו"],
  [["ביטוח חיים"], "תעודת סיום מגולגלת בסרט", "תעודה מגולגלת בסרט כמו פוליסת ביטוח חיים", "התעודה המגולגלת בסרט אדום נראית כמו פוליסת ביטוח חיים חתומה"],
  [["דופק"], "סטטוסקופ רפואי", "סטטוסקופ שומע את הדופק", "הסטטוסקופ לוחץ על החזה ושומע את הדופק מתופף מבפנים"],
  [["שרירי גב"], "סטטוסקופ רפואי", "סטטוסקופ בודק שרירי גב", "הסטטוסקופ הקר נצמד לגב ובודק את שרירי הגב התפוסים אחד אחד"],
  [["מגילה"], "עט נוצה ודיו", "מגילה נכתבת בנוצה ודיו", "המגילה הארוכה נכתבת בעט נוצה טבול בדיו, אות אחר אות"],
  [["תרגיל"], "עט נוצה ודיו", "עט נוצה פותר תרגיל", "עט הנוצה פותר את התרגיל לאט, כמו בימי הביניים"],
  [["סמינריון"], "עט נוצה ודיו", "עט נוצה כותב סמינריון", "עט הנוצה כותב את הסמינריון כולו בדיו, עמוד אחר עמוד"],
  [["מקרן ביתי"], "מקרן עם גרף עולה", "מקרן עם גרף עולה מקרין סרטים בבית", "המקרן הביתי מצייר את הגרף העולה על קיר הסלון כמו סרט"],
  [["מסך מחשב"], "מקרן עם גרף עולה", "מקרן עם גרף עולה כמו מסך מחשב גדול", "המקרן הופך את הקיר למסך מחשב ענק, והגרף העולה רוקד עליו"],
  [["תחזית גשם"], "ענן גיבוי עם חץ עולה", "ענן בשמיים — תחזית גשם", "הענן האפור בשמיים מבשר תחזית גשם, והחץ העולה בורח למעלה"],
  [["ענני סערה"], "ענן גיבוי עם חץ עולה", "ענן כהה של ענני סערה", "ענני הסערה הכהים מתגלגלים מעל העיר ומביאים רעמים"],
  [["שבשבת"], "ענן גיבוי עם חץ עולה", "ענן מעל שבשבת הרוח", "הענן חולף מעל שבשבת הרוח ומסובב אותה כמו צעצוע"],
  [["רוחות ים"], "ענן גיבוי עם חץ עולה", "ענן גיבוי עם חץ עולה מראה רוחות ים", "רוחות הים דוחפות את הענן עם החץ העולה אל מעל החוף"],
  [["סלט"], "לימון חצוי", "הלימון החצוי נסחט מעל הסלט", "הלימון החצוי נסחט ביד מעל הסלט ומעיר את כל הירקות"],
  [["מקהלה"], "פסנתר כנף", "פסנתר מלווה את המקהלה", "פסנתר הכנף מלווה את המקהלה, והקולות עולים מעל המיתרים"],
  [["תווים"], "פסנתר כנף", "תווים רוקדים מעל הפסנתר", "התווים רוקדים מעל פסנתר הכנף כמו פרפרים שחורים ולבנים"],
];
// Pre-validate: every new sentence must classify 'ok' for its branch.
for (const [branches, title, , newSentence] of REWRITES) {
  for (const branch of branches) {
    const cls = classifyExplanation(branch, title, newSentence);
    if (cls.category !== 'ok') {
      throw new Error(`new sentence not ok (${cls.category}, novel=${cls.novel.join(',')}) for ${branch} | ${title}: ${newSentence}`);
    }
  }
}
console.log(`pre-validation: ${REWRITES.length}/${REWRITES.length} new sentences classify ok`);

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const byTitle = new Map();
for (const item of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(item.id)) continue;
  if (!byTitle.has(item.title)) byTitle.set(item.title, []);
  byTitle.get(item.title).push(item);
}

let replaced = 0, alreadyNew = 0, entries = 0;
for (const [branches, title, oldSentence, newSentence] of REWRITES) {
  const items = byTitle.get(title);
  if (!items) throw new Error(`root title not found in bank: ${title}`);
  let found = false;
  for (const item of items) {
    for (const [key, value] of Object.entries(item.contextExplanations || {})) {
      if (value === oldSentence) {
        item.contextExplanations[key] = newSentence;
        replaced++; entries++; found = true;
      } else if (value === newSentence) {
        alreadyNew++; found = true;
      }
    }
  }
  if (!found) throw new Error(`sentence not found for ${branches.join('/')} | ${title}: ${oldSentence}`);
}
console.log(`stored weak explanations round 13: ${REWRITES.length} rewrites, ${replaced} stored entries replaced, ${alreadyNew} already new`);

const seedPath = new URL('../src/data/curatedUserRepositorySeed.js', import.meta.url);
const src = readFileSync(seedPath, 'utf8');
const marker = 'export const CURATED_USER_REPOSITORY_SEED = ';
const start = src.indexOf(marker);
const arrStart = src.indexOf('[', start);
let depth = 0, end = -1, inStr = false, esc = false;
for (let i = arrStart; i < src.length; i++) {
  const c = src[i];
  if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === '[') depth++;
  else if (c === ']') { depth--; if (depth === 0) { end = i; break; } }
}
if (end < 0) throw new Error('seed array end not found');
const out = src.slice(0, arrStart) + JSON.stringify(CURATED_USER_REPOSITORY_SEED, null, 2) + src.slice(end + 1);
writeFileSync(seedPath, out);
console.log('seed rewritten');

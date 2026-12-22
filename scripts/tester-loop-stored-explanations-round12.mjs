// Tester loop 2026-12-22 (19:46 run): stored explanation quality, round 12.
// Next 80 flagged (79 unique sentences) stored thin entries (bank order), rewritten as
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
 [
  [
   "תשלום"
  ],
  "קופה רושמת",
  "קופה רושמת מקבלת תשלום",
  "הקופה הרושמת מצלצלת בכל תשלום, והמגירה קופצת כמו פה רעב למטבעות"
 ],
 [
  [
   "חשבון בנק"
  ],
  "קופה רושמת",
  "קופה רושמת מעדכנת חשבון בנק",
  "הקופה הרושמת שואבת מהחשבון בבנק, והיתרה מתכווצת מול העיניים"
 ],
 [
  [
   "נרות"
  ],
  "מנורת שולחן",
  "מנורת שולחן במקום נרות",
  "מנורת השולחן דוחקת את הנרות הצידה, והלהבות הקטנות מוותרות בלי קרב"
 ],
 [
  [
   "מקרן ביתי"
  ],
  "מנורת שולחן",
  "מנורת שולחן ליד המקרן הביתי החדש",
  "מנורת השולחן מאירה ליד המקרן הביתי, והסרט על הקיר נשטף באור מיותר"
 ],
 [
  [
   "מרצה"
  ],
  "לוח מחיק משרדי",
  "מרצה כותב על לוח מחיק",
  "המרצה כותב על הלוח המחיק בכתב ענק, והסטודנטים מצלמים לפני המחיקה"
 ],
 [
  [
   "מסך"
  ],
  "לוח מחיק משרדי",
  "לוח מחיק גדול כמו מסך",
  "הלוח המחיק הוא מסך בלי חשמל, והטוש מחליף את השלט הרחוק"
 ],
 [
  [
   "מקהלה"
  ],
  "מיקרופון",
  "מיקרופון אחד לכל המקהלה",
  "מיקרופון אחד עובר בין חברי המקהלה, וכל אחד גונב סולו קצר"
 ],
 [
  [
   "תווים"
  ],
  "מיקרופון",
  "שרים לפי התווים למיקרופון",
  "הזמר שר לפי התווים הישר למיקרופון, והדף רועד לו ביד"
 ],
 [
  [
   "מרצה"
  ],
  "מיקרופון",
  "מרצה עם מיקרופון באולם",
  "המרצה לוחש למיקרופון באולם הענק, והשורה האחרונה שומעת כל מילה"
 ],
 [
  [
   "כרטיסי הצגה"
  ],
  "מיקרופון",
  "מיקרופון מכריז על כרטיסי ההצגה",
  "המיקרופון מכריז שכרטיסי ההצגה אזלו, והקהל בכניסה נאנח בקול"
 ],
 [
  [
   "להקה"
  ],
  "מיקרופון",
  "סולן הלהקה עם מיקרופון",
  "סולן הלהקה צורח למיקרופון, והגיטריסט מנסה לא להיקרע מצחוק"
 ],
 [
  [
   "תסריט פודקאסט"
  ],
  "מיקרופון",
  "מיקרופון מחכה לתסריט הפודקאסט",
  "המיקרופון מחכה לתסריט הפודקאסט, והדפים עוד לא יצאו מהמדפסת"
 ],
 [
  [
   "העלאת פרק"
  ],
  "מיקרופון",
  "מיקרופון נח אחרי העלאת הפרק",
  "אחרי העלאת הפרק המיקרופון נח, והמאזינים כבר דורשים את הבא"
 ],
 [
  [
   "אוזניות עריכה"
  ],
  "מיקרופון",
  "מיקרופון ליד אוזניות העריכה החדשות",
  "המיקרופון ליד אוזניות העריכה, וכל נשימה מיותרת תיחתך בעריכה"
 ],
 [
  [
   "עטיפת פודקאסט"
  ],
  "מיקרופון",
  "מיקרופון מצויר על עטיפת הפודקאסט",
  "על עטיפת הפודקאסט המיקרופון מחייך, והמאזינים לוחצים פליי בלי לחשוב"
 ],
 [
  [
   "אוזניות שיחה"
  ],
  "מיקרופון",
  "מיקרופון קטן על אוזניות שיחה",
  "המיקרופון הקטן על אוזניות השיחה קולט גם את הילדים ברקע"
 ],
 [
  [
   "מגבת"
  ],
  "ערימת מגבות נקיות",
  "ערימת מגבות נקיות ורכות",
  "ערימת המגבות הנקיות רכה כמו ענן, וכל מגבת מחכה לתורה במקלחת"
 ],
 [
  [
   "שמפו"
  ],
  "ערימת מגבות נקיות",
  "מגבות נקיות אחרי חפיפה בשמפו",
  "אחרי החפיפה בשמפו המגבת הנקייה סופגת את הקצף מהשיער הרטוב"
 ],
 [
  [
   "גלריה"
  ],
  "מונה ליזה",
  "מונה ליזה תלויה בגלריה",
  "בגלריה המונה ליזה מחייכת מאחורי זכוכית, והמבקרים דוחפים לצלם אותה"
 ],
 [
  [
   "מנורת עבודה"
  ],
  "מנורת הקסמים של אלאדין",
  "מנורת הקסמים של אלאדין על שולחן עבודה",
  "מנורת הקסמים של אלאדין היא מנורת העבודה שלי, וכל משאלה הופכת למשימה"
 ],
 [
  [
   "פסטה"
  ],
  "סיר בישול על הכיריים",
  "פסטה מתבשלת בסיר על הכיריים",
  "הפסטה רוקדת בסיר על הכיריים, והמים הרותחים מבעבעים סביבה"
 ],
 [
  [
   "תנור שריפה"
  ],
  "סיר בישול על הכיריים",
  "סיר בישול חם כמו תנור",
  "הסיר על הכיריים לוהט כמו תנור שריפה, והמכסה קופץ מהאדים"
 ],
 [
  [
   "גז"
  ],
  "סיר בישול על הכיריים",
  "סיר על להבת גז",
  "להבת הגז מלקקת את תחתית הסיר, והמרק מתחיל לבעבע לאט"
 ],
 [
  [
   "מרק"
  ],
  "כובע שף לבן",
  "שף טועם את המרק",
  "השף טועם את המרק בכף עץ, ומוסיף מלח בלי למדוד"
 ],
 [
  [
   "שמרים"
  ],
  "כובע שף לבן",
  "כובע שף מחכה לשמרים",
  "הכובע הלבן של השף מחכה לשמרים, והבצק עוד לא התחיל לתפוח"
 ],
 [
  [
   "מחמצת"
  ],
  "כובע שף לבן",
  "כובע שף לבן מאכיל את המחמצת",
  "השף מאכיל את המחמצת בקמח ומים, והיא מבעבעת כמו חיה קטנה"
 ],
 [
  [
   "סלסלת התפחה"
  ],
  "כובע שף לבן",
  "כובע שף לבן בודק סלסלת התפחה",
  "השף בודק את סלסלת ההתפחה, והבצק תפח מעל שפתיה"
 ],
 [
  [
   "לכה"
  ],
  "מערוך עץ",
  "מערוך עץ מצופה לכה",
  "המערוך מצופה לכה מבריקה, והבצק מחליק מתחתיו בלי להידבק"
 ],
 [
  [
   "כיכר לחם"
  ],
  "מערוך עץ",
  "מערוך עץ ליד כיכר לחם חרוצה",
  "המערוך נח ליד כיכר הלחם החרוצה, והקמח עוד דבוק לידיותיו"
 ],
 [
  [
   "כריך"
  ],
  "מצנם פרוסות לחם",
  "מצנם קולה לחם לכריך",
  "המצנם קולה פרוסות לכריך, והגבינה מחכה להימס עליהן"
 ],
 [
  [
   "תזונה"
  ],
  "מגש סושי",
  "מגש סושי — תזונה מאוזנת",
  "מגש הסושי הוא תזונה בצבעים, והאורז מחבק דג נא וירקות"
 ],
 [
  [
   "טיפ"
  ],
  "שתי כוסות יין אדום",
  "טיפ במסעדה עם יין",
  "הטיפ על השולחן ליד כוסות היין, והמלצר מחייך בדרך למטבח"
 ],
 [
  [
   "ערב סרט"
  ],
  "שתי כוסות יין אדום",
  "שתי כוסות יין אדום לערב סרט עם חברים",
  "לערב הסרט שתי כוסות יין אדום, והחברים מתווכחים איזה סרט לבחור"
 ],
 [
  [
   "חתונה"
  ],
  "בקבוק שמפניה נפתח",
  "השמפניה נפתחת לחיי החתונה",
  "השמפניה מתפוצצת לחיי החתונה, והפקק עף מעל ראשי הרוקדים"
 ],
 [
  [
   "אולם"
  ],
  "בקבוק שמפניה נפתח",
  "שמפניה נפתחת באולם החתונות",
  "באולם השמפניה נפתחת בקול פקק, והאורחים מרימים כוסות ביחד"
 ],
 [
  [
   "יין"
  ],
  "בקבוק שמפניה נפתח",
  "בקבוק נפתח כמו יין לקידוש",
  "בקבוק השמפניה נפתח כמו יין לקידוש, אבל הקצף בורח לכל עבר"
 ],
 [
  [
   "קסדה"
  ],
  "אופני הרים",
  "רוכב הרים עם קסדה",
  "הקסדה על ראש רוכב ההרים, והאבנים מתגלגלות מתחת לגלגלים"
 ],
 [
  [
   "כפפות"
  ],
  "אופני הרים",
  "כפפות רכיבה על אופני הרים",
  "כפפות הרכיבה על הכידון, והאצבעות לא קופאות בירידה המהירה"
 ],
 [
  [
   "מפה"
  ],
  "אופני הרים",
  "אופני הרים על מסלול במפה",
  "המפה מקופלת בכיס הרוכב, והשביל בהרים מתפתל בדיוק כמוה"
 ],
 [
  [
   "משאבת אוויר"
  ],
  "אופני הרים",
  "אופני הרים מחכים למשאבת אוויר",
  "אופני ההרים מחכים למשאבת האוויר, והצמיג הרך שוקע בבוץ"
 ],
 [
  [
   "שרשרת אופניים"
  ],
  "אופני הרים",
  "אופני הרים עם שרשרת משומנת",
  "שרשרת האופניים משומנת ומבריקה, והפדלים מסתובבים בלי חריקה"
 ],
 [
  [
   "כרטיס נסיעה"
  ],
  "רכבת נוסעים",
  "רכבת נוסעים מחכה לכרטיס",
  "הרכבת מחכה לכרטיס הנסיעה, והמבקר עובר בין הקרונות בנקישות"
 ],
 [
  [
   "חלון רכבת"
  ],
  "רכבת נוסעים",
  "מקום ליד חלון רכבת הנוסעים",
  "ליד חלון הרכבת הנוף בורח אחורה, והנוסע נרדם על הזכוכית"
 ],
 [
  [
   "סיור"
  ],
  "מצפן ניווט",
  "מצפן מוביל את הסיור",
  "המצפן מוביל את הסיור בשביל, והמחט רועדת לכיוון צפון"
 ],
 [
  [
   "מסלול"
  ],
  "מצפן ניווט",
  "מצפן ניווט לאורך המסלול",
  "לאורך המסלול המצפן מתקן כל פנייה, והמטיילים סומכים על המחט"
 ],
 [
  [
   "כיסא",
   "שמשייה"
  ],
  "כיסא נוח ושמשייה",
  "כיסא נוח בצל שמשייה",
  "הכיסא הנוח בצל השמשייה, והרגליים טובלות בחול החם לידו"
 ],
 [
  [
   "מושב"
  ],
  "כיסא נוח ושמשייה",
  "כיסא נוח הוא מושב לחופשה",
  "המושב הנוח הזה הוא חופשה שלמה, והגב שוקע בו בלי שעון"
 ],
 [
  [
   "חוף"
  ],
  "כיסא נוח ושמשייה",
  "כיסא נוח על חוף הים",
  "על החוף הכיסא הנוח שוקע בחול, והגלים מוחקים את עקבותיו"
 ],
 [
  [
   "כובע שמש"
  ],
  "כיסא נוח ושמשייה",
  "שמשייה היא כובע שמש ענק",
  "השמשייה היא כובע שמש ענק, והצל שלה מכסה את כל המגבת"
 ],
 [
  [
   "משענת"
  ],
  "כיסא נוח ושמשייה",
  "כיסא נוח עם משענת לרגליים",
  "המשענת מתרוממת לרגליים העייפות, והכיסא הנוח הופך למיטה קטנה"
 ],
 [
  [
   "צמח שולחן"
  ],
  "כיסא נוח ושמשייה",
  "כיסא נוח ושמשייה ליד צמח שולחן ירוק",
  "צמח השולחן הירוק ליד הכיסא הנוח, והשמשייה מצלה על שניהם"
 ],
 [
  [
   "קרם הגנה"
  ],
  "בקבוק קרם הגנה",
  "בקבוק קרם הגנה ליד המגבת",
  "בקבוק קרם ההגנה ליד המגבת, והחול נדבק לידיים המשוחות"
 ],
 [
  [
   "שרב"
  ],
  "בקבוק קרם הגנה",
  "קרם הגנה ביום שרב",
  "ביום שרב קרם ההגנה נמס על העור, והשמש צורבת מעל הראש"
 ],
 [
  [
   "כובע שמש"
  ],
  "משקפי שמש",
  "משקפי שמש וכובע רחב",
  "משקפי השמש וכובע השמש הרחב, והפנים מוסתרות כמו של כוכב קולנוע"
 ],
 [
  [
   "שמש"
  ],
  "משקפי שמש",
  "משקפי שמש מול שמש מסנוורת",
  "השמש מסנוורת מעל הים, ומשקפי השמש הופכים אותה לכתם זהוב"
 ],
 [
  [
   "חופשה"
  ],
  "מזוודת טרולי על גלגלים",
  "המזוודה על גלגלים יוצאת לחופשה",
  "המזוודה על גלגלים יוצאת לחופשה, והידית נמשכת מאחורי הילדה"
 ],
 [
  [
   "רכבת"
  ],
  "מזוודת טרולי על גלגלים",
  "מזוודת טרולי מחליפה רכבת",
  "מזוודת הטרולי מתגלגלת לרציף הרכבת, והגלגלים מקישים על האריחים"
 ],
 [
  [
   "יומן"
  ],
  "שעון קיר עגול",
  "שעון הקיר מסדר את שעות היומן",
  "שעון הקיר מסדר את שעות היומן, והמחוגים רודפים אחרי הפגישות"
 ],
 [
  [
   "לוח זמנים"
  ],
  "שעון קיר עגול",
  "שעון קיר מראה את הזמנים",
  "לוח הזמנים תלוי מתחת לשעון הקיר, וכל שעה צבועה בצבע אחר"
 ],
 [
  [
   "מפגש"
  ],
  "שעון קיר עגול",
  "שעון קיר לזמן המפגש",
  "שעון הקיר סופר דקות למפגש, והמאחרים תמיד מאשימים אותו"
 ],
 [
  [
   "טורניר שחמט"
  ],
  "טיימר מטבח",
  "טיימר מטבח מודד טורניר שחמט",
  "טיימר המטבח מודד את טורניר השחמט, והשחקנים לוחצים עליו בכל מהלך"
 ],
 [
  [
   "גיוס תרומות"
  ],
  "מגפון כריזה",
  "מגפון קורא לגיוס תרומות",
  "המגפון קורא לגיוס תרומות בכיכר, והעוברים ושבים פותחים ארנקים"
 ],
 [
  [
   "מילון"
  ],
  "עיתון יומי מקופל",
  "מילון ליד עיתון בוקר",
  "המילון העבה ליד עיתון הבוקר, ומילה אחת קשה עוצרת את הקריאה"
 ],
 [
  [
   "סידורים"
  ],
  "עיתון יומי מקופל",
  "סידור ליד עיתון בוקר",
  "רשימת הסידורים על עיתון הבוקר, והקפה מתקרר בזמן התכנון"
 ],
 [
  [
   "ספרדית"
  ],
  "עיתון יומי מקופל",
  "עיתון יומי מקופל בספרדית לבוקר",
  "העיתון בספרדית על שולחן הבוקר, והמילים הזרות מתרגלות עם הקפה"
 ],
 [
  [
   "פרידה"
  ],
  "מעטפה חתומה",
  "מכתב פרידה במעטפה חתומה",
  "מכתב הפרידה במעטפה החתומה, והדמעות ייבשו את הדיו בקצוות"
 ],
 [
  [
   "הזמנה"
  ],
  "מעטפה חתומה",
  "בתוך המעטפה החתומה מסתתרת הזמנה",
  "בתוך המעטפה החתומה מסתתרת הזמנה, והשעווה האדומה נשברת בפתיחה"
 ],
 [
  [
   "תביעת ביטוח"
  ],
  "מעטפה חתומה",
  "מעטפה חתומה נשלחת עם תביעת הביטוח",
  "תביעת הביטוח במעטפה החתומה, והטפסים בפנים ארוכים מהתאונה עצמה"
 ],
 [
  [
   "מכתבים ישנים"
  ],
  "מעטפה חתומה",
  "מעטפה חתומה בין מכתבים ישנים בקלסר",
  "בין המכתבים הישנים בקלסר מעטפה חתומה, והכתב עליה של סבא"
 ],
 [
  [
   "חוזה"
  ],
  "תיקיית מסמכים",
  "החוזה שמור בתיקיית המסמכים",
  "החוזה שמור בתיקיית המסמכים, והחתימות בתחתיתו כבר דהו מעט"
 ],
 [
  [
   "רישיון רכב"
  ],
  "תיקיית מסמכים",
  "תיקיית מסמכים שומרת את רישיון הרכב",
  "רישיון הרכב בתיקיית המסמכים, והשוטר מחכה ליד החלון הפתוח"
 ],
 [
  [
   "מסמכי לידה"
  ],
  "תיקיית מסמכים",
  "תיקיית מסמכים עם מסמכי לידה בארכיון",
  "מסמכי הלידה בארכיון התיקייה, והתינוק בתמונה כבר אבא בעצמו"
 ],
 [
  [
   "תיק עבודות"
  ],
  "תיק מנהלים",
  "תיק עבודות מסודר כמו תיק מנהלים",
  "תיק העבודות מסודר כמו תיק מנהלים, וכל ציור בפנים ממוסגר בניילון"
 ],
 [
  [
   "חליפה"
  ],
  "תיק מנהלים",
  "חליפה ותיק מנהלים לעבודה",
  "החליפה והתיק יוצאים לעבודה, והעניבה מתנדנדת מעל הנעליים המבריקות"
 ],
 [
  [
   "כיסא"
  ],
  "ספה בסלון",
  "ספה היא כיסא לשלושה",
  "הספה היא כיסא לשלושה, והאמצעי תמיד נופל בין הכריות"
 ],
 [
  [
   "ארון"
  ],
  "ספה בסלון",
  "ארון גדול ליד הספה",
  "הארון הגדול ליד הספה, והדלתות שלו מסתירות את כל הבלגן"
 ],
 [
  [
   "טלוויזיה"
  ],
  "ספה בסלון",
  "הספה פונה אל הטלוויזיה בסלון",
  "הספה פונה אל הטלוויזיה, והשלט נעלם בין הכריות בכל ערב"
 ],
 [
  [
   "כרית"
  ],
  "ספה בסלון",
  "כרית לגב על הספה",
  "הכרית תומכת בגב על הספה, והסרט נמשך בלי כאבים"
 ],
 [
  [
   "כרית חימום"
  ],
  "ספה בסלון",
  "כרית חימום על הספה לכתף",
  "כרית החימום על הכתף בספה, והחום מפשיר את השריר התפוס"
 ]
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
console.log(`stored weak explanations round 12: ${REWRITES.length} rewrites, ${replaced} stored entries replaced, ${alreadyNew} already new`);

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

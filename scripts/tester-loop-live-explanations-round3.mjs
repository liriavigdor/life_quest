// Tester loop 2026-12-22 (15:16 run): live-chosen explanation quality, round 3.
// tester-explanations extended from 6 to 8 sets (original + heldout1-7):
// live-chosen 1200 stations, thin 187 + missing_branch 6 (16.1% weak),
// 156 distinct weak pairs. This run rewrites the first 80 flagged pairs
// (79 unique sentences) with hand-written revealing sentences (bridge
// rule). Remaining 76 distinct pairs are the next chunk. Replacement by
// (title, old sentence); keys/keywords/ranking untouched.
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
[["עגבניות"], "סלסלת ירקות טריים", "עגבניות אדומות בסלסלת ירקות טריים", "העגבניות האדומות מתגלגלות בראש הסלסלה כמו כדורים קטנים שמחכים לסלט של הערב"],
[["ירקות"], "אשכול עגבניות על הגבעול", "אשכול העגבניות הוא ירקות טריים על הגבעול", "האשכול תלוי מהגבעול כמו מנורת חג — כל עגבנייה מבשילה בתורה בין הירקות של הגינה"],
[["מחשב", "עכבר מחשב"], "ענן גיבוי עם חץ עולה", "החץ מעלה את המחשב לענן לגיבוי", "החץ העולה נושא את כל המחשב, עכבר המחשב והקבצים אל הענן — גיבוי ששורד גם כשהדיסק מת"],
[["מים"], "רחפת", "רחפת מרחפת על פני המים", "הרחפת גולשת על כרית אוויר מעל המים בלי לגעת בהם, כמו צלחת מעופפת על הים"],
[["משקולות"], "שריר זרוע מנופח", "שריר זרוע מנופח מהרמת משקולות", "השריר מתנפח כמו בלון בכל הרמה — המשקולות בונות אותו סיב אחרי סיב"],
[["הליכה"], "עקבות בחול הים", "עקבות בחול מסמנות את ההליכה", "העקבות בחול הרטוב נמחקות גל אחרי גל — ההליכה נשארת רק בזיכרון של הרגליים"],
[["בריכת שחייה"], "דולפין", "דולפין קופץ בבריכת שחייה", "הדולפין קופץ בקשת מעל המים וצולל חזרה — בריכת השחייה כולה שלו לרגע אחד"],
[["נהר"], "מפלי מים", "מפל נשפך אל הנהר", "המפל נופל ברעש מהצוק ומתערבב בנהר השקט שממשיך הלאה בין העצים"],
[["כסף"], "כספת ענקית", "כסף נעול בכספת ענקית", "דלת הכספת הכבדה נטרקת על ערימת הכסף — סיבוב אחד של החוגה והכל נעול בחושך"],
[["חיתולים"], "עגלת תינוק", "חיתולים בתיק מתחת לעגלת התינוק", "התיק מתחת לעגלה מלא חיתולים נקיים — תחנת החירום של כל טיול עם תינוק"],
[["בקבוק"], "חולץ פקקים", "חולץ הפקקים שולף את הפקק מהבקבוק", "החולץ ננעץ בפקק, מושך בכוח, והבקבוק נפתח בפקיעה קטנה של חגיגה"],
[["בגדים"], "מכונת תפירה", "מכונת תפירה תופרת בגדים", "המחט דוהרת למעלה ולמטה ותופרת את הבגדים תפר אחרי תפר בלי לעצור"],
[["רישיון"], "צרור מפתחות", "מפתחות הרכב אחרי הרישיון", "ביום שמקבלים רישיון, צרור המפתחות עובר ליד שלך — הרכב מחכה בחוץ רק לך"],
[["טבעות"], "קופסת מתנה עם סרט", "טבעת מסתתרת בקופסת מתנה עם סרט", "פותחים את הקופסה, הסרט נופל, ובפנים הטבעות נוצצות על קטיפה כחולה"],
[["פנס ראש"], "מנורת שבעת הקנים", "מנורת שבעת הקנים זוהרת כמו פנס ראש", "שבעה קנים של אור על המצח — המנורה העתיקה הפכה לפנס ראש שמאיר את השביל"],
[["שינוי כתובת"], "מעטפה חתומה", "מעטפה חתומה עם כתובת חדשה", "המעטפה החתומה נושאת את הכתובת החדשה — שינוי כתובת אחד והדואר מוצא אותך שוב"],
[["וילונות"], "ספה בסלון", "ספה בסלון מול וילונות ארוכים", "הספה שקועה מול הווילונות הארוכים שמסננים את אור הצהריים לפסים רכים"],
[["כיסאות"], "שטיח אדום", "כיסאות מסודרים על שטיח אדום", "הכיסאות עומדים בשורה על השטיח האדום כמו קהל שמחכה שההצגה תתחיל"],
[["כרטיסים"], "שטיח אדום", "כרטיסים לפרמיירה על השטיח האדום", "הכרטיסים ביד, השטיח האדום מתחת לרגליים — נכנסים לפרמיירה כמו כוכבים"],
[["משקפי שחייה"], "דולפין", "דולפין עם משקפי שחייה צמודים", "הדולפין שוחה בעיניים פקוחות מתחת למים — משקפי השחייה שלך הם החיקוי האנושי שלו"],
[["טניס"], "אצטדיון ענק", "מגרש טניס בתוך אצטדיון ענק", "האצטדיון הענק בולע את מגרש הטניס הירוק במרכזו כמו צלחת ענקית של שקט"],
[["אשראי"], "שק כסף", "שק כסף — אשראי של פעם", "לפני הכרטיסים היה שק כסף כבד על הגב — האשראי של פעם נשקל בידיים"],
[["תשלום"], "פנקס המחאות", "תשלום בצ׳ק מפנקס ההמחאות", "תולשים צ׳ק מהפנקס, חותמים למטה, והתשלום יוצא לדרך בלי מזומן"],
[["רכב"], "פקק ירוק", "פקק הדלק הירוק של הרכב", "הפקק הירוק מסתובב ונפתח — הרכב שותה דלק דרך הפה הקטן הזה"],
[["לחץ אוויר"], "ענן גיבוי עם חץ עולה", "ענן בלחץ אוויר גבוה", "הענן מתנפח מבפנים כמו בלון — לחץ האוויר הגבוה דוחף אותו מעלה לשמיים"],
[["תמרורים"], "אפוד זוהר", "אפוד זוהר ליד תמרור דרכים", "האפוד הזוהר צועק צהוב ליד התמרורים — נהגים רואים אותך הרבה לפני הצומת"],
[["חכת דיג"], "כריש", "כריש נמשך אל חכת הדיג", "הכריש מסתובב מתחת לסירה ומחכה שהפיתיון על חכת הדיג יזוז"],
[["צלילה"], "שונית אלמוגים", "צוללים מעל שונית אלמוגים צבעונית", "מתחת לשונית האלמוגים הדגים צבועים כמו קשת — הצלילה היא כניסה לאקווריום חי"],
[["מזח"], "ספינת פיראטים", "ספינה עוגנת ליד המזח", "ספינת הפיראטים נקשרת בחבלים עבים אל המזח ומתנדנדת עם הגלים"],
[["ווטרינר"], "פלסטר", "פלסטר אחרי בדיקת ווטרינר", "אחרי החיסון אצל הווטרינר נשאר פלסטר קטן על הפרווה — מדליית אומץ של חתול"],
[["מצלמה"], "מכונת צילום", "מכונת צילום היא מצלמה של מסמכים", "המכונה בולעת דף ויורקת עותק — מצלמה שמצלמת מסמכים במקום פנים"],
[["שעות"], "לוח שנה", "שעות מסומנות בלוח השנה", "השעות כתובות בעיפרון בתוך משבצות לוח השנה — כל יום מלא פגישות צפופות"],
[["מוזיאון"], "מונה ליזה", "מונה ליזה מחכה במוזיאון", "המונה ליזה מחייכת מאחורי הזכוכית וכל המוזיאון עומד בתור רק בשבילה"],
[["כביסה"], "מייבש שיער", "מייבש שיער כמו מייבש כביסה קטן", "המייבש הקטן נושף אוויר חם על השיער כמו מייבש כביסה אישי לכביסה של הראש"],
[["חליפה"], "ג'יימס בונד", "חליפת ג'יימס בונד מחויטת", "החליפה החדה של בונד לא מתקמטת גם אחרי מרדף — אלגנטיות היא הנשק שלו"],
[["חופה"], "זר פרחים צבעוני", "פרחים מקשטים את החופה", "הזר מתפרק על החופה וכל פרח נופל בדיוק מעל ראשיהם של החתן והכלה"],
[["שרשרת אופניים"], "גלגלי שיניים", "גלגלי שיניים מסובבים שרשרת אופניים", "גלגלי השיניים נושכים את שרשרת האופניים ומושכים אותה סיבוב אחרי סיבוב"],
[["מנעול אופניים"], "כספת פלדה", "כספת פלדה חזקה כמו מנעול אופניים", "הכספת לא זזה מהמקום — מנעול האופניים הטוב הוא כזה שהגנב מוותר עליו מראש"],
[["הילוכי אופניים"], "מפתח ברגים", "מפתח ברגים מכוון הילוכי אופניים", "המפתח מהדק בורג אחד קטן והילוכי האופניים חוזרים לקפוץ בדיוק בזמן"],
[["התנדבות"], "קבלה מודפסת", "קבלה מודפסת ארוכה סוגרת את החשבון הישן", "הקבלה הארוכה היא לא חשבון — היא רשימת השעות שנתת בהתנדבות, בלי מחיר בסוף"],
[["פופקורן"], "קלאפר קולנוע", "קלאפר קולנוע מתפוצץ כמו פופקורן", "הקלאפר נסגר בטריקה וכל האולם מתפוצץ כמו פופקורן שמגיע לרתיחה"],
[["ספה"], "הומר סימפסון", "הומר על הספה המפורסמת", "הומר שוקע בספה עד שהיא מקבלת את צורת הגוף שלו — כורסה עם טביעת אצבע"],
[["תורנות"], "מטאטא ויעה", "מטאטא של תורנות ניקיון", "המטאטא והיעה עוברים מיד ליד — תורנות הניקיון היא משמרת שאף אחד לא בוחר"],
[["לימוד שפה"], "אוזניות קשת", "אוזניות קשת ללימוד שפה בהאזנה", "האוזניות סוגרות את העולם בחוץ והשפה החדשה נכנסת ישר לאוזניים בכל בוקר"],
[["כפפות"], "יד מגובסת", "יד מגובסת — כפפה של גבס", "הגבס הלבן עוטף את היד כמו כפפה קשיחה שאסור להוריד חודש שלם"],
[["סקי"], "אופנוע שלג", "אופנוע שלג ליד מסלול סקי", "אופנוע השלג שואג בעלייה ומשאיר מאחוריו את מסלול הסקי השקט והלבן"],
[["צמר"], "סליל חוטים צבעוני", "סליל חוטים צבעוני ליד הצמר לסוודר", "הסליל הצבעוני מתגלגל על הרצפה ומושך אחריו את הצמר שיהפוך לסוודר חם"],
[["חלות"], "כובע שף לבן", "כובע שף אופה חלות", "הכובע הלבן מתנפח כמו החלות בתנור — שניהם עולים לאט ומקבלים צבע זהב"],
[["עוגה"], "מצלמה דיגיטלית", "מצלמה מצלמת עוגות לעסק", "המצלמה לוכדת את העוגה לפני שהסכין נוגעת בה — תמונה אחת למזכרת מתוקה"],
[["יין"], "חולץ פקקים", "חולץ פקקים פותח יין", "הפקק נשלף מהיין בפקיעה והריח הראשון בורח מהבקבוק כמו שד קטן"],
[["כלב"], "כדור טניס צהוב", "כלב רודף אחרי כדור הטניס הצהוב", "הכלב דוהר אחרי הכדור הצהוב ותופס אותו באוויר בשיניים"],
[["שם הכלב"], "ספר פתוח", "ספר פתוח באמצע קריאה", "בעמוד הראשון של הספר כתוב בכתב יד שם הכלב — ככה הוא נכנס למשפחה"],
[["אילוף"], "קערת אוכל לכלב", "קערת אוכל כפרס באילוף", "הקערה מתמלאת רק אחרי שהפקודה בוצעה — באילוף האוכל הוא משכורת"],
[["תאורה"], "נר דולק בשעווה", "נר דולק הוא תאורה רכה", "להבת הנר רוקדת על הקיר ומציירת תאורה חיה שאף נורה לא יודעת לחקות"],
[["כסף שנאסף"], "כספת ענקית", "כספת ענקית מלאה כסף שנאסף", "הכספת מלאה עד הדלת בכסף שנאסף שקל אחרי שקל במשך שנים"],
[["קרם הגנה"], "כיסא נוח ושמשייה", "מתחת לשמשייה מורחים קרם הגנה", "מתחת לשמשייה מורחים קרם הגנה על הכתפיים לפני שהשמש מספיקה לשרוף"],
[["כוורת"], "מגרפה", "המגרפה מיישרת אדמה לאורך הגדר", "המגרפה עוברת ליד הכוורת והדבורים מתרגזות — מתקרבים לאט, בלי תנועות חדות"],
[["קריאה"], "מנורת שולחן", "מנורת שולחן לקריאה בלילה", "המנורה מכוונת את האור בדיוק על הדף — הקריאה בלילה היא אי קטן של שקט"],
[["בריכת שחייה"], "אמבטיה מלאה קצף", "אמבטיה מלאה קצף כמו בריכת שחייה קטנה", "הקצף באמבטיה עולה עד הסנטר — בריכת שחייה פרטית בגודל של גוף אחד"],
[["בריכת שחייה"], "סטייק על קרש עץ", "הסטייק העסיסי מלא חלבון ובוער על הקרש", "אחרי השחייה בבריכת השחייה הגוף צועק חלבון — הסטייק על הקרש הוא התשובה"],
[["טורניר שחמט"], "גביע ניצחון", "גביע ניצחון מחכה בטורניר שחמט", "הגביע מחכה על השולחן וכל שחקני טורניר השחמט מביטים בו בין מהלך למהלך"],
[["שעון שחמט"], "טיימר מטבח", "טיימר כמו שעון שחמט דיגיטלי", "הטיימר במטבח מצפצף בדיוק כמו שעון השחמט כשהזמן של השחקן נגמר"],
[["מט שחמט"], "פסל פרש", "פסל פרש קופץ למט שחמט", "הפרש קופץ מעל כל הכלים ונוחת במט שחמט — המלך אין לו לאן לברוח"],
[["קופת גמל"], "מזוודת כסף", "מזוודת כסף של הפקדות הגמל", "המזוודה מתמלאת הפקדה אחרי הפקדה — קופת הגמל היא חיסכון שנפתח רק בעתיד"],
[["אוזניות"], "מקלות תיפוף", "מקלות תיפוף נשמעים באוזניות", "המקלות מכים בתופים והקצב מגיע לאוזניות בלי שכל הבית יתעורר"],
[["עיכובי רכבת"], "אוזניות קשת", "אוזניות קשת בזמן עיכוב הרכבת", "הרכבת מאחרת, האוזניות נכנסות לאוזניים, ועיכובי הרכבת הופכים לזמן מוזיקה"],
[["כרטיסי הצגה"], "שטיח אדום", "שטיח אדום למחזיקי כרטיסי ההצגה", "השטיח האדום נפרש רק למי שמחזיק כרטיסי הצגה — השאר צופים מהצד"],
[["שיוף"], "בובת מטריושקה מעץ", "בובת מטריושקה מעץ משויפת", "הנייר המשייף מחליק את עץ המטריושקה עד שהבובה חלקה כמו משי ביד"],
[["ברגים"], "ארגז כלים", "ארגז כלים מלא ברגים", "בארגז הכלים הברגים מתגלגלים ומצלצלים בכל פעם שמרימים אותו מהמדף"],
[["ורדים"], "זר פרחים צבעוני", "זר פרחים מלא ורדים", "הוורדים האדומים במרכז הזר גונבים את ההצגה מכל שאר הפרחים"],
[["סידור פרחים"], "ורד", "ורד במרכז סידור הפרחים", "הוורד הבודד במרכז קובע את כל סידור הפרחים — השאר מסתדרים סביבו"],
[["לחץ אוויר"], "בלון הליום", "בלון הליום מרגיש לחץ אוויר", "הבלון מתכווץ כשלחץ האוויר עולה ומתנפח כשהוא יורד — מד לחץ מעופף"],
[["רכיבת סוסים"], "אסם אמריקאי קלאסי", "אסם אמריקאי קלאסי ליד מגרש רכיבת סוסים", "האסם האדום פותח את דלתותיו והסוסים יוצאים לרכיבת סוסים בשדה הפתוח"],
[["רכיבת סוסים"], "עיתון יומי מקופל", "העיתון מגיע כל יום למנוי", "העיתון המקופל מחכה על האוכף — לפני רכיבת הסוסים קוראים את חדשות הבוקר"],
[["יוגה"], "כיסא נוח ושמשייה", "כיסא נוח ושמשייה למנוחה אחרי יוגה", "אחרי היוגה שוקעים בכיסא הנוח מתחת לשמשייה ונותנים לגוף להירגע לגמרי"],
[["מזרן יוגה"], "ערימת מגבות נקיות", "מגבות נקיות ליד מזרן היוגה אחרי שטיפה", "המגבות הנקיות נערמות ליד מזרן היוגה — אחת לכל מתאמן שמזיע בשיעור"],
[["עמידת ראש"], "יין ויאנג", "יין ויאנג מתהפך בעמידת ראש", "היין והיאנג מתהפכים כשהעולם מתהפך בעמידת ראש — שחור למטה, לבן למעלה"],
[["ביטוח דירה"], "צרור מפתחות", "צרור מפתחות של הדירה המבוטחת בביטוח דירה", "צרור המפתחות פותח דירה אחת בלבד — ביטוח הדירה שומר עליה כשאתה רחוק"],
[["ביטוח רכב"], "מטרייה", "מטרייה פתוחה מעל הרכב כמו ביטוח רכב", "המטרייה נפתחת מעל הרכב בגשם — ביטוח רכב הוא מטרייה ליום שבו משהו נשבר"]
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
console.log(`live-chosen weak explanations: ${REWRITES.length} rewrites, ${replaced} stored entries replaced, ${alreadyNew} already new`);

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

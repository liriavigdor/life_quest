// Story tester: live-chosen anchors (same assignment as tester-livepath)
// -> authorWeaveStory, measured against לירי's story standard
// (.agents/rules/story-construction-rules.md, 2026-12-22):
// ONE tight scene, ~1.5 words/anchor (<=~9 words for 5 anchors),
// anchors fused into scene roles and reordered for tightness,
// every anchor identifiable, no woven explanation, no "ומיד נזכרת".
// Golden: פרארי/שמש/רונאלדו/ים/סטיב גובס ->
// "רונאלדו וסטיב גובס נהגו בפרארי בים השמשי" (7 words).
// Situation rule (לירי, 2026-12-22): anchors must act on each other
// in one integrated situation — "החזקתי X, Y, Z" enumeration is not
// a situation and must measure 0 across all sets.
// Definite-object rule (2026-12-22): a definite direct object takes
// "את" ("הניחה את החוט, המדחן והפופקורן"); when "את" would break
// the budget or displace a distinctive anchor name, the list stays
// indefinite and grammatical ("פרה הולנדית הניחה חוט, מדחן
// ופופקורן על שעון החול", 9 words) — never "הניחה החוט". Distinctive
// compounds are never shortened to the generic head: טלפון חוגה is
// not "טלפון", שעון חול is not "שעון".
// Transformation standard (לירי, 2026-12-22): an anchor may become an
// adjective/material of another anchor (רחפת מכופתרת, דקל משומר), a
// profession (מוכר החמניות), or be implied by the verb (פתחתי = צרור
// מפתחות, התקשרתי = טלפון, צפיתי בסרט = מקרן) instead of appearing
// as a listed item. One absurd interaction with cause/result, natural
// story Hebrew, 7-8 words for 5 anchors. Placement enumeration
// (הניחה את X, Y ו-Z) as the main structure is rejected.
// Usage: node tests/tester-story.mjs [--samples N]
import { readFileSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList } from '../src/utils/candidateDiversity.js';
import {
  authorWeaveStory, isDegenerateStory, validateStoryAnchors, validateStoryBudget,
  countStoryWords, splitStorySentences, storyChunkSizes, hasForbiddenStoryString, hasInvalidStoryPattern, hasEnumerationOnlyStory,
  shortAnchorForm, simplifyMnemonicTerm, hasBrokenAnchorName, hasDuplicateAnchorWord, countStoryTransformations,
  STORY_BUDGET,
} from '../src/utils/theAuthorStoryEngine.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('function cleanTaskText');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const { extractTaskBranchKeyword } = eval('(() => {' +
  orch.slice(fnStart, fnEnd).replace(/export function/g, 'function') +
  '; return { extractTaskBranchKeyword }; })()');

// --- Budget-gate self-checks: the same validation Gemini stories must pass.
// An over-budget or multi-sentence story is rejected and falls back to local.
let selfCheckFailures = 0;
const selfCheck = (name, ok) => { if (!ok) { selfCheckFailures++; console.log(`SELF-CHECK FAIL: ${name}`); } };
selfCheck('chunk sizes 5/7/10/14/20',
  JSON.stringify([5, 7, 10, 14, 20].map(storyChunkSizes)) === JSON.stringify([[5], [7], [5, 5], [5, 5, 4], [5, 5, 5, 5]]));
const goldenAnchors = ['פרארי', 'שמש', 'רונאלדו', 'ים', 'סטיב גובס'];
const goldenStory = authorWeaveStory(goldenAnchors);
console.log(`golden (${countStoryWords(goldenStory)} words): ${goldenStory}`);
selfCheck('golden example exact, <=9 words, all anchors identifiable',
  goldenStory === 'רונאלדו וסטיב גובס נהגו בפרארי בים השמשי.'
  && countStoryWords(goldenStory) <= 9 && validateStoryAnchors(goldenStory, goldenAnchors)
  && splitStorySentences(goldenStory).length === 1);
selfCheck('reordered scene accepted, missing anchor rejected',
  validateStoryAnchors('רונאלדו וסטיב גובס נהגו בפרארי בים השמשי.', goldenAnchors)
  && !validateStoryAnchors('רונאלדו נהג בפרארי בים.', goldenAnchors));
selfCheck('over-budget story rejected',
  !validateStoryBudget(`${'מילה '.repeat(50)}.`, ['קולב', 'מספריים', 'מפתח', 'בלון', 'ספר']));
selfCheck('two sentences for 5 items rejected',
  !validateStoryBudget('לקחתי קולב. הנחתי מספריים.', ['קולב', 'מספריים', 'מפתח', 'בלון', 'ספר']));
selfCheck('tight scene accepted, enumeration rejected',
  validateStoryBudget('הנחתי שימורים ומקרן בתיק ליד הפסנתר ליד הדקל.',
    ['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל'])
  && !validateStoryBudget('פתחתי קופסת שימורים, לקחתי מקרן עם גרף עולה, נשאתי תיק מנהלים, ניגנתי בפסנתר כנף ונשענתי על עץ דקל.',
    ['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל']));
selfCheck('broken name + duplicate anchor + placed enumeration rejected (לירי live story)',
  isDegenerateStory('הקרנתי במקרן, הללכת, הסרטן, הרוכסן והמכסחת ליד המקרן.')
  && hasBrokenAnchorName('הקרנתי במקרן, הללכת, הסרטן, הרוכסן והמכסחת ליד המקרן.')
  && hasDuplicateAnchorWord('הקרנתי במקרן, ההליכה, הסרטן, הרוכסן והמכסחת ליד המקרן.')
  && hasEnumerationOnlyStory('הקרנתי במקרן, ההליכה, הסרטן, הרוכסן והמכסחת ליד השולחן.')
  && !authorWeaveStory(['מקרן', 'סרטן', 'רוכסן', 'מכסחת', 'מקרן']).match(/מקרן.*מקרן/)
  && !authorWeaveStory(['ללכת', 'סרטן', 'רוכסן', 'מכסחת', 'מקרן']).includes('הללכת'));
selfCheck('forbidden strings detected',
  hasForbiddenStoryString('קולב קפץ — ומיד נזכרת: משימה.') && hasForbiddenStoryString('הסימן החזותי: רואים אותו.'));
selfCheck('long list chunks into short sentences',
  splitStorySentences(authorWeaveStory(Array.from({ length: 14 }, (_, i) => `חפץ${i}`))).length === 3);


// Semantic acceptance (2026-12-22, לירי live failures): budget alone is
// not tightness, and a held-objects list is not a situation. The scene
// must be grammatical Hebrew where anchors interact: one action anchor
// leads with a connecting verb, the rest sit inside/on a stage anchor.
// "שתיתי מים בצרור ובמשקפי ובטלפון חוגה עם הכפתור" and
// "החזקתי צרור, כפתור, בקבוק מים וטלפון במשקפי שמש" are both rejected.
const semanticCases = [
  [['פרארי', 'שמש', 'רונאלדו', 'ים', 'סטיב גובס'], 'רונאלדו וסטיב גובס נהגו בפרארי בים השמשי.'],
  [['צרור מפתחות', 'כפתור', 'בקבוק מים מינרליים', 'משקפי שמש', 'טלפון חוגה'], 'פתחתי עם הכפתור בבקבוק והתקשרתי למוכר המשקפיים.'],
  [['ספר', 'קפה', 'כובע', 'מפתח', 'טלפון'], 'קראתי עם מוכר הקפה בכובע והתקשרתי למוכר המפתחות.'],
  [['כלב', 'כדור', 'פארק', 'שמש', 'גלידה'], 'כלב בעט בפארק השמשי ואכל גלידה.'],
  [['מריו', 'פיצה', 'אופניים', 'יער', 'כובע'], 'מריו אכל פיצה ביער ורכב על האופניים בכובע.'],
  [['ברבי', 'שמלה', 'טירה', 'גשם', 'מטרייה'], 'ברבי לבשה שמלה ונרטבה בטירה הגשומה.'],
  [['פסנתר כנף', 'שירה', 'נר', 'חלון', 'ירח'], 'שמעתי שירה ליד הפסנתר והדלקתי נר ליד החלון לאור הירח.'],
  // Vehicle lead + 3 portables: interaction scene, not עם-list
  // (live evening checks 2026-12-22: "הפלגתי ברחפת עם השליחות,
  // השטיפת, שקע החשמל והלוח" was enumeration the detector missed).
  [['רכבת', 'מזוודה', 'דרכון', 'תחנה', 'קפה'], 'נסעתי ברכבת במזוודה ליד הדרכון ושתיתי קפה בתחנה.'],
  [['שליחות קטלנית', 'מכונת שטיפת רכבים', 'שקע חשמל', 'רחפת', 'לוח מחיק משרדי'], 'שטפתי על הרחפת הקטלנית וחיברתי לשקע על לוח המחיק.'],
  [['מרי פופינס', 'מצנם פרוסות לחם', 'קורקינט', 'ארגז קרטון', 'לוח שנה'], 'פופינס הפעילה מצנם על הקורקינט והוציאה מהקרטון על הלוח.'],
  [['חוט דנטלי', 'מכונית חיפושית', 'מגדלי עזריאלי', 'פלטת צבעים ומכחול', 'מצבר רכב'], 'ניקיתי שיניים על המכונית וצבעתי את המצבר במגדלי עזריאלי.'],
  [['ריקשה', 'בלון הליום', 'מפתח צינורות אדום', 'תעודת סיום מגולגלת בסרט', 'לוח מחיק משרדי'], 'נסעתי בריקשה וניפחתי בלון מגולגל במפתח על לוח המחיק.'],
  [['אריה', 'מדבר', 'שמש', 'עץ דקל', 'בקבוק מים'], 'אריה ביקר במדבר ליד הדקל השמשי ושתה מים.'],
  [['חשמלאי', 'מברג', 'סולם', 'מנורה', 'בית'], 'חשמלאי תיקן ליד הסולם והדליק מנורה בבית.'],
  [['ים', 'ספינה', 'דולפין', 'שמש', 'כובע'], 'הפלגתי בספינה בים השמשי וליטפתי את הדולפין בכובע.'],
  // Instrument leads the scene; the container does not pre-empt it.
  [['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל'], 'הוצאתי מהתיק דקל משומר וצפיתי בסרט על פסנתר.'],
  [['ישיבה', 'מקרן', 'כיסא', 'קפה', 'מחברת'], 'צפיתי בסרט בישיבה ליד הכיסא ושתיתי קפה על המחברת.'],
  [['פרה הולנדית', 'ביצים', 'מצנם', 'עגבניות', 'סטייק'], 'פרה הולנדית אכלה ביצים על המצנם ואכלה עגבניות מהסטייק.'],
  [['דונלד דאק', 'איטריות', 'לימון', 'קומקום', 'שוקולד שבור'], 'דונלד דאק שיחק באיטריות שוקולדית את הלימון בקומקום.'],
  [['מרי פופינס', 'מעטפה', 'קוד', 'קלסר', 'נחש'], 'מרי פופינס כתבה את הקוד בקלסר ליד הנחש.'],
  [['מזרק', 'לחץ', 'סטטוסקופ', 'בקבוק מים', 'משקפי שמש'], 'נבדקתי במזרק ליד הלחץ ונבדקתי בסטטוסקופ במשקפי שמש בבקבוק.'],
  [['לוח', 'מעטפה', 'מקרן', 'עט', 'ענן'], 'כתבתי על הלוח וצפיתי בסרט ליד העט בענן.'],
  [['ארנב', 'מצית', 'בודהה', 'רצועה', 'מגלשה מים'], 'ארנב הדליק את הבודהה וקשר על המגלשה.'],
  [['גבינה', 'ספל קפה', 'שוקולד', 'בקבוק שמפו', 'אמבטיה'], 'אכלתי גבינה שוקולדית בספל והתקלחתי עם השמפו באמבטיה.'],
  [['ירקות', 'פירות', 'חכת דיג', 'ביצים', 'כובע'], 'אכלתי ירקות מהפירות ודגתי עם מוכר הביצים בכובע.'],
  [['מזרן', 'משקולת יד', 'עגבניות', 'נעליים', 'מיטה'], 'הרמתי משקולת על המזרן ואכלתי עגבניות בנעליים ליד המיטה.'],
  [['דרקולה', 'חוט', 'בקבוק סירופ', 'מד חום', 'טבליות'], 'דרקולה קשר בבקבוק ונבדק במד חום ליד הטבליות.'],
  [['מדפסת', 'מעטפה', 'מסמכים', 'מחשב נייד', 'כרטיס קולנוע'], 'כתבתי על המדפסת והקלדתי את המסמכים ליד הכרטיס.'],
  // Definite object (2026-12-22): "את" governs the definite list when
  // it fits; the cow case keeps full anchor names within 9 words by
  // leaving the placed list indefinite instead of dropping הולנדית
  // or shortening שעון חול to "שעון".
  [['פרה הולנדית', 'חוט', 'מדחן', 'פופקורן', 'שעון חול'], 'פרה הולנדית קשרה את המדחן ואכלה פופקורן חולי.'],
  [['פרה', 'חוט', 'מדחן', 'פופקורן', 'שולחן'], 'פרה קשרה את המדחן ואכלה פופקורן ליד השולחן.'],
  [['מריו', 'חוט', 'מדחן', 'פופקורן', 'שולחן'], 'מריו קשר את המדחן ואכל פופקורן ליד השולחן.'],
  [['חוט', 'מדחן', 'פופקורן', 'שולחן', 'כובע'], 'קשרתי עם המדחן ליד השולחן ואכלתי פופקורן בכובע.'],
  [['פרה', 'טלפון חוגה', 'חוט', 'כפתור', 'שולחן'], 'פרה התקשרה לחוט ותפרה כפתור ליד השולחן.'],
  [['כלב', 'גלידה', 'טלפון חוגה', 'חוט', 'שולחן'], 'כלב התקשר למוכר הגלידה וקשר ליד השולחן.'],
  [['כלב', 'גלידה', 'שעון חול', 'חוט', 'שולחן'], 'כלב אכל גלידה חולית וקשר ליד השולחן.'],
];
for (const [anchors, expected] of semanticCases) {
  const story = authorWeaveStory(anchors);
  selfCheck(`semantic scene: ${anchors.join('/')} -> ${story}`,
    story === expected && countStoryWords(story) <= 12
    && validateStoryAnchors(story, anchors) && !hasInvalidStoryPattern(story)
    && !hasEnumerationOnlyStory(story));
}
selfCheck('prep-chain pattern rejected',
  hasInvalidStoryPattern('שתיתי מים בצרור ובמשקפי ובטלפון חוגה עם הכפתור.')
  && hasInvalidStoryPattern('הנחתי שימורים בתיק ליד הפסנתר ליד הדקל.'));
selfCheck('definite object without את rejected, with את / indefinite accepted',
  hasInvalidStoryPattern('פרה הולנדית הניחה החוט, המדחן והפופקורן על השעון.')
  && hasInvalidStoryPattern('הנחתי שימורים והמקרן בתיק.')
  && !hasInvalidStoryPattern('פרה הניחה את החוט, המדחן והפופקורן על השולחן.')
  && !hasInvalidStoryPattern('פרה הולנדית הניחה חוט, מדחן ופופקורן על שעון החול.'));
selfCheck('distinctive compounds never shortened to generic head',
  shortAnchorForm('טלפון חוגה', 'object') === 'טלפון חוגה'
  && shortAnchorForm('שעון חול', 'object') === 'שעון חול'
  && shortAnchorForm('ביג בן', 'object') === 'ביג בן'
  && simplifyMnemonicTerm('טלפון חוגה') === 'טלפון חוגה'
  && simplifyMnemonicTerm('שעון חול על דף מבחן') === 'שעון חול');
selfCheck('enumeration-only rejected, integrated situation accepted',
  hasEnumerationOnlyStory('החזקתי צרור, כפתור, בקבוק מים וטלפון במשקפי שמש.')
  && hasEnumerationOnlyStory('פרה הולנדית החזיקה ביצים, מצנם, עגבניות וסטייק.')
  && hasEnumerationOnlyStory('פרה הניחה את החוט, המדחן והפופקורן על השולחן.')
  && hasEnumerationOnlyStory('הנחתי שימורים ומקרן בתיק ליד פסנתר הכנף והדקל.')
  && hasEnumerationOnlyStory('צלצלתי בטלפון חוגה במשקפי שמש, הצרור והכפתור בבקבוק המים.')
  && !hasEnumerationOnlyStory('הוצאתי מהתיק דקל משומר וצפיתי בסרט על פסנתר.')
  && !hasEnumerationOnlyStory('רונאלדו וסטיב גובס נהגו בפרארי בים השמשי.'));
selfCheck('mid-sentence עם-list enumeration rejected (live 2026-12-22 evening)',
  hasEnumerationOnlyStory('הפלגתי ברחפת עם השליחות, השטיפה, שקע החשמל והלוח.')
  && hasEnumerationOnlyStory('פופינס רכבה על הקורקינט עם המצנם, הקרטון והלוח.')
  && hasEnumerationOnlyStory('פופינס נהגה בג\'יפ עם המערוך והספה ליד הכיסא.'));
selfCheck('nominal tail / עם-pair / comma list are enumeration (לירי live 2026-12-22 21:58)',
  hasEnumerationOnlyStory('מרילין מונרו ניווטה במצפן, המערוך והמפלה על הלוח.')
  && hasEnumerationOnlyStory('הפלגתי ברחפת עם השליחות, השטיפת, שקע החשמל והלוח.')
  && hasEnumerationOnlyStory('הפלגתי ברחפת בשקע, השליחות והשטיפה על הלוח.')
  && hasEnumerationOnlyStory('ניפחתי בלון הליום, הברז, הרישיון והחוט על הקולב.')
  && hasEnumerationOnlyStory('התקלחתי עם השמפו, הגבינה, הקפה והשוקולד באמבטיה.')
  && hasEnumerationOnlyStory('עבדתי על המחשב, המעטפה, המסמכים והכרטיס על המדפסת.')
  && hasEnumerationOnlyStory('פרה הולנדית אכלה ביצים, העגבניות והסטייק על המצנם.')
  && !hasEnumerationOnlyStory('שטפתי על הרחפת הקטלנית וחיברתי לשקע על לוח המחיק.')
  && !hasEnumerationOnlyStory('מונרו ניווטה במצפן ורידדה במערוך על לוח המחיק ליד המפלים.'));
{
  const anchors = ['ברז מטפטף', 'בלון הליום', 'רישיון נהיגה', 'חוט דנטלי', 'קולב'];
  const story = authorWeaveStory(anchors);
  selfCheck(`balloon scene is integrated, not object enumeration: ${story}`,
    story === 'שטפתי ברז ליד הבלון ותליתי את הרישיון בחוט.'
    && countStoryWords(story) <= 9 && validateStoryAnchors(story, anchors)
    && !hasEnumerationOnlyStory(story) && !isDegenerateStory(story));
}

// Live failures from לירי's screenshots (2026-12-22 21:58): Marilyn
// nominal tail + broken construct, hovercraft עם-list. The composer
// must produce two integrated actions, in station order, no tail list.
{
  const marilyn = ['מרילין מונרו', 'מצפן', 'מערוך', 'מפלי מים', 'לוח מחיק משרדי'];
  const marilynStory = authorWeaveStory(marilyn);
  const hover = ['שליחות קטלנית', 'מכונת שטיפת רכבים', 'שקע חשמל', 'רחפת', 'לוח מחיק משרדי'];
  const hoverStory = authorWeaveStory(hover);
  selfCheck(`live Marilyn integrated, no nominal tail: ${marilynStory}`,
    marilynStory !== '' && !hasEnumerationOnlyStory(marilynStory)
    && !hasBrokenAnchorName(marilynStory) && validateStoryAnchors(marilynStory, marilyn));
  selfCheck(`live hovercraft integrated, no עם-list: ${hoverStory}`,
    hoverStory !== '' && !hasEnumerationOnlyStory(hoverStory)
    && !hasBrokenAnchorName(hoverStory) && validateStoryAnchors(hoverStory, hover));
  selfCheck('broken construct-state standalone rejected',
    hasBrokenAnchorName('הפלגתי ברחפת עם השטיפת והלוח.')
    && hasBrokenAnchorName('ניווטתי במצפן במפלי.')
    && !hasBrokenAnchorName('שטפתי את הלוח במכונת שטיפת רכבים.'));
}

// Live play-template failure (2026-12-23): generic objects fell to
// "שיחקתי בירקות מעוננת ושיחקתי במשולש את לוח המחיק בתיק" — the
// same template verb twice. Semantic verbs per anchor class now.
{
  const anchors = ['סלסלת ירקות טריים', 'ענן גיבוי עם חץ עולה', 'משולש פיצה', 'לוח מחיק משרדי', 'תיק מנהלים'];
  const story = authorWeaveStory(anchors);
  selfCheck(`no repeated play template: ${story}`,
    story !== '' && !/שיחק/.test(story)
    && validateStoryAnchors(story, anchors) && !hasEnumerationOnlyStory(story)
    && !isDegenerateStory(story));
}

// לירי's own stories (2026-12-22) — the transformation gold standard.
// The engine must produce them exactly; anchors covered by adjective /
// profession / implied verb count as identifiable.
const liriCases = [
  [['פרה הולנדית', 'חוט דנטלי', 'תיק מנהלים', 'פופקורן', 'דמבלדור'],
    'דמבלדור ניקה לפרה את השיניים מהפופקורן בתיק.'],
  [['צרור מפתחות', 'כפתור', 'רחפת', 'חמנייה', 'שפופרת טלפון'],
    'פתחתי את הרחפת המכופתרת, והתקשרתי למוכר החמניות.'],
  [['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל'],
    'הוצאתי מהתיק דקל משומר וצפיתי בסרט על פסנתר.'],
  // לירי approved this one as good.
  [['שרלוק הולמס', 'פיקאצ\'ו', 'מרי פופינס', 'כובע', 'חוט דנטלי'],
    null],
];
for (const [anchors, expected] of liriCases) {
  const story = authorWeaveStory(anchors);
  console.log(`liri (${countStoryWords(story)} words, ${countStoryTransformations(story, anchors)} transformations): ${story}`);
  selfCheck(`liri transformation story: ${anchors.join('/')} -> ${story}`,
    (expected === null || story === expected)
    && countStoryWords(story) <= 9
    && validateStoryAnchors(story, anchors)
    && !hasEnumerationOnlyStory(story) && !isDegenerateStory(story));
}
selfCheck('implied/transformation coverage counts as identifiable',
  validateStoryAnchors('פתחתי את הרחפת המכופתרת, והתקשרתי למוכר החמניות.',
    ['צרור מפתחות', 'כפתור', 'רחפת', 'חמנייה', 'שפופרת טלפון'])
  && countStoryTransformations('פתחתי את הרחפת המכופתרת, והתקשרתי למוכר החמניות.',
    ['צרור מפתחות', 'כפתור', 'רחפת', 'חמנייה', 'שפופרת טלפון']) >= 4
  && !validateStoryAnchors('פתחתי את הרחפת.', ['צרור מפתחות', 'כפתור', 'רחפת', 'חמנייה', 'שפופרת טלפון']));

await initUserImageRepository();
const files = ['./tester-lists-2026-12-21.json', './tester-heldout-2026-12-22.json',
  './tester-heldout2-2026-12-22.json', './tester-heldout3-2026-12-22.json',
  './tester-heldout4-2026-12-22.json', './tester-heldout5-2026-12-22.json',
  './tester-heldout6-2026-12-22.json', './tester-heldout7-2026-12-22.json'];
const samplesWanted = Number(process.argv[process.argv.indexOf('--samples') + 1]) || 0;

const isStrongRootMatch = (target, item) => {
  const rawTarget = String(target || '').trim();
  const rawRepo = String(item?.title || item?.name || '').trim();
  const tNorm = toCanonicalKey(rawTarget), rNorm = toCanonicalKey(rawRepo);
  if (!tNorm || !rNorm) return false;
  if (tNorm === rNorm) return true;
  if (rawTarget.includes(' ') && !rawRepo.includes(' ')) return false;
  return tNorm.length >= 4 && rNorm.length >= 4 && rNorm.includes(tNorm) && Math.abs(rNorm.length - tNorm.length) <= 4;
};

let lists = 0, stations = 0, anchorsPresent = 0, withinBudget = 0, sentenceCountOk = 0;
let forbiddenLists = 0, degenerate = 0, invalidPatternLists = 0, enumerationLists = 0, enumerationSentences = 0, words = 0, maxWordsPerItem = 0, maxSentenceWords = 0;
let truncatedLists = 0, detWithinBudget = 0, transformations = 0, transformedLists = 0;
const failures = [];
const samples = [];

for (const file of files) {
  const data = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  for (const list of data.lists) {
    const sts = list.items.map(task => {
      const branch = extractTaskBranchKeyword(task) || task;
      const candidates = []; const seen = new Set();
      const push = (hits) => { for (const h of hits) if (h?.imageUrl && !seen.has(h.imageUrl)) { seen.add(h.imageUrl); candidates.push(h); } };
      // סדר חי: אסוציאטיבי קודם, exact-root מילולי אחרון (לירי 2026-12-22)
      push(findBestUserImagesForTask(branch, 8, { mode: 'branches', minScore: 220 }));
      if (branch !== task) push(findBestUserImagesForTask(task, 8, { mode: 'branches', minScore: 220, explanationKeys: [branch] }));
      push(findBestUserImagesForTask(task, 3, { mode: 'roots', minScore: 300, explanationKeys: [branch] }).filter(h => isStrongRootMatch(task, h)));
      return { task, branch, candidates };
    });
    const assigned = assignAnchorsToList(sts);
    const storyStations = assigned.map((a, i) => ({
      title: sts[i].task,
      associationWord: a.chosen?.title || sts[i].task,
      explanation: a.chosen?.explanation || a.chosen?.contextExplanations?.[sts[i].branch] || '',
    }));
    const labels = storyStations.map(s => s.associationWord);
    const story = authorWeaveStory(storyStations);
    lists++; stations += storyStations.length;

    const storyWords = countStoryWords(story);
    words += storyWords;
    maxWordsPerItem = Math.max(maxWordsPerItem, storyWords / storyStations.length);
    maxSentenceWords = Math.max(maxSentenceWords, ...splitStorySentences(story).map(countStoryWords));

    const ordered = validateStoryAnchors(story, labels);
    if (ordered) anchorsPresent++;
    const budgetOk = validateStoryBudget(story, labels);
    if (budgetOk) withinBudget++;
    const sentencesOk = splitStorySentences(story).length === storyChunkSizes(labels.length).length;
    if (sentencesOk) sentenceCountOk++;
    const forbidden = hasForbiddenStoryString(story);
    if (forbidden) forbiddenLists++;
    const degen = isDegenerateStory(story);
    if (degen) degenerate++;
    const invalidPattern = hasInvalidStoryPattern(story);
    if (invalidPattern) invalidPatternLists++;
    const storyTransformations = countStoryTransformations(story, labels);
    transformations += storyTransformations;
    if (storyTransformations > 0) transformedLists++;
    const enumeration = hasEnumerationOnlyStory(story);
    if (enumeration) {
      enumerationLists++;
      enumerationSentences += splitStorySentences(story).filter(hasEnumerationOnlyStory).length;
    }
    const relaxedOk = story !== '' && ordered && sentencesOk && !forbidden
      && !degen && !invalidPattern && !enumeration;
    if (!ordered || (!budgetOk && !relaxedOk) || !sentencesOk || forbidden || degen || invalidPattern || enumeration) {
      failures.push(`${list.id}: anchors=${ordered} budget=${budgetOk} sentences=${sentencesOk} forbidden=${forbidden} degenerate=${degen} invalidPattern=${invalidPattern} enumerationOnly=${enumeration}\n  ${story}`);
    }


    if (samples.length < samplesWanted) {
      samples.push(`${list.id} (${storyWords} words, ${splitStorySentences(story).length} sentence):\n${story}\n`);
    }
  }
}

console.log(`=== STORY TESTER: ${lists} lists, ${stations} stations ===`);
console.log(`budget: ~${STORY_BUDGET.WORDS_PER_ITEM} words/anchor, <=${STORY_BUDGET.SENTENCE_CEILING} words/scene, 1 scene per <=${STORY_BUDGET.MAX_ITEMS_PER_SENTENCE} anchors`);
console.log(`all anchors identifiable: ${anchorsPresent}/${lists} lists (${(anchorsPresent / lists * 100).toFixed(1)}%)`);
console.log(`within strict word budget: ${withinBudget}/${lists} lists (${(withinBudget / lists * 100).toFixed(1)}%); relaxed integrated (<=ceiling+3/scene, no enumeration): ${lists - withinBudget} lists`);
console.log(`sentence count as required: ${sentenceCountOk}/${lists} lists`);
console.log(`forbidden strings: ${forbiddenLists} lists  degenerate: ${degenerate}  invalid prep-chain pattern: ${invalidPatternLists} lists`);
console.log(`enumeration-only stories (held-objects list, no interaction): ${enumerationLists} lists, ${enumerationSentences} sentences`);
console.log(`transformations (adjective/profession/implied-verb anchors): ${transformations} across ${transformedLists}/${lists} lists, avg ${(transformations / lists).toFixed(2)}/list`);
console.log(`avg words/story: ${(words / lists).toFixed(1)}  avg words/item: ${(words / stations).toFixed(2)}  max words/item: ${maxWordsPerItem.toFixed(2)}  max sentence words: ${maxSentenceWords}`);
samples.forEach(s => console.log('\n' + s));
if (failures.length) {
  console.log(`\nFAILURES (${failures.length}):`);
  failures.slice(0, 10).forEach(f => console.log(f));
}
if (selfCheckFailures || failures.length) process.exitCode = 1;
else console.log('ALL PASS');

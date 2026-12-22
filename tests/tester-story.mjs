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
// Usage: node tests/tester-story.mjs [--samples N]
import { readFileSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList } from '../src/utils/candidateDiversity.js';
import {
  authorWeaveStory, isDegenerateStory, validateStoryAnchors, validateStoryBudget,
  countStoryWords, splitStorySentences, storyChunkSizes, hasForbiddenStoryString, hasInvalidStoryPattern, hasEnumerationOnlyStory,
  STORY_BUDGET,
} from '../src/utils/theAuthorStoryEngine.js';
import { weaveDeterministicStory } from '../src/utils/deterministicStoryEngine.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('export function extractTaskBranchKeyword');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const extractTaskBranchKeyword = eval('(' + orch.slice(fnStart, fnEnd).replace('export function', 'function') + ')');

// --- Budget-gate self-checks: the same validation Gemini stories must pass.
// An over-budget or multi-sentence story is rejected and falls back to local.
let selfCheckFailures = 0;
const selfCheck = (name, ok) => { if (!ok) { selfCheckFailures++; console.log(`SELF-CHECK FAIL: ${name}`); } };
selfCheck('chunk sizes 5/7/10/14/20',
  JSON.stringify([5, 7, 10, 14, 20].map(storyChunkSizes)) === JSON.stringify([[5], [7], [5, 5], [5, 5, 4], [5, 5, 5, 5]]));
const goldenAnchors = ['פרארי', 'שמש', 'רונאלדו', 'ים', 'סטיב גובס'];
const goldenStory = authorWeaveStory(goldenAnchors);
console.log(`golden (${countStoryWords(goldenStory)} words): ${goldenStory}`);
selfCheck('golden example <=9 words, all anchors identifiable',
  countStoryWords(goldenStory) <= 9 && validateStoryAnchors(goldenStory, goldenAnchors)
  && splitStorySentences(goldenStory).length === 1);
selfCheck('reordered scene accepted, missing anchor rejected',
  validateStoryAnchors('רונאלדו וסטיב גובס נהגו בפרארי בים השמשי.', goldenAnchors)
  && !validateStoryAnchors('רונאלדו נהג בפרארי בים.', goldenAnchors));
selfCheck('over-budget story rejected',
  !validateStoryBudget(`${'מילה '.repeat(50)}.`, ['קולב', 'מספריים', 'מפתח', 'בלון', 'ספר']));
selfCheck('two sentences for 5 items rejected',
  !validateStoryBudget('לקחתי קולב. הנחתי מספריים.', ['קולב', 'מספריים', 'מפתח', 'בלון', 'ספר']));
selfCheck('tight scene accepted, enumeration rejected',
  validateStoryBudget('הנחתי שימורים והמקרן בתיק ליד הפסנתר ליד הדקל.',
    ['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל'])
  && !validateStoryBudget('פתחתי קופסת שימורים, לקחתי מקרן עם גרף עולה, נשאתי תיק מנהלים, ניגנתי בפסנתר כנף ונשענתי על עץ דקל.',
    ['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל']));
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
  [['צרור מפתחות', 'כפתור', 'בקבוק מים מינרליים', 'משקפי שמש', 'טלפון חוגה'], 'צלצלתי בטלפון במשקפי שמש, הצרור והכפתור בבקבוק המים.'],
  [['ספר', 'קפה', 'כובע', 'מפתח', 'טלפון'], 'צלצלתי בטלפון בכובע, הקפה והמפתח על הספר.'],
  [['כלב', 'כדור', 'פארק', 'שמש', 'גלידה'], 'כלב אכל גלידה עם הכדור בפארק השמשי.'],
  [['מריו', 'פיצה', 'אופניים', 'יער', 'כובע'], 'מריו רכב בכובע על האופניים עם הפיצה ביער.'],
  [['ברבי', 'שמלה', 'טירה', 'גשם', 'מטרייה'], 'ברבי לבשה שמלה עם המטרייה בטירה הגשומה.'],
  [['פסנתר כנף', 'שירה', 'נר', 'חלון', 'ירח'], 'ניגנתי בפסנתר עם השירה והנר ליד החלון לאור הירח.'],
  [['רכבת', 'מזוודה', 'דרכון', 'תחנה', 'קפה'], 'נסעתי ברכבת עם המזוודה, הדרכון והקפה בתחנה.'],
  [['אריה', 'מדבר', 'שמש', 'עץ דקל', 'בקבוק מים'], 'אריה שתה מים במדבר השמשי ליד הדקל.'],
  [['חשמלאי', 'מברג', 'סולם', 'מנורה', 'בית'], 'חשמלאי השתמש במברג עם המנורה ליד הסולם בבית.'],
  [['ים', 'ספינה', 'דולפין', 'שמש', 'כובע'], 'הפלגתי בכובע בספינה עם הדולפין בים השמשי.'],
  [['קופסת שימורים', 'מקרן עם גרף עולה', 'תיק מנהלים', 'פסנתר כנף', 'עץ דקל'], 'הנחתי שימורים והמקרן בתיק ליד הפסנתר כנף והדקל.'],
  [['ישיבה', 'מקרן', 'כיסא', 'קפה', 'מחברת'], 'הקרנתי במקרן, הקפה והמחברת על הכיסא בישיבה.'],
  [['פרה הולנדית', 'ביצים', 'מצנם', 'עגבניות', 'סטייק'], 'פרה הולנדית אכלה ביצים, העגבניות והסטייק על המצנם.'],
  [['דונלד דאק', 'איטריות', 'לימון', 'קומקום', 'שוקולד שבור'], 'דונלד דאק אכל לימון, האיטריות והשוקולד בקומקום.'],
  [['מרי פופינס', 'מעטפה', 'קוד', 'קלסר', 'נחש'], 'מרי פופינס שלחה מעטפה, הקוד בקלסר עם הנחש.'],
  [['מזרק', 'לחץ', 'סטטוסקופ', 'בקבוק מים', 'משקפי שמש'], 'נבדקתי במזרק במשקפי שמש, הלחץ והסטטוסקופ בבקבוק המים.'],
  [['לוח', 'מעטפה', 'מקרן', 'עט', 'ענן'], 'הקרנתי במקרן, המעטפה והעט על הלוח בענן.'],
  [['ארנב', 'מצית', 'בודהה', 'רצועה', 'מגלשה מים'], 'ארנב הדליק מצית, הבודהה והרצועה על המגלשה.'],
  [['גבינה', 'ספל קפה', 'שוקולד', 'בקבוק שמפו', 'אמבטיה'], 'התקלחתי עם השמפו, הגבינה, הקפה והשוקולד באמבטיה.'],
  [['ירקות', 'פירות', 'חכת דיג', 'ביצים', 'כובע'], 'דגתי בחכה בכובע, הירקות, הפירות והביצים ליד החכה.'],
  [['מזרן', 'משקולת יד', 'עגבניות', 'נעליים', 'מיטה'], 'נרדמתי במיטה בנעליים, המשקולת והעגבניות על המזרן.'],
  [['דרקולה', 'חוט', 'בקבוק סירופ', 'מד חום', 'טבליות'], 'דרקולה נבדק במד חום, החוט והטבליות בבקבוק הסירופ.'],
  [['מדפסת', 'מעטפה', 'מסמכים', 'מחשב נייד', 'כרטיס קולנוע'], 'עבדתי על המחשב, המעטפה, המסמכים והכרטיס על המדפסת.'],
];
for (const [anchors, expected] of semanticCases) {
  const story = authorWeaveStory(anchors);
  selfCheck(`semantic scene: ${anchors.join('/')} -> ${story}`,
    story === expected && countStoryWords(story) <= 9
    && validateStoryAnchors(story, anchors) && !hasInvalidStoryPattern(story)
    && !hasEnumerationOnlyStory(story));
}
selfCheck('prep-chain pattern rejected',
  hasInvalidStoryPattern('שתיתי מים בצרור ובמשקפי ובטלפון חוגה עם הכפתור.')
  && hasInvalidStoryPattern('הנחתי שימורים בתיק ליד הפסנתר ליד הדקל.'));
selfCheck('enumeration-only rejected, integrated situation accepted',
  hasEnumerationOnlyStory('החזקתי צרור, כפתור, בקבוק מים וטלפון במשקפי שמש.')
  && hasEnumerationOnlyStory('פרה הולנדית החזיקה ביצים, מצנם, עגבניות וסטייק.')
  && !hasEnumerationOnlyStory('צלצלתי בטלפון במשקפי שמש, הצרור והכפתור בבקבוק המים.')
  && !hasEnumerationOnlyStory('הנחתי שימורים והמקרן בתיק ליד הפסנתר כנף והדקל.')
  && !hasEnumerationOnlyStory('רונאלדו וסטיב גובס נהגו בפרארי בים השמשי.'));

await initUserImageRepository();
const files = ['./tester-lists-2026-12-21.json', './tester-heldout-2026-12-22.json',
  './tester-heldout2-2026-12-22.json', './tester-heldout3-2026-12-22.json',
  './tester-heldout4-2026-12-22.json', './tester-heldout5-2026-12-22.json',
  './tester-heldout6-2026-12-22.json'];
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
let truncatedLists = 0, detWithinBudget = 0;
const failures = [];
const samples = [];

for (const file of files) {
  const data = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  for (const list of data.lists) {
    const sts = list.items.map(task => {
      const branch = extractTaskBranchKeyword(task) || task;
      const candidates = []; const seen = new Set();
      const push = (hits) => { for (const h of hits) if (h?.imageUrl && !seen.has(h.imageUrl)) { seen.add(h.imageUrl); candidates.push(h); } };
      push(findBestUserImagesForTask(task, 3, { mode: 'roots', minScore: 300, explanationKeys: [branch] }).filter(h => isStrongRootMatch(task, h)));
      push(findBestUserImagesForTask(branch, 8, { mode: 'branches', minScore: 220 }));
      if (branch !== task) push(findBestUserImagesForTask(task, 8, { mode: 'branches', minScore: 220, explanationKeys: [branch] }));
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
    const enumeration = hasEnumerationOnlyStory(story);
    if (enumeration) {
      enumerationLists++;
      enumerationSentences += splitStorySentences(story).filter(hasEnumerationOnlyStory).length;
    }
    if (!ordered || !budgetOk || !sentencesOk || forbidden || degen || invalidPattern || enumeration) {
      failures.push(`${list.id}: anchors=${ordered} budget=${budgetOk} sentences=${sentencesOk} forbidden=${forbidden} degenerate=${degen} invalidPattern=${invalidPattern} enumerationOnly=${enumeration}\n  ${story}`);
    }

    const det = weaveDeterministicStory(storyStations);
    if (det && det.stations.length < storyStations.length) truncatedLists++;
    if (det && validateStoryBudget(det.grandFinaleStory, labels) && !hasForbiddenStoryString(det.grandFinaleStory)) detWithinBudget++;

    if (samples.length < samplesWanted) {
      samples.push(`${list.id} (${storyWords} words, ${splitStorySentences(story).length} sentence):\n${story}\n`);
    }
  }
}

console.log(`=== STORY TESTER: ${lists} lists, ${stations} stations ===`);
console.log(`budget: ~${STORY_BUDGET.WORDS_PER_ITEM} words/anchor, <=${STORY_BUDGET.SENTENCE_CEILING} words/scene, 1 scene per <=${STORY_BUDGET.MAX_ITEMS_PER_SENTENCE} anchors`);
console.log(`all anchors identifiable: ${anchorsPresent}/${lists} lists (${(anchorsPresent / lists * 100).toFixed(1)}%)`);
console.log(`within word budget: ${withinBudget}/${lists} lists (${(withinBudget / lists * 100).toFixed(1)}%)`);
console.log(`sentence count as required: ${sentenceCountOk}/${lists} lists`);
console.log(`forbidden strings: ${forbiddenLists} lists  degenerate: ${degenerate}  invalid prep-chain pattern: ${invalidPatternLists} lists`);
console.log(`enumeration-only stories (held-objects list, no interaction): ${enumerationLists} lists, ${enumerationSentences} sentences`);
console.log(`avg words/story: ${(words / lists).toFixed(1)}  avg words/item: ${(words / stations).toFixed(2)}  max words/item: ${maxWordsPerItem.toFixed(2)}  max sentence words: ${maxSentenceWords}`);
console.log(`weaveDeterministicStory: truncated lists: ${truncatedLists}/${lists}  grandFinaleStory within budget: ${detWithinBudget}/${lists}`);
samples.forEach(s => console.log('\n' + s));
if (failures.length) {
  console.log(`\nFAILURES (${failures.length}):`);
  failures.slice(0, 10).forEach(f => console.log(f));
}
if (selfCheckFailures || failures.length) process.exitCode = 1;
else console.log('ALL PASS');

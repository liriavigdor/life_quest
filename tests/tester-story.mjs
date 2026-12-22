// Story tester: live-chosen anchors (same assignment as tester-livepath)
// -> authorWeaveStory, measured against the story codex
// (.agents/rules/story-construction-rules.md):
// one concise sentence per list (<=10 items; longer lists chunked 5-7),
// hard word budget, anchors in station order, no woven explanation,
// no "ומיד נזכרת" / tautological fallback strings.
// Usage: node tests/tester-story.mjs [--samples N]
import { readFileSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList } from '../src/utils/candidateDiversity.js';
import {
  authorWeaveStory, isDegenerateStory, validateStoryOrder, validateStoryBudget,
  countStoryWords, splitStorySentences, storyChunkSizes, hasForbiddenStoryString,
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
selfCheck('chunk sizes 5/10/11/14/20',
  JSON.stringify([5, 10, 11, 14, 20].map(storyChunkSizes)) === JSON.stringify([[5], [10], [6, 5], [7, 7], [7, 7, 6]]));
selfCheck('over-budget story rejected',
  !validateStoryBudget(`${'מילה '.repeat(50)}.`, ['קולב', 'מספריים', 'מפתח', 'בלון', 'ספר']));
selfCheck('two sentences for 5 items rejected',
  !validateStoryBudget('לקחתי קולב. הנחתי מספריים.', ['קולב', 'מספריים', 'מפתח', 'בלון', 'ספר']));
selfCheck('one concise sentence accepted',
  validateStoryBudget('פתחתי קופסת שימורים, נכנסתי לישיבה, נשאתי תיק מנהלים, שמעתי שירה ונשענתי על עץ דקל.',
    ['קופסת שימורים', 'ישיבה', 'תיק מנהלים', 'שירה', 'עץ דקל']));
selfCheck('forbidden strings detected',
  hasForbiddenStoryString('קולב קפץ — ומיד נזכרת: משימה.') && hasForbiddenStoryString('הסימן החזותי: רואים אותו.'));
selfCheck('long list chunks into short sentences',
  splitStorySentences(authorWeaveStory(Array.from({ length: 14 }, (_, i) => `חפץ${i}`))).length === 2);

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

let lists = 0, stations = 0, anchorInOrder = 0, withinBudget = 0, sentenceCountOk = 0;
let forbiddenLists = 0, degenerate = 0, words = 0, maxWordsPerItem = 0, maxSentenceWords = 0;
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

    const ordered = validateStoryOrder(story, labels);
    if (ordered) anchorInOrder++;
    const budgetOk = validateStoryBudget(story, labels);
    if (budgetOk) withinBudget++;
    const sentencesOk = splitStorySentences(story).length === storyChunkSizes(labels.length).length;
    if (sentencesOk) sentenceCountOk++;
    const forbidden = hasForbiddenStoryString(story);
    if (forbidden) forbiddenLists++;
    const degen = isDegenerateStory(story);
    if (degen) degenerate++;
    if (!ordered || !budgetOk || !sentencesOk || forbidden || degen) {
      failures.push(`${list.id}: ordered=${ordered} budget=${budgetOk} sentences=${sentencesOk} forbidden=${forbidden} degenerate=${degen}\n  ${story}`);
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
console.log(`budget: <=${STORY_BUDGET.WORDS_PER_ITEM} words/item, <=${STORY_BUDGET.SENTENCE_CEILING} words/sentence, 1 sentence per <=${STORY_BUDGET.MAX_ITEMS_PER_SENTENCE} items`);
console.log(`anchors all in order: ${anchorInOrder}/${lists} lists`);
console.log(`within word budget: ${withinBudget}/${lists} lists`);
console.log(`sentence count as required: ${sentenceCountOk}/${lists} lists`);
console.log(`forbidden strings: ${forbiddenLists} lists  degenerate: ${degenerate}`);
console.log(`avg words/story: ${(words / lists).toFixed(1)}  avg words/item: ${(words / stations).toFixed(2)}  max words/item: ${maxWordsPerItem.toFixed(2)}  max sentence words: ${maxSentenceWords}`);
console.log(`weaveDeterministicStory: truncated lists: ${truncatedLists}/${lists}  grandFinaleStory within budget: ${detWithinBudget}/${lists}`);
samples.forEach(s => console.log('\n' + s));
if (failures.length) {
  console.log(`\nFAILURES (${failures.length}):`);
  failures.slice(0, 10).forEach(f => console.log(f));
}
if (selfCheckFailures || failures.length) process.exitCode = 1;
else console.log('ALL PASS');

// Story-quality tester: live-chosen anchors (same assignment as
// tester-livepath) -> authorWeaveStory, measured as a user reads it.
// Usage: node tests/tester-story.mjs [--samples N]
import { readFileSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList } from '../src/utils/candidateDiversity.js';
import { authorWeaveStory, isDegenerateStory } from '../src/utils/theAuthorStoryEngine.js';
import { weaveDeterministicStory } from '../src/utils/deterministicStoryEngine.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('export function extractTaskBranchKeyword');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const extractTaskBranchKeyword = eval('(' + orch.slice(fnStart, fnEnd).replace('export function', 'function') + ')');

await initUserImageRepository();
const files = ['./tester-lists-2026-12-21.json', './tester-heldout-2026-12-22.json',
  './tester-heldout2-2026-12-22.json', './tester-heldout3-2026-12-22.json',
  './tester-heldout4-2026-12-22.json', './tester-heldout5-2026-12-22.json'];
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

let lists = 0, stations = 0, anchorInOrder = 0, taskMentioned = 0, explUsed = 0, explAvail = 0;
let degenerate = 0, repeatedActionLists = 0, bInfinitive = 0, otoMismatch = 0, words = 0;
let truncatedLists = 0;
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
    const story = authorWeaveStory(storyStations);
    lists++; stations += storyStations.length;
    words += story.split(/\s+/).length;
    if (isDegenerateStory(story)) degenerate++;
    // anchor order: each anchor's first occurrence strictly increasing
    let pos = -1, ordered = true;
    for (const s of storyStations) {
      const idx = story.indexOf(s.associationWord, pos + 1);
      if (idx === -1) { ordered = false; break; }
      pos = idx;
    }
    if (ordered) anchorInOrder++;
    for (const s of storyStations) {
      if (story.includes(s.title)) taskMentioned++;
      if (s.explanation) { explAvail++; if (story.includes(s.explanation)) explUsed++; }
    }
    // repeated strange-action template within one list (same verb phrase twice)
    const actions = story.match(/קפצ[הו]? על השולחן|התנפח[הו]? לגודל|נפל[הו]? מהתקרה|התגלגל[הו]? בחדר|פתח[הו]? פה ענק|טיפס[הו]? על הקיר|הבהב[הו]? כמו שלט|התפוצצ[הו]? בקונפטי|התכווצ[הו]? לגודל|החליף[הו]? צבעים|צמח[הו]? לו כנפיים|הצמיח[הו]? כנפיים|עמד[הו]? על הראש/g) || [];
    const stems = actions.map(a => a.split(' ')[0].replace(/[הו]$/, ''));
    if (new Set(stems).size !== stems.length) repeatedActionLists++;
    bInfinitive += (story.match(/נזכרת ב?ל[א-ת]{3,}/g) || []).filter(m => !m.includes(':')).length;
    otoMismatch += (story.match(/ראית אותו/g) || []).length;
    const det = weaveDeterministicStory(storyStations);
    if (det && det.stations.length < storyStations.length) truncatedLists++;
    if (samples.length < samplesWanted) samples.push(`${list.id}:\n${story}\n`);
  }
}

console.log(`=== STORY TESTER: ${lists} lists, ${stations} stations ===`);
console.log(`anchors all in order: ${anchorInOrder}/${lists} lists`);
console.log(`task mentioned in story: ${taskMentioned}/${stations}`);
console.log(`revealing explanation woven in: ${explUsed}/${explAvail} available`);
console.log(`degenerate: ${degenerate}  lists w/ repeated action: ${repeatedActionLists}  ב+infinitive gluing: ${bInfinitive}  'ראית אותו': ${otoMismatch}`);
console.log(`avg words/story: ${(words / lists).toFixed(0)}  weaveDeterministicStory truncated lists: ${truncatedLists}/${lists}`);
samples.forEach(s => console.log('\n' + s));

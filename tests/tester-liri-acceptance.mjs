// Acceptance test: לירי's exact 5 tasks from his 2026-12-22 live screenshots.
// Every task must get an anchor, a relative image URL that resolves under
// the GitHub Pages base /life_quest/ (root-absolute = live 404), and the
// story must be ONE tight scene within budget (~1.5 words/anchor).
// Usage: node tests/tester-liri-acceptance.mjs [--live]  (--live: HEAD each
// image URL on the deployed site; run after publish)
import { readFileSync, existsSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList } from '../src/utils/candidateDiversity.js';
import { resolveImageUrl } from '../src/utils/imageUrl.js';
import {
  authorWeaveStory, validateStoryBudget, validateStoryAnchors,
  splitStorySentences, hasForbiddenStoryString, countStoryWords,
} from '../src/utils/theAuthorStoryEngine.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('function cleanTaskText');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const { extractTaskBranchKeyword } = eval('(() => {' +
  orch.slice(fnStart, fnEnd).replace(/export function/g, 'function') +
  '; return { extractTaskBranchKeyword }; })()');

const TASKS = [
  'לקחת קופסת אוכל',
  'לסיים עם ישיבת המפקדים',
  'ליצור חללי עבודה שונים',
  'להרים שירה לשני',
  'להעביר חופשות ואילוצים',
];

await initUserImageRepository();

const isStrongRootMatch = (target, item) => {
  const rawTarget = String(target || '').trim();
  const rawRepo = String(item?.title || item?.name || '').trim();
  const tNorm = toCanonicalKey(rawTarget), rNorm = toCanonicalKey(rawRepo);
  if (!tNorm || !rNorm) return false;
  if (tNorm === rNorm) return true;
  if (rawTarget.includes(' ') && !rawRepo.includes(' ')) return false;
  return tNorm.length >= 4 && rNorm.length >= 4 && rNorm.includes(tNorm) && Math.abs(rNorm.length - tNorm.length) <= 4;
};

const buildStations = (tasks) => tasks.map(task => {
  const branch = extractTaskBranchKeyword(task) || task;
  const candidates = [];
  const seen = new Set();
  const push = (hits) => {
    for (const h of hits) {
      if (h?.imageUrl && !seen.has(h.imageUrl)) { seen.add(h.imageUrl); candidates.push(h); }
    }
  };
  // Mirror the live path (tester-livepath): associative branches first,
  // exact-root LAST — anchor must not literally depict the item (לירי
  // 2026-12-22). Roots-first here chose literal משקפי שמש while live
  // chose חמנייה, so this test was not measuring the product.
  push(findBestUserImagesForTask(branch, 8, { mode: 'branches', minScore: 220 }));
  if (branch !== task) push(findBestUserImagesForTask(task, 8, { mode: 'branches', minScore: 220, explanationKeys: [branch] }));
  push(findBestUserImagesForTask(task, 3, { mode: 'roots', minScore: 300, explanationKeys: [branch] })
    .filter(h => isStrongRootMatch(task, h)));
  return { task, branch, candidates };
});
const stations = buildStations(TASKS);
const assigned = assignAnchorsToList(stations);

let failures = 0;
const fail = (msg) => { failures++; console.log('FAIL:', msg); };

const labels = [];
for (let i = 0; i < TASKS.length; i++) {
  const { task, branch } = stations[i];
  const chosen = assigned[i]?.chosen;
  if (!chosen) { fail(`"${task}" branch="${branch}" got NO anchor`); continue; }
  labels.push(chosen.title);
  const url = resolveImageUrl(chosen.imageUrl);
  if (url.startsWith('/')) fail(`"${task}" -> ${chosen.title}: root-absolute URL 404s under /life_quest/: ${url}`);
  const rel = url.replace(/^\.\//, '');
  if (!/^(https?:|data:|blob:)/.test(url) && !existsSync(new URL('../public/' + rel, import.meta.url))) {
    fail(`"${task}" -> ${chosen.title}: image file missing in public/: ${rel}`);
  }
  console.log(`${task}  [ענף: ${branch}]  ->  ${chosen.title}  ${url}`);
  if (process.argv.includes('--live') && !/^(https?:|data:|blob:)/.test(url)) {
    const liveUrl = 'https://liriavigdor.github.io/life_quest/' + rel;
    const res = await fetch(liveUrl, { method: 'HEAD' });
    console.log(`  live HEAD ${res.status} ${liveUrl}`);
    if (res.status !== 200) fail(`live image not 200: ${liveUrl} (${res.status})`);
  }
}

const story = authorWeaveStory(labels);
console.log(`\nסיפור (${countStoryWords(story)} מילים, ${splitStorySentences(story).length} משפט): ${story}`);
if (splitStorySentences(story).length !== 1) fail('story is not exactly one sentence');
if (!validateStoryBudget(story, labels)) fail('story over word budget');
if (!validateStoryAnchors(story, labels)) fail('not every anchor identifiable in story');
if (countStoryWords(story) > 10) fail(`story too long for 5 anchors: ${countStoryWords(story)} words (max ~10)`);
// לירי's golden example (2026-12-22): one tight scene, <=9 words.
const goldenAnchors = ['פרארי', 'שמש', 'רונאלדו', 'ים', 'סטיב גובס'];
const goldenStory = authorWeaveStory(goldenAnchors);
console.log(`golden (${countStoryWords(goldenStory)} מילים): ${goldenStory}`);
if (countStoryWords(goldenStory) > 9) fail(`golden story over 9 words: ${countStoryWords(goldenStory)}`);
if (!validateStoryAnchors(goldenStory, goldenAnchors)) fail('golden story missing an anchor');
if (hasForbiddenStoryString(story)) fail('story contains forbidden string');

// Second לירי list (live test 2026-12-22): every chosen anchor must carry a
// revealing explanation under the image — כפתור/חולצה and חמנייה/משקפי שמש
// shipped with "התמונה עדיין לא הוסברה" because their branch had no stored
// explanation. Explanation presence is part of the encoding, not optional.
const TASKS2 = ['מפתחות לאוטו', 'חולצה להחלפה', 'בקבוק מים', 'משקפי שמש', 'טלפון'];
const stations2 = buildStations(TASKS2);
const assigned2 = assignAnchorsToList(stations2);
for (let i = 0; i < TASKS2.length; i++) {
  const chosen = assigned2[i]?.chosen;
  if (!chosen) { fail(`list2 "${TASKS2[i]}" got NO anchor`); continue; }
  console.log(`list2 ${TASKS2[i]}  [ענף: ${stations2[i].branch}]  ->  ${chosen.title}  הסבר: ${chosen.explanation || '(חסר!)'}`);
  if (!chosen.explanation) fail(`list2 "${TASKS2[i]}" -> ${chosen.title}: no revealing explanation`);
}

console.log(failures ? `\nLIRI ACCEPTANCE: ${failures} FAILURES` : '\nLIRI ACCEPTANCE: ALL PASS (5/5 anchors, relative image URLs, one-sentence story)');
process.exit(failures ? 1 : 0);

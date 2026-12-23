// Life Quest live-path tester: same retrieval the app uses
// (findBestUserImagesForTask over the seed bank) + list assignment.
// Usage: node tests/tester-livepath.mjs [./tester-heldout-2026-12-22.json] [--verbose]
import { readFileSync, existsSync } from 'node:fs';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList, silhouetteFamilyOf } from '../src/utils/candidateDiversity.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('function cleanTaskText');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const { extractTaskBranchKeyword } = eval('(() => {' +
  orch.slice(fnStart, fnEnd).replace(/export function/g, 'function') +
  '; return { extractTaskBranchKeyword }; })()');

await initUserImageRepository();
const listFile = process.argv.find(a => a.endsWith('.json')) || './tester-lists-2026-12-21.json';
const verbose = process.argv.includes('--verbose');
const data = JSON.parse(readFileSync(new URL(listFile, import.meta.url), 'utf8'));

function imageExists(item) {
  if (!item?.imageUrl) return false;
  if (/^(https?:|data:|blob:)/.test(item.imageUrl)) return true;
  // imageUrl is stored relative to the app page (./staged_images/...) so it
  // resolves under the GitHub Pages base /life_quest/. A root-absolute URL
  // (/staged_images/...) 404s live even though the file exists in public/ —
  // that exact bug shipped. Fail it here.
  if (item.imageUrl.startsWith('/')) return false;
  const rel = item.imageUrl.replace(/^\.\//, '');
  return existsSync(new URL('../public/' + rel, import.meta.url));
}

let tot = 0, clean = 0, weak = 0, missing = 0, brokenImg = 0, collisions = 0, adjFam = 0, withExpl = 0, literalChosen = 0;
const failures = [];

for (const list of data.lists) {
  const stations = list.items.map(task => {
    const branch = extractTaskBranchKeyword(task) || task;
    // Mirror agent1ExtractBranchesAndSearch candidate generation (local pool
    // part only, no Gemini): branch branches-mode first, full-task
    // branches-mode, exact-root LAST as fallback (לירי 2026-12-22: anchor
    // must not literally represent the item; associative surprise wins).
    // Exact-root hits pass isStrongRootMatch in the app (title ~= whole
    // task); without that guard the tester overstated substring hijacks
    // (מזג אוויר->מזגן, תיק עבודות->תיק חובש) the live path never picks.
    const isStrongRootMatch = (target, item) => {
      const rawTarget = String(target || '').trim();
      const rawRepo = String(item?.title || item?.name || '').trim();
      const tNorm = toCanonicalKey(rawTarget), rNorm = toCanonicalKey(rawRepo);
      if (!tNorm || !rNorm) return false;
      if (tNorm === rNorm) return true;
      if (rawTarget.includes(' ') && !rawRepo.includes(' ')) return false;
      return tNorm.length >= 4 && rNorm.length >= 4 && rNorm.includes(tNorm) && Math.abs(rNorm.length - tNorm.length) <= 4;
    };
    const candidates = [];
    const seen = new Set();
    const push = (hits) => {
      for (const h of hits) {
        if (h?.imageUrl && !seen.has(h.imageUrl)) { seen.add(h.imageUrl); candidates.push(h); }
      }
    };
    push(findBestUserImagesForTask(branch, 8, { mode: 'branches', minScore: 220 }));
    if (branch !== task) push(findBestUserImagesForTask(task, 8, { mode: 'branches', minScore: 220, explanationKeys: [branch] }));
    push(findBestUserImagesForTask(task, 3, { mode: 'roots', minScore: 300, explanationKeys: [branch] })
      .filter(h => isStrongRootMatch(task, h)));
    return { task, branch, candidates };
  });
  const assigned = assignAnchorsToList(stations);
  const titles = assigned.map(a => a.chosen?.title).filter(Boolean);
  if (new Set(titles).size !== titles.length) collisions++;
  for (let i = 1; i < assigned.length; i++) {
    const f1 = silhouetteFamilyOf(assigned[i - 1].chosen), f2 = silhouetteFamilyOf(assigned[i].chosen);
    if (f1 && f1 === f2) adjFam++;
  }
  assigned.forEach((a, i) => {
    tot++;
    const n = stations[i].candidates.length;
    if (!a.chosen || n === 0) {
      missing++;
      failures.push(`${list.id} MISSING "${stations[i].task}" branch="${stations[i].branch}"`);
    } else if (n < 3 || a.weakAnchor) {
      weak++;
      failures.push(`${list.id} WEAK "${stations[i].task}" branch="${stations[i].branch}" n=${n} -> ${a.chosen.title}`);
    } else clean++;
    if (a.chosen && !imageExists(a.chosen)) { brokenImg++; failures.push(`${list.id} BROKEN-IMG "${stations[i].task}" -> ${a.chosen.title}`); }
    if (a.chosen?.explanation || a.chosen?.contextExplanations?.[stations[i].branch]) withExpl++;
    else if (a.chosen) failures.push(`${list.id} NO-EXPLANATION "${stations[i].task}" branch="${stations[i].branch}" -> ${a.chosen.title}`);
    // מדד מילולי־זהה (לירי 2026-12-22): כותרת העוגן הנבחר חולקת טוקן
    // תוכן עם הענף/המשימה — תמונת הפריט עצמו. המדד צריך לרדת, לא לעלות.
    if (a.chosen?.title) {
      const stop = new Set(['לקנות','לקחת','לשלוח','להכין','לעשות','ללכת','עם','של','את','על','מחר','היום']);
      const toks = (x) => String(x || '').split(/[\s,.\-–—!?()"']+/).filter(t => t.length >= 3 && !stop.has(t));
      const titleToks = toks(a.chosen.title);
      const taskToks = [...toks(stations[i].branch), ...toks(stations[i].task)];
      if (titleToks.some(t => taskToks.some(b => t === b || t.includes(b) || b.includes(t)))) literalChosen++;
    }
    if (process.argv.includes('--dump-chosen')) {
      console.log(JSON.stringify({ task: stations[i].task, branch: stations[i].branch, title: a.chosen?.title || null, hasExpl: Boolean(a.chosen?.explanation || a.chosen?.contextExplanations?.[stations[i].branch]) }));
    }
  });
  if (verbose) console.log(list.id, assigned.map((a, i) => `${stations[i].task}→${a.chosen?.title || '∅'}`).join(' | '));
}

console.log(`\n=== LIVE-PATH TESTER (${listFile}): ${data.lists.length} lists, ${tot} items ===`);
console.log(`clean(>=3 candidates): ${clean} (${(100 * clean / tot).toFixed(1)}%)  weak(1-2): ${weak}  missing: ${missing}  broken-img chosen: ${brokenImg}`);
console.log(`lists with root collision: ${collisions}  adjacent silhouette pairs: ${adjFam}  chosen with explanation: ${withExpl}/${tot}`);
console.log(`literal-identical chosen (anchor title shares task token; lower is better): ${literalChosen}/${tot} (${(100 * literalChosen / tot).toFixed(1)}%)`);
console.log('\nFailures:');
failures.forEach(f => console.log(' ', f));
if (failures.length) process.exitCode = 1;

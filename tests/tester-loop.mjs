// Life Quest tester loop: run diverse lists through extraction+retrieval+assignment.
// Usage: node tests/tester-loop.mjs [--verbose]
import { readFileSync, existsSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';
import { diversifyCandidates, assignAnchorsToList, silhouetteFamilyOf } from '../src/utils/candidateDiversity.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('function cleanTaskText');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const { extractTaskBranchKeyword } = eval('(() => {' +
  orch.slice(fnStart, fnEnd).replace(/export function/g, 'function') +
  '; return { extractTaskBranchKeyword }; })()');

const discarded = new Set(DISCARDED_STAGED_IDS || []);
const bank = CURATED_USER_REPOSITORY_SEED.filter(i => !discarded.has(i.id));
const verbose = process.argv.includes('--verbose');

function retrieve(branch, limit = 12) {
  const scored = bank.filter(i => (i.keywords || []).includes(branch));
  return diversifyCandidates(scored, limit);
}
function imageExists(item) {
  if (!item?.imageUrl) return false;
  const p = new URL('../public' + item.imageUrl, import.meta.url);
  return existsSync(p);
}

const listFile = process.argv.find(a => a.endsWith('.json')) || './tester-lists-2026-12-21.json';
const data = JSON.parse(readFileSync(new URL(listFile, import.meta.url), 'utf8'));
let tot = 0, clean = 0, weak = 0, missing = 0, brokenImg = 0, collisions = 0, adjFam = 0, withExpl = 0, withBranchExpl = 0;
const failures = [];
const branchMissing = new Map();

for (const list of data.lists) {
  const stations = list.items.map(task => {
    const branch = extractTaskBranchKeyword(task) || task;
    return { task, branch, candidates: retrieve(branch, 8) };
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
      branchMissing.set(stations[i].branch, (branchMissing.get(stations[i].branch) || 0) + 1);
      failures.push(`${list.id} MISSING "${stations[i].task}" branch="${stations[i].branch}"`);
    } else if (n < 3 || a.weakAnchor) {
      weak++;
      failures.push(`${list.id} WEAK "${stations[i].task}" branch="${stations[i].branch}" n=${n} -> ${a.chosen.title}`);
    } else clean++;
    if (a.chosen && !imageExists(a.chosen)) { brokenImg++; failures.push(`${list.id} BROKEN-IMG "${stations[i].task}" -> ${a.chosen.title} ${a.chosen.imageUrl}`); }
    if (a.chosen?.contextExplanations && Object.keys(a.chosen.contextExplanations).length) withExpl++;
    if (a.chosen?.contextExplanations?.[stations[i].branch]) withBranchExpl++;
  });
  if (verbose) console.log(list.id, assigned.map((a, i) => `${stations[i].branch}→${a.chosen?.title || '∅'}`).join(' | '));
}

console.log(`\n=== TESTER LOOP: ${data.lists.length} lists, ${tot} items ===`);
console.log(`clean(>=3 distinct): ${clean} (${(100 * clean / tot).toFixed(1)}%)  weak(1-2): ${weak}  missing: ${missing}  broken-img chosen: ${brokenImg}`);
console.log(`lists with root collision: ${collisions}  adjacent silhouette pairs: ${adjFam}  chosen with any stored explanation: ${withExpl}/${tot}  with explanation for its branch: ${withBranchExpl}/${tot}`);
console.log('\nMissing branches:', [...branchMissing].sort((a, b) => b[1] - a[1]).map(([b, c]) => `${b}×${c}`).join(', ') || '(none)');
console.log('\nFailures:');
failures.forEach(f => console.log(' ', f));

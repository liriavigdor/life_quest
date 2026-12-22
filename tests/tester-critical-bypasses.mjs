// Regression gate (ניקוי אורוות חלק ב, 2026-12-22): critical bypasses
// closed at the root must not reopen — Pass1 broad-fallback crash,
// literal-anchor replacement, list generation, version whitening,
// unvalidated local story, hard-coded finale, enumeration fallback,
// thin/tautological explanations, seed-vs-localEdits, silent healing.
// Usage: node tests/tester-critical-bypasses.mjs
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import {
  agent2SearchRootAndCompleteFromWeb, broadFallbackCandidates,
  revealingExplanation, weavePalaceStory, processTaskListChronologically
} from '../src/utils/mnemonicPipelineOrchestrator.js';
import {
  authorWeaveStory, isValidLocalStory, hasEnumerationOnlyStory,
  countStoryWords, storyWordBudget
} from '../src/utils/theAuthorStoryEngine.js';
import {
  ENGINE_VERSION, STATIONS_KEY, STATIONS_VERSION_KEY,
  loadPracticeStations, savePracticeStations
} from '../src/utils/engineVersion.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); console.log('OK', msg); };

// 1+8. agent2 skipWeb broad-fallback: no ReferenceError (taskText was
// undefined), diversified candidates, literal penalty, contextual
// explanation.
const agent2 = await agent2SearchRootAndCompleteFromWeb(
  { branchCandidates: [], reserveAssociations: [], branchKeyword: 'חלב' },
  'לקנות חלב', 3, { skipWeb: true });
ok(agent2.length >= 2, `agent2 broad-fallback returns candidates (${agent2.map(c => c.anchorName)})`);
ok(agent2[0].anchorName !== 'חלב', 'literal anchor is not first in broad-fallback');
ok(agent2[0].explanation.includes('חלב'), 'broad-fallback explanation is from the task context');
const broad = broadFallbackCandidates('לקנות חלב', 'חלב', 3);
ok(broad.length >= 2 && broad[0].anchorName !== 'חלב', 'broadFallbackCandidates diversifies with literal penalty');

// 9. Thin/tautological stored explanations are rejected; a revealing
// one survives; no "X מופיע בגדול" is ever generated.
ok(revealingExplanation('חלב', 'לקנות חלב', '') === '', 'literal anchor gets no tautology');
ok(revealingExplanation('ספל קפה', 'קפה', 'ספל קפה על השולחן') === '', 'thin stored explanation rejected');
ok(revealingExplanation('חלב', 'לקנות חלב', 'חלב מופיע בגדול בתחנה — אי אפשר לפספס אותו.') === '',
  'stored tautology rejected');
ok(revealingExplanation('מגהץ', 'לגהץ חולצה', 'המגהץ מחליק כל קמט בחולצה').includes('מחליק'),
  'revealing stored explanation kept');

// 5+7. Local story passes validation; compound anchors stay in
// budget; weavePalaceStory never falls back to enumeration.
const compounds = ['שעון חול', 'טלפון חוגה', 'משקפי שמש', 'בית חולים', 'כרטיס אשראי', 'מכונת כביסה', 'מברשת שיניים'];
const compoundStory = authorWeaveStory(compounds);
ok(isValidLocalStory(compoundStory, compounds), `compound story valid: ${compoundStory}`);
ok(countStoryWords(compoundStory) <= Math.max(storyWordBudget(compounds), 12),
  'compound story within budget');
const gold = ['פרה הולנדית', 'חוט דנטלי', 'תיק מנהלים', 'פופקורן', 'דמבלדור'];
ok(authorWeaveStory(gold) === 'דמבלדור ניקה לפרה את השיניים מהפופקורן בתיק.', 'gold story intact');
const woven = weavePalaceStory(gold.map(associationWord => ({ associationWord })));
ok(woven && !woven.includes('עברת דרך') && !hasEnumerationOnlyStory(woven), `weavePalaceStory is a scene: ${woven}`);
ok(weavePalaceStory([]) === '', 'weavePalaceStory empty list is empty, not a canned finale');

// 4+12. Partial stations are never whitened as the current version;
// a loaded isLoading station is stale; ENGINE_VERSION moved past .7
// (part C took .7, so part B is .8+).
const versionSuffix = Number(ENGINE_VERSION.split('.').pop());
ok(versionSuffix >= 8, `ENGINE_VERSION is .8+ (${ENGINE_VERSION})`);
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    _map: map
  };
}
const partialStorage = fakeStorage();
savePracticeStations([
  { title: 'לקנות חלב', associationWord: 'פרה הולנדית', imageUrl: './x.jpg', isLoading: false },
  { title: 'לשלוח מייל', associationWord: 'לשלוח מייל', imageUrl: '', isLoading: true }
], partialStorage);
ok(partialStorage.getItem(STATIONS_VERSION_KEY) !== ENGINE_VERSION,
  'partial Pass1 save is not tagged as current version');
ok(loadPracticeStations(partialStorage).stale === true, 'partial stations load as stale');
const whitenedStorage = fakeStorage({
  [STATIONS_KEY]: JSON.stringify([
    { title: 'לקנות חלב', associationWord: 'חלב', imageUrl: './x.jpg', isLoading: true, _engineVersion: ENGINE_VERSION }
  ]),
  [STATIONS_VERSION_KEY]: ENGINE_VERSION
});
ok(loadPracticeStations(whitenedStorage).stale === true, 'loaded isLoading station is stale even if tagged current');
const completeStorage = fakeStorage();
savePracticeStations([
  { title: 'לקנות חלב', associationWord: 'פרה הולנדית', imageUrl: './x.jpg', isLoading: false }
], completeStorage);
ok(loadPracticeStations(completeStorage).stale === false, 'complete stations load as current');

// 3. Generation id is stamped on stations and payloads.
const generationsSeen = [];
const genResult = await processTaskListChronologically(['לקנות חלב', 'לשלוח מייל לבוס'], {
  generationId: 42,
  onFirstReady: (p) => generationsSeen.push(p.generationId),
  onStationReady: (st) => generationsSeen.push(st._generation),
  onAllDone: (p) => generationsSeen.push(p.generationId)
});
ok(genResult.generationId === 42 && genResult.stations.every(st => st._generation === 42),
  'generation id stamped on stations and result');
ok(generationsSeen.length > 0 && generationsSeen.every(g => g === 42),
  'generation id stamped on every stream payload');
ok(genResult.stations[1].isLastStation === true && genResult.stations[1].totalStations === 2,
  'last station marked by actual list length');

// 2+3+6+10+11. Component-level guards (JSX is not importable here,
// so the regression is structural, like tester-structural).
const institution = read('src/components/StardewInstitutionComplex.jsx');
ok(!institution.includes('isExactTitle'), 'bank subscription no longer replaces anchor with literal-identical');
ok(institution.includes('isLiteralAnchor({ title: matchedUserImg.title }, title)'),
  'bank subscription checks literal identity');
ok(institution.includes('listGenerationRef') && institution.includes('generation !== listGenerationRef.current'),
  'institution drops stale-generation updates');
ok(institution.includes('attemptHealing(attempt + 1)') && institution.includes('_healingFailed: true'),
  'healing retries once and marks failure instead of swallowing it');
ok(institution.includes('!isRejectedImageUrl(prev.imageUrl)'),
  'userChosenAnchor passes the image gate in healing');
ok(institution.includes('st.title || st.itemTitle'), 'healing titles come from title or itemTitle');
const quickList = read('src/components/QuickListInputModal.jsx');
ok(quickList.includes('generationRef') && quickList.includes('isCurrentGeneration()'),
  'quick list guards every callback by generation');
const modal = read('src/components/LociSurpriseCelebrationModal.jsx');
ok(!modal.includes('המתאמן') && !modal.includes('order >= 5') && modal.includes('totalStations'),
  'celebration modal has no hard-coded gym finale and uses actual list length');
const repo = read('src/utils/userImageRepository.js');
ok(repo.includes('{ ...edit.contextExplanations, ...(target.contextExplanations || {}) }'),
  'seed explanations win over localEdits');
const orch = read('src/utils/mnemonicPipelineOrchestrator.js');
ok(!orch.includes('עברת דרך') && !orch.includes('בגדול בתחנה'),
  'no enumeration fallback or tautology generator in orchestrator');

console.log(`tester-critical-bypasses: ALL PASS (${checks} checks)`);

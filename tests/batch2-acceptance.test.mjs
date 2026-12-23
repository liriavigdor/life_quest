// Life Quest batch 2 acceptance: candidate diversity + in-list collision
// + metaphor (bridge) cases. Run: node tests/batch2-acceptance.test.mjs
import { readFileSync } from 'node:fs';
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

function retrieve(branch, limit = 12) {
  const scored = [];
  for (const item of bank) {
    const title = (item.title || '').trim();
    if (!(item.keywords || []).includes(branch) && (title === branch || title.startsWith(branch + ' ') || title.endsWith(' ' + branch))) continue;
    if ((item.keywords || []).includes(branch)) scored.push(item);
  }
  return diversifyCandidates(scored, limit);
}

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};

// Thin branches strengthened: >=3 distinct candidates or documented exception
for (const branch of ['כלב', 'פייתון', 'דרכון', 'מצגת', 'גיבוי', 'עגבניות', 'שמפו', 'לחם']) {
  const top = retrieve(branch, 3);
  check(`thin branch ${branch} >=3 distinct`, top.length >= 3, top.map(r => r.title).join(' | '));
}

// Distinct top-3: plumber is not three wrenches; sunscreen not two walls/bottles
const plumber = retrieve('אינסטלטור', 3);
const plumberFamilies = plumber.map(silhouetteFamilyOf).filter(Boolean);
check('plumber top-3 distinct families', new Set(plumberFamilies).size === plumberFamilies.length, plumber.map(r => r.title).join(' | '));
const laundry = retrieve('כביסה', 3);
check('laundry top-3 not all iron-family', laundry.filter(r => silhouetteFamilyOf(r) === 'iron-laundry').length <= 1, laundry.map(r => r.title).join(' | '));

// In-list collision: meeting + contract share handshake; scarce-first assignment
function stationFor(task) {
  const branch = extractTaskBranchKeyword(task) || task;
  return { task, branch, candidates: retrieve(branch, 5) };
}
const work = ['לקבוע פגישה', 'לחתום על חוזה', 'לשלוח מייל ללקוח', 'להכין מצגת לישיבה', 'לגבות קבצים'].map(stationFor);
const workAssign = assignAnchorsToList(work);
const workTitles = workAssign.map(a => a.chosen?.title);
check('work list: no root twice', new Set(workTitles).size === workTitles.length, workTitles.join(' | '));
check('work list: handshake at most once', workTitles.filter(t => t === 'לחיצת ידיים').length <= 1);

const care = ['להתקשר לרופא שיניים', 'מברשת שיניים', 'שמפו', 'קרם הגנה'].map(stationFor);
const careAssign = assignAnchorsToList(care);
const careTitles = careAssign.map(a => a.chosen?.title);
check('care list: no root twice (dracula once)', new Set(careTitles).size === careTitles.length, careTitles.join(' | '));
const careFamilies = careAssign.map(a => silhouetteFamilyOf(a.chosen));
let adjacentFamily = false;
for (let i = 1; i < careFamilies.length; i++) {
  if (careFamilies[i] && careFamilies[i] === careFamilies[i - 1]) adjacentFamily = true;
}
check('care list: no adjacent silhouette family', !adjacentFamily, careFamilies.join(','));

// Metaphor cases (bridge insight): explanation reveals, image+explanation unit
const metaphor = [
  ['לחדש קשר עם חברים', 'קשר', 'גשר'],
  ['להתגבר על פחד', 'פחד', null],
  ['לשמור על סוד', 'סוד', null],
  ['לפתוח דף חדש', 'דף', null],
];
for (const [task, , expectTitlePart] of metaphor) {
  const st = stationFor(task);
  const titles = st.candidates.map(c => c.title);
  console.log(`METAPHOR "${task}" branch="${st.branch}" -> ${titles.join(' | ') || '(none — needs Gemini metaphor anchor + revealing explanation)'}`);
  if (expectTitlePart) {
    check(`metaphor ${task} retrieves ${expectTitlePart}`, titles.some(t => t.includes(expectTitlePart)), titles.join(' | '));
  }
}

// Prompt guards: revealing-explanation rule present in the live Gemini prompts.
// (בדיקת פרומפט ה-vision auditor הוסרה בניקוי 2026-12-22 — auditImageWithGeminiVision
// נמחקה כקוד מת; ביקורת הראייה החיה רצה בשרת בתוך /api/ingest-image.)
// חלק ג 2026-12-22: פרומפט יחיד+Batch נבנים מקודקס משותף אחד —
// ההסבר החושף מופיע פעם אחת ב-AGENT1_CODEX ומגיע לשניהם דרך הבונה.
check('prompt: explanation-as-revelation in orchestrator',
  orch.includes('הסבר חושף, משפט אחד') &&
  (orch.match(/const prompt = buildAgent1Prompt\(/g) || []).length === 2);
check('prompt: silhouette diversity in orchestrator', orch.includes('גיוון סילואטה'));

console.log(failures ? `\n${failures} FAILURES` : '\nALL BATCH2 CHECKS PASS');
process.exitCode = failures ? 1 : 0;

// Structural gate (ניקוי אורוות חלק ג, 2026-12-22): the codex lives in
// exactly one place per prompt, docs point at the canonical codex, and
// ENGINE_VERSION cannot drift from the engine sources again.
// Runs in `prebuild`, so `npm run build` fails when any rule breaks.
// Pure fs/crypto source scanning — no app imports, no network.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
let failures = 0;
const fail = (m) => { failures++; console.log('FAIL:', m); };
const ok = (cond, m) => { if (!cond) fail(m); };

const GOLD = [
  'רונאלדו וסטיב גובס נהגו בפרארי בים השמשי',
  'דמבלדור ניקה לפרה את השיניים מהפופקורן בתיק',
  'פתחתי את הרחפת המכופתרת, והתקשרתי למוכר החמניות',
  'הוצאתי מהתיק דקל משומר וצפיתי בסרט על פסנתר',
];

// --- 1. ENGINE_VERSION is bound to the engine sources by hash ---
// Selection/story/pool sources. Changing any of them without bumping
// ENGINE_VERSION (saved stations would keep serving the old engine)
// fails the build. Seed included on purpose: stored-explanation rounds
// change what users see, so they must bump too.
export const ENGINE_SOURCE_FILES = [
  'src/utils/mnemonicPipelineOrchestrator.js',
  'src/utils/theAuthorStoryEngine.js',
  'src/utils/candidateDiversity.js',
  'src/utils/userImageRepository.js',
  'src/data/curatedUserRepositorySeed.js',
  'src/data/rejectedImages.js',
];
const hash = createHash('sha256');
for (const f of ENGINE_SOURCE_FILES) {
  hash.update(f); hash.update('\0'); hash.update(read(f)); hash.update('\0');
}
const computedHash = hash.digest('hex');
const engineVersionSrc = read('src/utils/engineVersion.js');
const storedHash = engineVersionSrc.match(/ENGINE_SOURCE_HASH = '([0-9a-f]{64})'/)?.[1];
const version = engineVersionSrc.match(/ENGINE_VERSION = '([^']+)'/)?.[1];
ok(Boolean(version), 'ENGINE_VERSION not found in src/utils/engineVersion.js');
if (storedHash !== computedHash) {
  fail(`engine sources changed without an ENGINE_VERSION bump (version=${version}).\n` +
    `  Fix: bump ENGINE_VERSION in src/utils/engineVersion.js and set\n` +
    `  ENGINE_SOURCE_HASH = '${computedHash}'`);
}

// --- 2. Agent 1: one shared codex for single + Batch ---
const orch = read('src/utils/mnemonicPipelineOrchestrator.js');
ok((orch.match(/export const AGENT1_CODEX/g) || []).length === 1, 'AGENT1_CODEX must be defined exactly once');
ok((orch.match(/אתה סוכן מס' 1/g) || []).length === 1, 'agent-1 persona template must exist exactly once (shared builder)');
ok((orch.match(/const prompt = buildAgent1Prompt\(/g) || []).length === 2,
  'single + Batch agent-1 prompts must both be built by buildAgent1Prompt');
const codex = orch.slice(orch.indexOf('export const AGENT1_CODEX'), orch.indexOf('export function buildAgent1Prompt'));
for (const needle of ['אסוציאטיבי, לא מילולי', 'תכונה חזותית קיצונית', 'חוק הגשר',
  'הסבר חושף, משפט אחד', '❌ מילולי/קטגוריאלי', ...GOLD]) {
  ok(codex.includes(needle), `AGENT1_CODEX missing: ${needle}`);
}
ok(!codex.includes('עדיפות אחרונה בלבד (כשאין'), 'weak non-literal rule resurfaced in AGENT1_CODEX');

// --- 3. Lemmatization: lemmas only, no literal-anchor examples ---
const lemmaStart = orch.indexOf('export async function batchLemmatizeTasksWithGemini');
const lemma = orch.slice(lemmaStart, orch.indexOf('const MAX_CANDIDATES_PER_STATION', lemmaStart));
ok(lemma.includes('למטיזציה — החזרת למות בלבד'), 'lemmatization prompt must state lemmas-only');
for (const banned of ['כוס קפה', 'שעון חול', 'מרקחת', 'מדחן', 'עוגנים חזותיים מוחשיים', 'מייצגים אותם בבירור']) {
  ok(!lemma.includes(banned), `lemmatization prompt still teaches anchors: ${banned}`);
}

// --- 4. The Author: one computed budget + gold situation examples ---
const author = read('src/utils/theAuthorStoryEngine.js');
const promptStart = author.indexOf('export function buildAuthorStoryPrompt');
ok(promptStart >= 0, 'buildAuthorStoryPrompt missing');
const authorPrompt = author.slice(promptStart, author.indexOf('export async function authorWeaveStoryWithGemini', promptStart));
for (const needle of ['תקציב אחד ויחיד', '1.5 מילים לעוגן', 'totalBudget', 'טרנספורמציה ורמיזה בפועל', ...GOLD]) {
  ok(authorPrompt.includes(needle), `author prompt missing: ${needle}`);
}
for (const banned of ['הניחה את החוט', 'הניחה חוט, מדחן', '7-8 מילים', 'צלצלתי בטלפון חוגה במשקפי']) {
  ok(!authorPrompt.includes(banned), `author prompt still teaches placing/enumeration: ${banned}`);
}

// No other story prompt anywhere: a prompt template that asks a model
// for a story must be the canonical author prompt (budget + gold).
function* walk(dir) {
  for (const name of readdirSync(join(root, dir))) {
    const p = join(dir, name);
    if (statSync(join(root, p)).isDirectory()) yield* walk(p);
    else if (/\.(js|jsx)$/.test(name)) yield p;
  }
}
for (const f of [...walk('src'), 'vite.config.js']) {
  if (f === 'src/utils/theAuthorStoryEngine.js') continue;
  const src = read(f);
  ok(!src.includes('"story":'), `${f}: story JSON prompt outside theAuthorStoryEngine`);
  for (const m of src.matchAll(/const prompt = `([^`]*)`/g)) {
    ok(!(/סיפור/.test(m[1]) && /החזר|JSON/.test(m[1])),
      `${f}: story prompt without budget/gold (use buildAuthorStoryPrompt)`);
  }
}

// --- 5. Server Vision: bridge law + revealing explanation ---
const vite = read('vite.config.js');
const vision = vite.slice(vite.indexOf('serverAuditBufferWithVision'), vite.indexOf('serverIngestImageBuffer'));
for (const needle of ['חוק הגשר', 'הסבר חושף', 'explanationQuality', 'revealingExplanation', 'isLiteralAnchor', 'אסוציאטיבי ולא מילולי']) {
  ok(vision.includes(needle), `vite Vision prompt missing: ${needle}`);
}

// --- 6. .agents docs: canonical codex, pointers, no dead rules ---
function* walkMd(dir) {
  for (const name of readdirSync(join(root, dir))) {
    const p = join(dir, name);
    if (statSync(join(root, p)).isDirectory()) yield* walkMd(p);
    else if (name.endsWith('.md')) yield p;
  }
}
for (const f of walkMd('.agents')) {
  const doc = read(f);
  for (const banned of ['60/40', 'יחס המרה', 'C:\\', 'נעולה לחלוטין', 'עוגן נעול',
    'Locked Association', 'אך ורק מתוך מאגר', '7-8 מילים']) {
    ok(!doc.includes(banned), `${relative(root, join(root, f))}: dead rule resurfaced: ${banned}`);
  }
}
const canonical = read('.agents/rules/story-construction-rules.md');
for (const needle of ['אסוציאטיבי, לא מילולי', 'תכונה חזותית קיצונית', 'הסבר חושף, משפט אחד',
  'כ-1.5 מילים לעוגן', '3 מועמדים', 'למות בלבד', ...GOLD]) {
  ok(canonical.includes(needle), `canonical codex missing: ${needle}`);
}
for (const f of ['.agents/skills/cognitive-memory-specialist/SKILL.md',
  '.agents/skills/the-author/SKILL.md']) {
  ok(read(f).includes('.agents/rules/story-construction-rules.md'),
    `${f}: must point at the canonical codex`);
}
ok(read('.agents/skills/visual-search-architect/SKILL.md').includes('להשלים בדיוק ל-3'),
  'visual-search-architect must target max 3 candidates');
ok(read('.agents/skills/mnemonic-task-anchor-specialist/SKILL.md').includes('עד 3 אסוציאציות'),
  'mnemonic-task-anchor-specialist must target max 3 anchors');

// --- 7. The gate is wired into the build ---
const pkg = JSON.parse(read('package.json'));
ok((pkg.scripts?.prebuild || '').includes('tests/tester-structural.mjs'),
  'package.json prebuild must run tests/tester-structural.mjs');

if (failures) {
  console.log(`\ntester-structural: ${failures} FAILURES`);
  process.exit(1);
}
console.log(`tester-structural: ALL PASS (ENGINE_VERSION=${version}, engine hash ${computedHash.slice(0, 12)}…)`);

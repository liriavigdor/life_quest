// Explanation-text quality tester (bridge rule, לירי): the sentence under
// the image must REVEAL the anchor->task connection in one sentence, not
// merely restate the anchor title and/or the branch. A restatement adds no
// encoding value: "ספל קפה הפוך על השולחן" for קפה tells the user nothing
// the picture + title did not already say.
//
// Reproducible detector: content tokens of the explanation that are NOT
// already in the anchor title or the branch ("novel" tokens — a new visual
// trait, action, place or metaphor word). Hebrew morphology is approximated
// with prefix/suffix variant sets (ה/ו/ב/ל/מ/ש/כ prefixes, ים/ות/ה/י/ת
// suffixes, construct forms), so מנורת~מנורה and פירמידות~פירמידה match.
//
// Categories (mutually exclusive, priority order):
//   missing          no explanation at all
//   tautological     novel == 0  (pure title/branch restatement)
//   thin             novel == 1  (one new word, usually a place filler)
//   apologetic       מזכיר/מסמל/מרמז/קשור/שייך/מסמן — explains by pointing,
//                    not by revealing (only counted when novel >= 2)
//   missing_branch   branch concept never appears (and novel >= 2)
//   ok               novel >= 2 and branch present
// Cross-cutting flags are also reported: too_short (<=3 words),
// missing_branch_any, apologetic_any.
//
// Two populations:
//   A. stored: every contextExplanations entry in the live bank
//      (seed minus DISCARDED_STAGED_IDS).
//   B. live-chosen: the 960 (branch,title,explanation) pairs actually
//      chosen for the 8 tester sets (original + heldout1-7), same
//      assignment machinery as tests/tester-livepath.mjs. Distinct pairs
//      are reported alongside station counts.
//
// Usage: node tests/tester-explanations.mjs [--examples N] [--dump-flagged]
import { readFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';
import { initUserImageRepository, findBestUserImagesForTask, toCanonicalKey } from '../src/utils/userImageRepository.js';
import { assignAnchorsToList } from '../src/utils/candidateDiversity.js';

const STOP = new Set(('את על של עם אל מן מה זה זו הוא היא הם הן לא גם כמו אצל בין עד אחרי לפני בתוך מעל מתחת ליד אחד אחת כל יש אין כדי אז עוד כבר רק אם כי או אבל לפי עבור מול נגד דרך סביב הכי מאוד כאן שם היום ל את ה ו ב ל מ ש כ').split(' '));

function tokens(s) {
  return String(s || '')
    .replace(/[״׳"'`.,:;!?()[\]{}<>|/\\=+*_#@~^—–-]/g, ' ')
    .split(/\s+/)
    .map(t => t.trim())
    .filter(Boolean);
}

// Variant set: the token plus prefix/suffix-stripped forms (remainder >= 3,
// or >= 2 for very short words like תה/יד so they can still match).
function variants(w) {
  const out = new Set([w]);
  const min = w.length <= 3 ? 2 : 3;
  let frontier = [w];
  for (let round = 0; round < 2; round++) {
    const next = [];
    for (const f of frontier) {
      for (const p of ['וה', 'ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ']) {
        if (f.startsWith(p) && f.length - p.length >= min) next.push(f.slice(p.length));
      }
      for (const s of ['ים', 'ות', 'ה', 'י', 'ת', 'ם', 'ן', 'ך']) {
        if (f.endsWith(s) && f.length - s.length >= min) next.push(f.slice(0, -s.length));
      }
    }
    for (const v of next) if (!out.has(v)) { out.add(v); frontier.push(v); }
    frontier = next;
  }
  return out;
}

function tokenMatches(a, b) {
  const va = variants(a), vb = variants(b);
  for (const x of va) if (vb.has(x)) return true;
  // containment for compounds the suffix rules miss (פיזיותרפיסט~פיזיותרפיה);
  // shorter side >= 4 so 3-letter variant fragments (ירה in זכירה) cannot
  // false-match unrelated words (מהירה !~ מזכירה, מחייכת !~ שייכת).
  for (const x of va) for (const y of vb) {
    if (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))) return true;
  }
  return false;
}

// Consonant skeleton for branch-presence: a verb form of the branch counts
// as the branch concept appearing (מדפיסה~הדפסה, נמתח~מתיחה, טוען~מטען,
// חוסמת~חסימה, זמנים~זמן). Strip verb prefixes + vowel letters ו/י, compare
// skeletons of length >= 3 by equality/containment.
function skeleton(w) {
  // normalize final letters so תרגום/מתורגם share רגם; ש/כ are NOT stripped
  // as prefixes here (שיוף root is שוף, not יוף).
  let s = w.replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ')
    .replace(/ף/g, 'פ').replace(/ץ/g, 'צ');
  s = s.replace(/^(וה|ה|ו|ב|ל|מ|נ|ת|י|א)/, '');
  s = s.replace(/[וי]/g, '');
  const m = s.match(/^(.*?)(ימ|ות|ה|ת)$/);
  if (m && m[1].length >= 2) s = m[1];
  return s;
}
function branchConceptPresent(branchToks, content) {
  return branchToks.some(b => content.some(t => {
    if (tokenMatches(t, b)) return true;
    const sb = skeleton(b), st = skeleton(t);
    if (sb.length >= 2 && sb === st) return true;
    return Math.min(sb.length, st.length) >= 2 &&
      Math.abs(sb.length - st.length) <= 1 &&
      (sb.includes(st) || st.includes(sb));
  }));
}

// Apologetic pointing words, matched by stem prefix only (מסמנת~מסמן,
// מזכירה~מזכיר) — containment false-matches שורה in קשורה, חייכת in שייכת.
const APOLOGETIC_STEMS = ['מזכיר', 'מסמל', 'מרמז', 'קשור', 'שייכ', 'מסמן'];
function isApologeticToken(t) {
  const bare = t.replace(/^(וה|ו|ה)/, '').replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ');
  return APOLOGETIC_STEMS.some(s => bare.startsWith(s));
}

export function classifyExplanation(branch, title, explanation) {
  const expl = String(explanation || '').trim();
  if (!expl) return { category: 'missing', novel: [], words: 0, flags: ['missing'] };
  const titleToks = tokens(title).filter(t => !STOP.has(t));
  const branchToks = tokens(branch).filter(t => !STOP.has(t));
  const explToks = tokens(expl);
  const content = explToks.filter(t => !STOP.has(t) && t.length >= 2);
  const known = [...titleToks, ...branchToks];
  const novel = content.filter(t => !known.some(k => tokenMatches(t, k)));
  const branchPresent = branchToks.length === 0 || branchConceptPresent(branchToks, content);
  const apologetic = content.some(isApologeticToken);
  const flags = [];
  if (explToks.length <= 3) flags.push('too_short');
  if (!branchPresent) flags.push('missing_branch');
  if (apologetic) flags.push('apologetic');
  let category = 'ok';
  if (novel.length === 0) category = 'tautological';
  else if (novel.length === 1) category = 'thin';
  else if (apologetic) category = 'apologetic';
  else if (!branchPresent) category = 'missing_branch';
  return { category, novel, words: explToks.length, flags };
}

function summarize(label, rows, examplesWanted) {
  const cats = {};
  const flagCounts = {};
  for (const r of rows) {
    cats[r.cls.category] = (cats[r.cls.category] || 0) + 1;
    for (const f of r.cls.flags) flagCounts[f] = (flagCounts[f] || 0) + 1;
  }
  const weak = rows.filter(r => r.cls.category !== 'ok').length;
  console.log(`\n=== ${label}: ${rows.length} ===`);
  for (const c of ['missing', 'tautological', 'thin', 'apologetic', 'missing_branch', 'ok']) {
    if (cats[c]) console.log(`  ${c}: ${cats[c]} (${(100 * cats[c] / rows.length).toFixed(1)}%)`);
  }
  console.log(`  weak total (not ok): ${weak} (${(100 * weak / rows.length).toFixed(1)}%)`);
  console.log(`  flags: ${Object.entries(flagCounts).map(([k, v]) => `${k}=${v}`).join('  ') || 'none'}`);
  if (examplesWanted > 0) {
    for (const c of ['tautological', 'thin', 'apologetic', 'missing_branch']) {
      const ex = rows.filter(r => r.cls.category === c).slice(0, examplesWanted);
      if (ex.length) {
        console.log(`  examples ${c}:`);
        ex.forEach(r => console.log(`    ${r.branch} | ${r.title} | "${r.explanation}" (novel: ${r.cls.novel.join(',') || '∅'})`));
      }
    }
  }
  return { cats, weak };
}

const examplesWanted = process.argv.includes('--examples')
  ? Number(process.argv[process.argv.indexOf('--examples') + 1]) || 5 : 5;
const dumpFlagged = process.argv.includes('--dump-flagged');
const storedOnly = process.argv.includes('--stored-only');

// --- A. stored explanations in the live bank ---
const discarded = new Set(DISCARDED_STAGED_IDS || []);
const storedRows = [];
for (const root of CURATED_USER_REPOSITORY_SEED) {
  if (discarded.has(root.id)) continue;
  for (const [branch, explanation] of Object.entries(root.contextExplanations || {})) {
    storedRows.push({ branch, title: root.title, explanation, cls: classifyExplanation(branch, root.title, explanation) });
  }
}
summarize('STORED explanations (live bank)', storedRows, examplesWanted);
if (dumpFlagged && storedOnly) {
  console.log('\n--- FLAGGED stored entries (JSON lines) ---');
  for (const r of storedRows) {
    if (r.cls.category !== 'ok') {
      console.log(JSON.stringify({ branch: r.branch, title: r.title, explanation: r.explanation, category: r.cls.category, novel: r.cls.novel, flags: r.cls.flags }));
    }
  }
}

// --- B. live-chosen pairs across the 6 tester sets ---
if (!storedOnly) {
const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('function cleanTaskText');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const { extractTaskBranchKeyword } = eval('(() => {' +
  orch.slice(fnStart, fnEnd).replace(/export function/g, 'function') +
  '; return { extractTaskBranchKeyword }; })()');

await initUserImageRepository();
const files = ['./tester-lists-2026-12-21.json', './tester-heldout-2026-12-22.json',
  './tester-heldout2-2026-12-22.json', './tester-heldout3-2026-12-22.json',
  './tester-heldout4-2026-12-22.json', './tester-heldout5-2026-12-22.json',
  './tester-heldout6-2026-12-22.json', './tester-heldout7-2026-12-22.json'];
const isStrongRootMatch = (target, item) => {
  const rawTarget = String(target || '').trim();
  const rawRepo = String(item?.title || item?.name || '').trim();
  const tNorm = toCanonicalKey(rawTarget), rNorm = toCanonicalKey(rawRepo);
  if (!tNorm || !rNorm) return false;
  if (tNorm === rNorm) return true;
  if (rawTarget.includes(' ') && !rawRepo.includes(' ')) return false;
  return tNorm.length >= 4 && rNorm.length >= 4 && rNorm.includes(tNorm) && Math.abs(rNorm.length - tNorm.length) <= 4;
};

const chosenRows = [];
for (const file of files) {
  const data = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  for (const list of data.lists) {
    const stations = list.items.map(task => {
      const branch = extractTaskBranchKeyword(task) || task;
      const candidates = []; const seen = new Set();
      const push = (hits) => { for (const h of hits) if (h?.imageUrl && !seen.has(h.imageUrl)) { seen.add(h.imageUrl); candidates.push(h); } };
      // סדר חי: אסוציאטיבי מהענפים קודם, exact-root מילולי אחרון (לירי 2026-12-22)
      push(findBestUserImagesForTask(branch, 8, { mode: 'branches', minScore: 220 }));
      if (branch !== task) push(findBestUserImagesForTask(task, 8, { mode: 'branches', minScore: 220, explanationKeys: [branch] }));
      push(findBestUserImagesForTask(task, 3, { mode: 'roots', minScore: 300, explanationKeys: [branch] }).filter(h => isStrongRootMatch(task, h)));
      return { task, branch, candidates };
    });
    const assigned = assignAnchorsToList(stations);
    assigned.forEach((a, i) => {
      const explanation = a.chosen?.explanation || a.chosen?.contextExplanations?.[stations[i].branch] || '';
      chosenRows.push({
        task: stations[i].task, branch: stations[i].branch,
        title: a.chosen?.title || '', explanation,
        cls: classifyExplanation(stations[i].branch, a.chosen?.title || '', explanation),
      });
    });
  }
}
summarize('LIVE-CHOSEN stations (8 sets)', chosenRows, examplesWanted);

const distinct = new Map();
for (const r of chosenRows) {
  const key = `${r.branch}||${r.title}||${r.explanation}`;
  if (!distinct.has(key)) distinct.set(key, r);
}
summarize('LIVE-CHOSEN distinct (branch,title,explanation) pairs', [...distinct.values()], 0);

if (dumpFlagged) {
  console.log('\n--- FLAGGED distinct live-chosen pairs (JSON lines) ---');
  for (const r of distinct.values()) {
    if (r.cls.category !== 'ok') {
      console.log(JSON.stringify({ branch: r.branch, title: r.title, explanation: r.explanation, category: r.cls.category, novel: r.cls.novel, flags: r.cls.flags }));
    }
  }
  console.log('--- FLAGGED stored entries (JSON lines) ---');
  for (const r of storedRows) {
    if (r.cls.category !== 'ok') {
      console.log(JSON.stringify({ branch: r.branch, title: r.title, explanation: r.explanation, category: r.cls.category, novel: r.cls.novel, flags: r.cls.flags }));
    }
  }
}
}

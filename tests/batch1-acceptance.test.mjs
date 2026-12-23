// Life Quest batch 1 acceptance tests (לירי approved 20.12.2026)
// Run: node tests/batch1-acceptance.test.mjs
// No deps: extracts pure functions from source, simulates repository branch scoring.
import { readFileSync } from 'node:fs';
import { CURATED_USER_REPOSITORY_SEED, DISCARDED_STAGED_IDS } from '../src/data/curatedUserRepositorySeed.js';

const orch = readFileSync(new URL('../src/utils/mnemonicPipelineOrchestrator.js', import.meta.url), 'utf8');
const fnStart = orch.indexOf('function cleanTaskText');
const fnEnd = orch.indexOf('\n// ============================================================================\n// עובד 1: מנוע AI', fnStart);
const { extractTaskBranchKeyword } = eval('(() => {' +
  orch.slice(fnStart, fnEnd).replace(/export function/g, 'function') +
  '; return { extractTaskBranchKeyword }; })()');

const storySrc = readFileSync(new URL('../src/utils/theAuthorStoryEngine.js', import.meta.url), 'utf8')
  .replace(/import[^;]+;/, 'const getGeminiApiKey = () => "";')
  .replace(/export default[^;]+;/, '');
const story = await import('data:text/javascript,' + encodeURIComponent(storySrc));

const PASSIVE = new Set(['צהוב','ירוק','ורוד','אדום','שחור','לבן','חמוד','רטרו','נקודות','אתה','אוזניים','עכבר','דיסני','סרט','אגדה','מפלצת','איטליה','סין','אנגליה','אמריקה','היסטוריה']);
const DEMOTED = { 'ילדים': 0.3, 'בוקר': 0.3, 'טבע': 0.3 };
const EXPANSIONS = { 'ביצים': ['ביצים','חביתה','תרנגול','לול','טיגון'], 'חביתה': ['חביתה','ביצים','תרנגול','לול','טיגון'] };
const discarded = new Set(DISCARDED_STAGED_IDS || []);
const bank = CURATED_USER_REPOSITORY_SEED.filter(i => !discarded.has(i.id));

function retrieve(branch, limit = 3) {
  const variants = EXPANSIONS[branch] || [branch];
  const scored = [];
  for (const item of bank) {
    const title = (item.title || '').trim();
    if (!(item.keywords || []).includes(branch) && (title === branch || title.startsWith(branch + ' ') || title.endsWith(' ' + branch))) continue;
    let best = 0;
    for (const v of variants) {
      if (PASSIVE.has(v)) continue;
      if ((item.keywords || []).includes(v)) best = Math.max(best, v === branch ? 520 : 260);
      else if ((item.keywords || []).some(k => k.includes(v) || v.includes(k))) best = Math.max(best, v === branch ? 380 : 170);
    }
    if (DEMOTED[branch]) best *= DEMOTED[branch];
    if (best >= 220) scored.push({ item, score: best });
  }
  scored.sort((a, b) => b.score - a.score);
  const out = [], seen = new Set();
  for (const s of scored) {
    if (seen.has(s.item.title)) continue;
    seen.add(s.item.title); out.push(s.item);
    if (out.length >= limit) break;
  }
  return out;
}

// P0-1 extraction regression (10 cases from batch)
const p0 = [
  ['להחזיר ספרים לספרייה', 'ספרים'], ['ילקוט לבית ספר', 'לימודים'],
  ['ללמוד למבחן במתמטיקה', 'מבחן'], ['לשלוח מייל ללקוח', 'מייל'],
  ['לשלוח מייל למרצה', 'מייל'], ['להכין מצגת לישיבה', 'מצגת'],
  ['לגבות קבצים', 'גיבוי'], ['לסכם שיעור היסטוריה', 'שיעור'],
  ['ביצים', 'ביצים'], ['גבינה צהובה', 'גבינה'], ['לתדלק', 'דלק'],
];
let p0pass = 0;
for (const [input, expected] of p0) {
  const got = extractTaskBranchKeyword(input);
  const ok = got === expected; if (ok) p0pass++;
  console.log(`P0 ${ok ? 'PASS' : 'FAIL'} "${input}" -> "${got}" (expected "${expected}")`);
}

// 5 lists, 36 items: [item, expectedBranch]
const lists = {
  'יומיומיות': [['להתקשר לרופא שיניים','שיניים'],['לקנות חלב','חלב'],['לשלם חשבון חשמל','חשמל'],['להוציא את הכלב','כלב'],['לכבס בגדים','כביסה'],['לקבוע תספורת','תספורת'],['לתקן סתימה בכיור','אינסטלטור'],['לקנות מתנה ליום הולדת','מתנה']],
  'קניות': [['ביצים','ביצים'],['חלב','חלב'],['לחם','לחם'],['עגבניות','עגבניות'],['גבינה צהובה','גבינה'],['קפה','קפה'],['שמפו','שמפו'],['נייר טואלט','היגיינה']],
  'לימודים': [['ללמוד למבחן במתמטיקה','מבחן'],['להחזיר ספרים לספרייה','ספרים'],['להכין מצגת','מצגת'],['לשלוח מייל למרצה','מייל'],['לסכם שיעור היסטוריה','שיעור'],['לתרגל פייתון','פייתון']],
  'אריזה': [['דרכון','דרכון'],['מזוודה','מזוודה'],['מטען לטלפון','מטען'],['קרם הגנה','קרם הגנה'],['מברשת שיניים','שיניים'],['בגדי ים','ים'],['כרטיסי טיסה','טיסה'],['תרופות','תרופות']],
  'עבודה': [['לשלוח מייל ללקוח','מייל'],['להכין מצגת לישיבה','מצגת'],['לעדכן תקציב','תקציב'],['לקבוע פגישה','פגישה'],['לחתום על חוזה','חוזה'],['לגבות קבצים','גיבוי']],
};
const MISLEADING = { 'ביצים': ['שרק','צפרדע'], 'גבינה צהובה': ["פיקאצ'ו",'הומר סימפסון','המיניונים'], 'להחזיר ספרים לספרייה': ['מספריים','מסרק','עמוד ספרים מסתובב'] };
let clean = 0, weak = 0, misleading = 0, miss = 0, total = 0;
for (const [listName, items] of Object.entries(lists)) {
  console.log(`\n== ${listName} ==`);
  for (const [item, expectedBranch] of items) {
    total++;
    const branch = extractTaskBranchKeyword(item) || item;
    const top = retrieve(branch);
    const relevant = top.filter(r => (r.keywords || []).includes(expectedBranch) || r.title.includes(expectedBranch));
    let verdict;
    if (top.length && (MISLEADING[item] || []).includes(top[0].title)) { verdict = 'MISLEADING'; misleading++; }
    else if (!top.length || !relevant.length) { verdict = 'MISS'; miss++; }
    else if (relevant[0] === top[0]) { verdict = 'CLEAN'; clean++; }
    else { verdict = 'WEAK'; weak++; }
    console.log(`${verdict} "${item}" branch="${branch}" -> ${top.map(r => r.title).join(' | ') || '(none)'}`);
  }
}
console.log(`\nTOTAL ${total}: clean ${clean} (${Math.round(clean/total*100)}%), weak ${weak}, misleading ${misleading}, miss ${miss}`);
console.log(`P0 extraction: ${p0pass}/${p0.length}`);

// P3 story scene: 8 stations
const stations = ['דרקולה','פרה הולנדית','פיקאצ\'ו','סקובי דו','קולב','מספריים','מפתח שוודי','בלון הליום'];
const s8 = story.authorWeaveStory(stations);
console.log(`\nStory 8 stations: ${s8}`);
console.log(`Story anchors identifiable: ${story.validateStoryAnchors(s8, stations.map(x => story.simplifyMnemonicTerm(x)))}`);
const s3 = story.authorWeaveStory(stations.slice(0, 3));
console.log(`Story 3 stations: ${s3} | anchors identifiable: ${story.validateStoryAnchors(s3, stations.slice(0,3).map(x => story.simplifyMnemonicTerm(x)))}`);
if (misleading > 0 || p0pass < p0.length) process.exitCode = 1;

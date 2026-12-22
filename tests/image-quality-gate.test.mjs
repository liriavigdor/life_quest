// Life Quest image quality gate (2026-12-22)
// Run: node tests/image-quality-gate.test.mjs
// מוודא: (1) רשימת הדחייה לא ריקה ומכסה את התמונות הפגומות הידועות,
// (2) אף רשומת seed חיה לא מצביעה על תמונה פסולה,
// (3) השער מחובר למסלול הבחירה החי ב-userImageRepository,
// (4) החלופות המורשות קיימות על הדיסק והעוגנים מצביעים עליהן.
import { existsSync, readFileSync } from 'node:fs';
import { AUDITED_REJECTED_POOL, isRejectedImageUrl } from '../src/data/rejectedImages.js';
import { AUDITED_REJECTED_POOL as REJECTED_REEXPORT } from '../src/data/auditedImagesPool.js';
import { CURATED_USER_REPOSITORY_SEED } from '../src/data/curatedUserRepositorySeed.js';
import { filterGateClean, isGateCleanImageUrl } from '../src/data/rejectedImages.js';
import { assignAnchorsToList, diversifyCandidates } from '../src/utils/candidateDiversity.js';
import { loadPracticeStations } from '../src/utils/engineVersion.js';

let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

check('rejected pool non-empty', AUDITED_REJECTED_POOL.length > 100);
check('auditedImagesPool re-exports rejected pool', REJECTED_REEXPORT === AUDITED_REJECTED_POOL);

for (const bad of [
  '/staged_images/pool/farm_cow_v2.jpg',          // alamy watermark
  './staged_images/pool/farm_cow.jpg',            // identical copy
  '/staged_images/pool/commons_exam_handwriting.jpg', // no hourglass
  '/staged_images/pool/vintage_ringing_phone.jpg',    // dial close-up only
  '/staged_images/pool/item_379_כפתור_בגדים.jpg',     // weak AVIF product shot
  '/staged_images/pool/african_lion_roar.jpg',    // dreamstime metadata
  '/staged_images/pool/alfred_nobel.jpg',         // getty metadata
  '/staged_images/pool/item_214_ניידת_משטרה_קלאסית.jpg', // dreamstime watermark in pixels, clean metadata
  './staged_images/pool/item_214_ניידת_משטרה_קלאסית.jpg',
]) check(`rejected: ${bad}`, isRejectedImageUrl(bad));

const liveRejected = CURATED_USER_REPOSITORY_SEED.filter(i => isRejectedImageUrl(i.imageUrl));
check(`no live seed item uses a rejected image (found ${liveRejected.length})`, liveRejected.length === 0);

const replacements = {
  farm_cow: 'commons_holstein_cow_v3.jpg',
  batch1_exam_hourglass: 'commons_wooden_hourglass.jpg',
  vintage_ringing_phone: 'commons_rotary_phone_full.jpg',
  'item_379_כפתור_בגדים': 'commons_shirt_button.jpg',
  great_sphinx_giza: 'commons_great_sphinx.jpg',
  great_wall_china: 'commons_great_wall.jpg',
  'item_354_סיכת_ביטחון': 'commons_safety_pin.jpg',
  'item_417_מזוודת_כסף': 'commons_money_suitcase.jpg',
  'item_471_לוח_מטרה_וחיצי_דארטס': 'commons_dartboard.jpg',
  feather_quill_inkwell_curated: 'commons_quill_inkwell.jpg',
};
for (const [id, file] of Object.entries(replacements)) {
  const item = CURATED_USER_REPOSITORY_SEED.find(i => i.id === id);
  check(`${id} -> ${file}`, Boolean(item) && item.imageUrl.endsWith('/' + file) && !isRejectedImageUrl(item.imageUrl));
  check(`file exists: ${file}`, existsSync(new URL(`../public/staged_images/pool/${file}`, import.meta.url)));
}

const repoSrc = readFileSync(new URL('../src/utils/userImageRepository.js', import.meta.url), 'utf8');
check('gate wired into seed merge', /isRejectedImageUrl\(seed\.imageUrl\)/.test(repoSrc));
check('gate wired into live selection', /isRejectedImageUrl\(item\.imageUrl\)/.test(repoSrc));
check('gate wired into saveUserImage', /התמונה נפסלה בשער האיכות/.test(repoSrc));
check('gate wired into approveAndSave', /isRejectedImageUrl\(imageUrl\)\) return null/.test(repoSrc));

// שער בכל נתיב בחירה חי — לא רק seed/selection
for (const [file, label] of [
  ['../src/utils/mnemonicPipelineOrchestrator.js', 'orchestrator'],
  ['../src/utils/geminiLiveEngine.js', 'geminiLiveEngine'],
  ['../src/utils/aiMnemonicCurator.js', 'aiMnemonicCurator'],
  ['../src/utils/webImageSearch.js', 'webImageSearch'],
  ['../src/utils/candidateDiversity.js', 'candidateDiversity'],
  ['../src/utils/engineVersion.js', 'saved stations'],
]) {
  const src = readFileSync(new URL(file, import.meta.url), 'utf8');
  check(`gate wired into ${label}`, /isRejectedImageUrl|filterGateClean/.test(src));
}

// סימולציית מאגר מקומי (IndexedDB/approved_/user_img_) עם תמונת סטוק:
// המועמד הפסול לא נבחר בשיבוץ ולא עובר גיוון, גם כשהוא ראשון ברשימה.
const stockUrl = '/staged_images/pool/item_214_ניידת_משטרה_קלאסית.jpg';
const localDbCandidates = [
  { id: 'approved_123', title: 'ניידת משטרה', imageUrl: stockUrl },
  { id: 'user_img_456', title: 'תיק מנהלים', imageUrl: './staged_images/pool/new_135_executive_briefcase.jpg' },
];
check('filterGateClean drops stock candidate', filterGateClean(localDbCandidates).length === 1);
check('isGateCleanImageUrl rejects stock', !isGateCleanImageUrl(stockUrl));
const assigned = assignAnchorsToList([{ candidates: localDbCandidates }]);
check('assignment never picks stock image', assigned[0].chosen?.title === 'תיק מנהלים');
check('diversify drops stock image', diversifyCandidates(localDbCandidates, 5).every(c => c.imageUrl !== stockUrl));

// תחנה שמורה עם תמונת סטוק מסומנת stale ומחושבת מחדש
const fakeStorage = {
  _m: new Map(),
  getItem(k) { return this._m.get(k) ?? null; },
  setItem(k, v) { this._m.set(k, v); },
};
import { ENGINE_VERSION, STATIONS_KEY, STATIONS_VERSION_KEY } from '../src/utils/engineVersion.js';
fakeStorage.setItem(STATIONS_KEY, JSON.stringify([
  { title: 'לשלוח דוח למפקד', imageUrl: stockUrl, candidates: [{ imageUrl: stockUrl }], _engineVersion: ENGINE_VERSION },
]));
fakeStorage.setItem(STATIONS_VERSION_KEY, ENGINE_VERSION);
check('saved station with stock image is stale', loadPracticeStations(fakeStorage).stale === true);

// ניידת: חלופה מורשית נקייה, וענף דוח שייך לתיק מנהלים
const police = CURATED_USER_REPOSITORY_SEED.find(i => i.id === 'item_214_ניידת_משטרה_קלאסית');
check('police car uses commons replacement', police?.imageUrl.endsWith('/commons_police_car.jpg'));
check('commons police file exists', existsSync(new URL('../public/staged_images/pool/commons_police_car.jpg', import.meta.url)));
check('police no longer carries bare דוח branch', !(police?.keywords || []).includes('דוח'));
const briefcase = CURATED_USER_REPOSITORY_SEED.find(i => i.id === 'new_135_executive_briefcase');
check('briefcase carries דוח+מפקד with explanations',
  briefcase?.keywords.includes('דוח') && briefcase?.keywords.includes('מפקד') &&
  Boolean(briefcase?.contextExplanations?.['דוח']) && Boolean(briefcase?.contextExplanations?.['מפקד']));

console.log(failures ? `\n${failures} FAILURES` : '\nALL PASS');
process.exit(failures ? 1 : 0);

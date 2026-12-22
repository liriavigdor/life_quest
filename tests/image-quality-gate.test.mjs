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

console.log(failures ? `\n${failures} FAILURES` : '\nALL PASS');
process.exit(failures ? 1 : 0);

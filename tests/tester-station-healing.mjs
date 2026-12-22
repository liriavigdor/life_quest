/**
 * מבחן ריפוי נתונים ישנים — שחזור מקרה לירי 2026-12-22.
 * תחנות שמורות מגרסת מנוע ישנה (פסל הגואל ל"להרים שירה לשני", שם שבור
 * "הלסיים", סיפור מנייה שמור) חייבות: להיחשב stale, לאבד את הסיפור השמור,
 * ולהתרפא בחישוב מחדש מהכותרות בנתיב השליפה היחיד.
 */
import assert from 'node:assert';
import {
  ENGINE_VERSION, STATIONS_KEY, STATIONS_VERSION_KEY,
  loadPracticeStations, savePracticeStations
} from '../src/utils/engineVersion.js';
import { processTaskListChronologically } from '../src/utils/mnemonicPipelineOrchestrator.js';
import { authorWeaveStory } from '../src/utils/theAuthorStoryEngine.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    _map: map
  };
}

// הנתונים כפי שהיו אצל לירי: גרסה סטטית ישנה, עוגנים מהחילוץ הישן, סיפור שמור
const legacyStations = [
  { title: 'לקחת קופסת אוכל', associationWord: 'קופסת שימורים', imageUrl: '/staged_images/pool/a.jpg', candidates: [{ anchorName: 'קופסת שימורים' }], grandFinaleStory: 'הנחתי שימורים והלסיים בתיק מנהלים ליד הגואל והדקל.', _storySignature: 'x' },
  { title: 'לסיים עם ישיבת המפקדים', associationWord: 'הלסיים', imageUrl: '/staged_images/pool/b.jpg', candidates: [{ anchorName: 'הלסיים' }] },
  { title: 'ליצור חללי עבודה שונים', associationWord: 'תיק מנהלים', imageUrl: '/staged_images/pool/c.jpg', candidates: [{ anchorName: 'תיק מנהלים' }] },
  { title: 'להרים שירה לשני', associationWord: 'פסל הגואל', imageUrl: '/staged_images/pool/d.jpg', explanation: 'פסל הגואל פורש ידיים בראש ההר', candidates: [{ anchorName: 'פסל הגואל' }] },
  { title: 'להעביר חופשות ואילוצים', associationWord: 'עץ דקל', imageUrl: '/staged_images/pool/e.jpg', candidates: [{ anchorName: 'עץ דקל' }] }
];
const storage = fakeStorage({
  [STATIONS_KEY]: JSON.stringify(legacyStations),
  [STATIONS_VERSION_KEY]: 'v12_synergy_curated'
});

const loaded = loadPracticeStations(storage);
assert.equal(loaded.stale, true, 'legacy stations must be stale');
assert.deepEqual(loaded.titles, legacyStations.map(s => s.title));
assert.equal(loaded.stations[0].grandFinaleStory, undefined, 'stored story must be stripped');
assert.equal(loaded.stations[0]._storySignature, undefined, 'stored signature must be stripped');

// ריפוי: חישוב מחדש מהכותרות בנתיב היחיד
const result = await processTaskListChronologically(loaded.titles);
assert.equal(result.stations.length, 5);
const anchors = result.stations.map(s => s.associationWord);
assert.ok(!anchors.includes('פסל הגואל'), `להרים שירה must not heal to פסל הגואל, got ${anchors}`);
assert.ok(!anchors.includes('הלסיים'), `broken name must not survive, got ${anchors}`);
for (const st of result.stations) {
  assert.ok(st.imageUrl && !st.imageUrl.startsWith('data:image/svg'), `real image for ${st.title}`);
  assert.ok(!String(st.explanation).includes('בראש ההר'), 'old explanation must not survive');
}

const story = authorWeaveStory(result.stations);
assert.ok(story && !story.includes('הלסיים') && !story.includes('הגואל'), `story healed: ${story}`);
assert.ok(!/^הנחתי/.test(story), `story is a situation, not enumeration: ${story}`);

// שמירה מחדש מתייגת גרסה נוכחית ואינה שומרת סיפור
savePracticeStations(result.stations.map(s => ({ ...s, grandFinaleStory: story })), storage);
const reloaded = loadPracticeStations(storage);
assert.equal(reloaded.stale, false, 'healed stations are current');
assert.equal(reloaded.stations[0]._engineVersion, ENGINE_VERSION);
assert.equal(reloaded.stations[0].grandFinaleStory, undefined, 'story never stored');

console.log('tester-station-healing ALL PASS');
console.log('anchors:', anchors.join(' | '));
console.log('story:', story);

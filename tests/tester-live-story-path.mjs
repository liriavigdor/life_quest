// Live story path reproduction (2026-12-22): after d990a48 published,
// the live site still showed the OLD stories for לירי's two lists even
// though the local engine produced his transformation stories exactly.
// Root: authorWeaveStoryWithGemini let a Gemini story that passed
// validation override the local transformation story, and the UI
// displayed aiPalaceStory without checking it belonged to the current
// anchors. This test reproduces the exact live path: station objects
// as the UI builds them -> authorWeaveStoryWithGemini with a fake key
// and a mocked Gemini returning the old stories -> must return לירי's.
process.env.VITE_GEMINI_API_KEY = 'fake-key-for-live-path-test-1234567890';
const { authorWeaveStory, authorWeaveStoryWithGemini, hasEnumerationOnlyStory } =
  await import('../src/utils/theAuthorStoryEngine.js');

const CASES = [
  {
    list: [['לקנות חלב ולחם', 'פרה הולנדית'], ['להתקשר לרופא שיניים', 'חוט דנטלי'],
      ['לשלוח דוח למפקד', 'תיק מנהלים'], ['להזמין כרטיסים לסרט', 'פופקורן'],
      ['ללמוד למבחן בהיסטוריה', 'דמבלדור']],
    oldStory: 'דמבלדור הניח את החוט והפופקורן בתיק עם הפרה',
    gold: 'דמבלדור ניקה לפרה את השיניים מהפופקורן בתיק.',
  },
  {
    list: [['מפתחות לאוטו', 'צרור מפתחות'], ['חולצה להחלפה', 'כפתור'],
      ['בקבוק מים', 'רחפת'], ['משקפי שמש', 'חמנייה'], ['טלפון', 'שפופרת טלפון']],
    oldStory: 'צלצלתי בשפופרת טלפון, עם הצרור, הכפתור, הרחפת והחמנייה',
    gold: 'פתחתי את הרחפת המכופתרת, והתקשרתי למוכר החמניות.',
  },
];

let failures = 0;
const fail = (m) => { failures++; console.log('FAIL:', m); };

// Mock Gemini: always returns the old story for the current case.
let mockStory = '';
globalThis.fetch = async () => ({
  ok: true,
  json: async () => ({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ reasoning: 'x', story: mockStory }) }] } }],
  }),
});

for (const { list, oldStory, gold } of CASES) {
  // Station objects exactly as buildCustomPracticeStations / the
  // orchestrator hand them to the story engine in the live UI.
  const stations = list.map(([title, associationWord], i) => ({
    order: i + 1, title, itemTitle: title, associationWord,
    candidates: [{ anchorName: associationWord }], currentCandidateIndex: 0,
    isLoading: false,
  }));
  if (authorWeaveStory(stations) !== gold) {
    fail(`local engine on station objects: "${authorWeaveStory(stations)}" !== "${gold}"`);
  }
  if (!hasEnumerationOnlyStory(oldStory + '.')) {
    fail(`old story not rejected as enumeration: "${oldStory}"`);
  }
  mockStory = oldStory;
  const live = await authorWeaveStoryWithGemini(stations);
  if (live !== gold) fail(`live path (Gemini override): "${live}" !== "${gold}"`);
  else console.log('OK live path:', live);
}

console.log(failures ? `${failures} FAILURES` : 'ALL PASS');
process.exit(failures ? 1 : 0);

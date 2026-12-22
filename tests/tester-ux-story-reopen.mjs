// UX guard (2026-12-22 live browser check): story auto-reveals after last
// station, so (a) quiz tooltip must not claim only passing reveals it,
// (b) a "סיפור הדרך" reopen button must exist once all stations discovered,
// (c) station card always shows the עוגן label when an anchor exists.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/components/StardewInstitutionComplex.jsx', import.meta.url), 'utf8');
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };
check('quiz tooltip does not claim gating', !src.includes('רק מעבר יחשוף את סיפור הדרך'));
check('story reopen button present', src.includes('📜 סיפור הדרך') && src.includes('discoveredPhotoRooms.length >= activePracticeStations.length'));
check('anchor label not suppressed when equal to title', !src.includes('associationWord !== activeItem.title'));
if (fail) process.exit(1);
console.log('ALL PASS');

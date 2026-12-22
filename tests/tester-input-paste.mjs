import { parseTaskList } from '../src/utils/parseTaskList.js';
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : JSON.stringify(got));
  if (!ok) fail++;
};
eq('paste LF', parseTaskList('לקחת קופסת אוכל\nלסיים עם ישיבת המפקדים\nלהרים שירה לשני'),
  ['לקחת קופסת אוכל', 'לסיים עם ישיבת המפקדים', 'להרים שירה לשני']);
eq('paste CRLF', parseTaskList('א\r\nב\r\nג'), ['א', 'ב', 'ג']);
eq('paste CR only', parseTaskList('א\rב\rג'), ['א', 'ב', 'ג']);
eq('paste U2028', parseTaskList('א\u2028ב\u2028ג'), ['א', 'ב', 'ג']);
eq('paste semicolons no newlines', parseTaskList('א; ב; ג'), ['א', 'ב', 'ג']);
eq('numbered', parseTaskList('1. א\n2) ב\n- ג\n• ד'), ['א', 'ב', 'ג', 'ד']);
eq('blank lines', parseTaskList('א\n\n\nב\n'), ['א', 'ב']);
eq('single stays single', parseTaskList('רק פריט אחד'), ['רק פריט אחד']);
console.log(fail ? `${fail} FAIL` : 'ALL PASS');
process.exit(fail ? 1 : 0);

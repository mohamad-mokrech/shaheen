// Understands short commands by meaning. Every word maps to one or more concepts, and a rule fires only when it explains
// every word, so an unusual sentence goes to the model instead of being half-understood.
const V = (roots) => new RegExp(`^(?:[اتنيب]|بت|بي|عم)?(?:${roots})[يو]?(?:لي|لنا|لك|ني|نا)?(?:ها|ه|هن|هم)?$`);
const W = (words) => new RegExp(`^(?:ال|هال|بال|عال|لل|لا|ب|ع|ل)?(?:${words})$`);
const E = (words) => new RegExp(`^(?:${words})$`);
const C = {
  OPEN: [V('فتا?ح|شغل'), E('open|launch|start|run|pull|bring|fire|load')], GO: [V('فوت|روح|وصل|ود|دخل|خد|نقل|تنقل'), E('go|take|get|jump|navigate|head')], SHOW: [V('ورج|فرج|عرض|ظهر|ورجي|فرجي'), E('show|display')],
  CLOSE: [V('سك[وا]?ر|غلق|قفل'), E('close|shut|kill|quit|exit')], BACK: [V('رجا?ع'), E('back|return|restore|reopen|bring|undo')], PUT: [V('حط|زيح|خل|انقل|شيل|زت'), E('put|move|snap|push|place|send')],
  BIG: [V('كبر'), E('bigger|enlarge|increase|maximi[sz]e')], SMALL: [V('صغر|زغر'), E('smaller|shrink|reduce|minimi[sz]e')], UP: [V('طلا?ع|عل|علي|رفا?ع|زيد|زود'), W('فوق|اعلي'), E('up|raise|crank|bump|louder|higher|increase')],
  DOWN: [V('نز[وا]?ل|وط|وطي|خفا?ض|نقص'), W('تحت|اسفل'), E('down|lower|bump|quieter|decrease|reduce')], MUTE: [V('كتا?م|سكت|طف|طفي'), W('ميوت'), E('mute|unmute|silence')], STOP: [V('وقف'), E('stop|pause')], PLAY: [V('شغل|كمل'), E('play|pause|resume|continue')],
  SOUND: [W('صوت'), E('volume|sound|audio')], SONG: [W('اغنيه|غنيه|موسيقي|ميوزك|مقطع'), E('song|track|music|tune')], NEXT: [W('بعدها|بعد|جايه|جاي|تاليه|تالي'), E('next|skip')], PREV: [W('قبلها|قبل|سابقه|سابق|ماضيه'), E('previous|last')],
  TAB: [W('تاب|تبويب|تبويبه|تابه'), E('tab')], NEW: [W('جديده?|تاني|تانيه'), E('new|another')], LAST: [W('اخر'), E('last')], CLOSED: [E('سكرته?ا?ه?|سكرناه|closed')], WINDOW: [W('شباك|نافذه|برنامج|ويندو'), E('window|app|program')], SCREEN: [W('شاشه'), E('screen')],
  DESK: [W('دسكتوب|سطح|مكتب'), E('desktop')], PAGE: [W('صفحه'), E('page')], END: [W('اخر|نهايه|اخير'), E('bottom|end')], START: [W('اول|بدايه'), E('top|beginning|start')], FONT: [W('خط|زوم|نص'), E('font|text|zoom')], ZOOM: [E('zoom|زوم')], IN: [E('in|ان')], OUT: [E('out|اوت')],
  TURN: [E('turn')], FULL: [W('كامله|كامل'), E('full|fullscreen')], SAVE: [V('حفا?ظ|سيف'), W('سيف'), E('save')], COPY: [V('نسا?خ|كوب'), W('كوبي'), E('copy')], PASTE: [V('لصا?ق|لز[وا]?ق'), W('بيست'), E('paste')], CUT: [V('قص'), E('cut')], ALL: [W('كل'), E('all|everything')], PICK: [V('حدد|علم|ختار|ختر'), E('select|highlight')],
  UNDO: [V('تراجع|تراجا?ع'), E('undo')], REFRESH: [V('حدث'), W('ريفرش|تحديث'), E('refresh|reload')], DO: [V('عما?ل|عمول'), E('do|make|hit')], SHOT: [V('لتقط|لقط|صور'), W('سكرين|شوت|لقطه|صوره'), E('screenshot|snip|capture')], TAKE: [V('خد|خود|اخد|خذ'), E('take|grab')], PRINT: [V('طبا?ع'), E('print')],
  FIND: [V('بحا?ث|فتش|دور|لاق'), E('find|search|look')], WORD: [W('كلمه'), E('word|something')], LEFT: [W('يسار|شمال'), E('left')], RIGHT: [W('يمين'), E('right')], FILE: [W('ملف|شغل'), E('file|document')], STEP: [W('خطوه|حركه|شغله'), E('step')], RATHER: [V('خل')],
  LITTLE: [E('شوي|شويه|little|bit|slightly')], LOT: [E('كتير|كثير|lot|much|way')], THIS: [E('هاد|ياه|ياها|هي|هيه|this|it|that|شي|هيدا|هيدي')], NUM: [/^\d{1,3}$/],
  FILL: [E('بسرعه|عالسريع|سريع|سمحت|معلم|بالمتصفح|بالبروزر|اللي|quickly|quick|real|هون|هنا|من|عن|علي|ع|في|ب|ل|الي|يلي|انا|كمان|هلق|the|a|an|my|me|i|to|on|for|of|by|with|up|here|please|now')],
};
const seen = new Map();
const concepts = (w) => { let s = seen.get(w); if (!s) { s = new Set(); for (const [k, l] of Object.entries(C)) if (l.some((r) => r.test(w))) s.add(k); if (seen.size > 4000) seen.clear(); seen.set(w, s); } return s; };
// [needed: one of each group, allowed besides, action]
const R = []; const rule = (need, also, a) => R.push([need.split(' ').map((g) => g.split('|')), new Set([...need.split(/[ |]/), ...also.split(' '), 'FILL']), a]); const key = (combo) => ({ do: 'keys', combo });
rule('BACK TAB LAST|CLOSED', 'THIS', key('ctrl+shift+t')); rule('NEW TAB', 'OPEN DO', key('ctrl+t')); rule('CLOSE TAB', 'THIS', key('ctrl+w')); rule('NEW WINDOW', 'OPEN DO', key('ctrl+n'));
rule('BIG SCREEN END|FULL', '', key('f11')); rule('FULL SCREEN', 'DO THIS', key('f11')); rule('BIG FONT', 'LITTLE THIS', key('ctrl+plus')); rule('SMALL FONT', 'LITTLE THIS', key('ctrl+minus')); rule('ZOOM IN', 'LITTLE', key('ctrl+plus')); rule('ZOOM OUT', 'LITTLE', key('ctrl+minus'));
rule('CLOSE WINDOW|THIS', '', { do: 'window', op: 'close' }); rule('BIG WINDOW|THIS|SCREEN', '', { do: 'window', op: 'maximize' }); rule('SMALL WINDOW|THIS|SCREEN', '', { do: 'window', op: 'minimize' });
rule('WINDOW LEFT', 'PUT RATHER THIS', { do: 'window', op: 'left' }); rule('TAKE|PUT RIGHT', 'THIS', { do: 'window', op: 'right' }); rule('TAKE|PUT LEFT', 'THIS', { do: 'window', op: 'left' }); rule('WINDOW RIGHT', 'PUT RATHER THIS', { do: 'window', op: 'right' });
const loud = (k) => (n, w) => ({ do: 'keys', combo: k, times: Math.ceil((n || (w.has('LITTLE') ? 6 : w.has('LOT') ? 30 : 10)) / 2) });
rule('MUTE THIS', '', key('mute')); rule('SOUND MUTE', 'DO THIS LITTLE', key('mute')); rule('SOUND BACK', '', key('mute')); rule('TURN THIS UP', '', loud('volumeup')); rule('TURN THIS DOWN', '', loud('volumedown')); rule('SOUND UP', 'LITTLE LOT NUM', loud('volumeup')); rule('SOUND DOWN', 'LITTLE LOT NUM', loud('volumedown'));
rule('PUT|PLAY NEXT', 'SONG THIS', key('next')); rule('SONG NEXT', 'PUT PLAY GO THIS', key('next')); rule('SONG PREV', 'PUT PLAY BACK GO', key('previous')); rule('SONG PLAY|STOP|MUTE', 'THIS LITTLE', key('playpause'));
rule('SAVE', 'THIS FILE DO', key('ctrl+s')); rule('PICK ALL', 'THIS', key('ctrl+a')); rule('COPY', 'THIS DO FONT WORD', key('ctrl+c')); rule('PASTE', 'THIS DO', key('ctrl+v')); rule('CUT', 'THIS', key('ctrl+x')); rule('UNDO', 'LAST THIS STEP DO', key('ctrl+z')); rule('BACK STEP', '', key('ctrl+z'));
rule('REFRESH', 'PAGE THIS DO', key('f5')); rule('SHOT SCREEN', 'TAKE DO', key('win+shift+s')); rule('SHOT', 'TAKE DO SCREEN', key('win+shift+s')); rule('PRINT', 'PAGE THIS FILE', key('ctrl+p')); rule('FIND PAGE', 'WORD THIS', key('ctrl+f')); rule('DESK', 'SHOW GO', key('win+d'));
rule('END PAGE', 'GO DOWN', key('ctrl+end')); rule('START PAGE', 'GO UP BACK', key('ctrl+home'));
const roll = (dir) => (n, w) => ({ do: 'scroll', dir, amount: n || (w.has('LOT') ? 20 : w.has('LITTLE') ? 3 : 7) });
rule('UP', 'PAGE LITTLE LOT NUM GO BACK', roll('up')); rule('DOWN', 'PAGE LITTLE LOT NUM GO BACK', roll('down'));

/** n: normalised text. Returns an action, or null when no rule explains every word. */
function intent(n) {
  const w = n.split(' ').filter(Boolean); if (!w.length || w.length > 9) return null; const s = w.map(concepts); if (s.some((x) => !x.size)) return null;
  for (const [need, may, a] of R) {
    if (!s.every((x) => [...x].some((c) => may.has(c)))) continue;
    // Each needed idea has its own word: "كبر" alone is not "bigger" and "window" at once.
    const used = new Set(); if (!need.every((g) => { const i = s.findIndex((x, j) => !used.has(j) && g.some((c) => x.has(c))); if (i < 0) return false; used.add(i); return true; })) continue;
    if (typeof a !== 'function') return { ...a }; const m = w.find((x) => /^\d{1,3}$/.test(x)); return a(m && +m, new Set(s.flatMap((x) => [...x])));
  }
  return null;
}
const is = (w, ...k) => { const s = concepts(w); return k.some((x) => s.has(x)); };
module.exports = { intent, is, V };

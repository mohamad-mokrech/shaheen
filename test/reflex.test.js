const t = require('node:test'), assert = require('node:assert');
const { parse, match, matchName, risk } = require('../src/reflex');
const acts = (s) => parse(s).map((x) => x.action);
const cases = {
  'open calculator': [{ do: 'open', app: 'calculator' }],
  'افتح الحاسبة': [{ do: 'open', app: 'calculator' }],
  'افتح المفكرة واكتب مرحبا يا عالم': [{ do: 'open', app: 'notepad' }, { do: 'type', text: 'مرحبا يا عالم' }],
  'Open Notepad and type Hello, World': [{ do: 'open', app: 'notepad' }, { do: 'type', text: 'Hello, World' }],
  'open calculator then click 7 then click plus then click 5 then click equals': [{ do: 'open', app: 'calculator' }, { do: 'click', target: '7' }, { do: 'click', target: 'plus' }, { do: 'click', target: '5' }, { do: 'click', target: 'equals' }],
  'افتح الحاسبة وبعدين اكبس على سبعة': [{ do: 'open', app: 'calculator' }, { do: 'click', target: 'سبعه' }],
  'press ctrl+shift+t': [{ do: 'keys', combo: 'ctrl+shift+t' }],
  'press enter': [{ do: 'keys', combo: 'enter' }],
  'اضغط انتر': [{ do: 'keys', combo: 'enter' }],
  'انزل لتحت شوي': [{ do: 'scroll', dir: 'down', amount: 3 }],
  'scroll up 5': [{ do: 'scroll', dir: 'up', amount: 5 }],
  'وين زر الحفظ': [{ do: 'point', target: 'الحفظ' }],
  'where is the settings button': [{ do: 'point', target: 'settings' }],
  'show numbers': [{ do: 'hints' }], 'ورجيني الأرقام': [{ do: 'hints' }], '١٤': [{ do: 'click', hint: 14 }],
  'minimize': [{ do: 'window', op: 'minimize' }], 'close chrome': [{ do: 'window', op: 'close', title: 'chrome' }],
  'open github.com': [{ do: 'url', url: 'https://github.com' }],
  'search youtube for bread recipe': [{ do: 'url', url: 'https://www.youtube.com/results?search_query=bread%20recipe' }],
  'ابحث عن بحر صور على يوتيوب': [{ do: 'url', url: 'https://www.youtube.com/results?search_query=' + encodeURIComponent('بحر صور') }],
  'علي الصوت': [{ do: 'keys', combo: 'volumeup', times: 5 }], 'volume down': [{ do: 'keys', combo: 'volumedown', times: 5 }],
  'right click on Downloads': [{ do: 'click', button: 'right', target: 'downloads' }],
  'type "open chrome and close it"': [{ do: 'type', text: 'open chrome and close it' }],
  'please summarise my last three emails': [null],
};
for (const [k, v] of Object.entries(cases)) t(k, () => assert.deepStrictEqual(acts(k), v));

const quick = { 'فتحلي كروم': 'open', 'فيك تفتحلي الاعدادات': 'open', 'سكرلي هالشباك': 'window', 'سكرها': 'window', 'طفي الصوت': 'keys', 'open chrome لو سمحت': 'open', 'الصقه هون': 'keys', 'اكتب مرحبا كيفك': 'type' };
for (const [k, v] of Object.entries(quick)) t('at once: ' + k, () => { const [s] = parse(k); assert.equal(s.action.do, v); assert.ok(!s.unsure); });
for (const k of ['اكتبلي ايميل لاستاذي اني غايب بكرا', 'write me an email to my boss', 'لا مش هيدا التاني', 'شو مكتوب هون', 'افتح الواتساب وابعت لأحمد اني جاي', 'سكر الشاشة', 'كبوس عالزر الازرق', 'شغل اغنية لفيروز', 'اكتب جملة ترحيب قصيرة بدل النص الموجود', 'اكتب نكتة قصيرة', 'type a sentence about cats', 'دورلي على ملف العقد']) t('needs thought: ' + k, () => assert.ok(parse(k).some((s) => !s.action || s.unsure)));

const el = (name, role = 'button') => ({ name, role, enabled: true });
t('matches Arabic words to English labels', () => {
  const ui = [el('Save as'), el('Save'), el('Five'), el('Plus'), el('File', 'menuitem')];
  assert.equal(match('الحفظ', ui).name, 'Save'); assert.equal(match('5', ui).name, 'Five');
  assert.equal(match('plus', ui).name, 'Plus'); assert.equal(match('ملف', ui).name, 'File'); assert.equal(match('banana', ui), null);
});
t('finds apps', () => { const a = ['Uninstall Notepad++', 'Notepad', 'Notepad++', 'Google Chrome'].map((name) => ({ name })); assert.equal(matchName('notepad', a).name, 'Notepad'); assert.equal(matchName('chrome', a).name, 'Google Chrome'); });
t('asks before consequences', () => {
  assert.equal(risk({ do: 'click' }, { element: el('Send') }), 'press'); assert.equal(risk({ do: 'click' }, { element: el('حذف') }), 'press');
  assert.equal(risk({ do: 'click' }, { element: el('Bold') }), null);
  assert.equal(risk({ do: 'keys', combo: 'enter' }, { window: { process: 'WhatsApp' } }), 'send');
  assert.equal(risk({ do: 'keys', combo: 'enter' }, { window: { process: 'notepad' } }), null);
  assert.equal(risk({ do: 'type', text: 'x' }, { window: { process: 'WindowsTerminal' } }), 'shell');
  assert.equal(risk({ do: 'keys', combo: 'delete' }, { window: { process: 'explorer' } }), 'delete');
});

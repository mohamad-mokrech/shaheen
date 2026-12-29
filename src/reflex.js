// Reflex: turns Arabic or English commands into actions with no model and no network.
const { intent, is, V } = require('./intent');
const DIAC = /[\u064B-\u065F\u0670\u0640]/g;
function norm(s) {
  return String(s || '').toLowerCase().replace(DIAC, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\p{L}\p{N}+#.@/:%-]+/gu, ' ').replace(/\s+/g, ' ').trim();
}
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twice: 2, once: 1, zero: 0,
  واحد: 1, اثنين: 2, اتنين: 2, تنين: 2, مرتين: 2, ثلاثه: 3, تلاته: 3, ثلاث: 3, تلات: 3, اربعه: 4, اربع: 4, خمسه: 5, خمس: 5, سته: 6, ست: 6, سبعه: 7, سبع: 7, ثمانيه: 8, تمانيه: 8, تسعه: 9, عشره: 10, عشر: 10, صفر: 0 };
const toNum = (w) => (/^\d+$/.test(w) ? +w : NUM[w]);

const APPS = { الحاسبه: 'calculator', 'اله حاسبه': 'calculator', حاسبه: 'calculator', المفكره: 'notepad', مفكره: 'notepad', الدفتر: 'notepad', كروم: 'chrome', 'جوجل كروم': 'chrome',
  ايدج: 'edge', بريف: 'brave', الاعدادات: 'settings', اعدادات: 'settings', الرسام: 'paint', رسام: 'paint', الملفات: 'file explorer', ملفات: 'file explorer', المستكشف: 'file explorer',
  وورد: 'word', اكسل: 'excel', بوربوينت: 'powerpoint', واتساب: 'whatsapp', واتس: 'whatsapp', تيليجرام: 'telegram', تلغرام: 'telegram', ديسكورد: 'discord', سبوتيفاي: 'spotify',
  الكاميرا: 'camera', الصور: 'photos', الساعه: 'clock', الطقس: 'weather', التقويم: 'calendar', المتجر: 'microsoft store', 'فيجوال ستوديو كود': 'visual studio code', فوتوشوب: 'photoshop',
  ملفاتي: 'file explorer', 'الاله الحاسبه': 'calculator', 'اله الحاسبه': 'calculator', 'نوت باد': 'notepad', نوتباد: 'notepad', 'فايل اكسبلورر': 'file explorer', الكالكوليتر: 'calculator', تيمز: 'teams', 'غوغل كروم': 'chrome', البينت: 'paint', سيتينغز: 'settings', السيتينغز: 'settings'  , الوورد: 'word',  زوم: 'zoom', ستيم: 'steam', فايرفوكس: 'firefox', اوتلوك: 'outlook', بلندر: 'blender', 'افتر افكتس': 'after effects',
  explorer: 'file explorer', 'my files': 'file explorer', files: 'file explorer', store: 'microsoft store', calc: 'calculator', 'vs code': 'visual studio code' };
const SITES = { youtube: 'youtube.com', يوتيوب: 'youtube.com', google: 'google.com', جوجل: 'google.com', غوغل: 'google.com', gmail: 'mail.google.com', جيميل: 'mail.google.com', github: 'github.com',
  facebook: 'facebook.com', فيسبوك: 'facebook.com', instagram: 'instagram.com', 'فيس بوك': 'facebook.com', الفيس: 'facebook.com', نتفليكس: 'netflix.com', انستا: 'instagram.com', 'my gmail': 'mail.google.com', انستغرام: 'instagram.com', انستجرام: 'instagram.com', twitter: 'x.com', تويتر: 'x.com', wikipedia: 'wikipedia.org', ويكيبيديا: 'ar.wikipedia.org',
  netflix: 'netflix.com', نتفلكس: 'netflix.com', reddit: 'reddit.com', linkedin: 'linkedin.com', لينكدان: 'linkedin.com', maps: 'maps.google.com', الخرائط: 'maps.google.com' };

// Arabic words people say for labels that are usually English on screen, and spoken forms of symbols.
const SAME = [['save', 'حفظ', 'احفظ'], ['send', 'ارسال', 'ارسل', 'ابعت'], ['file', 'ملف'], ['edit', 'تحرير', 'تعديل'], ['view', 'عرض'], ['settings', 'اعدادات', 'الاعدادات'], ['search', 'بحث', 'find'],
  ['close', 'اغلاق', 'اغلق', 'سكر'], ['cancel', 'الغاء'], ['ok', 'موافق', 'تمام'], ['yes', 'نعم'], ['no', 'لا'], ['delete', 'حذف', 'امسح'], ['back', 'رجوع', 'السابق'], ['next', 'التالي'], ['home', 'الرئيسيه'],
  ['new', 'جديد'], ['open', 'فتح'], ['help', 'مساعده'], ['print', 'طباعه'], ['copy', 'نسخ'], ['paste', 'لصق'], ['share', 'مشاركه'], ['download', 'تنزيل', 'تحميل'], ['format', 'تنسيق'],
  ['sign in', 'تسجيل الدخول', 'log in', 'login'], ['menu', 'القائمه', 'قائمه'], ['add', 'اضافه'], ['new tab', 'تبويب جديد', 'add new tab'], ['bold', 'غامق'], ['play', 'تشغيل'], ['pause', 'ايقاف مؤقت'],
  ['plus', '+', 'زائد', 'زايد', 'جمع'], ['minus', '-', 'ناقص', 'طرح'], ['multiply by', 'times', '×', 'ضرب', 'x', 'multiply'], ['divide by', 'divide', 'divided by', '÷', '/', 'قسمه', 'تقسيم'], ['equals', '=', 'يساوي', 'equal'], ['clear', 'مسح'],
  ['zero', '0', 'صفر'], ['one', '1', 'واحد'], ['two', '2', 'اثنين', 'تنين', 'اتنين'], ['three', '3', 'ثلاثه', 'تلاته'], ['four', '4', 'اربعه'], ['five', '5', 'خمسه'], ['six', '6', 'سته'], ['seven', '7', 'سبعه'], ['eight', '8', 'ثمانيه', 'تمانيه'], ['nine', '9', 'تسعه']];
const SAMEMAP = new Map();
for (const g of SAME) { const n = g.map((x) => norm(x) || x); for (const x of n) SAMEMAP.set(x, [...new Set([...(SAMEMAP.get(x) || []), ...n])]); }

const KEYWORDS = { enter: 'enter', انتر: 'enter', ادخال: 'enter', escape: 'esc', esc: 'esc', اسكيب: 'esc', tab: 'tab', تاب: 'tab', space: 'space', مسافه: 'space', backspace: 'backspace', delete: 'delete', control: 'ctrl', ctrl: 'ctrl', كنترول: 'ctrl', شيفت: 'shift', shift: 'shift',
  alt: 'alt', الت: 'alt', windows: 'win', win: 'win', ويندوز: 'win', up: 'up', down: 'down', left: 'left', right: 'right', فوق: 'up', تحت: 'down', يسار: 'left', يمين: 'right', home: 'home', end: 'end', 'page up': 'pageup', 'page down': 'pagedown' };

const SHORT = [
  [/^(copy|انسخ|نسخ)( (this|that|it|هاد|هذا))?$/, 'ctrl+c'], [/^(paste|الصق|لصق)( (this|that|it|هاد|هذا|هون|هنا))?$/, 'ctrl+v'], [/^(cut|قص)$/, 'ctrl+x'],
  [/^(undo|تراجع|رجع اخر شي)( (this|that|it))?$/, 'ctrl+z'], [/^(redo|اعاده|كرر)$/, 'ctrl+y'], [/^(select all|حدد الكل|تحديد الكل|علم الكل)$/, 'ctrl+a'], [/^(save|احفظ|حفظ)( (this|it|the file|الملف|هاد|هذا))?$/, 'ctrl+s'],
  [/^((open )?(a )?new tab|(افتح )?(تبويب|تاب) جديد(ه)?)$/, 'ctrl+t'], [/^(close (the |this )?tab|(سكر|اغلق) ال(تبويب|تاب))$/, 'ctrl+w'], [/^(go back|back|ارجع|رجوع|ارجع لورا)$/, 'alt+left'], [/^(go forward|forward)$/, 'alt+right'],
  [/^(refresh|reload|حدث|حدث الصفحه|تحديث)( (the |this )?page)?$/, 'f5'], [/^(show (the )?desktop|(اعرض|ورجيني|فرجيني|اظهر) سطح المكتب)$/, 'win+d'], [/^(switch (window|app)s?|بدل النافذه|بدل التطبيق)$/, 'alt+tab'],
  [/^(play|pause|play pause|resume music|(شغل|وقف) الموسيقي|(شغل|وقف) الاغنيه)$/, 'playpause'], [/^(next (song|track)|الاغنيه (التاليه|الجايه))$/, 'next'], [/^(previous (song|track)|الاغنيه السابقه)$/, 'previous'],
  [/^(delete (the )?last word|(امسح|شيل) اخر كلمه)$/, 'ctrl+backspace'], [/^(طفي|سكت) الصوت$/, 'mute'], [/^(mute|unmute|اكتم|كتم)( (the )?(sound|volume|الصوت))?$/, 'mute'], [/^(take a )?(screenshot|snip)$|^(خذ|خد) (لقطه|سكرين شوت|صوره)( (للشاشه|شاشه))?$/, 'win+shift+s'],
];

const POLITE = /^(please|first|اول شي|فيك|فيكي|فيكن|بتقدر|ليك|خلينا|عمول معروف|اعمل معروف|بدي منك|بدي ياك|can you|could you|would you|hey|ok|okay|now|just|shaheen|شاهين|يا شاهين|لو سمحت|من فضلك|بدي|بدي اياك|ممكن|هلا|هلق|يلا|طيب|بليز)\s+/;
const AFTER = /\s+(?:لو سمحت[يو]?|من فضلك|بليز|[إا]ذا بتريد|عمول معروف|شكر[اًا]+|please|thanks|thank you)$/i;
// Spoken Levantine forms of the verbs below: "فتحلي", "تفتحلي" and "افتحيلي" are all "افتح".
const FORMS = [[/^[اتن]?فتا?ح[يو]?(لي|لنا)?$/, 'افتح'], [/^[اتن]?سكر[يو]?(لي|لنا)?$/, 'سكر'], [/^[اتن]?سكر[يو]?(لي|لنا)?(ها|ه)$/, 'سكر هاد'], [/^[اتن]?كب[وا]?س[ي]?(لي)?$/, 'اكبس'], [/^[اتن]?ضغا?ط[ي]?(لي)?$/, 'اضغط'],
  [/^[تن]?شغل[ي]?(لي|لنا)?$/, 'شغل'], [/^(رجاع|رجعلي|رجعي|ارجعي|ترجع|رجعني)$/, 'ارجع'], [/^(اطفي|طفي|تطفي|طفيلي)$/, 'طفي'], [/^(عليلي|تعلي)$/, 'علي'], [/^(وطيلي|توطي|واطي)$/, 'وطي'], [/^(اكتبي|تكتب)$/, 'اكتب'],
  [/^(انسخي|انسخه|انسخها)$/, 'انسخ'], [/^(الصقي|الصقه|الصقها|لزق|لزقه|لزقها)$/, 'الصق'], [/^(نزلي|نزللي|تنزل|انزلي)$/, 'انزل'], [/^(طلعي|طلعلي|تطلع|اطلعي)$/, 'اطلع']];
function spoken(r) { const i = r.search(/\s|$/), w = norm(r.slice(0, i)), f = FORMS.find(([re]) => re.test(w)); return f ? f[1] + r.slice(i) : r; }
const THIS = (n) => n.replace(/(^| )(هيدا|هيدي|هيده|هاي|هدا|هادا|هادي)(?= |$)/g, '$1هاد').replace(/(^| )هال(?=\S{2})/g, '$1ال').replace(/(^| )عال(?=\S{2})/g, '$1علي ال');
// Asking for something to be composed, not dictated; and things that live on the PC rather than on the web.
const COMPOSE = /^(?:an? |me |some |something|about |شي |عن |لي )|^(?:short |قصه |مقال|ايميل|اميل|رساله|رد |نص |جمله |جملتين|سطر |سطرين|كم سطر|شعر|قصيده|ملخص|تلخيص|وصف |اعلان|دعوه |نكته|مقدمه|فقره|تعليق|بوست|كود |جواب|email|message|letter|reply|paragraph|essay|poem|story|code |sentence|summary|joke|greeting|caption|description )|(?:^| )(?:بدل|مكان) (?:ال|كل )|(?:^| )instead of (?:the|this|that) /, MINE = /(^| )(ال)?(ملف|ملفات|صوره|صور|مجلد|فولدر|ايميل|ايميلات|رساله|زر|file|files|folder|photo|email|emails|message)(ي|ات)?( |$)/;
const WHICH = /(^| )(ال)?(اول|اولي|تاني|تانيه|تالت|تالته|اخير|اخيره|ازرق|زرقا|احمر|حمرا|اخضر|خضرا|اصفر|صفرا|كبير|كبيره|صغير|صغيره|first|second|third|last|blue|red|green|yellow|big|small)( |$)/;
const words = (s) => String(s || '').split(' ').length;
/** Understood, but more likely a request to think about than a direct command. The model decides if there is one. */
function unsure(raw, a) {
  if (!a) return false; const n = norm(raw);
  if (a.do === 'type') return /(^| )(اكتبلي|كتبلي|تكتبلي|كتابلي|write me)( |$)/.test(n) || COMPOSE.test(norm(a.text));
  if (a.do === 'open') return words(a.app) > 3 || (!app(a.app) && /(^| )(ال)?(اغنيه|اغاني|فيديو|فيلم|مسلسل|song|video|movie|something|شي)( |$)/.test(a.app)); if (a.do === 'window') return words(a.title) > 3; if (a.target) return words(a.target) > 4 || WHICH.test(n);
  return a.do === 'url' && /search/.test(a.url) && MINE.test(n);
}

const VERBS = '(?:open|launch|start|click|double|right|press|tap|hit|type|write|search|google|scroll|close|minimi[sz]e|maximi[sz]e|switch|go|show|hide|copy|paste|cut|save|undo|redo|select|mute|turn|volume|wait|point|where|circle|clear|play|pause|next|snap|put|focus|refresh|take|افتح|شغل|اكبس|اضغط|انقر|دوس|كبس|اكتب|ابحث|دور|فتش|انزل|اطلع|نزل|طلع|سكر|اغلق|صغر|كبر|روح|انتقل|بدل|ورجيني|فرجيني|وين|اين|دلني|انسخ|الصق|قص|احفظ|تراجع|حدد|اكتم|علي|وطي|ارفع|اخفض|انتظر|استني|نظف|ارجع|حدث|خذ|خد|رقم|طفي|ابعت|ابعتلي|ارسل|رد|حط|لاقي|لاقيلي|قلي|قللي|خبرني|احسب|احسبلي|لخص|لخصلي|ترجم|ترجملي|اقرا|اقرالي|اعمل|اعملي|جيب|جيبلي|اختار|امسح|شيل|فتح|فتحلي|افتحلي|سكرلي|سكرها|سكره|شغللي|اكتبلي|كبوس|send|tell|reply|read|summari[sz]e|translate|calculate|delete|make|pick|choose)';
const SPLIT = new RegExp(`\\s*(?:[,،;؛]|\\.(?=\\s)|\\n)\\s*(?:(?:and then|and|then|بعدين|بعدها|ثم)\\s+)?(?=${VERBS})|\\s+(?:and then|then|and|وبعدين|بعدين|وبعدها|بعدها|ثم)\\s+(?=${VERBS})|\\s+و(?=${VERBS}(?:\\s|$))`, 'iu');

// Quoted text is never split and never normalised.
function clauses(text) {
  const held = [];
  const t = String(text).replace(/(["“”«])([^"“”»]*)(["“”»])/g, (_, a, q) => `\u0001${held.push(q) - 1}\u0001`);
  const cut = t.split(/(\s+)/); for (let i = 2; i < cut.length; i++) { const x = norm(cut[i]); if (/^و./.test(x) && (is(x.slice(1), 'OPEN', 'GO', 'CLOSE', 'SAVE', 'COPY', 'PASTE', 'PRINT', 'MUTE') || SEARCH.test(x.slice(1)) || CLICK.test(x.slice(1)))) cut[i] = '\n' + cut[i].replace(/^\s*و/, ''); }
  return cut.join('').split(/\n/).flatMap((x) => x.split(SPLIT)).map((c) => c && c.trim().replace(/[.!؟?،,]+$/, '')).filter(Boolean)
    .map((c) => ({ raw: c.replace(/\u0001(\d+)\u0001/g, (_, i) => held[i]), quoted: /\u0001/.test(c) }));
}

function strip(n) { let p; do { p = n; n = n.replace(POLITE, ''); } while (n !== p); return n; }
const label = (s) => s.replace(/^(on|the|a|علي|ع|عال|زر|كبسه|button)\s+/g, '').replace(/^(the|ال?زر|كبسه)\s+/, '').replace(/\s+(button|link|tab|icon|field|box)$/, '').trim();

const WHY = /^(\S+(?: \S+){1,6}?) (?:يا معلم )?(?:خلينا|خليني|بدي|عندي|مشان|عشان|لحتي|لانو?|قبل ما|مو سامع|مش سامع|ما عم|so i can|because|i need to|i want to)(?: .+)$/;
const bare = (t) => t.replace(/^(?:علي|ع|في|ب|ل|الي|to|the|my|on)\s+/, '').replace(/^(?:ع|ب|ل)?ال(?=.{3})/, '').trim();
const ALIAS = new Map(); for (const [k, v] of Object.entries(APPS)) { ALIAS.set(k, v); ALIAS.set(bare(k), v); }
const plain = (t) => t.replace(/^(?:برنامج|تطبيق|app)\s+/, '').replace(/^عال(?=.{3})/, 'ال'); const app = (t) => { t = plain(t); return ALIAS.get(t) || ALIAS.get(bare(t)) || (/^(calculator|notepad|chrome|edge|brave|word|excel|powerpoint|spotify|whatsapp|telegram|discord|paint|settings|file explorer|firefox|camera|photos|outlook|teams|steam)$/.test(bare(t)) ? bare(t) : close(bare(t))); };
// "تيليغرام" for "تلغرام": names from another language get spelled many ways.
const close = (t) => { if (t.length < 5 || t.includes(' ')) return null; let best = null, top = 0.77; for (const [k, v] of ALIAS) { if (Math.abs(k.length - t.length) > 2) continue; const s = 1 - lev(t, k) / Math.max(t.length, k.length); if (s > top) { top = s; best = v; } } return best; };
const web = (t) => site(t) || site(bare(t)) || site(bare(t).replace(/^(?:ع|ب)(?=[\u0600-\u06ff]{4})/, ''));
const SEARCH = V('بحا?ث|فتش|دور|سيرش|جوجل|غوغل'), PLACE = /^(?:عال|بال|ع|ب|علي |في |on |in )?(يوتيوب|جوجل|غوغل|ويكيبيديا|youtube|google|wikipedia)$/;
const CLICK = V('كب[وا]?س|ضغا?ط|نقا?ر|دوس'), CLICKS = /^(كليك|كبسه|نقره|كليكه)$/;
/** Commands with a name in them: open, go to, close, search, click. Undefined means "not one of these". */
function named(n) {
  const w = n.split(' '), v = w[0], rest = w.slice(1).join(' '); if (!rest) return;
  if (is(v, 'OPEN', 'GO', 'SHOW', 'UP', 'PUT') || v === 'check') { const t = rest.replace(/^(?:(?:up|me|to|back|on|the)\s+)+/, ''); if (app(t)) return { do: 'open', app: app(t) }; if (web(t)) return { do: 'url', url: web(t) }; if (/[\u0600-\u06ff]/.test(v) && is(v, 'GO', 'SHOW', 'UP') && !is(v, 'OPEN')) return /^(وين|اين)$/.test(v) ? undefined : /^(?:ورجيني|فرجيني)$/.test(v) ? undefined : null; }
  if (is(v, 'CLOSE') && app(rest)) return { do: 'window', op: 'close', title: app(rest) };
  if (SEARCH.test(v)) {
    let q = w.slice(1), at = null; const i = q.findIndex((x) => PLACE.test(x)); if (i === 0 || (i > 0 && i === q.length - 1)) { at = q[i].match(PLACE)[1]; q.splice(i, 1); if (i && /^(علي|في|ع|ب)$/.test(q[i - 1] || '')) q.splice(i - 1, 1); }
    if (/^(علي|عن|ع)$/.test(q[0])) q.shift(); else if (/^عا./.test(q[0] || '')) q[0] = q[0].slice(1); return q.length ? search(at || 'google', q.join(' ')) : null;
  }
  const dbl = /^(دبل كليك|double click)\s+|\s(مرتين|دبل)(?=\s|$)/, m = n.replace(dbl, ' ').trim().split(' ');
  if (/^(دبل كليك)/.test(n) || CLICK.test(m[0]) || CLICKS.test(m[0])) {
    let q = /^(دبل كليك)/.test(n) ? m : m.slice(1), a = { do: 'click' }; if (dbl.test(n)) a.count = 2; if (/^(يمين|اليمين)$/.test(q[0]) && q.length > 1) { a.button = 'right'; q = q.slice(1); }
    let t = q.join(' ').replace(/^(?:علي|ع)\s+/, '').replace(/^عال(?=\S)/, 'ال').replace(/^(?:ال|ع)?(?:زر|كبسه|كلمه)\s+/, ''); if (!t) return null;
    if (!a.button && !a.count) { const k = combo(t); if (k) return { do: 'keys', combo: k }; } const h = t.match(/^(?:رقم )?(\d{1,3})$/); if (h && /رقم/.test(t)) return { ...a, hint: +h[1] };
    return { ...a, target: t };
  }
}

function one(raw) {
  // Strip politeness from the original text too, so typed text keeps its case and punctuation.
  let r = raw.trim(), q; do { q = r; r = r.replace(POLITE, '').replace(new RegExp(POLITE.source, 'i'), ''); } while (r !== q);
  if (!/^(?:type|write|enter|[اأ]?كتب)/i.test(r)) r = r.replace(AFTER, '').replace(/\s+(?:لو سمحت[يو]?|بليز|please)(?=\s)/gi, ''); r = spoken(r);
  const n = THIS(strip(norm(r))); let m;
  if (!n) return null;
  for (const [re, k] of SHORT) if (re.test(n)) return { do: 'keys', combo: k };
  if ((m = r.match(/^(?:type|write|enter|[اأ]?كتب(?:لي)?)\s+(?:in\s+)?([\s\S]+)$/i))) return { do: 'type', text: m[1] };
  if (/^(show|label|ورجيني|فرجيني|اعرض|اظهر)( me)?( all)?( the)? (numbers|labels|hints|everything|ارقام|الارقام|كل شي)$/.test(n) || /^(numbers|labels|hints|ارقام|الارقام)$/.test(n)) return { do: 'hints' };
  if (/^(clear|hide|نظف|امسح|اخفي|شيل)( the)?( screen| drawings| numbers| labels| hints| الرسم| الشاشه| الارقام| الدوائر)?$/.test(n)) return { do: 'clear' };
  if ((m = n.match(/^(?:number|رقم)?\s*(\d{1,3})$/))) return { do: 'click', hint: +m[1] };
  const known = intent(n); if (known) return known;
  // "افتح الاكسل بدي شوف المصاريف": the reason after the command is not part of it. Only for harmless commands understood in full.
  if ((m = n.match(WHY))) { const h = intent(m[1]) || named(m[1]); if (h && (h.do === 'scroll' || (h.do === 'window' && h.op !== 'close') || (h.do === 'open' && app(h.app)) || (h.do === 'url' && !/search/.test(h.url)) || (h.do === 'keys' && !/ctrl\+[wx]$/.test(h.combo)))) return h; }
  const slot = named(n); if (slot !== undefined) return slot;
  if ((m = n.match(/^(?:where(?: is| are)?|point (?:to|at)|circle|show me|find|وين|اين|دلني علي|دلني ع|ورجيني|فرجيني|دور علي زر)\s+(?:is |are )?(.+)$/))) return { do: 'point', target: label(m[1]) };

  if ((m = n.match(/^(?:search|google|look up|ابحث|دور|فتش|سيرش)\s+(?:(?:on|in|في|ب|علي|ع)\s*)?(youtube|google|wikipedia|يوتيوب|جوجل|غوغل|ويكيبيديا)\s+(?:for|عن|علي)\s+(.+)$/)))
    return search(m[1], m[2]);
  if ((m = n.match(/^(?:search|google|look up|ابحث|دور|فتش|سيرش)\s+(?:for |عن |علي )?(.+?)(?:\s+(?:on|in|في|علي|ع|ب)\s*(youtube|google|wikipedia|يوتيوب|جوجل|غوغل|ويكيبيديا))?$/))) return search(m[2] || 'google', m[1]);

  if ((m = n.match(/^(?:scroll|مرر)(.*)$/))) {
    const rest = m[1], w = rest.split(' ').map(toNum).find((x) => x !== undefined);
    const dir = /\b(up|top)\b|فوق|لاعلي/.test(rest) || /^(اطلع|طلع)/.test(n) ? 'up' : /\bleft\b|يسار/.test(rest) ? 'left' : /\bright\b|يمين/.test(rest) ? 'right' : 'down';
    if (/\b(top|bottom|end)\b|للاخر|الاخر|لاول/.test(rest)) return { do: 'keys', combo: dir === 'up' || /لاول/.test(rest) ? 'ctrl+home' : 'ctrl+end' };
    return { do: 'scroll', dir, amount: w || (/(lot|كتير|كثير)/.test(rest) ? 20 : /(little|bit|شوي)/.test(rest) ? 3 : 7) };
  }
  if ((m = n.match(/^(?:turn |put )?(?:the )?(?:volume|sound)?\s*(up|down)(?: the)?(?: volume| sound)?(?: by)?\s*(\d+)?$/)) && /volume|sound/.test(n)) return { do: 'keys', combo: 'volume' + m[1], times: Math.ceil((+m[2] || 10) / 2) };
  if ((m = n.match(/^(علي|ارفع|زيد|وطي|اخفض|نزل)\s+(?:ال)?صوت(?:\s+(\d+))?/))) return { do: 'keys', combo: /علي|ارفع|زيد/.test(m[1]) ? 'volumeup' : 'volumedown', times: Math.ceil((+m[2] || 10) / 2) };
  if ((m = n.match(/^(?:wait|انتظر|استني)\s*(?:for )?(\S+)?/))) return { do: 'wait', ms: Math.min(15, toNum(m[1]) || 1) * 1000 };

  const WIN = '(?:it|this|that|window|the window|this window|النافذه|الشباك|هاد|هذا)';
  for (const [op, re] of [['minimize', 'minimi[sz]e|صغر'], ['maximize', 'maximi[sz]e|كبر'], ['close', 'close|quit|exit|سكر|اغلق']]) {
    if ((m = n.match(new RegExp(`^(?:${re})(?:\\s+(.+))?$`)))) return /^الشاشه$/.test(m[1]) ? (op === 'close' ? null : { do: 'window', op }) : { do: 'window', op, ...(m[1] && !new RegExp(`^${WIN}$`).test(m[1]) ? { title: APPS[m[1]] || m[1].replace(/^the /, '') } : {}) };
  }
  if ((m = n.match(/^(?:snap|put|move|حط|انقل)\s+(?:(.+?)\s+)?(?:to |on )?(?:the )?(?:ع |علي )?(left|right|اليسار|اليمين|يسار|يمين)$/))) return { do: 'window', op: /left|يسار/.test(m[2]) ? 'left' : 'right', ...(m[1] && !new RegExp(`^${WIN}$`).test(m[1]) ? { title: APPS[m[1]] || m[1] } : {}) };
  if ((m = n.match(/^(?:switch to|go to|focus(?: on)?|انتقل (?:الي|ل)|روح (?:علي|ع|ل)|بدل (?:علي|ل))\s*(.+)$/))) {
    const t = m[1]; if (site(t)) return { do: 'url', url: site(t) };
    return { do: 'open', app: APPS[t] || t, existing: true };
  }
  if ((m = n.match(/^(?:open|launch|start|run|افتح(?:لي)?|شغل(?:لي)?)\s+(?:up |the |an |a |تطبيق |برنامج |موقع )?(.+)$/))) {
    const t = m[1].replace(/ (app|website|site)$/, '').replace(/^ال(?=(واتساب|يوتيوب|جيميل|فيسبوك|انستغرام|انستجرام|كروم|سبوتيفاي|تلغرام|وورد|اكسل)$)/, ''); if (site(t)) return { do: 'url', url: site(t) };
    return { do: 'open', app: APPS[t] || t };
  }
  if ((m = n.match(/^(double[ -]?click|right[ -]?click|click|press|tap|hit|select|اكبس|اضغط|انقر|دوس|كبس)\s*(.*)$/))) {
    let rest = m[2], a = { do: 'click' };
    if (/double/.test(m[1]) || /^(مرتين|دبل)|\s(مرتين|twice)$/.test(rest)) { a.count = 2; rest = rest.replace(/^(مرتين|دبل)\s*|\s(مرتين|twice)$/, ''); }
    if (/right/.test(m[1]) || /^(يمين )(علي|ع)/.test(rest)) { a.button = 'right'; rest = rest.replace(/^يمين\s+/, ''); }
    const t = label(rest);
    if (/^(press|hit|اضغط|اكبس|كبس|دوس)/.test(m[1]) || /\+/.test(t)) { const k = combo(t); if (k) return { do: 'keys', combo: k }; }
    if ((m = t.match(/^(?:number |رقم )(\d{1,3})$/))) return { ...a, hint: +m[1] };
    return t ? { ...a, target: t } : null;
  }
  return null;
}
function combo(t) {
  const direct = KEYWORDS[t.replace(/ key$/, '')]; if (direct) return direct;
  const ks = t.replace(/\b(page) (up|down)\b/g, '$1$2').split(/[\s+]+/).filter((x) => x && x !== 'key' && x !== 'and');
  if (ks.length === 1) return /^f\d{1,2}$/.test(ks[0]) || /^page(up|down)$/.test(ks[0]) ? ks[0] : null;
  const out = ks.map((k) => KEYWORDS[k] || (/^[a-z0-9]$|^f\d{1,2}$|^page(up|down)$/.test(k) ? k : null));
  return out.length && out.every(Boolean) && /^(ctrl|alt|shift|win)$/.test(out[0]) ? out.join('+') : null;
}
function site(t) { if (SITES[t]) return 'https://' + SITES[t]; return /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/.test(t) ? (/^https?:/.test(t) ? t : 'https://' + t) : null; }
function search(where, q) {
  const e = encodeURIComponent(q);
  return { do: 'url', url: /youtube|يوتيوب/.test(where) ? `https://www.youtube.com/results?search_query=${e}` : /wiki|ويكي/.test(where) ? `https://${/[\u0600-\u06ff]/.test(q) ? 'ar' : 'en'}.wikipedia.org/w/index.php?search=${e}` : `https://www.google.com/search?q=${e}` };
}

/** Returns one step per clause; `action` is null when reflex does not understand it. */
function parse(text) { return clauses(text).map(({ raw, quoted }) => { const action = one(raw); return { text: raw, action, ...(!quoted && unsure(raw, action) ? { unsure: true } : {}) }; }); }

// ---------- Matching words to things on screen ----------
function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
function score(want, name) {
  if (!name || !want) return 0;
  if (name === want) return 100;
  const w = want.split(' '), k = name.split(' ');
  if (name.startsWith(want + ' ')) return 90 - Math.min(20, k.length - w.length);
  if (w.every((x) => k.includes(x))) return 78 - Math.min(20, k.length - w.length);
  if (want.length > 2 && w.every((x) => x.length > 2 && k.some((y) => y.startsWith(x)))) return 66 - Math.min(15, k.length - w.length);
  if (want.length > 3) { const s = 1 - lev(want, name) / Math.max(want.length, name.length); if (s > 0.72) return s * 70; }
  return 0;
}
function variants(t) { const n = norm(t) || t, bare = n.replace(/^ال/, ''); return [...new Set([n, bare, ...(SAMEMAP.get(n) || []), ...(SAMEMAP.get(bare) || [])])]; }
const CLICKY = { button: 6, menuitem: 6, hyperlink: 5, tabitem: 5, checkbox: 5, radiobutton: 5, splitbutton: 5, edit: 4, combobox: 4, listitem: 3, treeitem: 3, document: -10 };
function match(target, elements) {
  let best = null, top = 0; const vs = variants(target);
  for (const e of elements) {
    if (e.enabled === false) continue;
    const name = norm(e.name) || String(e.name || '').trim(); let s = 0;
    for (let i = 0; i < vs.length; i++) s = Math.max(s, score(vs[i], name) - (i > 1 ? 1 : 0));
    if (s > 0) s += CLICKY[e.role] || 0;
    if (s > top) { top = s; best = e; }
  }
  return top >= 50 ? best : null;
}
function matchName(want, list, key = 'name') {
  let best = null, top = 0; const n = norm(want);
  for (const x of list) { const s = score(n, norm(x[key])) - norm(x[key]).length * 0.05 - (/uninstall|readme|help/i.test(x[key]) ? 30 : 0); if (s > top) { top = s; best = x; } }
  return top >= 45 ? best : null;
}

// ---------- What needs a yes first ----------
const RISK = /\b(send|submit|post|publish|tweet|reply all|delete|remove|erase|discard|empty (the )?recycle|format|uninstall|reset|buy|pay|purchase|place order|order now|checkout|check out|subscribe|transfer|confirm|sign out|log ?out|shut ?down|restart|don.?t save|block|unfriend|accept)\b|(^|\s)(ال)?(ارسال|ارسل|نشر|انشر|حذف|احذف|ازاله|افراغ|شراء|اشتري|دفع|ادفع|تحويل|تاكيد|اشتراك|الغاء التثبيت|تسجيل الخروج|ايقاف التشغيل|اعاده التشغيل|عدم الحفظ|قبول)(\s|$)/i;
const CHAT = /whatsapp|telegram|discord|slack|teams|messenger|outlook|olk|signal|thunderbird|chatgpt|claude/i;
const SHELL = /^(windowsterminal|cmd|powershell|pwsh|conhost|wezterm-gui|alacritty|mintty|regedit|mmc)$/i;
const MAILWEB = /gmail|outlook|messenger|whatsapp|telegram|slack|discord|inbox|instagram|البريد|محادث/i;
/** Why this action needs review, or null. ctx: {element, window, focused} */
function risk(a, ctx = {}) {
  const w = ctx.window || {}, name = norm(ctx.element ? ctx.element.name : a.target);
  if ((a.do === 'click' || a.do === 'drag') && RISK.test(name)) return 'press';
  if (a.do === 'click' && ctx.unseen) return 'blind';
  const talks = CHAT.test(w.process || '') || MAILWEB.test(w.title || '');
  if (a.do === 'keys') {
    const k = String(a.combo).toLowerCase().replace(/\s/g, '');
    if (/(^|\+)enter$/.test(k) && talks) return 'send';
    if (/(^|\+)enter$/.test(k) && SHELL.test(w.process || '')) return 'shell';
    if (/(^|\+)(delete|del)$/.test(k) && /explorer/i.test(w.process || '') || k === 'shift+delete') return 'delete';
    if (/^(ctrl\+)?d$/.test(k) && /explorer/i.test(w.process || '')) return 'delete';
    if (/^win\+r$/.test(k)) return 'shell';
  }
  if (a.do === 'type') {
    if (SHELL.test(w.process || '')) return 'shell';
    if (/\n/.test(a.text || '') && talks) return 'send';
  }
  return null;
}
module.exports = { norm, parse, clauses, match, matchName, score, risk, variants };

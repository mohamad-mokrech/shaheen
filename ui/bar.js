import { Voice } from './voice.js'; import { doing, reading, write } from './words.js';
const $ = (i) => document.getElementById(i), api = window.shaheen, root = $('root'), panel = $('breast');
const T = {
  ar: { ph: 'احكي أو اكتب شو بدك', listening: 'عم اسمعك', working: 'عم اشتغل', did: 'خلصت', ask: 'ناطر جوابك', stop: 'إيقاف', stopTip: 'أو اضغط Esc مرتين', send: 'إرسال', reply: 'آخر رد', mark: 'نسخة فحص', parts: ['عام', 'الصوت', 'الذكاء'], keyhint: 'من أي مكان: % لتحكي، ومرتين Esc للإيقاف.', eye: 'تشغيل أو إيقاف الاستماع', gear: 'الإعدادات', fold: 'تصغير', lang: 'لغة الكلام',
    tryT: 'جرّب واحدة من هدول', tries: ['افتح الحاسبة وبعدين اكبس على 7 وبعدين اكبس على زائد وبعدين اكبس على 5 وبعدين اكبس على يساوي', 'ورجيني الأرقام', 'ابحث عن فيروز على يوتيوب', 'افتح المفكرة واكتب مرحبا'],
    unknown: ['ما فهمت: «%»', 'جرّب أمر مباشر مثل «افتح» أو «اكبس على». للمهام المفتوحة، وصّل موديل من الإعدادات.'], notfound: ['ما لقيت «%» على الشاشة', 'قول «ورجيني الأرقام» وبعدين قول رقم العنصر.'], noapp: ['ما لقيت برنامج اسمه «%»', 'جرّب اسمه متل ما بيظهر بقائمة ابدأ.'], nowin: ['ما في نافذة مفتوحة اسمها «%»', ''], nowindow: ['ما في نافذة أشتغل عليها', 'افتح برنامج وجرّب مرة تانية.'], nohint: ['ما في رقم % على الشاشة', 'قول «ورجيني الأرقام» لتشوفهم.'],
    password: ['هاد حقل كلمة سر', 'اكتبها بنفسك، وأنا بكمّل بعدها.'], private: ['هاد تطبيق خاص', 'شاهين ما بيقرأ برامج كلمات السر وما بيتحكم فيها.'], declined: ['تمام، ما عملتها', ''], offline: ['ما قدرت أوصل لـ %', 'تأكد من الإنترنت أو إن الموديل المحلي شغّال.'], badkey: ['مفتاح API مرفوض', 'حط مفتاح صحيح بالإعدادات.'], noplan: ['هالحساب ما بيسمح باستعمال الاشتراك هون', 'جرّب حساب تاني، أو استعمل مفتاح API.'], badurl: ['العنوان مش مزبوط', 'لازم يبلّش بـ https، إلا إذا كان على جهازك.'], cancelled: ['ما كمل تسجيل الدخول', ''], model: ['الموديل رجّع خطأ', '%'], busy: ['خدمة الموديل مضغوطة هلق', 'جرّبت كم مرة وما زبط. المشكلة من عندهم، مش من حسابك. جرّب بعد شوي، أو اختار موديل تاني من الإعدادات.'], refused: ['الموديل رفض هالطلب', ''], toolong: ['وقفت بعد 40 خطوة', 'قسّم المهمة لأجزاء أصغر.'], failed: ['ما زبطت هالخطوة', '%'], quota: ['وصلت لحد الاستخدام', '%'], signin: ['لازم تسجّل دخولك أول', 'سجّل دخولك من الإعدادات أو من التطبيق الرسمي، وبعدها جرّب مرة تانية.'], noclaude: ['Claude Code مش منصّب', 'نصّبه وسجّل دخولك، أو اختار Gemini من الإعدادات.'], nogemini: ['Antigravity CLI مش منصّب', 'نصّبه وسجّل دخولك، أو اختار موديل تاني من الإعدادات.'], engine: ['محرّك التحكم ما اشتغل', 'سكّر شاهين وافتحه مرة تانية. إذا ضلّت المشكلة، تأكد إن برنامج الحماية مش مانع talon.exe.'], hotkey: ['كل الاختصارات محجوزة لبرامج تانية', 'اضغط على العين بداله.'],
    press: ['أكبس على «%»؟', 'هالخطوة ممكن ما فيك ترجع عنها.'], send: ['أبعت الرسالة؟', ''], delete: ['أحذف؟', 'رح ينحذف الشي المحدد.'], shell: ['أكتب بنافذة الأوامر؟', '%'], blind: ['أكبس على مكان بدون اسم؟', 'هالبرنامج ما بيعطي أسماء لأزراره، فما بقدر أتأكد شو بيعمل.'], takeover: ['أخذت الماوس، فوقّفت', 'بكمّل من نفس المكان وقت ما بدك.'], yes: 'نعم، كمّل', no: 'لا', resume: 'كمّل', end: 'خلص', stopped: 'وقفت.', steered: 'وصلني التعديل، بكمّل عليه.',
    v1: 'نزّل موديل الصوت', v2: 'الصوت بينفهم على جهازك وما بيطلع منه. بدنا ننزّل الموديل مرة وحدة من Hugging Face (%).', v3: 'نزّل الموديل', later: 'بعدين', vload: 'عم حضّر الموديل', verr: ['الصوت ما اشتغل', '%'], mic: ['ما قدرت أفتح المايك', 'اسمح لتطبيقات سطح المكتب باستخدامه من إعدادات الخصوصية بويندوز.'],
    set: { lang: 'لغة الواجهة', voiceModel: 'موديل الصوت', claudePlanModel: 'الموديل', geminiModel: 'الموديل', svc: 'الخدمة', model: 'الموديل', key: 'المفتاح', account: 'الحساب', state: 'الحالة', screenshots: 'إرسال صورة النافذة', localUrl: 'العنوان', customUrl: 'العنوان', localVision: 'الموديل بيشوف صور', customVision: 'الموديل بيشوف صور' },
    ways: { none: 'بدون', plan: 'اشتراكي', key: 'مفتاح API', local: 'على جهازي' }, waysees: { none: 'الأوامر المباشرة بتشتغل على جهازك بدون أي حساب. وصّل موديل للمهام المفتوحة والأسئلة.', local: 'الموديل بيشتغل على جهازك عن طريق Ollama أو LM Studio، وما بيطلع شي لبرّا.' },
    svcs: { chatgpt: 'ChatGPT', claudecode: 'Claude', gemini: 'Gemini', both: 'Claude، وGemini احتياط', openai: 'OpenAI', claude: 'Anthropic (Claude)', google: 'Google (Gemini)', custom: 'خدمة تانية متوافقة' },
    cg: { go: 'كمّل مع ChatGPT', why: 'بتفتح صفحة OpenAI بالمتصفح. بتسجّل دخولك هناك، وشاهين ما بيشوف كلمة سرك.', wait: 'كمّل تسجيل الدخول بالمتصفح', stuck: 'طلعت صفحة خطأ عند OpenAI؟ إذا مكتوب فيها إن مؤسستك (organization) مانعة هالتطبيق، فمدير حساب الشغل أو الجامعة هو اللي بيقدر يسمح فيه. اضغط إلغاء، وجرّب حسابك الشخصي أو مفتاح API.', cancel: 'إلغاء', out: 'فصل الحساب', using: 'عم تستعمل اشتراك ChatGPT', usage: 'إدارة الاستخدام', first: ['عم تستعمل اشتراك ChatGPT', 'استخدام شاهين للموديل بينحسب من اشتراكك. فيك تتابعه وتديره من إعدادات ChatGPT.'], ok: 'فهمت', untold: 'انفصل الحساب عن هالجهاز، بس ما قدرت أبلّغ OpenAI. افصل شاهين كمان من إعدادات ChatGPT.' },
    via: { claude: 'بيمرق عن طريق Claude Code، التطبيق الرسمي اللي نصّبته وسجّلت دخولك فيه. شاهين ما بيشوف حسابك.', gemini: 'بيمرق عن طريق Antigravity CLI، التطبيق الرسمي اللي نصّبته وسجّلت دخولك فيه. شاهين ما بيشوف حسابك.' }, how: 'طريقة التنصيب وتسجيل الدخول',
    k: { get: 'جيب مفتاح', check: 'افحص المفتاح', load: 'جيب الموديلات', busy: 'عم أفحص', good: 'شغّال. اختار الموديل.', none: 'ما لقيت موديلات هون.', del: 'امسح المفتاح', pick: 'افحص أول لتظهر الموديلات', cost: 'مزوّد المفتاح بيحاسبك حسب الاستخدام، غير عن أي اشتراك.' }, connect: 'وصّل اشتراكك أو مفتاحك',
    voices: { base: 'سريع (حوالي 200MB)', small: 'متوازن (حوالي 600MB)', turbo: 'الأدق (حوالي 1.6GB)' }, st: { ready: 'جاهز', signin: 'بدو تسجيل دخول', missing: 'مش منصّب', wait: 'عم أفحص' },
    sees: 'وقت المهام المفتوحة، نص النافذة النشطة وصورتها بينبعتوا لـ %. ومعهم آخر 6 أوامر من آخر ربع ساعة، والأشياء اللي طلبت من شاهين يتذكّرها عنك. الأوامر المباشرة بتضل على جهازك، إلا إذا ما لقى الشي لحاله فبيسأل الموديل.', kept: 'محفوظ ومشفّر', save: 'حفظ' },
  en: { ph: 'Say or type what you want', listening: 'Listening', working: 'Working', did: 'Done', ask: 'Waiting for your answer', stop: 'Stop', stopTip: 'Or press Esc twice', send: 'Send', reply: 'Last reply', mark: 'Test copy', parts: ['General', 'Voice', 'Thinking'], keyhint: 'From anywhere: % to talk, Esc twice to stop.', eye: 'Start or stop listening', gear: 'Settings', fold: 'Collapse', lang: 'Speech language',
    tryT: 'Try one of these', tries: ['Open calculator then click 7 then click plus then click 5 then click equals', 'Show numbers', 'Search YouTube for lofi beats', 'Open Notepad and type Hello'],
    unknown: ['I didn’t understand “%”', 'Try a direct command such as “open” or “click”. For open-ended tasks, connect a model in settings.'], notfound: ['I can’t find “%” on screen', 'Say “show numbers”, then say the item’s number.'], noapp: ['No app called “%”', 'Try its name as shown in the Start menu.'], nowin: ['No open window called “%”', ''], nowindow: ['There’s no window to work in', 'Open an app and try again.'], nohint: ['There’s no number % on screen', 'Say “show numbers” to see them.'],
    password: ['This is a password field', 'Type it yourself and I’ll carry on after.'], private: ['This app is private', 'Shaheen doesn’t read or control password managers.'], declined: ['OK, I left it', ''], offline: ['Can’t reach %', 'Check your connection, or that the local model is running.'], badkey: ['API key rejected', 'Enter a valid key in settings.'], noplan: ['This account can’t use its plan here', 'Try another account, or use an API key.'], badurl: ['That address won’t work', 'It must start with https, unless it is on this PC.'], cancelled: ['Sign-in wasn’t finished', ''], model: ['The model returned an error', '%'], busy: ['The model’s service is busy right now', 'I tried a few times. The trouble is on their side, not with your account. Try again soon, or choose another model in settings.'], refused: ['The model declined this request', ''], toolong: ['Stopped after 40 turns', 'Split the task into smaller parts.'], failed: ['That step didn’t work', '%'], quota: ['Usage limit reached', '%'], signin: ['Sign in first', 'Sign in from settings or in the official app, then try again.'], noclaude: ['Claude Code isn’t installed', 'Install it and sign in, or choose Gemini in settings.'], nogemini: ['Antigravity CLI isn’t installed', 'Install it and sign in, or choose another model in settings.'], engine: ['The control engine didn’t start', 'Quit Shaheen and open it again. If it still fails, check that your antivirus isn’t blocking talon.exe.'], hotkey: ['Other apps are using all the shortcuts', 'Click the eye instead.'],
    press: ['Press “%”?', 'You may not be able to undo this.'], send: ['Send the message?', ''], delete: ['Delete?', 'The selected item will be deleted.'], shell: ['Type in the command window?', '%'], blind: ['Click a spot with no name?', 'This app doesn’t name its buttons, so I can’t tell what it does.'], takeover: ['You took the mouse, so I paused', 'I can pick up where I left off.'], yes: 'Yes, go ahead', no: 'No', resume: 'Continue', end: 'End', stopped: 'Stopped.', steered: 'Got it. Adjusting.',
    v1: 'Download the voice model', v2: 'Your voice is understood on this PC and never leaves it. The model downloads once from Hugging Face (%).', v3: 'Download model', later: 'Not now', vload: 'Preparing the model', verr: ['Voice didn’t start', '%'], mic: ['Can’t open the microphone', 'Allow desktop apps to use it in Windows privacy settings.'],
    set: { lang: 'App language', voiceModel: 'Voice model', claudePlanModel: 'Model', geminiModel: 'Model', svc: 'Service', model: 'Model', key: 'Key', account: 'Account', state: 'Status', screenshots: 'Send window picture', localUrl: 'Address', customUrl: 'Address', localVision: 'Model accepts images', customVision: 'Model accepts images' },
    ways: { none: 'None', plan: 'My plan', key: 'API key', local: 'On this PC' }, waysees: { none: 'Direct commands work on this PC with no account. Connect a model for open-ended tasks and questions.', local: 'The model runs on this PC through Ollama or LM Studio, and nothing leaves it.' },
    svcs: { chatgpt: 'ChatGPT', claudecode: 'Claude', gemini: 'Gemini', both: 'Claude, Gemini as backup', openai: 'OpenAI', claude: 'Anthropic (Claude)', google: 'Google (Gemini)', custom: 'Another compatible service' },
    cg: { go: 'Continue with ChatGPT', why: 'Opens OpenAI’s page in your browser. You sign in there; Shaheen never sees your password.', wait: 'Finish signing in in your browser', stuck: 'Did OpenAI’s page show an error? If it says your organization restricts this app, only the admin of that work or school account can allow it. Press Cancel, then try your personal account or an API key.', cancel: 'Cancel', out: 'Disconnect', using: 'Using ChatGPT plan', usage: 'Manage usage', first: ['You’re using your ChatGPT plan', 'What Shaheen asks the model counts toward your plan. You can follow and manage it in ChatGPT settings.'], ok: 'Got it', untold: 'Disconnected on this PC, but OpenAI couldn’t be told. Disconnect Shaheen in ChatGPT settings too.' },
    via: { claude: 'Goes through Claude Code, the official app you installed and signed in to. Shaheen never sees your account.', gemini: 'Goes through Antigravity CLI, the official app you installed and signed in to. Shaheen never sees your account.' }, how: 'How to install and sign in',
    k: { get: 'Get a key', check: 'Check key', load: 'Get models', busy: 'Checking', good: 'It works. Choose a model.', none: 'No models found here.', del: 'Remove key', pick: 'Check first to see the models', cost: 'The key’s provider charges you by use, separately from any subscription.' }, connect: 'Connect your plan or key',
    voices: { base: 'Fast (about 200 MB)', small: 'Balanced (about 600 MB)', turbo: 'Most accurate (about 1.6 GB)' }, st: { ready: 'Ready', signin: 'Needs sign-in', missing: 'Not installed', wait: 'Checking' },
    sees: 'For open-ended tasks, the active window’s text and picture are sent to %, with your last 6 commands from the past 15 minutes and what you asked Shaheen to remember about you. Direct commands stay on this PC, unless Shaheen can’t find something and asks the model.', kept: 'Saved and encrypted', save: 'Save' },
};
let S = await api.settings(), t = T[S.lang], state = 'idle', view = null, steps = [], message = null, level = 0, now = '', flash = '', last = null, hideT, flashT;
const fill = (s, d) => String(s).replace('%', () => d ?? '');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const btn = (text, onclick, go) => el('button', { type: 'button', className: 'btn' + (go ? ' go' : ''), textContent: text, onclick });
const voice = new Voice({ api, onText: (m) => api.heard(m), onLevel: (v) => { level = v; }, onError: (e) => { message = { h: t.verr, d: e }; show('main'); } });

const TICK = { done: 'M4 10.5l4 4 8-9', failed: 'M5 5l10 10M15 5L5 15', stopped: 'M5 5l10 10M15 5L5 15', waiting: 'M10 9a1 1 0 1 0 .01 0', now: 'M10 2.5a7.5 7.5 0 1 1 0 15a7.5 7.5 0 1 1 0-15' };
function tick(s) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); g.setAttribute('viewBox', '0 0 20 20'); g.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TICK[s] || TICK.waiting); g.append(p); return g; }
function chrome() {
  document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  const busy = state === 'working', typed = !!$('text').value;
  $('text').dir = typed ? 'auto' : document.documentElement.dir;
  $('text').placeholder = view === 'review' ? t.ask : busy ? now || t.working : voice.on ? t.listening : flash || t.ph;
  $('stop').hidden = !busy; $('stop').textContent = t.stop; $('stop').title = t.stopTip; $('lang').textContent = S.speech === 'ar' ? 'ع' : 'EN';
  $('send').hidden = !typed; $('reply').hidden = busy || typed || !last; for (const i of ['lang', 'gear', 'fold']) $(i).hidden = busy || typed;
  $('mark').hidden = !S.test; $('mark').textContent = t.mark;
  for (const i of ['eye', 'gear', 'fold', 'lang', 'send', 'reply']) { $(i).title = t[i]; $(i).setAttribute('aria-label', t[i]); } $('text').setAttribute('aria-label', t.ph);
  $('gear').setAttribute('aria-expanded', view === 'settings'); $('reply').setAttribute('aria-expanded', view === 'main' && !!message);
  $('eye').setAttribute('aria-pressed', voice.on); root.classList.toggle('hot', voice.on || busy); root.classList.toggle('busy', busy && view !== 'review'); root.classList.toggle('hot', voice.on || busy || view === 'review');
}
/** Gets out of the way once there has been time to read, but not while the pointer is on it. */
function later(ms) { clearTimeout(hideT); hideT = setTimeout(() => { if (view !== 'main' || state === 'working') return; if (root.matches(':hover')) return later(1500); show(null); }, ms); }
function say(s) { flash = s; clearTimeout(flashT); flashT = setTimeout(() => { flash = ''; chrome(); }, 2600); chrome(); }
function show(v, arg) {
  const was = view; view = v; clearTimeout(hideT); const kids = [];
  if (v === 'review') {
    const [h, d] = t[arg.kind] || t.press, over = arg.kind === 'takeover'; kids.push(el('p', { className: 'big side', dir: 'auto', textContent: fill(h, arg.what) }));
    if (d) kids.push(el('p', { className: 'quiet side', dir: 'auto', textContent: fill(d, arg.what) })); if (arg.where && !over) kids.push(el('p', { className: 'quiet side', dir: 'auto', textContent: arg.where }));
    kids.push(el('div', { className: 'row' }, btn(over ? t.resume : t.yes, () => api.answer(true), true), btn(over ? t.end : t.no, () => api.answer(false))));
  } else if (v === 'voice') {
    kids.push(el('p', { className: 'big', textContent: t.v1 }), el('p', { className: 'quiet', textContent: fill(t.v2, t.voices[S.voiceModel].replace(/^.*\(|\)$/g, '')) }), el('div', { className: 'row' }, btn(t.v3, () => startVoice(true), true), btn(t.later, () => show(null))));
  } else if (v === 'loading') kids.push(el('p', { textContent: t.vload }), el('progress', { max: 1, value: 0 }));
  else if (v === 'settings') kids.push(settingsForm());
  else if (v === 'planned') kids.push(el('p', { className: 'big', textContent: t.cg.first[0] }), el('p', { className: 'quiet', textContent: t.cg.first[1] }), el('div', { className: 'row' }, btn(t.cg.ok, () => show(null), true), btn(t.cg.usage, () => api.link('usage'))));
  else if (v === 'welcome') { kids.push(el('p', { className: 'quiet', textContent: t.tryT })); for (const x of t.tries) kids.push(el('button', { type: 'button', className: 'try', dir: 'auto', textContent: x, onclick: () => send(x) })); if (!S.ready) kids.push(el('div', { className: 'row' }, btn(t.connect, () => show('settings')))); if (S.hotkey) kids.push(el('p', { className: 'quiet', textContent: fill(t.keyhint, `\u2066${S.hotkey}\u2069`) })); }
  else if (v === 'main') {
    if (steps.length > 1) { const ul = el('ol', { className: 'steps' }); for (const s of steps.slice(-8)) ul.append(el('li', { className: s.status }, tick(s.status), el('span', { dir: 'auto', className: 'side', textContent: s.text }))); kids.push(ul); }
    if (message && message.h) { kids.push(el('p', { className: 'big side', dir: 'auto', textContent: fill(message.h[0], message.d) })); if (message.h[1]) kids.push(el('p', { className: 'quiet side', dir: 'auto', textContent: fill(message.h[1], message.d) })); if (message.more) kids.push(el('div', { className: 'row' }, message.more)); }
    else if (message) { const p = el('p', { className: 'said' + (message.d.length > 260 ? ' long' : ''), dir: 'auto' }); message.at = message.at || Date.now(); write(p, message.d, Date.now() - message.at); kids.push(p); }
    if (state !== 'working' && kids.length) later(message ? (message.h ? 12000 : reading(message.d)) : 3200);
  }
  panel.classList.toggle('still', was === v && !panel.hidden); panel.replaceChildren(...kids); panel.hidden = !kids.length; root.classList.toggle('open', !!kids.length); chrome(); size();
}
function size() { requestAnimationFrame(() => { const b = root.getBoundingClientRect(); api.size({ w: b.width, h: b.height }); }); }
function fold(on) { root.classList.toggle('folded', on); if (on) { panel.hidden = true; root.classList.remove('open'); } size(); if (!on) setTimeout(() => $('text').focus(), 30); }
function send(x) { x = x.trim(); if (!x) return; $('text').value = ''; message = null; if (view === 'welcome') show(null); chrome(); if (!S.seen) { S.seen = true; api.save({ seen: true }); } api.submit(x); }

const SENT = { chatgpt: 'OpenAI', openai: 'OpenAI', claudecode: 'Anthropic', claude: 'Anthropic', gemini: 'Google', google: 'Google', both: 'Anthropic / Google', custom: '' };
const WAYS = { none: ['none'], plan: ['chatgpt', 'claudecode', 'gemini', 'both'], key: ['openai', 'claude', 'google', 'custom'], local: ['local'] }, wayOf = (b) => Object.keys(WAYS).find((w) => WAYS[w].includes(b)) || 'none';
const why = (r) => { const e = t[r.code] || t.failed; return [fill(e[0], r.detail), fill(e[1], r.detail)].filter(Boolean).join('. '); };
let lists = {}, notes = {};   // the models each service offered, and what to say about it, while the app is open
function settingsForm() {
  const f = el('form', { className: 'set' }), head = (i) => el('h2', { textContent: t.parts[i] }), L = t.set, d = { ...S, models: { ...S.models }, keys: {} }, last = { [wayOf(d.brain)]: d.brain };
  const quiet = (textContent, cls = '') => el('p', { className: 'quiet' + cls, textContent, dir: 'auto' }), link = (text, name) => el('button', { type: 'button', className: 'link', textContent: text, onclick: () => api.link(name) }), acts = (...k) => el('div', { className: 'acts' }, ...k);
  const pick = (k, opts, redraw, of = d) => { const s = el('select', { onchange: () => { of[k] = s.value; if (redraw) paint(); } }); for (const [v, n] of Object.entries(opts)) s.append(el('option', { value: v, textContent: n, selected: of[k] === v })); return el('label', {}, L[k], s); };
  const text = (k, type = 'text', ph = '', of = d, name = L[k]) => el('label', {}, name, el('input', { type, dir: 'ltr', value: of[k] || '', placeholder: ph, autocomplete: 'off', spellcheck: false, oninput: (e) => { of[k] = e.target.value; } }));
  const check = (k) => el('label', {}, L[k], el('input', { type: 'checkbox', checked: !!d[k], onchange: (e) => { d[k] = e.target.checked; } }));
  const seen = api.agents(), stat = (n) => { const o = el('output', { textContent: t.st.wait }), help = acts(link(t.how, n === 'claude' ? 'claudecode' : 'antigravity')); help.hidden = true; seen.then((s) => { o.textContent = t.st[s[n]]; o.className = s[n] === 'ready' ? 'ready' : 'off'; help.hidden = s[n] === 'ready'; size(); }); return [el('label', {}, L.state, o), help]; };
  const model = (id) => {
    const l = lists[id] || (d.models[id] ? [{ id: d.models[id], name: d.models[id] }] : []), s = el('select', { disabled: !l.length, onchange: () => { d.models[id] = s.value; } });
    if (!l.length) s.append(el('option', { textContent: t.k.pick })); if (l.length && d.models[id] && !l.some((m) => m.id === d.models[id])) s.append(el('option', { value: d.models[id], textContent: d.models[id], selected: true }));
    for (const m of l) s.append(el('option', { value: m.id, textContent: m.name, selected: m.id === d.models[id] })); return el('label', {}, L.model, s);
  };
  /** Asks the service which models this person can use. It doubles as the check that the key works. */
  const ask = async (id) => {
    notes[id] = { text: t.k.busy }; paint(); const r = await api.models({ id, key: d.keys[id], url: d[id + 'Url'] });
    if (r.ok) { lists[id] = r.list; if (!d.models[id] || (r.list.length && !r.list.some((m) => m.id === d.models[id]))) d.models[id] = r.best; notes[id] = r.list.length ? { text: t.k.good, good: true } : { text: t.k.none, bad: true }; } else notes[id] = { text: why(r), bad: true };
    if (f.isConnected) paint();
  };
  const note = (id) => notes[id] ? quiet(notes[id].text, notes[id].bad ? ' bad' : notes[id].good ? ' good' : '') : null;
  const chatgpt = () => {
    const c = S.chatgpt || {};
    if (c.waiting) return [el('p', { textContent: t.cg.wait }), quiet(t.cg.stuck), acts(btn(t.cg.cancel, () => api.signInCancel()))];
    if (!c.signedIn) return [note('chatgpt'), acts(btn(t.cg.go, async () => {
      S.chatgpt = { ...c, waiting: true }; notes.chatgpt = null; paint(); const r = await api.signIn(); S = { ...S, chatgpt: r.ok ? { signedIn: r.signedIn, email: r.email } : { ...c, waiting: false } };
      if (!r.ok) { notes.chatgpt = { text: why(r), bad: true }; if (f.isConnected) paint(); return; }
      const m = await api.models({ id: 'chatgpt' }); if (m.ok) { lists.chatgpt = m.list; d.models.chatgpt = d.models.chatgpt || m.best; } S = await api.save({ ...d, brain: 'chatgpt' }); show('planned');
    }, false)), quiet(t.cg.why)];
    if (!lists.chatgpt && !notes.chatgpt) setTimeout(() => ask('chatgpt'));
    return [el('label', {}, L.account, el('output', { className: 'ready', dir: 'auto', textContent: c.email || 'ChatGPT' })), model('chatgpt'), notes.chatgpt && notes.chatgpt.bad ? note('chatgpt') : null, acts(el('span', { className: 'quiet', textContent: t.cg.using }), link(t.cg.usage, 'usage'), el('button', { type: 'button', className: 'link', textContent: t.cg.out, onclick: async () => { const r = await api.signOut(); S = await api.settings(); lists.chatgpt = null; notes.chatgpt = r.told === false ? { text: t.cg.untold, bad: true } : null; paint(); } }))];
  };
  const app = (n) => [...stat(n), n === 'claude' ? pick('claudePlanModel', { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' }) : pick('geminiModel', { 'gemini-4-hydrogen-low': 'Hydrogen (Low)', 'gemini-4-hydrogen-medium': 'Hydrogen (Medium)', 'gemini-4-hydrogen-high': 'Hydrogen (High)', 'gemini-helium-low': 'Helium (Low)', 'gemini-helium-high': 'Helium (High)' }), quiet(t.via[n])];
  const byKey = (id) => [id === 'custom' ? text('customUrl', 'url', 'https://openrouter.ai/api/v1') : null, text(id, 'password', S.has[id] ? t.kept : '', d.keys, L.key),
    acts(btn(id === 'custom' ? t.k.load : t.k.check, () => ask(id)), id === 'custom' ? null : link(t.k.get, id), S.has[id] ? el('button', { type: 'button', className: 'link', textContent: t.k.del, onclick: async () => { S = await api.save({ keys: { [id]: '' } }); delete d.keys[id]; lists[id] = notes[id] = null; paint(); } }) : null), note(id), model(id), id === 'custom' ? check('customVision') : null, quiet(t.k.cost)];
  const service = () => { const b = d.brain; return b === 'none' ? [] : b === 'chatgpt' ? chatgpt() : b === 'claudecode' ? app('claude') : b === 'gemini' ? app('gemini') : b === 'both' ? [...app('claude'), ...app('gemini')] : b === 'local' ? [text('localUrl', 'url'), acts(btn(t.k.load, () => ask('local')), link('Ollama', 'ollama')), note('local'), model('local'), check('localVision')] : byKey(b); };
  const paint = () => {
    const way = wayOf(d.brain), top = panel.scrollTop; last[way] = d.brain;
    const seg = el('div', { className: 'seg', role: 'radiogroup' }, ...Object.keys(WAYS).map((w) => el('button', { type: 'button', role: 'radio', ariaChecked: String(w === way), textContent: t.ways[w], onclick: () => { d.brain = last[w] || WAYS[w][0]; paint(); } })));
    const svc = el('select', { onchange: () => { d.brain = svc.value; paint(); } }, ...WAYS[way].map((b) => el('option', { value: b, textContent: t.svcs[b], selected: b === d.brain })));
    f.replaceChildren(...[head(2), seg, t.waysees[way] ? quiet(t.waysees[way]) : el('label', {}, L.svc, svc), ...service(),
      ...(way === 'plan' || way === 'key' ? [d.brain === 'custom' && !d.customVision ? null : check('screenshots'), quiet(fill(t.sees, SENT[d.brain] || host(d.customUrl)))] : []),
      head(1), pick('voiceModel', t.voices), head(0), pick('lang', { ar: 'العربية', en: 'English' }),
      el('div', { className: 'row' }, el('button', { className: 'btn go', textContent: t.save }), btn(S.lang === 'ar' ? 'شو بتعرف عني' : 'What you know about me', () => { state = 'idle'; api.submit(S.lang === 'ar' ? 'شو بتعرف عني' : 'what do you know about me'); }))].filter(Boolean)); panel.scrollTop = top; size();
  };
  f.onsubmit = async (e) => {
    e.preventDefault(); const id = d.brain; if (['openai', 'claude', 'google', 'custom', 'local'].includes(id) && !d.models[id]) { await ask(id); if (!d.models[id]) return; }
    if (d.voiceModel !== S.voiceModel) voice.reset(); S = await api.save(d); t = T[S.lang]; show(null); say(S.lang === 'ar' ? 'انحفظت الإعدادات' : 'Settings saved');
  };
  paint(); return f;
}
const host = (u) => { try { return new URL(u).host; } catch { return T[S.lang].svcs.custom; } };
async function startVoice(agreed) {
  if (voice.on) { voice.stop(); chrome(); return; }
  if (!agreed && !voice.ready && !(await voice.cached(S.voiceModel))) return show('voice');
  try {
    if (!voice.ready) { show('loading'); await voice.load(S.voiceModel); show(null); }
    voice.lang = S.speech; await voice.start(); chrome();
  } catch (e) { const mic = /NotAllowed|NotFound|NotReadable/.test(e.name); message = { h: mic ? t.mic : t.verr, d: e.message }; steps = []; show('main'); }
}

$('form').onsubmit = (e) => { e.preventDefault(); send($('text').value); };
let dt; $('text').oninput = () => { chrome(); clearTimeout(dt); dt = setTimeout(() => api.draft($('text').value), 110); };
$('eye').onclick = () => { if (root.classList.contains('folded')) fold(false); else startVoice(); };
$('stop').onclick = () => api.stop(); $('fold').onclick = () => fold(true); $('gear').onclick = () => show(view === 'settings' ? null : 'settings');
$('reply').onclick = () => { if (view === 'main' && message) return show(null); steps = []; message = { d: last }; show('main'); };
$('lang').onclick = async () => { S = await api.save({ speech: S.speech === 'ar' ? 'en' : 'ar' }); voice.lang = S.speech; chrome(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden && view !== 'review') show(null); });

let look = null, lookT = 0;
api.onUi((m) => {
  if (m.t === 'earProgress') { const b = panel.querySelector('progress'); if (b) b.value = m.p; return; }
  if (m.t === 'summon') fold(false); if (m.t === 'listen') startVoice();
  if (m.t === 'state') { state = m.s === 'steered' ? state : m.s; if (m.s === 'working') { message = null; now = ''; } if (m.s === 'stopped') { message = null; say(t.stopped.replace('.', '')); } if (m.s === 'done' && !message) say(t.did); if (m.s === 'steered') message = { d: t.steered }; if (!['review', 'settings', 'planned'].includes(view)) show('main'); chrome(); }
  if (m.t === 'doing') { now = doing(S.lang, m.kind, m.what); chrome(); }
  if (m.t === 'steps') { steps = m.steps; if (!['review', 'settings', 'planned'].includes(view)) show('main'); }
  if (m.t === 'say') { state = m.code === 'answer' ? state : 'idle'; if (m.code === 'answer') last = String(m.detail || ''); if (m.code === 'answer' && (m.onScreen || !last)) { message = null; chrome(); return; }
    flash = ''; message = m.code === 'answer' ? { d: last } : { h: t[m.code] || t.failed, d: m.detail, more: m.code === 'quota' && S.brain === 'chatgpt' ? btn(t.cg.usage, () => api.link('usage'), true) : ['busy', 'signin', 'badkey', 'noplan', 'noclaude', 'nogemini'].includes(m.code) ? btn(t.gear, () => show('settings'), true) : null }; if (m.code === 'unknown') steps = []; if (root.classList.contains('folded')) fold(false); show('main'); }
  if (m.t === 'review') { if (m.r) { if (root.classList.contains('folded')) fold(false); show('review', m.r); } else show('main'); }
  if (m.t === 'heard') { $('text').value = m.final ? '' : m.text; if (m.final && m.text) $('text').placeholder = m.text; }
  if (m.t === 'panic') { if (voice.on) voice.stop(); chrome(); }
  if (m.t === 'look') { look = m.at; lookT = Date.now() + 900; }
});
// The eye follows the pointer, or whatever Shaheen is looking at.
setInterval(async () => {
  const c = look && Date.now() < lookT ? look : await api.cursor(), e = $('eye').getBoundingClientRect(), dx = c.x - e.x - e.width / 2, dy = c.y - e.y - e.height / 2, d = Math.hypot(dx, dy) || 1, k = Math.min(5, d / 40);
  $('gaze').setAttribute('transform', `translate(${(dx / d * k).toFixed(1)} ${(dy / d * k).toFixed(1)})`); $('pupil').setAttribute('r', (voice.on ? 7.5 + Math.min(6, level * 70) : state === 'working' ? 6.5 : 9).toFixed(1)); $('orbit').style.strokeWidth = voice.on && state !== 'working' ? (3 + Math.min(4, level * 60)).toFixed(1) : '';
}, 60);
(function blink() { setTimeout(() => { root.classList.add('blink'); setTimeout(() => root.classList.remove('blink'), 130); blink(); }, 4000 + Math.random() * 6000); })();
window.__voice = voice; if (!api.test) voice.cached(S.voiceModel).then((y) => y && voice.load(S.voiceModel)).catch(() => {});   // ready before the first word
 show(S.seen ? null : 'welcome');

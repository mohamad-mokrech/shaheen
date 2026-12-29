const { app, BrowserWindow, screen, globalShortcut, ipcMain, shell, session, protocol, net, safeStorage, Tray, Menu, nativeImage } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { Talon } = require('./talon'), { Runner } = require('./runner'), { Brain, WEB } = require('./brain'), { Agents } = require('./agents'), { Hearing } = require('./hearing'), { Memory } = require('./memory'), { ChatGPT } = require('./chatgpt'), { models, suggest } = require('./providers');
const KEYED = ['claude', 'openai', 'google', 'custom'];
const { parse, match, norm } = require('./reflex');
const ROOT = path.join(__dirname, '..');
const HOTKEYS = ['Control+Alt+Space', 'Control+Shift+Space', 'Alt+Shift+Space', 'Control+Alt+S']; let hotkey = '';

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
if (!process.env.SHAHEEN_TEST && !app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => summon());

// ---------- Settings (the API key is encrypted with Windows DPAPI) ----------
const file = () => path.join(app.getPath('userData'), 'settings.json');
let settings = { lang: 'ar', speech: 'ar', voiceModel: 'small', brain: 'none', claudePlanModel: 'sonnet', geminiModel: 'gemini-4-hydrogen-low', keys: {}, models: {}, screenshots: true, localUrl: 'http://localhost:11434/v1', localVision: false, customUrl: '', customVision: true, seen: false, pos: null };
const seal = (t) => safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(t).toString('base64') : null, unseal = (t) => safeStorage.decryptString(Buffer.from(t, 'base64'));
function load() {
  if (!/^ar/i.test(app.getLocale())) settings.lang = settings.speech = 'en';
  let s; try { s = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return; }
  const keys = {}; for (const [k, v] of Object.entries(typeof s.sealed === 'string' ? { claude: s.sealed } : s.sealed || {})) try { keys[k] = unseal(v); } catch {}   // sealed for another Windows user: ask again
  const models = { ...(s.model ? { claude: s.model } : {}), ...(s.localModel ? { local: s.localModel } : {}), ...s.models }; for (const k of ['sealed', 'keys', 'key', 'model', 'localModel']) delete s[k];
  Object.assign(settings, s, { keys, models });
}
const sameHost = (a, b) => { try { return new URL(a).origin === new URL(b).origin; } catch { return false; } };
function save(patch) {
  const ok = ['lang', 'speech', 'voiceModel', 'brain', 'claudePlanModel', 'geminiModel', 'screenshots', 'localUrl', 'localVision', 'customUrl', 'customVision', 'seen', 'pos'];
  if ('customUrl' in patch && !sameHost(patch.customUrl, settings.customUrl)) delete settings.keys.custom;   // a key belongs to the service it was given for
  for (const k of ok) if (k in patch) settings[k] = patch[k];
  if (patch.models) settings.models = { ...settings.models, ...patch.models };
  for (const [k, v] of Object.entries(patch.keys || {})) if (KEYED.includes(k)) { if (v) settings.keys[k] = String(v).trim(); else delete settings.keys[k]; }
  const { keys, testUrls, ...rest } = settings, sealed = {}; for (const k in keys) { const x = seal(keys[k]); if (x) sealed[k] = x; }   // a key is saved encrypted or not at all
  fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify({ ...rest, sealed }, null, 2)); return shown();
}
/** What the window may know: that a key exists, never the key. */
const shown = () => { const { keys, testUrls, ...s } = settings; return { ...s, has: Object.fromEntries(Object.keys(keys).map((k) => [k, true])), chatgpt: chatgpt ? chatgpt.status() : {}, ready: !!(brain && brain.ready()), test: !!process.env.SHAHEEN_TEST, version: app.getVersion(), hotkey: hotkey.replace('Control', 'Ctrl').replace(/\+/g, ' + ') }; };
const LINKS = { usage: 'https://chatgpt.com/settings/usage', openai: 'https://platform.openai.com/api-keys', claude: 'https://platform.claude.com/settings/keys', google: 'https://aistudio.google.com/apikey', antigravity: 'https://antigravity.google/docs/cli', claudecode: 'https://code.claude.com/docs/en/setup', ollama: 'https://ollama.com/download' };

// ---------- Windows ----------
let bar, tray, talon, runner, brain, chatgpt, quitting = false; const overlays = new Map();
const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false };
function lock(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', (e) => e.preventDefault()); }
function makeBar() {
  const wa = screen.getPrimaryDisplay().workArea, W = 544;
  let [x, y] = settings.pos || [wa.x + Math.round((wa.width - W) / 2), wa.y + 14];
  if (!screen.getAllDisplays().some((d) => x + W / 2 > d.workArea.x && x + W / 2 < d.workArea.x + d.workArea.width && y >= d.workArea.y - 5 && y < d.workArea.y + d.workArea.height - 40)) { x = wa.x + Math.round((wa.width - W) / 2); y = wa.y + 14; }
  bar = new BrowserWindow({ x, y, width: W, height: 88, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, title: 'Shaheen', webPreferences: web });
  bar.setAlwaysOnTop(true, 'screen-saver', 1); lock(bar); bar.loadURL('app://ui/bar.html');
  bar.on('moved', () => { const b = bar.getBounds(); save({ pos: [b.x, b.y] }); barAt(); });
  bar.on('close', (e) => { if (!quitting) { e.preventDefault(); bar.hide(); } });
  bar.once('ready-to-show', () => bar.show());
}
/** Notes on the screen keep clear of the bar, whatever size it is now. */
function barAt() { if (!bar || bar.isDestroyed()) return; const b = bar.getBounds(), d = screen.getDisplayMatching(b); for (const id of overlays.keys()) draw({ id }, { t: 'bar', rect: id === d.id ? { x: b.x - d.bounds.x + 12, y: b.y - d.bounds.y + 12, w: b.width - 24, h: b.height - 24 } : null }); }
function makeOverlays() {
  for (const w of overlays.values()) w.destroy(); overlays.clear();
  for (const d of screen.getAllDisplays()) {
    const w = new BrowserWindow({ ...d.bounds, frame: false, transparent: true, focusable: false, resizable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, title: 'Shaheen drawing', webPreferences: web });
    w.setIgnoreMouseEvents(true); w.setAlwaysOnTop(true, 'screen-saver', 0); lock(w); w.loadURL('app://ui/overlay.html'); w.once('ready-to-show', () => { w.showInactive(); w.setBounds(d.bounds); }); overlays.set(d.id, w);
  }
}
const local = (r) => { const q = screen.screenToDipRect(null, { x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.w || 1)), height: Math.max(1, Math.round(r.h || 1)) }); const d = screen.getDisplayMatching(q); return { d, rect: { x: q.x - d.bounds.x, y: q.y - d.bounds.y, w: q.width, h: q.height } }; };
const draw = (d, m) => { const w = overlays.get(d.id); if (w && !w.isDestroyed()) w.webContents.send('draw', m); };
const drawAll = (m) => { for (const w of overlays.values()) if (!w.isDestroyed()) w.webContents.send('draw', m); };
const tell = (m) => { if (exports.spy) exports.spy(m); if (bar && !bar.isDestroyed()) bar.webContents.send('ui', m); };

// ---------- What Shaheen shows while it works ----------
let spot = null, holding = null, notesUntil = 0;   // where it last touched the screen; the timer that follows its window
async function hold() {
  const w = await talon.call('target').catch(() => null); if (!holding) return;
  if (!w || w.minimized || !w.frame) return drawAll({ t: 'grip', rect: null });
  const { d, rect } = local(w.frame); for (const id of overlays.keys()) draw({ id }, { t: 'grip', rect: id === d.id ? rect : null });
}
const ui = {
  state: (s) => {
    if (s === 'working') { spot = null; drawAll({ t: 'fresh' }); clearInterval(holding); holding = setInterval(hold, 350); hold(); }
    if (s === 'done' || s === 'stopped') ui.rest(s === 'stopped'); tell({ t: 'state', s });
  },
  rest: (now) => { clearInterval(holding); holding = null; drawAll({ t: 'rest', now }); },
  doing: (kind, what) => { what = String(what || '').replace(/\s+/g, ' ').slice(0, 36); tell({ t: 'doing', kind, what }); drawAll({ t: 'doing', kind, what, lang: settings.lang }); },
  /** A short reply is written where the work happened; anything else goes under the bar. */
  say: (code, detail) => {
    const text = String(detail || ''), onScreen = code === 'answer' && !!spot && !!text && text.length <= 240 && !/\n.*\n/s.test(text);
    if (onScreen) { notesUntil = Date.now() + 60000; const { d, rect } = local(spot); draw(d, { t: 'note', text, rect }); }
    if (code !== 'answer') ui.rest(true); tell({ t: 'say', code, detail, onScreen });
  },
  /** r: where the claw goes. area: what was just written, which a reply must not cover. */
  at: (r, area) => { spot = area || r; const { d, rect } = local(r); for (const id of overlays.keys()) draw({ id }, { t: 'claw', rect: id === d.id ? rect : null }); },
  steps: (l) => tell({ t: 'steps', steps: l.map(({ text, status, ms }) => ({ text, status, ms })) }),
  review: (r) => { if (r) ui.rest(true); else if (runner.running) { clearInterval(holding); holding = setInterval(hold, 350); } tell({ t: 'review', r }); if (r) { bar.showInactive(); bar.moveTop(); } },
  ring: (r, label, kind) => { notesUntil = Date.now() + 60000; const { d, rect } = local(r); draw(d, { t: 'ring', rect, label, kind }); tell({ t: 'look', at: center(r) }); },
  hints: (l) => { const by = new Map(); for (const h of l) { const { d, rect } = local(h.rect); by.set(d.id, [...(by.get(d.id) || []), { n: h.n, rect }]); } drawAll({ t: 'clear' }); for (const [id, hs] of by) draw({ id }, { t: 'hints', hints: hs }); },
  clear: () => drawAll({ t: 'clear' }),
  dive: (a, b, r) => { spot = r && r.w ? r : { ...b, w: 1, h: 1 }; const p = local({ ...a }), q = local({ ...b }); if (p.d.id === q.d.id) draw(q.d, { t: 'dive', from: p.rect, to: q.rect }); else draw(q.d, { t: 'dive', from: q.rect, to: q.rect }); },
  // Our own bar must never swallow a click meant for the app behind it.
  shield: (x, y) => { const p = screen.screenToDipPoint({ x, y }), b = bar.getBounds(); if (p.x < b.x || p.y < b.y || p.x > b.x + b.width || p.y > b.y + b.height) return () => {}; bar.setIgnoreMouseEvents(true); return () => setTimeout(() => bar.setIgnoreMouseEvents(false), 60); },
};
const center = (r) => { const p = screen.screenToDipPoint({ x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2) }), b = bar.getBounds(); return { x: p.x - b.x, y: p.y - b.y }; };
async function shoot(hwnd) {   // leave our own bar and drawings out of what the model sees
  const mine = [bar, ...overlays.values()]; mine.forEach((w) => w.setContentProtection(true));
  try { await new Promise((r) => setTimeout(r, 40)); return await talon.call('capture', { hwnd, max: 1280 }); } finally { mine.forEach((w) => !w.isDestroyed() && w.setContentProtection(false)); }
}
function summon() { if (!bar.isVisible()) bar.show(); bar.moveTop(); tell({ t: 'summon' }); bar.focus(); }

// ---------- Spoken requests start before the sentence ends ----------
let said = { id: 0, prev: [], ran: 0 };
function heard({ id, text, final }) {
  if (said.id !== id) said = { id, prev: [], ran: 0 };
  tell({ t: 'heard', text, final });
  if (runner.gate || runner.thinking) { if (final) runner.submit(text); return; }
  if (final) { runner.submit(text, { skip: said.ran }); return; }
  if (runner.memory.teaches(text) || runner.memory.expand(text)) return;   // being taught, not asked
  const now = parse(text), keys = now.map((s) => norm(s.text));
  // A clause runs early once another has begun after it and two passes in a row agree on it.
  while (said.ran < now.length - 1 && keys[said.ran] === said.prev[said.ran] && now[said.ran].action && !(now[said.ran].unsure && brain.ready())) { runner.enqueue([{ ...now[said.ran], early: true }]); said.ran++; }
  said.prev = keys;
}

// While typing, the target lights up before Enter is pressed. Nothing is clicked.
let seen = { at: 0 }, draftN = 0;
async function draft(text) {
  const n = ++draftN; if (runner.running) return;
  const last = parse(text).pop(), a = last && last.action;
  if (!a || !a.target || !['click', 'point'].includes(a.do)) return drawAll({ t: 'ghost', rect: null });
  if (Date.now() - seen.at > 1200) { const w = await talon.call('target'); if (!w) return; seen = { at: Date.now(), els: (await talon.call('snapshot', { hwnd: w.hwnd }).catch(() => ({ elements: [] }))).elements }; }
  if (n !== draftN || runner.running) return;
  const e = match(a.target, seen.els || []); drawAll({ t: 'ghost', rect: null });
  if (e) { const { d, rect } = local(e.rect); draw(d, { t: 'ghost', rect }); tell({ t: 'look', at: center(e.rect) }); }
}

app.whenReady().then(() => {
  load();
  const base = { ui: path.join(ROOT, 'ui'), lib: path.join(ROOT, 'vendor') };
  protocol.handle('app', async (req) => {
    const u = new URL(req.url), dir = base[u.host], p = dir && path.normalize(path.join(dir, decodeURIComponent(u.pathname)));
    // One origin for page, worker and libraries: app://ui/lib/* maps to vendor/.
    const q = u.host === 'ui' && u.pathname.startsWith('/lib/') ? path.normalize(path.join(base.lib, decodeURIComponent(u.pathname.slice(5)))) : p;
    if (!q || !(q.startsWith(base.ui + path.sep) || q.startsWith(base.lib + path.sep)) || !fs.existsSync(q)) return new Response('Not found', { status: 404 });
    const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2' }[path.extname(q)] || 'application/octet-stream';
    return new Response(fs.readFileSync(q), { headers: { 'content-type': type } });
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media' && wc === bar.webContents));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'media');

  talon = new Talon(path.join(app.getPath('userData'), 'engine')); const mine = () => talon.call('ignore', { pids: [process.pid] }).catch(() => {});
  talon.on('gone', () => setTimeout(() => tell({ t: 'say', code: 'engine' }), 1200)); mine(); talon.on('restarted', mine);
  brain = new Brain({ talon, settings: () => settings, shoot });
  const agents = brain.agents = new Agents({ brain, settings: () => settings, dir: path.join(app.getPath('userData'), 'agents') }); const agentsUp = agents.start().catch((e) => tell({ t: 'say', code: 'failed', detail: e.message }));
  chatgpt = brain.chatgpt = new ChatGPT({ file: path.join(app.getPath('userData'), 'chatgpt.sealed'), seal, open: unseal, browse: (u) => shell.openExternal(u) });
  runner = new Runner({ talon, ui, brain, openUrl: (u) => { if (!WEB.test(u)) throw new Error('Only web addresses'); return shell.openExternal(u); } });
  runner.memory = new Memory(path.join(app.getPath('userData'), 'memory.json'));
  talon.on('target', () => { seen.at = 0; });
  talon.on('panic', () => tell({ t: 'panic' }));
  // Take the first shortcut no other app is using.
  const press = () => { if (runner.busy) runner.stop(); else { summon(); tell({ t: 'listen' }); } };
  hotkey = HOTKEYS.find((k) => { try { return globalShortcut.register(k, press); } catch { return false; } }) || '';
  if (!hotkey) setTimeout(() => tell({ t: 'say', code: 'hotkey' }), 1500);
  makeBar(); makeOverlays();
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, () => { clearTimeout(makeOverlays.t); makeOverlays.t = setTimeout(makeOverlays, 400); });

  const on = (ch, f) => ipcMain.handle(ch, (e, a) => { if (bar.isDestroyed()) return; if (e.sender !== bar.webContents) throw new Error('Not allowed'); return f(a); });
  on('submit', (t) => { drawAll({ t: 'ghost', rect: null }); runner.submit(String(t).slice(0, 4000)); });
  on('draft', (t) => draft(String(t).slice(0, 400))); on('heard', heard); on('stop', () => runner.stop()); on('answer', (y) => runner.answer(!!y));
  on('settings', () => shown()); on('save', (p) => { const s = save(p); if (agents.mcp) { if (!agents.order().includes('gemini')) agents.cool(); else if (!runner.busy) agents.warm(); } return s; }); on('agents', async () => { await agentsUp; return agents.status(); }); on('hide', () => bar.hide());
  // Errors cross to the window as codes, which it knows how to explain.
  const safe = (f) => async (a) => { try { return { ok: true, ...(await f(a)) }; } catch (e) { return { ok: false, code: e.code || 'failed', detail: e.detail || e.message }; } };
  on('link', (n) => { if (Object.hasOwn(LINKS, n)) shell.openExternal(LINKS[n]); });
  on('signIn', safe(async () => chatgpt.signIn())); on('signInCancel', () => chatgpt.cancel()); on('signOut', safe(async () => { const told = await chatgpt.signOut(); if (settings.brain === 'chatgpt') save({ brain: 'none' }); return { told }; }));
  on('models', safe(async ({ id, key, url }) => { const s = { ...settings, ...(url ? { [id + 'Url']: url } : {}) }, list = id === 'chatgpt' ? await chatgpt.models() : await models(id, s, key || (id === 'custom' && !sameHost(s.customUrl, settings.customUrl) ? undefined : settings.keys[id])); return { list, best: suggest(id, list) }; }));
  const ear = new Hearing({ from: path.join(ROOT, 'vendor/ear'), dir: app.getPath('userData'), onProgress: (p) => tell({ t: 'earProgress', p }) }); app.on('will-quit', () => ear.close());
  on('earHas', (s) => ear.has(s)); on('earLoad', (s) => ear.load(s)); on('earHear', (m) => ear.hear(m)); on('earTake', (m) => ear.take(m));
  on('size', ({ w, h }) => { const b = bar.getBounds(); w = Math.min(640, Math.max(64, Math.round(w))); h = Math.min(620, Math.max(64, Math.round(h))); if (b.width !== w || b.height !== h) { bar.setResizable(true); bar.setBounds({ x: Math.round(b.x + (b.width - w) / 2), y: b.y, width: w, height: h }); bar.setResizable(false); } barAt(); });
  on('cursor', () => { const p = screen.getCursorScreenPoint(), over = screen.getDisplayNearestPoint(p); if (!runner.running && Date.now() < notesUntil) draw(over, { t: 'mouse', x: p.x - over.bounds.x, y: p.y - over.bounds.y }); const b = bar.getBounds(); return { x: p.x - b.x, y: p.y - b.y }; });

  const icon = path.join(ROOT, 'ui', 'icon.png');
  if (fs.existsSync(icon)) {
    tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 32, height: 32 })); tray.setToolTip('Shaheen'); tray.on('click', summon);
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'إظهار شاهين / Show Shaheen', click: summon }, { label: 'إيقاف / Stop', click: () => runner.stop() }, { type: 'separator' }, { label: 'خروج / Quit', click: () => { quitting = true; app.quit(); } }]));
  }
  Object.assign(exports, { ui, talon, runner, brain, settings, bar, overlays, heard, draft, shoot }); if (exports.onready) exports.onready();
});
app.on('before-quit', () => { quitting = true; }); app.on('will-quit', () => { globalShortcut.unregisterAll(); if (brain && brain.agents) brain.agents.close(); if (talon) talon.close(); }); app.on('window-all-closed', () => {});

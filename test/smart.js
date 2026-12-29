// Everyday Levantine requests with Gemini, in order, as one conversation: npx electron test/smart.js <out dir> <app folder>. Uses Notepad and Calculator.
process.env.SHAHEEN_TEST = '1'; const { app } = require('electron'), path = require('path'), fs = require('fs'), { spawn } = require('child_process'); const [out, root] = process.argv.slice(-2);
app.setPath('userData', path.join(out, 'smartprofile')); const M = require(path.resolve(root, 'src/main.js')), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let msgs = [], kind = '';
M.spy = (x) => { if (x.t === 'say') msgs.push(x); if (x.t === 'review' && x.r) { kind = x.r.kind; const no = kind !== 'takeover'; setTimeout(() => M.runner.answer(!no), 150); } };
const end = () => { M.brain.agents.close(); setTimeout(() => app.exit(0), 300); }; setTimeout(() => { console.log('TIMEOUT'); end(); }, 105000);
M.onready = async () => { try {
  await sleep(1200); Object.assign(M.settings, { brain: 'gemini', geminiModel: 'gemini-4-hydrogen-low' }); M.brain.agents.warm(); await sleep(3500);
  const note = path.join(out, 'smart-note.txt'); fs.writeFileSync(note, ''); const read = () => fs.readFileSync(note, 'utf8'), wins = () => M.talon.call('windows'); let ok = 0, n = 0;
  const say = async (text, check) => { msgs = []; const t = Date.now(); await M.runner.submit(text); await M.runner.done; const s = ((Date.now() - t) / 1000).toFixed(1), m = msgs.pop() || {}; await sleep(400); const good = !!(await check(String(m.detail || ''))); ok += good; n++; console.log(good ? 'PASS' : 'FAIL', s + 's', text, '|', m.code || 'done', String(m.detail || '').replace(/\s+/g, ' ').slice(0, 110)); };
  spawn('notepad.exe', [note], { detached: true, stdio: 'ignore' }); let w; for (let i = 0; i < 80 && !w; i++) { await sleep(100); w = (await wins()).find((x) => x.title.includes('smart-note')); } await M.talon.call('focus', { hwnd: w.hwnd }); await sleep(900);
  await say('اكتبلي ايميل قصير لاستاذي اني غايب بكرا واحفظ الملف', () => { const t = read(); return t.length > 40 && !/^\s*ا?كتبلي|^\s*[إا]يميل قصير/.test(t) && /بكرا|غد/.test(t); });
  await say('لا مش بكرا، بعد بكرا. صلحها واحفظ', () => /بعد (بكرا|بكره|غد|الغد)/.test(read()));
  console.log('   note:', read().replace(/\s+/g, ' ').slice(0, 220)); await M.talon.call('focus', { hwnd: w.hwnd }); await M.talon.call('arm'); await M.talon.call('keys', { combo: 'ctrl+w' }); await sleep(500);
  await say('فتحلي الحاسبي وقلي قديش 12 ضرب 13', (d) => /156|١٥٦/.test(d));
  await say('وإذا قسمناهن على 4؟', (d) => /39|٣٩/.test(d));
  await say('سكرها', async () => !(await wins()).some((x) => /^(calculator|الحاسبة)$/i.test(x.title)));
  await say('شو الساعة هلق', (d) => { const h = new Date().getHours(); return new RegExp(`(^|\\D)0?(${h}|${h % 12 || 12})\\D`).test(d.replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))); });
  console.log(`${ok} of ${n}`);
 } catch (e) { console.log('CRASH', e.stack); } end(); };

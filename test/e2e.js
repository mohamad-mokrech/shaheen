// Drives the real app against Calculator and a page of our own. Run: npx electron test/e2e.js
process.env.SHAHEEN_TEST = '1';
const { app, BrowserWindow } = require('electron'), path = require('path'), fs = require('fs'), { spawn } = require('child_process');
const out = process.argv[process.argv.length - 1].endsWith('.js') ? path.join(app.getPath('temp'), 'shaheen-shots') : process.argv[process.argv.length - 1]; fs.mkdirSync(out, { recursive: true });
app.setPath('userData', path.join(out, 'profile'));
const M = require('../src/main.js'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let msgs = [], bad = 0; const log = (...a) => console.log(...a), ok = (n, c, x = '') => { log(c ? 'PASS' : 'FAIL', n, x); if (!c) bad++; };
M.spy = (m) => msgs.push(m); const last = (t) => msgs.filter((m) => m.t === t).pop();
const shot = (n) => M.talon.call('capture', { file: path.join(out, n + '.png') });
const until = async (f, ms = 8000) => { const e = Date.now() + ms; while (Date.now() < e) { const v = await f(); if (v) return v; await sleep(40); } return null; };
setTimeout(() => { log('TIMEOUT'); app.exit(2); }, 75000);
M.onready = async () => { let page; try {
  await sleep(2500); await shot('1-welcome'); await M.talon.call('disarm');
  await M.runner.submit('open calculator then click clear then click 7 then click plus then click 5 then click equals');
  const calc = await M.talon.call('target'), s = await M.talon.call('snapshot', { hwnd: calc.hwnd, text: true });
  ok('calculator 7+5', s.elements.some((e) => /\b12\b/.test(e.name)), JSON.stringify(last('steps').steps.map((x) => [x.status, x.ms])) + ' ' + JSON.stringify(last('say') || ''));
  await M.runner.submit('ورجيني الأرقام'); await sleep(250); await shot('2-numbers'); const drawn = (await Promise.all([...M.overlays.values()].map((w) => w.webContents.executeJavaScript("document.querySelectorAll('.hint').length")))).reduce((a, b) => a + b, 0); ok('every number is drawn', drawn > 20 && drawn === M.runner.hintMap.length, drawn);
  await M.runner.submit('وين زر سبعة'); await sleep(700); await shot('3-point'); ok('Arabic point', !!last('look'));
  await M.runner.submit('clear'); await M.runner.submit('close calculator'); await sleep(500);
  page = spawn(process.execPath, [path.join(__dirname, 'page.js'), path.join(out, 'page.json'), path.join(out, 'profile2')], { stdio: 'ignore' });
  const read = () => { try { return JSON.parse(fs.readFileSync(path.join(out, 'page.json'))); } catch { return {}; } };
  const w = await until(async () => (await M.talon.call('windows')).find((x) => x.title === 'Shaheen test page')); await M.talon.call('focus', { hwnd: w.hwnd }); await sleep(900);
  await M.runner.submit('click Subject and type "مرحبا Hello, World"'); await sleep(200); ok('typed both scripts', read().subject === 'مرحبا Hello, World', read().subject);
  await M.draft('click note'); await sleep(200); ok('nothing clicked while drafting', !read().note);
  let p = M.runner.submit('click Send'); await until(() => M.runner.gate); await sleep(500); await shot('4-review'); ok('send waits for review', !read().sent); M.runner.submit('لا'); await p; ok('no means no', !read().sent, last('say').code);
  p = M.runner.submit('click Send'); await until(() => M.runner.gate); M.runner.submit('نعم'); await p; await sleep(200); ok('yes sends once', read().sent === 1, read().sent);
  p = M.runner.submit('click Password and type hunter'); await p; ok('password field refused', last('say').code === 'password' && !read().password, last('say').code);
  p = M.runner.submit('click Subject and wait 5 and click Note'); await sleep(900); const t0 = Date.now(); M.runner.submit('وقف'); await p; ok('stop is quick', Date.now() - t0 < 300 && !read().note, Date.now() - t0 + 'ms');
  const long = 'abcdefghij '.repeat(25).trim(); await M.runner.submit('click subject and press ctrl+a'); p = M.runner.submit('type ' + long); await sleep(700); M.talon.call('cancel'); await until(() => M.runner.gate); const part = read().subject.length; M.runner.answer(true); await p; await sleep(250); ok('resumes typing where it paused', part < long.length && read().subject === long, part + ' then ' + read().subject.length);
  M.heard({ id: 9, text: 'click note and', final: false }); M.heard({ id: 9, text: 'click note and click sub', final: false }); M.heard({ id: 9, text: 'click note and click subject', final: false }); await until(() => read().note, 3000); ok('acts before the sentence ends', read().note === 1); M.heard({ id: 9, text: 'Click Note and click Subject.', final: true }); await M.runner.done; await sleep(200); ok('early step not repeated', read().note === 1 && read().focus === 'subject', JSON.stringify(read()));
  // Model loop against a scripted stand-in server.
  const seen = []; const srv = require('http').createServer((q, r) => { let b = ''; q.on('data', (d) => b += d).on('end', () => { b = JSON.parse(b); seen.push(b); const scr = JSON.stringify(b.messages.at(-1).content), id = (n) => +(scr.match(new RegExp(`\\[(\\d+)\\] button \\\\+"${n}`)) || [])[1]; const act = (actions) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't' + seen.length, name: 'act', input: { actions } }] });
    r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(seen.length === 1 ? act([{ do: 'click', el: id('Note') }, { do: 'click', el: id('Send') }]) : { stop_reason: 'end_turn', content: [{ type: 'text', text: 'خلصت.' }] })); }); }).listen(0, '127.0.0.1'); await sleep(50);
  Object.assign(M.settings, { brain: 'claude', keys: { claude: 'test' }, models: { claude: 'claude-sonnet-5-6' }, testUrls: { claude: 'http://127.0.0.1:' + srv.address().port + '/v1' } });
  p = M.runner.submit('please tidy up this form for me'); await until(() => M.runner.gate, 9000); ok('model cannot skip review', !!M.runner.gate && read().sent === 1); M.runner.answer(false); await p; await sleep(150);
  ok('model loop', seen.length === 2 && read().note === 2 && read().sent === 1 && last('say').code === 'answer', `${seen.length} turns; images ${JSON.stringify(seen).split('"image"').length - 1}; ${last('say').detail}`); srv.close();
  await shot('5-answer');
 } catch (e) { log('CRASH', e.stack, JSON.stringify(msgs.slice(-4))); bad++; } if (page) page.kill(); log(bad ? bad + ' failed' : 'all passed'); M.runner.stop(); setTimeout(() => app.exit(bad ? 1 : 0), 300); };

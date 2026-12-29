// Read-only check of the native engine: node test/talon-smoke.js
const { spawn } = require('child_process');
const p = spawn(require('path').join(__dirname, '../native/talon.exe'));
let buf = '', n = 0; const wait = {};
p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.event) console.log('event', m.event, m.window?.process || ''); else wait[m.id](m); } });
const call = (op, a = {}) => new Promise(r => { wait[++n] = r; p.stdin.write(JSON.stringify({ id: n, op, ...a }) + '\n'); });
(async () => {
  await new Promise(r => setTimeout(r, 400));
  const w = await call('windows'); console.log('windows', w.result.map(x => x.process));
  const s = await call('snapshot'); console.log('snapshot', s.ok ? [s.result.elements.length, s.result.ms, s.result.partial] : s.error);
  const a = await call('apps'); console.log('apps', a.ok ? a.result.length : a.error);
  const c = await call('capture', { max: 1280 }); console.log('capture', c.ok ? [c.result.w, c.result.h, c.result.jpeg.length] : c.error);
  p.stdin.end();
})();

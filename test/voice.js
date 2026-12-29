// Real speech model, synthetic voice: npx electron test/voice.js <speech.wav> <profile dir> <size>
process.env.SHAHEEN_TEST = '1'; const { app } = require('electron'), fs = require('fs'); const [wav, prof, size] = process.argv.slice(-3); app.setPath('userData', prof);
const M = require('../src/main.js'); const msgs = []; M.spy = (m) => { if (m.t === 'heard') msgs.push(m); };
M.onready = async () => { M.runner.submit = (t, o) => console.log('SUBMIT', t, JSON.stringify(o)); M.runner.enqueue = (s) => console.log('EARLY', s[0].text);
  const js = (c) => M.bar.webContents.executeJavaScript(c); await new Promise((r) => setTimeout(r, 1500));
  try { const pcm = fs.readFileSync(wav).subarray(44).toString('base64'); const t = Date.now(); console.log('device', await js(`__voice.load('${size}').then(()=>__voice.device)`), 'load s', (Date.now() - t) / 1000);
    await js(`(async()=>{const b=Uint8Array.from(atob('${pcm}'),c=>c.charCodeAt(0)),i=new Int16Array(b.buffer),f=Float32Array.from(i,x=>x/32768);__voice.lang='en';__voice.clear();const z=new Float32Array(16000);for(const a of [z.subarray(0,8000),f,z])for(let k=0;k+512<=a.length;k+=512){__voice.feed(a.slice(k,k+512));await new Promise(r=>setTimeout(r,32));}await new Promise(r=>setTimeout(r,1500));})()`);
    for (const m of msgs) console.log(m.final ? 'FINAL' : 'partial', m.text);
    console.log('one pass ms', await js(`(async()=>{const t=performance.now();await __voice.job({audio:new Float32Array(48000),lang:'ar'});return Math.round(performance.now()-t)})()`));
  } catch (e) { console.log('ERR', e.message); } app.exit(0); };

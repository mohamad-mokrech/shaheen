const { spawn } = require('child_process');
const { EventEmitter } = require('events');
const path = require('path'), fs = require('fs');

class Talon extends EventEmitter {
  constructor(shortDir) { super(); this.shortDir = shortDir; this.quick = 0; this.n = 0; this.wait = new Map(); this.start(); }
  start() {
    let exe = path.join(__dirname, '../native/talon.exe').replace('app.asar' + path.sep, 'app.asar.unpacked' + path.sep);
    // .NET Framework programs fail to start near the 260-character path limit, so run a copy from a short folder.
    if (exe.length > 230 && this.shortDir) { const to = path.join(this.shortDir, 'talon.exe'); try { fs.mkdirSync(this.shortDir, { recursive: true }); fs.copyFileSync(exe, to); } catch {} if (fs.existsSync(to)) exe = to; }
    const born = Date.now();
    this.p = spawn(exe, { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let buf = ''; this.p.stdout.setEncoding('utf8');
    this.p.stdout.on('data', (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
        if (m.event) { this.emit(m.event, m); continue; }
        const w = this.wait.get(m.id); this.wait.delete(m.id); if (!w) continue;
        if (m.ok) w.res(m.result); else w.rej(Object.assign(new Error(m.error), { cancelled: m.cancelled, typed: m.typed }));
      }
    });
    this.p.on('error', () => this.emit('gone'));
    this.p.stdin.on('error', () => {});
    this.p.on('exit', () => { for (const w of this.wait.values()) w.rej(new Error('The control engine stopped')); this.wait.clear(); if (this.closing) return; this.quick = Date.now() - born < 3000 ? this.quick + 1 : 0; if (this.quick >= 3) return this.emit('gone'); setTimeout(() => { this.start(); this.emit('restarted'); }, 500); });
  }
  call(op, args = {}) { return new Promise((res, rej) => { const id = ++this.n; this.wait.set(id, { res, rej }); this.p.stdin.write(JSON.stringify({ ...args, id, op }) + '\n'); }); }
  close() { this.closing = true; this.p.stdin.end(); }
}
module.exports = { Talon };

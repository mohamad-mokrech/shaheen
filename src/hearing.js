// Starts the speech process (ear.js) and keeps its model files. Audio goes from the microphone to that process and nowhere else.
const { utilityProcess } = require('electron'), path = require('path'), fs = require('fs');
const NAMES = { base: 'onnx-community/whisper-base', small: 'onnx-community/whisper-small', turbo: 'onnx-community/whisper-large-v3-turbo' };
const NEED = { base: ['encoder_model.onnx', 'decoder_model_merged_q4.onnx'], small: ['encoder_model.onnx', 'decoder_model_merged_q4.onnx'], turbo: ['encoder_model_fp16.onnx', 'decoder_model_merged_q4.onnx'] };
class Hearing {
  constructor({ from, dir, onProgress }) { Object.assign(this, { from, home: path.join(dir, 'ear'), models: path.join(dir, 'models'), onProgress }); this.jobs = new Map(); this.n = 0; }
  has(size) { return !!NEED[size] && NEED[size].every((f) => fs.existsSync(path.join(this.models, NAMES[size], 'onnx', f))); }
  /** Native libraries fail to load from inside the app archive or near the 260-character path limit, so they run from user data. */
  async unpack() {
    const list = []; const walk = (d) => { for (const e of fs.readdirSync(path.join(this.from, d), { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : list.push([p, fs.statSync(path.join(this.from, p)).size]); } }; walk('.');
    for (const [p, size] of list) { const to = path.join(this.home, p); let have = -1; try { have = fs.statSync(to).size; } catch {} if (have === size && !/\.c?js$|\.json$/.test(p)) continue; await fs.promises.mkdir(path.dirname(to), { recursive: true }); await fs.promises.writeFile(to, await fs.promises.readFile(path.join(this.from, p))); }
    fs.copyFileSync(path.join(__dirname, 'ear.js'), path.join(this.home, 'ear.js'));
  }
  async start() {
    if (this.p) return; await (this.ready = this.ready || this.unpack().catch((e) => { this.ready = null; throw e; })); if (this.p) return;
    const p = this.p = utilityProcess.fork(path.join(this.home, 'ear.js'), [this.models], { serviceName: 'Shaheen hearing', stdio: 'ignore' });
    p.on('message', (m) => { if (m.progress != null) return this.onProgress(m.progress); const j = this.jobs.get(m.id); this.jobs.delete(m.id); if (j) m.error ? j[1](new Error(m.error)) : j[0](m); });
    p.on('exit', () => { if (this.p === p) this.p = null; for (const j of this.jobs.values()) j[1](new Error('Speech recognition stopped')); this.jobs.clear(); });
  }
  job(m) { return new Promise((a, b) => { const id = ++this.n; this.jobs.set(id, [a, b]); this.p.postMessage({ ...m, id }); }); }
  async load(size) { if (!NAMES[size]) throw new Error('Unknown voice model'); await this.start(); return this.job({ load: size }); }
  async hear({ audio, lang }) { if (!this.p) throw new Error('Speech recognition stopped'); return this.job({ audio: new Float32Array(audio), lang }); }
  close() { if (this.p) this.p.kill(); }
  /** Takes over a model that an earlier version of Shaheen kept in the browser cache, so it isn't downloaded twice. */
  take({ size, file, at, chunk, last }) {
    if (!NAMES[size] || !/^(onnx\/)?[\w.]+$/.test(file)) throw new Error('Bad file'); const to = path.join(this.models, NAMES[size], file), tmp = to + '.part';
    fs.mkdirSync(path.dirname(to), { recursive: true }); const fd = fs.openSync(tmp, at ? 'r+' : 'w'); fs.writeSync(fd, Buffer.from(chunk), 0, chunk.byteLength, at); fs.closeSync(fd); if (last) fs.renameSync(tmp, to);
  }
}
module.exports = { Hearing };

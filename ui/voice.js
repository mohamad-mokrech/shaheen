// Microphone and end-of-speech detection. Audio stays in memory on this PC.
const RATE = 16000, END = 18;   // frames of 32 ms: a sentence ends after 0.58 s of silence
const GHOSTS = /^(thank you( for watching)?|thanks for watching|you|bye|\.+|شكرا( لكم)?( على المشاهدة)?|ترجمة .*|اشتركوا في القناة.*|موسيقى|music)$/i;
const NAMES = { base: 'whisper-base', small: 'whisper-small', turbo: 'large-v3-turbo' };
export class Voice {
  constructor(cb) { Object.assign(this, cb); this.on = false; this.ready = false; this.lang = 'ar'; this.utt = 0; this.levels = []; }
  async cached(size) { return (await this.api.earHas(size)) || (await this.old(size)).some((r) => /encoder.*onnx/.test(r.url)); }
  reset() { this.stop(); this.ready = false; this.loading = null; }
  load(size) { if (this.size !== size) { this.size = size; this.ready = false; this.loading = null; } return this.loading = this.loading || (async () => { await this.move(size); const m = await this.api.earLoad(size); if (this.size !== size) return; this.device = m.device; this.model = m.model; this.pass = m.pass; this.ready = true; })().catch((e) => { this.loading = null; throw e; }); }
  job(m) { return this.api.earHear(m); }
  // Earlier versions kept the model in the browser cache: move it to a file instead of downloading it again.
  async old(size) { try { return (await (await caches.open('transformers-cache')).keys()).filter((r) => r.url.includes(NAMES[size])); } catch { return []; } }
  async move(size) {
    if (await this.api.earHas(size)) return; const c = await caches.open('transformers-cache'), l = await this.old(size); if (!l.some((r) => /encoder.*onnx/.test(r.url))) return;
    l.sort((a, b) => /\.onnx/.test(a.url) - /\.onnx/.test(b.url));
    for (const r of l) { const m = r.url.split('?')[0].match(/\/resolve\/[^/]+\/(.+)$/); if (!m) continue; const b = await (await c.match(r)).blob(); for (let at = 0; at < b.size; at += 16e6) await this.api.earTake({ size, file: m[1], at, chunk: new Uint8Array(await b.slice(at, at + 16e6).arrayBuffer()), last: at + 16e6 >= b.size }); }
    if (await this.api.earHas(size)) for (const r of l) await c.delete(r);
  }
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.ctx = new AudioContext({ sampleRate: RATE }); await this.ctx.audioWorklet.addModule('mic.js');
    const node = new AudioWorkletNode(this.ctx, 'mic'); node.port.onmessage = (e) => this.feed(e.data); this.ctx.createMediaStreamSource(this.stream).connect(node); this.clear(); this.levels = []; this.on = true;
  }
  stop() { if (!this.on) return; this.on = false; if (this.talking) this.finish(); this.stream.getTracks().forEach((x) => x.stop()); this.ctx.close(); this.onLevel(0); }
  clear() { this.parts = []; this.pre = []; this.talking = false; this.quiet = 0; this.len = 0; this.voiced = 0; this.since = 0; this.guess = null; }
  // The room's own noise: the quiet end of the last three seconds. It follows a fan that starts, and the gaps between words.
  room(rms) { this.levels.push(rms); if (this.levels.length > 94) this.levels.shift(); return [...this.levels].sort((a, b) => a - b)[this.levels.length >> 3]; }
  feed(f) {   // 512-sample frames, 32 ms each
    let s = 0; for (const v of f) s += v * v; const rms = Math.sqrt(s / f.length), room = this.room(rms); this.onLevel(rms);
    const loud = rms > Math.max(this.talking ? 0.0025 : 0.0035, room * (this.talking ? 1.8 : 2.5));
    if (!this.talking) { this.pre.push(f); if (this.pre.length > 16) this.pre.shift(); this.voiced = loud ? this.voiced + 1 : 0; if (this.voiced >= 3) { this.talking = true; this.parts = this.pre; this.pre = []; this.len = this.parts.length; this.utt++; this.quiet = 0; this.since = 0; } return; }
    this.parts.push(f); this.len++; this.since++; if (loud) { this.quiet = 0; this.guess = null; } else this.quiet++;
    const slow = this.pass > 500; if (this.quiet === (slow ? 5 : 8)) this.guess = this.text();   // most pauses this long are the end, so the answer is ready when it is
    if (this.quiet >= END || this.len > 850) return this.finish();
    if (this.since >= (slow ? 44 : 22) && !this.pending && this.quiet < 3) { this.since = 0; this.hear(false); }
  }
  text() { const a = new Float32Array(this.parts.length * 512); this.parts.forEach((p, i) => a.set(p, i * 512)); const r = this.job({ audio: a, lang: this.lang }); r.catch(() => {}); return r; }
  finish() { const p = this.hear(true); this.clear(); return p; }
  async hear(final) {
    const id = this.utt, job = (final && this.guess) || this.text(); if (!final) this.pending = true;
    try { const c = (await job).text.trim(); if (!final && id !== this.utt) return; if (this.closed === id) return; if (final) this.closed = id; if (c && !GHOSTS.test(c.replace(/[.!؟?\[\]()♪]/g, '').trim())) this.onText({ id, text: c, final }); }
    catch (e) { this.onError(e.message); } finally { if (!final) this.pending = false; }
  }
}

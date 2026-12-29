// Runner: carries out steps, asks before consequences, and yields to the person at once.
const { LEARN, learns } = require('./memory');
const { match, matchName, norm, risk, parse } = require('./reflex');
class Stopped extends Error { constructor() { super('stopped'); this.stopped = true; } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PRIVATE = /1password|bitwarden|keepass|lastpass|dashlane|protonpass|credentialuibroker|consent/i;

class Runner {
  /** ui: {state, steps, review, ring, hints, clear, dive, shield, say} */
  constructor({ talon, ui, openUrl, brain }) {
    Object.assign(this, { talon, ui, openUrl, brain });
    this.running = false; this.queue = []; this.steps = []; this.hintMap = []; this.gen = 0; this.past = [];
    talon.on('panic', () => this.stop()); talon.on('takeover', () => {});
  }
  get busy() { return this.running; }

  stop() {
    this.gen++; this.queue = []; this.steer = [];
    this.talon.call('cancel').catch(() => {});
    if (this.gate) { const g = this.gate; this.gate = null; g(false); }
    if (this.abort) this.abort.abort();
    this.ui.clear();
    if (this.running) this.ui.state('stopped');
  }
  answer(yes) { if (this.gate) { const g = this.gate; this.gate = null; g(yes); return true; } return false; }
  live(gen) { if (gen !== this.gen) throw new Stopped(); }

  /** Whole request, typed or spoken. `skip` clauses already ran while the person was still talking. */
  submit(text, { skip = 0 } = {}) {
    const n = norm(text);
    if (/^(stop|cancel|halt|enough|وقف|توقف|قف|خلص|ايقاف|الغ|الغاء)( (it|now|هلا|هلق))?$/.test(n)) return this.stop();
    if (this.gate) {
      if (/^(yes|yeah|yep|ok|okay|sure|go ahead|continue|allow|do it|نعم|اي|ايوه|ايه|تمام|موافق|كمل|اوكي|يلا)$/.test(n)) return this.answer(true);
      if (/^(no|nope|don.?t|لا|لاء|بلاش)$/.test(n)) return this.answer(false);
    }
    const mem = this.memory;
    if (mem && !skip && !this.thinking) {
      const own = mem.expand(text); if (own) text = own;
      const what = learns(text); if (what) return this.brain.ready() ? this.enqueue([{ think: LEARN(what), text }]) : this.ui.say('unknown', text);
      const reply = own ? null : mem.handle(text); if (reply) { if (!this.running) { this.steps = []; this.ui.steps([]); } this.ui.say('answer', reply); return; }
    }
    const steps = parse(text).slice(skip);
    if (!steps.length) return;
    const unknown = steps.some((s) => !s.action || (s.unsure && this.brain.ready()));
    if (unknown && this.thinking) { this.steer.push(text); this.ui.state('steered'); return; }   // redirect mid-task
    if (unknown) {
      if (!this.brain.ready()) { this.ui.say('unknown', steps.find((s) => !s.action).text); return; }
      return this.enqueue([{ think: skip ? `${text}\n(The first ${skip} part(s) of this request are already done.)` : text, text }]);
    }
    return this.enqueue(steps);
  }
  enqueue(steps) {
    if (!this.running) this.steps = [];
    for (const s of steps) { s.status = 'waiting'; this.steps.push(s); this.queue.push(s); }
    this.ui.steps(this.steps);
    if (!this.running) this.done = this.loop();
    return this.done;
  }
  async loop() {
    this.running = true; const gen = this.gen; this.asked = new Set(); this.steer = []; let step;
    this.ui.state('working');
    try {
      await this.talon.call('arm');
      while ((step = this.queue.shift())) {
        this.live(gen); step.status = 'now'; this.ui.steps(this.steps); const t = Date.now();
        if (step.think) await this.think(step, gen);
        else try { await this.act(step.action, gen); } catch (e) {
          // Not on screen under that name: let the model take it from here, if there is one.
          if (!['notfound', 'noapp', 'nowin'].includes(e.code) || !this.brain.ready()) throw e;
          this.live(gen); const rest = [step, ...this.queue.splice(0)].map((s) => s.text).join(', then ');
          await this.think({ think: `${rest}\n(Earlier parts of the request, if any, are done.)` }, gen);
          for (const s of this.steps) if (s.status === 'waiting') s.status = 'done';
        }
        step.ms = Date.now() - t; step.status = 'done'; this.ui.steps(this.steps);
      }
      this.ui.state('done');
    } catch (e) {
      this.queue = [];
      if (step) { step.status = e.stopped ? 'stopped' : 'failed'; this.ui.steps(this.steps); }
      if (e.stopped || gen !== this.gen) this.ui.state('stopped'); else this.ui.say(e.code || 'failed', e.detail || e.message);
    } finally { this.remember(); this.running = false; this.thinking = false; this.talon.call('disarm').catch(() => {}); }
  }
  ask(kind, info) { this.ui.review({ kind, ...info }); return new Promise((r) => { this.gate = r; }).finally(() => this.ui.review(null)); }

  /** One action, with pause-and-resume when the person takes the mouse. */
  async act(a, gen, from = 'reflex') {
    let action = { ...a };
    for (;;) {
      this.live(gen);
      try { return await this.once(action, gen, from); } catch (e) {
        if (!e.cancelled) throw e;
        this.live(gen);
        if (action.do === 'type') action.text = action.text.slice(e.typed || 0);
        const go = await this.ask('takeover', {});
        this.live(gen); if (!go) { this.gen++; throw new Stopped(); }
        await this.talon.call('arm');
      }
    }
  }
  async review(a, ctx, gen) {
    const why = risk(a, ctx); if (!why) return;
    const w = ctx.window || {};
    if (why === 'blind') { const k = 'blind' + w.hwnd; if (this.asked.has(k)) return; this.asked.add(k); }
    if (ctx.element) this.ui.ring(ctx.element.rect, '', 'review');
    await this.talon.call('disarm');
    const ok = await this.ask(why, { what: ctx.element ? ctx.element.name : a.text || a.combo || '', where: w.title || w.process || '' });
    this.ui.clear(); this.live(gen);
    if (!ok) throw Object.assign(new Error('The person said no to this action'), { code: 'declined', declined: true });
    await this.talon.call('arm');
  }
  guard(w) { if (w && PRIVATE.test(w.process || '')) throw Object.assign(new Error('Private app'), { code: 'private' }); }
  async window(gen) {
    const w = await this.talon.call('target'); this.live(gen);
    if (!w) throw Object.assign(new Error('No window'), { code: 'nowindow' });
    this.guard(w); return w;
  }
  async look(target, gen, wait = 2500) {
    const end = Date.now() + wait; let w;
    for (;;) {
      w = await this.window(gen);
      const s = await this.talon.call('snapshot', { hwnd: w.hwnd }).catch(() => ({ elements: [] })); this.live(gen);
      const element = match(target, s.elements); if (element) return { element, window: w };
      if (Date.now() > end) throw Object.assign(new Error('Not found: ' + target), { code: 'notfound', detail: target });
      await sleep(120);
    }
  }
  async press(a, rect, w, gen) {
    if (w) await this.talon.call('focus', { hwnd: w.hwnd });
    this.live(gen);
    const x = Math.round(rect.x + rect.w / 2), y = Math.round(rect.y + rect.h / 2);
    const from = await this.talon.call('cursor'); this.ui.dive(from, { x, y }, rect);
    const unshield = this.ui.shield(x, y);
    try { await this.talon.call('click', { x, y, button: a.button || 'left', count: a.count || 1, ms: 170 }); } finally { unshield(); }
    await sleep(60);
  }
  async once(a, gen, from) {
    const T = this.talon; this.ui.doing(a.do, a.app || (a.element && a.element.name) || a.target || a.combo || '');
    switch (a.do) {
      case 'wait': { const end = Date.now() + a.ms; while (Date.now() < end) { this.live(gen); await sleep(50); } return; }
      case 'clear': this.ui.clear(); return;
      case 'url': return this.arrive(() => this.openUrl(a.url), gen, 2500);
      case 'open': {
        if (a.existing) { const w = this.pick(a.app, await T.call('windows')); if (w) { await T.call('focus', { hwnd: w.hwnd }); return; } }
        this.apps = this.apps || await T.call('apps');
        const app = matchName(a.app, this.apps);
        if (!app) throw Object.assign(new Error('No app: ' + a.app), { code: 'noapp', detail: a.app });
        return this.arrive(() => T.call('launch', { appId: app.appId }), gen, 6000);
      }
      case 'window': {
        let w;
        if (a.title) { w = this.pick(a.title, await T.call('windows')); if (!w) throw Object.assign(new Error('No window: ' + a.title), { code: 'nowin', detail: a.title }); } else w = await this.window(gen);
        await T.call('window', { hwnd: w.hwnd, action: a.op }); await sleep(120); return;
      }
      case 'hints': {
        const w = await this.window(gen), s = await T.call('snapshot', { hwnd: w.hwnd });
        this.hintMap = s.elements.filter((e) => e.enabled && e.role !== 'document').slice(0, 250).map((e, i) => ({ ...e, n: i + 1 })); this.hintWin = w;
        this.ui.hints(this.hintMap.map(({ n, rect }) => ({ n, rect }))); return;
      }
      case 'point': {
        const f = a.rect ? { element: { rect: a.rect, name: a.label } } : await this.look(a.target, gen);
        this.ui.ring(f.element.rect, a.label || f.element.name, 'point'); return;
      }
      case 'click': {
        let f;
        if (a.hint) { const e = this.hintMap[a.hint - 1]; if (!e) throw Object.assign(new Error('No number'), { code: 'nohint', detail: String(a.hint) }); f = { element: e, window: this.hintWin }; }
        else if (a.rect) { f = { element: a.element, window: await this.window(gen), unseen: !a.element }; }
        else f = await this.look(a.target, gen);
        this.guard(f.window); await this.review(a, f, gen);
        if (a.hint) this.ui.clear();
        return this.press(a, a.rect || f.element.rect, f.window, gen);
      }
      case 'type': {
        const w = await this.window(gen); await T.call('focus', { hwnd: w.hwnd });
        const fo = await T.call('focused'); if (fo && fo.password) throw Object.assign(new Error('Password field'), { code: 'password' });
        await this.review(a, { window: w, focused: fo }, gen); await T.call('focus', { hwnd: w.hwnd });
        // Big editors cover half the screen: mark their corner, not their middle.
        if (fo && fo.rect && fo.rect.w > 0) this.ui.at({ x: fo.rect.x + 14, y: fo.rect.y + Math.min(fo.rect.h / 2, 60), w: 1, h: 1 }, { x: fo.rect.x, y: fo.rect.y, w: Math.min(fo.rect.w, 900), h: Math.min(fo.rect.h, 170) });
        return T.call('type', { text: a.text });
      }
      case 'keys': {
        const media = /^(volume|mute|playpause|next|previous|win\+)/.test(a.combo);
        const w = media ? await T.call('target') : await this.window(gen);
        if (!media) await T.call('focus', { hwnd: w.hwnd });
        await this.review(a, { window: w || {} }, gen); if (!media) await T.call('focus', { hwnd: w.hwnd });
        return T.call('keys', { combo: a.combo, times: a.times || 1 });
      }
      case 'scroll': {
        const w = await this.window(gen); await T.call('focus', { hwnd: w.hwnd });
        const r = a.rect || w.rect; return T.call('scroll', { dir: a.dir, amount: a.amount || 7, x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2) });
      }
    }
    throw new Error('Unknown action ' + a.do);
  }
  pick(name, windows) {
    const byTitle = matchName(name, windows, 'title'); if (byTitle) return byTitle;
    const n = norm(name).replace(/ /g, ''); return windows.find((w) => norm(w.process).replace(/ /g, '').includes(n));
  }
  /** Launch something and return as soon as its window is in front. */
  async arrive(go, gen, max) { try { return await this.arriving(go, gen, max); } finally { this.openedAt = Date.now(); } }
  async arriving(go, gen, max) {
    const before = await this.talon.call('target'); const old = new Set((await this.talon.call('windows')).map((w) => w.hwnd));
    await go(); const end = Date.now() + max, sig = before ? before.hwnd + before.title : '';
    while (Date.now() < end) {
      this.live(gen); await sleep(60);
      const fresh = (await this.talon.call('windows')).find((w) => !old.has(w.hwnd));
      if (fresh) { await this.talon.call('focus', { hwnd: fresh.hwnd }); await sleep(80); return; }
      const now = await this.talon.call('target'); if (now && now.hwnd + now.title !== sig) { await sleep(80); return; }
    }
  }
  /** The last few requests, so "close it", "no, the other one" or "do it again" mean something to the model. */
  remember() {
    const l = this.steps, how = l.some((s) => s.status === 'stopped') ? 'the user stopped it' : l.some((s) => s.status === 'failed') ? 'failed' : 'done';
    this.past.push({ at: Date.now(), text: l.map((s) => s.text).join(', then ').slice(0, 300), how, said: this.reply || '' }); this.past = this.past.slice(-6); this.reply = '';
  }
  context() {
    const l = this.past.filter((p) => Date.now() - p.at < 15 * 60000), now = new Date();
    return `Local time: ${now.toLocaleString('en-GB', { weekday: 'long', dateStyle: undefined, year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.` + (l.length ? `\nEarlier requests, already handled, for context only (oldest first):\n${l.map((p) => `- "${p.text}" (${p.how}${p.said ? `; you replied: "${p.said.slice(0, 200)}"` : ''})`).join('\n')}` : '') + '\n' + (this.memory ? this.memory.about() : '') + '\nRequest now: ';
  }
  async think(step, gen) {
    this.thinking = true; this.tipped = new Set(); this.abort = new AbortController();
    try { const msg = await this.brain.run(this.context() + step.think, { runner: this, gen, signal: this.abort.signal }); this.live(gen); this.reply = String(msg || ''); this.ui.say('answer', msg); }
    catch (e) { this.live(gen); throw e; } finally { this.thinking = false; this.abort = null; }
  }
}
module.exports = { Runner, Stopped, PRIVATE };

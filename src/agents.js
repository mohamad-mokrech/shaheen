// Runs open-ended tasks through the official, unmodified Claude Code and Antigravity CLIs, signed in by the person.
// They think; Shaheen is their only tool (over MCP). No sign-in token is ever read or stored here.
const { spawn, execFile } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const { Mcp } = require('./mcp'); const { SYSTEM, PARAMS } = require('./brain');
const home = os.homedir(), fail = (code, detail = '') => Object.assign(new Error(detail || code), { code, detail: String(detail).slice(0, 220) });
const LIMIT = /quota|rate.?limit|usage limit|limit reached|resource.?exhausted|too many requests|\b429\b|hit your limit/i, AUTH = /not logged in|log ?in|sign ?in|authenticat|unauthori[sz]ed|oauth|\b401\b/i;
const onPath = (n) => (process.env.PATH || '').split(path.delimiter).map((d) => path.join(d, n));
const first = (l) => l.find((p) => { try { return fs.statSync(p).isFile(); } catch { return false; } });
// winget doesn't always make a link, so look in its package folder too.
const winget = (id, exe) => { const d = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages'); try { return fs.readdirSync(d).filter((x) => x.startsWith(id + '_')).map((x) => path.join(d, x, exe)); } catch { return []; } };
const find = { gemini: () => first([path.join(home, '.gemini/bin/agy.exe'), ...onPath('agy.exe')]), claude: () => first([path.join(home, '.local/bin/claude.exe'), path.join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Links/claude.exe'), ...winget('Anthropic.ClaudeCode', 'claude.exe'), ...onPath('claude.exe')]) };
// Subscription sign-in is what the person asked for, so a stray API key must not take over.
const env = () => { const e = { ...process.env, MCP_TOOL_TIMEOUT: '1800000' }; for (const k of Object.keys(e)) if (/^(ANTHROPIC_|CLAUDE|GEMINI_API_KEY|GOOGLE_API_KEY)/i.test(k)) delete e[k]; return e; };
const ACT = { ...PARAMS, properties: { ...PARAMS.properties, finish: { type: 'string', description: 'Final reply to the user, when these actions complete the whole task and you need not look again' }, lesson: { type: 'string', description: 'Optional, for later tasks: one short general tip about how this app works' } } };
const TOOLS = [{ name: 'act', description: 'Run actions in order on the PC, then return a fresh view of the active window.', inputSchema: ACT }, { name: 'look', description: 'Return a fresh view of the active window without acting.', inputSchema: { type: 'object', properties: {} } }];
const PROMPT = `${SYSTEM}
Your only tools are on the MCP server "shaheen": "act" and "look". Element numbers are valid only for the latest view. Be quick: decide at once and act in as few calls as possible.
When a batch completes the whole task with simple, predictable actions, put your short final reply in "finish": it is shown only if every action succeeds, and the task ends there. Do not use finish if you must read a result, or if a step could lead somewhere unexpected; then check the latest view before you say it is done.
When something in an app was hard to find or did not work the first way, add "lesson" with the way that did work, in one English sentence that will still be true next time ("Export is under File > Share; ctrl+e does nothing"). Never put anything about the user or the content on screen in it.
Arguments for act follow this JSON schema: ${JSON.stringify(ACT)}
Example: {"actions":[{"do":"click","el":12},{"do":"type","text":"hello"},{"do":"keys","combo":"ctrl+s"}],"finish":"Saved."}`;

// Antigravity can always read files, and a deny rule beats any allow rule. So everything beside the path to its own
// picture folder is denied, level by level: a malicious page must not talk it into reading private files.
function sealed(keep) {
  const deny = [], parts = keep.replace(/\\/g, '/').split('/'), full = parts.join('/').toLowerCase();
  // Rules match by leading characters, so "pic" would also block "pictures": close such a neighbour with a slash.
  // Windows keeps old names ("Local Settings", "Application Data") that lead back to a folder above this one. Antigravity
  // follows them, so denying the old name would deny the picture too; everything beside it is still denied by its real path.
  const above = (x) => { try { const r = fs.realpathSync(x).replace(/\\/g, '/').replace(/\/$/, '').toLowerCase(); return full === r || full.startsWith(r + '/'); } catch { return false; } };
  const f = (x) => above(x) || deny.push(`read_file(${full.startsWith(x.toLowerCase()) ? x + '/' : x})`);
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (c + ':' !== parts[0].toUpperCase() && fs.existsSync(c + ':/')) f(c + ':/');
  for (let i = 1; i < parts.length; i++) { const dir = parts.slice(0, i).join('/') + '/'; let l = []; try { l = fs.readdirSync(dir); } catch {} for (const n of l) if (n.toLowerCase() !== parts[i].toLowerCase()) f(dir + n); }
  return deny;
}

/** Every other tool server Antigravity knows: from its own config, from its plugins, and those it has connected to before. */
function otherTools() {
  const out = new Set(), json = (f) => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return Object.keys(d.mcpServers || d); } catch { return []; } }, ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  for (const n of json(path.join(home, '.gemini/config/mcp_config.json'))) out.add(n);
  const dir = path.join(home, '.gemini/config/plugins'); for (const p of ls(dir)) for (const n of json(path.join(dir, p, 'mcp_config.json'))) { out.add(`${p}_${n}`); out.add(n); }
  for (const n of ls(path.join(home, '.gemini/antigravity-cli/mcp'))) out.add(n);
  out.delete('shaheen'); return [...out];
}

class Agents {
  constructor({ brain, settings, dir }) { Object.assign(this, { brain, settings, dir }); this.kids = new Set(); }
  async start() {
    this.mcp = await new Mcp(TOOLS, (n, a) => this.tool(n, a)).start(); const J = (f, o) => { const p = path.join(this.dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof o === 'string' ? o : JSON.stringify(o, null, 2)); return p; };
    const pictures = path.join(this.dir, 'gemini/pictures').replace(/\\/g, '/'); fs.mkdirSync(pictures, { recursive: true }); this.picture = pictures + '/screen.jpg'; this.wipe();
    const auth = { Authorization: 'Bearer ' + this.mcp.token };
    this.claudeMcp = J('claude/mcp.json', { mcpServers: { shaheen: { type: 'http', url: this.mcp.url, headers: auth } } });
    const others = otherTools();   // could act on the PC without Shaheen's review, so they stay off here
    J('gemini/.agents/mcp_config.json', { mcpServers: { ...Object.fromEntries(others.map((n) => [n, { command: 'none', disabled: true }])), shaheen: { serverUrl: this.mcp.url, headers: auth, timeoutSeconds: 1800 } } });
    J('gemini/.agents/agents/shaheen.md', `---\nname: shaheen\ndescription: Operates this PC through Shaheen.\nexcludeDefaultComponents: false\ncommandExecutionPolicy: off\nsubagent: false\nmainAgent: true\n---\n\n${PROMPT}\nEach view names a screenshot file. The element list is usually enough, so open that file with read_file, at exactly that path, only when you truly need to see the picture. Use no other tools.\n`);
    this.geminiSettings = path.join(this.dir, 'gemini/session.json'); this.pictures = pictures;
    this.warm();
  }
  /** Written afresh before each Gemini process, so files and add-ons that appeared meanwhile are closed too. */
  lock() { fs.writeFileSync(this.geminiSettings, JSON.stringify({ modelProvider: '', permissions: { allow: ['mcp(shaheen/*)', `read_file(${this.pictures})`], deny: ['command(*)', 'write_file(*)', ...sealed(this.pictures), ...otherTools().map((n) => `mcp(${n}/*)`)] } }, null, 2)); }
  order() { const b = this.settings().brain; return b === 'both' ? ['claude', 'gemini'] : b === 'claudecode' ? ['claude'] : b === 'gemini' ? ['gemini'] : []; }
  exe(n) { return (n === 'claude' && this.testClaude) || (find[n]() && [find[n]()]); }
  ready() { return this.order().length > 0; }
  /** 'missing' | 'signin' | 'ready' for each app, for the settings panel. */
  async status() {
    if (this.exe('gemini') && !fs.existsSync(this.geminiSettings)) this.lock();   // the check reads this file, which otherwise appears with the first task
    const ask = (n, args) => new Promise((ok) => { const x = this.exe(n); if (!x) return ok('missing'); execFile(x[0], [...x.slice(1), ...args], { env: env(), cwd: this.dir, windowsHide: true, timeout: 20000 }, (e, out) => ok(!e && (n === 'claude' || /gemini/i.test(out)) ? 'ready' : 'signin')).stdin.end(); });
    const [claude, gemini] = await Promise.all([ask('claude', ['auth', 'status']), ask('gemini', ['--settings', this.geminiSettings, 'models'])]); return { claude, gemini };
  }

  // ---------- The tools ----------
  /** Antigravity takes no pictures directly, so it gets one file that every new view overwrites. */
  words(view) { let pic = ''; if (this.job && this.job.via === 'gemini' && view.shot) { fs.writeFileSync(this.picture, Buffer.from(view.shot.jpeg, 'base64')); pic = `\nScreenshot file: ${this.picture}`; } return `<screen>\n${view.text}${pic}\n</screen>`; }
  wipe() { try { fs.rmSync(this.picture, { force: true }); } catch {} }
  blocks(view, before = '') { return [{ type: 'text', text: before + this.words(view) }, ...(view.shot && this.job && this.job.via === 'claude' ? [{ type: 'image', data: view.shot.jpeg, mimeType: 'image/jpeg' }] : [])]; }
  async tool(name, args) {
    const j = this.job; if (!j) throw new Error('No task is running. Wait for the user.');
    if (name !== 'act' && name !== 'look') throw new Error(`No tool "${name}". Use "act" or "look".`);
    const turn = (j.chain || Promise.resolve()).then(async () => {   // one hand on the mouse at a time
      if (this.job !== j) throw new Error('This task has ended.');
      if (++j.turns > 80) throw new Error('Too many steps. Stop and tell the user.');
      const log = name === 'act' ? await this.brain.perform(args.actions, j.view, j) : [];
      if (typeof args.lesson === 'string' && j.runner.memory) j.runner.memory.tip(j.view && j.view.process, args.lesson);
      if (typeof args.finish === 'string' && args.finish.trim() && name === 'act' && log.every((l) => / ok$/.test(l)) && !j.runner.steer.length) { this.job = null; j.finish(args.finish.trim()); return [{ type: 'text', text: 'Done and shown to the user. Reply with just: ok' }]; }
      j.view = await this.brain.view(j.runner, j.gen); const said = j.runner.steer.splice(0);
      return this.blocks(j.view, `${log.length ? log.join('\n') + '\n' : ''}${said.length ? `New instruction from the user: ${said.join(' ')}\n` : ''}`);
    });
    j.chain = turn.catch(() => {}); return turn;
  }

  // ---------- A task ----------
  async run(goal, { runner, gen, signal }) {
    const order = this.order(), have = order.filter((n) => this.exe(n)); if (!have.length) throw fail(order[0] === 'claude' ? 'noclaude' : 'nogemini');
    const j = this.job = { runner, gen, turns: 0 }; const finished = new Promise((r) => { j.finish = r; });
    try {
      for (let i = 0; ; i++) {
        j.via = have[i]; j.view = await this.brain.view(runner, gen);
        const text = `${i ? 'Another assistant may have started this task. Check the screen before repeating anything.\n' : ''}${goal}\n\n${this.words(j.view)}`;
        try { const run = this[have[i]](text, signal); run.catch(() => {}); return await Promise.race([run, finished]); } catch (e) { runner.live(gen); if (i + 1 < have.length && ['quota', 'signin', 'model'].includes(e.code)) continue; throw e; }
      }
    } finally { if (this.job === j) this.job = null; this.wipe(); }
  }
  spawn(n, args, cwd) { const x = this.exe(n), p = spawn(x[0], [...x.slice(1), ...args], { cwd, env: env(), windowsHide: true }); this.kids.add(p); p.err = ''; p.stderr.on('data', (d) => { p.err = (p.err + d).slice(-2000); }); p.stdin.on('error', () => {}); p.on('error', (e) => { p.err += e.message; }); p.on('close', () => this.kids.delete(p)); return p; }
  lines(p, f) { let b = ''; p.stdout.setEncoding('utf8'); p.stdout.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); let m; try { m = JSON.parse(l); } catch { continue; } f(m); } }); }
  why(t) { return fail(LIMIT.test(t) ? 'quota' : AUTH.test(t) ? 'signin' : 'model', t.trim().split('\n').pop()); }

  claude(text, signal) {
    const cwd = path.dirname(this.claudeMcp), model = { opus: 'opus', haiku: 'haiku' }[this.settings().claudePlanModel] || 'sonnet';
    const p = this.spawn('claude', ['-p', '--output-format', 'stream-json', '--verbose', '--system-prompt', PROMPT, '--tools', '', '--mcp-config', this.claudeMcp, '--strict-mcp-config', '--setting-sources', '', '--allowedTools', 'mcp__shaheen__act,mcp__shaheen__look', '--no-session-persistence', '--model', model, '--effort', 'low'], cwd);
    return new Promise((ok, no) => {
      let end; signal.addEventListener('abort', () => { p.kill(); no(new Error('aborted')); }, { once: true });
      this.lines(p, (m) => { if (m.type === 'result') end = m; });
      p.on('close', () => end && !end.is_error ? ok(String(end.result || '')) : no(this.why((end && String(end.result || end.subtype || '')) || p.err || 'Claude Code stopped')));
      p.stdin.end(text);
    });
  }
  /** Antigravity stays open between tasks, so the next one starts at once. */
  warm() {
    const model = this.settings().geminiModel || 'gemini-4-hydrogen-low'; if (!this.order().includes('gemini') || !this.exe('gemini')) return null;
    if (this.g && this.g.alive && this.g.model === model && this.g.tasks < 6) return this.g;
    this.cool(); this.lock(); const p = this.spawn('gemini', ['--input-format', 'stream-json', '--output-format', 'stream-json', '--settings', this.geminiSettings, '--agent', 'shaheen', '--model', model, '--disable-slash-commands'], path.dirname(this.geminiSettings));
    const g = this.g = { p, model, tasks: 0, alive: true }; this.lines(p, (m) => { const u = m.step_update; if (this.spyTools && u && u.step_type === 'tool' && u.state === 'DONE') this.spyTools.push([u.tool_name, u.tool_info && u.tool_info.error]); if (m.event === 'result' && g.done) g.done(m.result); }); p.on('close', () => { g.alive = false; if (g.done) g.done({ status: 'ERROR', error: p.err || 'Antigravity stopped' }); }); return g;
  }
  cool() { if (this.g) { this.g.alive = false; this.g.p.kill(); this.g = null; } }
  gemini(text, signal) {
    return this.free().then((g) => new Promise((ok, no) => {
      if (signal.aborted) return no(new Error('aborted')); g.tasks++;
      signal.addEventListener('abort', () => { if (g.done) { g.done = null; this.cool(); no(new Error('aborted')); setTimeout(() => this.warm(), 300); } }, { once: true });
      g.done = (r) => { g.done = null; if (r.status === 'SUCCESS') return ok(String(r.response || '').trim()); this.cool(); const e = r.error; no(this.why((typeof e === 'string' ? e : e && (e.message || JSON.stringify(e))) || g.p.err || r.status)); };
      g.p.stdin.write(JSON.stringify({ event: 'user', message: { content: text } }) + '\n');
    }));
  }
  /** The last task may have ended early with "finish" while Antigravity is still wrapping up; give it a moment. */
  async free() { const end = Date.now() + 4000; while (this.g && this.g.alive && this.g.done && Date.now() < end) await new Promise((r) => setTimeout(r, 40)); if (this.g && this.g.done) { this.g.done = null; this.cool(); } return this.warm(); }
  close() { for (const p of this.kids) p.kill(); if (this.mcp) this.mcp.close(); }
}
module.exports = { Agents };

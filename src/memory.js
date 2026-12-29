// What Shaheen has been taught, in one readable file on this PC: facts about the person, their own commands, and tips about apps.
const fs = require('fs'), path = require('path'); const { norm } = require('./reflex'), { is } = require('./intent');
const SECRET = /password|passcode|\bpin\b|باسورد|كلمه (السر|المرور)|رقم (البطاقه|السري)|(\d[ -]?){12,}/i;
// Other people write what is on screen in these, so nothing learned there is kept.
const OPEN_WORLD = /chrome|msedge|brave|firefox|opera|whatsapp|telegram|discord|slack|teams|outlook|olk|thunderbird|messenger|signal/i;
const AR = (s) => /[\u0600-\u06ff]/.test(s);
class Memory {
  constructor(file) { this.file = file; this.d = { facts: [], words: [], apps: {} }; try { Object.assign(this.d, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch {} }
  save() { fs.mkdirSync(path.dirname(this.file), { recursive: true }); try { fs.copyFileSync(this.file, this.file + '.bak'); } catch {} fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.d, null, 2)); fs.renameSync(this.file + '.tmp', this.file); }
  /** Is this sentence teaching something, rather than asking for it now? */
  teaches(text) { return /^(شاهين )?(تذكر|تذكري|اتذكر|remember|لما|وقت|كل ما|اذا قل|when i say|whenever i say|انسي|انس|forget|تعلم|تعلمي|اتعلم|learn)( |$)/.test(norm(text)); }
  word(text) {   // "لما قول الشغل، افتح كروم وواتساب"
    const m = String(text).trim().match(/^(?:شاهين\s+)?(?:لما|وقت|كل ما|[إا]ذا|when(?:ever)?)\s+(?:ب?[تا]?قول|[أا]قول|قلك|قلتلك|ب?قلك|ب?قلّك|i say)(?:\s*لك)?\s+(.+)$/i); if (!m) return null;
    let [say, act] = m[1].split(/\s*[,،:]\s*(.*)/s); if (!act) { const w = m[1].split(/\s+/), i = w.findIndex((x, j) => j && (is(norm(x), 'OPEN', 'GO', 'CLOSE', 'PUT', 'MUTE', 'UP', 'DOWN', 'PLAY', 'BIG', 'SMALL', 'DO') || /^(يعني|معناها|معناتها|بدي|اكتب|اكبس|دور|ابحث|type|search)$/.test(norm(x)))); if (i < 1) return null; say = w.slice(0, i).join(' '); act = w.slice(i).join(' '); }
    act = act.replace(/^(?:يعني|معناها|معناتها|then)\s+/, ''); say = norm(say.replace(/["“”«»]/g, '')); return say && act && say.split(' ').length <= 6 ? { say, do: act.slice(0, 400) } : null;
  }
  expand(text) { const n = norm(text).replace(/^(شاهين|يلا|please) /, ''), w = this.d.words.find((x) => x.say === n); return w ? w.do : null; }
  /** Handles teaching sentences without a model. Returns the reply, or null if the sentence is something else. */
  handle(text) {
    const n = norm(text), ar = AR(text), t = (a, e) => (ar ? a : e); let m;
    if (/^(شو بتعرف عني|شو حافظ( عني)?|شو تعلمت|شو متذكر|what do you know( about me)?|what have you learned)$/.test(n)) return this.list(ar);
    const w = this.word(text);
    if (w) { if (SECRET.test(norm(w.do)) || SECRET.test(w.do)) return t('ما بحفظ كلمات سر أو أرقام بطاقات.', 'I don’t keep passwords or card numbers.'); this.d.words = [...this.d.words.filter((x) => x.say !== w.say), w].slice(-60); this.save(); return t(`حفظت. لما تقول "${w.say}" بعمل: ${w.do}`, `Saved. When you say "${w.say}" I’ll do: ${w.do}`); }
    if ((m = String(text).trim().match(/^(?:شاهين\s+)?(?:تذكر[ي]?|[إا]تذكر[ي]?|remember)\s+(?:[إا]نو?ه?\s+|that\s+)?(.+)$/i))) { const f = m[1].slice(0, 300); if (SECRET.test(norm(f)) || SECRET.test(f)) return t('ما بحفظ كلمات سر أو أرقام بطاقات.', 'I don’t keep passwords or card numbers.'); if (!this.d.facts.includes(f)) this.d.facts = [...this.d.facts, f].slice(-40); this.save(); return t(`حفظت: ${f}`, `Saved: ${f}`); }
    if ((m = n.match(/^(?:انسي|انس|forget)\s+(.+)$/))) {
      const all = /^(كل شي|everything|all)$/.test(m[1]), q = m[1].replace(/^(انو|انه|that) /, ''), hit = (s) => all || norm(s).includes(q), size = () => this.d.facts.length + this.d.words.length + Object.values(this.d.apps).flat().length, before = size();
      this.d.facts = this.d.facts.filter((x) => !hit(x)); this.d.words = this.d.words.filter((x) => !hit(x.say)); for (const k of Object.keys(this.d.apps)) { this.d.apps[k] = hit(k) ? [] : this.d.apps[k].filter((x) => !hit(x)); if (!this.d.apps[k].length) delete this.d.apps[k]; }
      const gone = before - size(); if (gone) this.save(); return gone ? t(`نسيت ${gone}.`, `Forgot ${gone}.`) : t('ما لقيت شي متل هيك بذاكرتي.', 'I have nothing like that saved.');
    }
    return null;
  }
  list(ar) {
    const { facts, words, apps } = this.d, out = []; if (facts.length) out.push((ar ? 'عنك:' : 'About you:') + facts.map((x) => '\n- ' + x).join('')); if (words.length) out.push((ar ? 'أوامرك:' : 'Your commands:') + words.map((x) => `\n- ${x.say}: ${x.do}`).join(''));
    if (Object.keys(apps).length) out.push((ar ? 'برامج تعلّمتها:' : 'Apps I’ve learned:') + Object.entries(apps).map(([k, l]) => `\n- ${k} (${l.length})`).join('')); return out.join('\n') || (ar ? 'لسا ما علّمتني شي. جرّب: "تذكر إنو أستاذي اسمه فلان"، أو "لما قول الشغل، افتح كروم وافتح وورد".' : 'Nothing yet. Try: "remember that my boss is Sam", or "when I say work, open Chrome and open Word".');
  }
  /** A tip the model found out about an app. It is only ever shown back as a hint: review rules don't depend on it. */
  tip(app, text) { const k = String(app || '').toLowerCase(), s = String(text || '').replace(/https?:\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 180); if (!k || s.length < 8 || OPEN_WORLD.test(k) || SECRET.test(s)) return false; const l = this.d.apps[k] || []; if (l.some((x) => norm(x) === norm(s))) return false; this.d.apps[k] = [...l, s].slice(-14); this.save(); return true; }
  tips(app) { return this.d.apps[String(app || '').toLowerCase()] || []; }
  about() { return this.d.facts.length ? `What the user asked you to remember:\n${this.d.facts.map((x) => '- ' + x).join('\n')}\n` : ''; }
}
const LEARN = (what) => `Learn how to use "${what}" so that you are quick in it later. Open it if it isn't open. Look through its menus, toolbar and tabs, opening them only to read what is there, and close each again with esc. Change nothing: don't edit, save, send, delete, sign in, buy, install or switch any option. Save each useful thing as "lesson" on an act call (where a common task lives, its shortcut, what an unnamed button does), about 6 to 10 lessons, in at most 14 calls. Then tell the user in two short sentences what you can now do for them in it.`;
const learns = (text) => { const m = norm(text).match(/^(?:شاهين )?(?:تعلم|تعلمي|اتعلم|learn)\s+(?:how to use |to use |(?:علي |تستعمل |تشتغل (?:علي|في|ب) ?)?)(?:برنامج )?(.{2,40})$/); return m ? m[1] : null; };
module.exports = { Memory, LEARN, learns };

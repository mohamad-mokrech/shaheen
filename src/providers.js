// The ways to reach a model with a key, a ChatGPT plan, or a server on this PC. Plans that work through an official app are in agents.js.
const fail = (code, detail = '') => Object.assign(new Error(detail || code), { code, detail: String(detail).slice(0, 220) });
const HOSTS = { claude: 'https://api.anthropic.com/v1', openai: 'https://api.openai.com/v1', google: 'https://generativelanguage.googleapis.com/v1beta/openai' };
const NAMES = { chatgpt: 'OpenAI', openai: 'OpenAI', claude: 'Anthropic', google: 'Google' };
const LOCAL = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/;
/** Where a brain lives. A key is never sent over an unprotected connection, except to this PC. */
function base(id, s) {
  const raw = (id === 'local' ? s.localUrl || 'http://localhost:11434/v1' : id === 'custom' ? s.customUrl : (s.testUrls || {})[id] || HOSTS[id]) || ''; let u; try { u = new URL(raw); } catch { throw fail('badurl', raw); }
  if (!(u.protocol === 'https:' || (u.protocol === 'http:' && LOCAL.test(u.hostname)))) throw fail('badurl', raw); return raw.replace(/\/+$/, '');
}
const headers = (id, key) => id === 'claude' ? { 'x-api-key': key, 'anthropic-version': '2023-06-01' } : key ? { authorization: 'Bearer ' + key } : {};
const JUNK = /embed|tts|audio|realtime|image|whisper|transcri|moderation|dall|sora|veo|imagen|lyria|live|search|instruct|babbage|davinci|aqa|robotics|guard/i;
/** The models this key can use, asked from the service itself so the list never goes stale. */
async function models(id, s, key) {
  const url = base(id, s) + '/models' + (id === 'claude' ? '?limit=100' : ''); let r; try { r = await fetch(url, { headers: headers(id, key), signal: AbortSignal.timeout(15000), redirect: 'error' }); } catch { throw fail('offline', new URL(url).host); }
  if (!r.ok) { const t = await r.text(); throw fail(r.status === 401 || r.status === 403 || (id === 'google' && r.status === 400) ? 'badkey' : 'model', `HTTP ${r.status} ${t.replace(/\s+/g, ' ').slice(0, 120)}`); }
  let l = ((await r.json().catch(() => ({}))).data || []).map((m) => ({ id: String(m.id).replace(/^models\//, ''), name: m.display_name || String(m.id).replace(/^models\//, ''), at: m.created || 0 })).filter((m) => m.id && !JUNK.test(m.id));
  if (id === 'openai') l = l.filter((m) => /^(gpt|o\d|chatgpt)/.test(m.id) && !/-\d{4}-\d{2}-\d{2}$/.test(m.id)).sort((a, b) => b.at - a.at); if (id === 'google') l = l.filter((m) => /^gemini/.test(m.id)).reverse(); return l.slice(0, 200).map(({ id, name }) => ({ id, name }));
}
/** A good first choice: quick ones suit this job better than the largest. */
const suggest = (id, l) => (l.find((m) => ({ google: /flash(?!.*lite)/, claude: /sonnet/ })[id]?.test(m.id)) || l[0] || {}).id || '';
module.exports = { base, headers, models, suggest, NAMES, HOSTS };

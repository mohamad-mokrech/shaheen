// "Sign in with ChatGPT" for open-source apps: https://developers.openai.com/siwc/token-sharing-open-source
// The person signs in on OpenAI's own page. The tokens are encrypted by Windows for this user, stay on this PC, and go only to OpenAI.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const AUTH = 'https://auth.openai.com', API = 'https://api.openai.com/v1', DIRECT = 'chatgpt.tokens.use.direct', SCOPE = `openid profile email offline_access resource.invoke ${DIRECT}`;
const b64 = (b) => Buffer.from(b).toString('base64url'), rnd = (n = 32) => b64(crypto.randomBytes(n)), fail = (code, detail = '') => Object.assign(new Error(detail || code), { code, detail: String(detail).slice(0, 220) });
const OVER = /invalid_grant|invalid_refresh_token|token_expired|refresh_token_(expired|invalidated|reused)/;   // the session is gone for good
const PAGE = (ok) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>Shaheen</title><body style="margin:0;height:100vh;display:grid;place-items:center;background:#17212d;color:#eff2ef;font:20px 'Segoe UI',sans-serif;text-align:center"><p>${ok ? 'Shaheen is connected. You can close this page.<br><span dir="rtl">انوصل شاهين. فيك تسكّر هالصفحة.</span>' : 'Shaheen was not connected. Go back to it and try again.<br><span dir="rtl">ما انوصل شاهين. ارجع لعنده وجرّب مرة تانية.</span>'}</p>`;

class ChatGPT {
  /** seal/open: encrypt and decrypt text for this Windows user, or null when that isn't possible. */
  constructor({ file, seal, open, browse, auth = AUTH, api = API }) { Object.assign(this, { file, seal, open, browse, auth, api }); this.d = this.read(); }
  read() { try { return JSON.parse(this.open(fs.readFileSync(this.file, 'utf8'))) || {}; } catch { return {}; } }
  save() { const s = this.seal(JSON.stringify(this.d)); if (!s) return; fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.tmp', s, { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file); }
  get signedIn() { return !!(this.d.refresh_token && (this.d.scopes || []).includes(DIRECT)); }
  status() { return { signedIn: this.signedIn, email: this.d.email || '', waiting: !!this.waiting }; }
  async form(url, body) {
    let r; try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(20000) }); } catch { throw fail('offline', new URL(url).host); }
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
    if (!r.ok) { const c = typeof j.error === 'string' ? j.error : (j.error && j.error.code) || ''; throw Object.assign(fail(OVER.test(c) ? 'signin' : 'model', `${r.status} ${c}`.trim()), { status: r.status }); } return j;
  }
  /** Opens OpenAI's page in the browser and waits for the person to finish there. */
  async signIn() {
    this.cancel(); const state = rnd(), nonce = rnd(), verifier = rnd(48), host = this.d.ext_agent_host_id = this.d.ext_agent_host_id || 'urn:uuid:' + crypto.randomUUID(), known = this.d.client_id;
    let done, stop; const back = new Promise((a, b) => { done = a; stop = b; }); back.catch(() => {});
    const srv = http.createServer((q, r) => {
      const u = new URL(q.url, 'http://127.0.0.1'); if (q.method !== 'GET' || u.pathname !== '/auth/callback' || u.searchParams.get('state') !== state) { r.writeHead(404); return r.end(); }
      const p = Object.fromEntries(u.searchParams), good = !p.error && !!p.code; r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', connection: 'close', 'referrer-policy': 'no-referrer' }); r.end(PAGE(good)); done(p);
    });
    const port = await this.listen(srv), redirect_uri = `http://127.0.0.1:${port}/auth/callback`, timer = setTimeout(() => stop(fail('cancelled', 'timeout')), 10 * 60000); this.waiting = () => stop(fail('cancelled'));
    try {
      const u = new URL(this.auth + '/api/accounts/authorize'), q = { response_type: 'code', client_id: known || 'dynamic_agent_client', ext_agent_host_id: host, redirect_uri, scope: SCOPE, resource: API, state, nonce, code_challenge_method: 'S256', code_challenge: b64(crypto.createHash('sha256').update(verifier).digest()) };
      if (known) { if (this.d.id_token) q.id_token_hint = this.d.id_token; } else q.agent_name_hint = 'Shaheen';
      for (const k in q) u.searchParams.set(k, q[k]); await this.browse(u.href);
      const p = await back; if (p.error || !p.code) throw fail(p.error === 'access_denied' ? 'cancelled' : 'model', p.error || '');
      if (known && p.client_id && p.client_id !== known) throw fail('model', 'unexpected client'); const client_id = known || p.client_id; if (!client_id || client_id === 'dynamic_agent_client') throw fail('model', 'registration incomplete');
      const r = await this.form(this.auth + '/api/accounts/oauth/token', { grant_type: 'authorization_code', code: p.code, code_verifier: verifier, redirect_uri, client_id, resource: API });
      const who = await this.check(r.id_token, client_id, nonce), scopes = String(r.scope || p.scope || '').split(/\s+/); this.d = { ...this.d, client_id }; if (!scopes.includes(DIRECT)) { this.save(); throw fail('noplan'); }
      this.keep(r, { subject: who.sub, email: who.email_verified === true ? who.email : '', id_token: r.id_token, scopes }); return this.status();
    } finally { clearTimeout(timer); this.waiting = null; srv.close(); srv.closeAllConnections(); }
  }
  cancel() { if (this.waiting) this.waiting(); }
  /** 1455 is the port OpenAI documents; another one is allowed when it is taken. */
  async listen(srv) { for (const port of [1455, 0]) { const ok = await new Promise((r) => { srv.once('error', () => r(false)); srv.listen(port, '127.0.0.1', () => r(true)); }); if (ok) return srv.address().port; } throw fail('failed', 'no free port'); }
  keep(r, more = {}) { this.d = { ...this.d, ...more, access_token: r.access_token, refresh_token: r.refresh_token || this.d.refresh_token, until: Date.now() + (r.expires_in || 3600) * 1000 }; if (r.id_token) this.d.id_token = r.id_token; this.save(); }
  async check(jwt, aud, nonce) {
    const [h, p, s] = String(jwt).split('.'), head = JSON.parse(Buffer.from(h || '', 'base64url')), c = JSON.parse(Buffer.from(p || '', 'base64url')), bad = (w) => { throw fail('model', 'ID token: ' + w); };
    if (head.alg !== 'RS256') bad('algorithm'); const keys = (await (await fetch(this.auth + '/.well-known/jwks.json', { signal: AbortSignal.timeout(15000) })).json()).keys, k = keys.find((x) => x.kid === head.kid && x.kty === 'RSA'); if (!k) bad('key');
    if (!crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), crypto.createPublicKey({ key: k, format: 'jwk' }), Buffer.from(s, 'base64url'))) bad('signature');
    const now = Date.now() / 1000, list = [].concat(c.aud); if (c.iss !== this.auth) bad('issuer'); if (!list.includes(aud) || (list.length > 1 && c.azp !== aud)) bad('audience'); if (!(c.exp > now - 5)) bad('expired'); if (c.nonce !== nonce) bad('nonce'); if (!c.sub) bad('subject'); return c;
  }
  /** A valid access token. Several callers share one refresh, because each refresh token works once. */
  async token(force) {
    if (!this.signedIn) throw fail('signin'); if (!force && this.d.access_token && this.d.until - Date.now() > 120000) return this.d.access_token;
    this.fresh = this.fresh || this.form(this.auth + '/api/accounts/oauth/token', { grant_type: 'refresh_token', client_id: this.d.client_id, refresh_token: this.d.refresh_token, resource: API })
      .then((r) => this.keep(r), (e) => { if (e.code === 'signin') this.forget(); throw e; }).finally(() => { this.fresh = null; });
    await this.fresh; return this.d.access_token;
  }
  forget() { const { client_id, ext_agent_host_id } = this.d; this.d = { client_id, ext_agent_host_id }; this.save(); }
  /** Returns false when OpenAI could not be told, so the person knows to disconnect it in ChatGPT too. */
  async signOut() {
    const { refresh_token, client_id } = this.d; let ok = !refresh_token;
    for (let i = 0; !ok && i < 2; i++) try { const c = await (await fetch(this.auth + '/.well-known/openid-configuration', { signal: AbortSignal.timeout(8000) })).json(); await this.form(c.revocation_endpoint, { token: refresh_token, token_type_hint: 'refresh_token', client_id }); ok = true; } catch {}
    this.forget(); return ok;
  }
  async models() {
    const get = async (f) => fetch(this.api + '/models', { headers: { authorization: 'Bearer ' + await this.token(f) }, signal: AbortSignal.timeout(15000) }).catch((e) => { throw e.code === 'signin' ? e : fail('offline', 'api.openai.com'); });
    let r = await get(); if (r.status === 401) r = await get(true); if (!r.ok) throw fail(r.status === 401 ? 'signin' : r.status === 403 ? 'noplan' : 'model', `HTTP ${r.status}`);
    return ((await r.json()).models || []).filter((m) => m.visibility === 'list').map((m) => ({ id: m.slug, name: m.display_name || m.slug }));
  }
}
module.exports = { ChatGPT };

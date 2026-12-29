// Stand-in servers on this PC for the services Shaheen can connect to. No real account or key is involved.
const http = require('http'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const { ChatGPT } = require('../src/chatgpt');
const body = (q) => new Promise((r) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => r(b)); });
async function serve(t, fn) { const s = http.createServer(async (q, r) => fn(q, r, await body(q))); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => { s.close(); s.closeAllConnections(); }); return 'http://127.0.0.1:' + s.address().port; }
const J = (r, o, c = 200) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); }, sse = (r, l) => { r.writeHead(200, { 'content-type': 'text/event-stream' }); r.end(l.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')); };
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwt = (c, key = privateKey) => { const e = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), h = `${e({ alg: 'RS256', kid: 'k' })}.${e(c)}`; return `${h}.${crypto.sign('RSA-SHA256', Buffer.from(h), key).toString('base64url')}`; };

/** A small copy of OpenAI's sign-in service. `twist` changes what it answers. */
async function openai(t, twist = {}) {
  const log = { tokens: [], codes: new Map(), revoked: [], n: 0 }; let url;
  url = await serve(t, (q, r, b) => {
    const f = Object.fromEntries(new URLSearchParams(b));
    if (q.url === '/.well-known/jwks.json') return J(r, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k' }] }); if (q.url === '/.well-known/openid-configuration') return J(r, { revocation_endpoint: url + '/revoke' });
    if (q.url === '/revoke') { log.revoked.push(f); return J(r, {}, twist.revoke || 200); }
    if (q.url === '/api/accounts/oauth/token') {
      log.tokens.push(f); if (twist.token) return twist.token(r, f); const n = ++log.n, out = { access_token: 'access-' + n, refresh_token: 'refresh-' + n, expires_in: 3600, scope: twist.scope || 'openid chatgpt.tokens.use.direct' };
      if (f.grant_type === 'authorization_code') { const a = log.codes.get(f.code); if (!a || crypto.createHash('sha256').update(f.code_verifier).digest('base64url') !== a.challenge || a.redirect !== f.redirect_uri) return J(r, { error: 'invalid_grant' }, 400); out.id_token = jwt({ iss: url, aud: f.client_id, sub: 'u1', email: 'someone@example.com', email_verified: true, exp: Date.now() / 1000 + 600, nonce: a.nonce, ...twist.claims }, twist.key); }
      return J(r, out);
    } J(r, {}, 404);
  });
  log.browse = async (u) => { const p = Object.fromEntries(new URL(u).searchParams); log.asked = p; if (twist.browse) return twist.browse(p); log.codes.set('code1', { challenge: p.code_challenge, nonce: p.nonce, redirect: p.redirect_uri }); const back = new URL(p.redirect_uri); back.search = new URLSearchParams({ code: 'code1', state: p.state, scope: p.scope, ...(p.client_id === 'dynamic_agent_client' ? { client_id: 'issued-1' } : {}) }); fetch(back).catch(() => {}); };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shaheen-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); const file = path.join(dir, 'chatgpt.sealed');
  const make = () => new ChatGPT({ file, seal: (x) => Buffer.from(x).toString('base64'), open: (x) => Buffer.from(x, 'base64').toString(), browse: log.browse, auth: url, api: twist.api || url }); return { log, make, file };
}
module.exports = { serve, J, sse, openai };

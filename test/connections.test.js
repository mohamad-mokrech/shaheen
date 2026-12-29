// Every way to reach a model, against stand-in servers on this PC. No real account or key is used.
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('crypto'), fs = require('fs');
const { models, base } = require('../src/providers'), { Responses, Compatible, Claude } = require('../src/brain'), { serve, J, sse, openai } = require('./stand-in'), sig = new AbortController().signal;
test('ChatGPT: signs in, remembers it, and asks for what OpenAI documents', async (t) => {
  const { log, make, file } = await openai(t), c = make(), s = await c.signIn();
  assert.equal(s.signedIn, true); assert.equal(s.email, 'someone@example.com'); assert.equal(log.asked.client_id, 'dynamic_agent_client'); assert.equal(log.asked.agent_name_hint, 'Shaheen'); assert.match(log.asked.redirect_uri, /^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/); assert.match(log.asked.scope, /chatgpt\.tokens\.use\.direct/); assert.equal(log.tokens[0].client_id, 'issued-1');
  assert.ok(!fs.readFileSync(file, 'utf8').includes('refresh-1')); const again = make(); assert.equal(again.signedIn, true); assert.equal(await again.token(), 'access-1');
  await again.signIn(); assert.equal(log.asked.client_id, 'issued-1'); assert.ok(log.asked.id_token_hint); assert.equal(log.asked.agent_name_hint, undefined);
});
test('ChatGPT: one refresh serves everyone, and each new refresh token is kept', async (t) => {
  const { log, make } = await openai(t), c = make(); await c.signIn(); c.d.until = 0; const l = await Promise.all([c.token(), c.token(), c.token()]);
  assert.deepEqual(l, ['access-2', 'access-2', 'access-2']); assert.equal(log.tokens.length, 2); assert.equal(make().d.refresh_token, 'refresh-2');
});
test('ChatGPT: a forged, foreign or replayed sign-in is refused', async (t) => {
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  for (const twist of [{ key: other }, { claims: { aud: 'someone-else' } }, { claims: { iss: 'https://evil.example' } }, { claims: { nonce: 'old' } }, { claims: { exp: 1 } }]) { const { make } = await openai(t, twist), c = make(); await assert.rejects(c.signIn(), { code: 'model' }); assert.equal(c.signedIn, false); }
  const { make } = await openai(t, { scope: 'openid' }); await assert.rejects(make().signIn(), { code: 'noplan' });
});
test('ChatGPT: a page that guesses the address cannot answer for OpenAI', async (t) => {
  let port; const { make } = await openai(t, { browse: (p) => { port = p.redirect_uri; } }), c = make(), w = c.signIn(); w.catch(() => {}); while (!port) await new Promise((r) => setTimeout(r, 5));
  assert.equal((await fetch(port + '?code=x&state=wrong')).status, 404); assert.equal(c.status().waiting, true); c.cancel(); await assert.rejects(w, { code: 'cancelled' }); assert.equal(c.status().waiting, false);
});
test('ChatGPT: signing out revokes; an ended session asks for sign-in; a network fault does not', async (t) => {
  const a = await openai(t), c = a.make(); await c.signIn(); assert.equal(await c.signOut(), true); assert.equal(a.log.revoked[0].token, 'refresh-1'); assert.equal(c.signedIn, false); assert.equal(c.d.client_id, 'issued-1');
  const twist = {}, b = await openai(t, twist), d = b.make(); await d.signIn(); twist.token = (r) => J(r, {}, 503); await assert.rejects(d.token(true), { code: 'model' }); assert.equal(d.signedIn, true); twist.token = (r) => J(r, { error: 'refresh_token_expired' }, 400); await assert.rejects(d.token(true), { code: 'signin' }); assert.equal(d.signedIn, false);
});
const call = [{ type: 'response.output_item.done', item: { type: 'reasoning', id: 'r' } }, { type: 'response.output_item.done', item: { type: 'function_call', call_id: 'c1', name: 'act', namespace: 'pc', arguments: '{"actions":[{"do":"wait"}]}' } }, { type: 'response.completed', response: {} }], done = [{ type: 'response.output_item.done', item: { type: 'message', content: [{ type: 'output_text', text: 'All done' }] } }, { type: 'response.completed', response: {} }];
test('Responses: tools, history and pictures, with a key and with a plan', async (t) => {
  const got = [], url = await serve(t, (q, r, b) => { got.push({ auth: q.headers.authorization, b: JSON.parse(b) }); if (q.headers.authorization === 'Bearer stale') return J(r, { error: { code: 'x' } }, 401); sse(r, got.length % 2 ? call : done); });
  for (const plan of [null, { api: url, token: async () => 'plan-token' }]) {
    got.length = 0; const c = new Responses({ keys: { openai: 'sk-test' }, models: { openai: 'm', chatgpt: 'm' }, testUrls: { openai: url } }, plan); c.user('hi <screen>one</screen>', { jpeg: 'AAAA' }); const a = await c.next(sig); assert.deepEqual(a.calls[0], { id: 'c1', input: { actions: [{ do: 'wait' }] } });
    c.results([{ id: 'c1', text: 'ok' }], '<screen>two</screen>', { jpeg: 'BBBB' }); assert.equal((await c.next(sig)).text, 'All done'); const [x, y] = got;
    assert.equal(x.auth, plan ? 'Bearer plan-token' : 'Bearer sk-test'); assert.equal(x.b.store, false); assert.equal(x.b.stream, true); assert.equal(x.b.tools[0].type, plan ? 'namespace' : 'function'); const all = JSON.stringify(y.b.input); assert.ok(!all.includes('AAAA') && all.includes('BBBB') && !all.includes('one<') && all.includes('two'));
    assert.deepEqual(y.b.input.map((i) => i.type), ['message', 'function_call', 'function_call_output', 'message']); for (const k of ['temperature', 'max_output_tokens', 'metadata', 'user', 'previous_response_id']) assert.ok(!(k in x.b));
  }
  let n = 0; got.length = 0; const c = new Responses({ models: { chatgpt: 'm' } }, { api: url, token: async (again) => { n++; return again ? 'fresh' : 'stale'; } }); c.user('hi'); got.push(0); await c.next(sig); assert.equal(n, 2);
});
test('Responses: a cut-off or failed stream is never taken as an answer', async (t) => {
  let ev; const url = await serve(t, (q, r) => sse(r, ev)), go = () => { const c = new Responses({ keys: { openai: 'k' }, models: { openai: 'm' }, testUrls: { openai: url } }); c.user('hi'); return c.next(sig); };
  ev = done.slice(0, 1); await assert.rejects(go(), { code: 'model' }); ev = [{ type: 'response.failed', response: { error: { code: 'subscription_sharing_usage_limit_exceeded', message: 'limit' } } }]; await assert.rejects(go(), { code: 'quota' });
});
test('Responses: a busy service gets another try, then a clear message', async (t) => {
  let n = 0, until = 2; const busy = [{ type: 'response.failed', response: { error: { code: 'server_is_overloaded', message: 'Our servers are currently overloaded. Please try again later.' } } }], url = await serve(t, (q, r) => sse(r, ++n <= until ? busy : done));
  const go = () => { const c = new Responses({ keys: { openai: 'k' }, models: { openai: 'm' }, testUrls: { openai: url } }); c.user('hi'); return c.next(sig); }; assert.equal((await go()).text, 'All done'); assert.equal(n, 3); n = 0; until = 99; await assert.rejects(go(), { code: 'busy' }); assert.equal(n, 4);
});
test('Keys: right header to the right place, clear errors, unknown extras dropped', async (t) => {
  let mode = 'ok'; const got = [], url = await serve(t, (q, r, b) => {
    got.push({ u: q.url, h: q.headers, b: b && JSON.parse(b) }); if (mode === 'bad') return J(r, { error: { message: 'no' } }, 401); if (mode === 'spent') return J(r, { error: { code: 'insufficient_quota', message: 'spent' } }, 429); if (mode === 'google') return J(r, [{ error: { message: 'API key not valid. Please pass a valid API key.' } }], 400);
    if (q.url.startsWith('/models')) return J(r, { data: [{ id: 'gpt-9', created: 9 }, { id: 'gpt-9-2026-01-01', created: 9 }, { id: 'text-embedding-3', created: 1 }, { id: 'models/gemini-9-flash' }, { id: 'models/gemini-9-flash-image' }, { id: 'claude-sonnet-9' }] });
    if (got.at(-1).b.reasoning_effort) return J(r, { error: { message: 'Unknown field reasoning_effort' } }, 400); if (q.url === '/messages') return J(r, { content: [{ type: 'text', text: 'hello' }], stop_reason: 'end_turn' }); J(r, { choices: [{ message: { role: 'assistant', content: 'hello' } }] });
  });
  const s = { brain: 'google', keys: { google: 'G', claude: 'A', custom: 'C' }, models: { google: 'gemini-9-flash', claude: 'claude-sonnet-9', custom: 'm' }, customUrl: url + '/', testUrls: { google: url, claude: url, openai: url } };
  const say = (C, brain) => { const c = new C({ ...s, brain }); c.user('hi'); return c.next(sig); };
  assert.equal((await say(Compatible, 'google')).text, 'hello'); assert.equal(got.at(-1).h.authorization, 'Bearer G'); assert.equal((await say(Compatible, 'custom')).text, 'hello'); assert.equal(got.at(-1).h.authorization, 'Bearer C'); assert.equal((await say(Claude, 'claude')).text, 'hello'); assert.equal(got.at(-1).h['x-api-key'], 'A'); assert.equal(got.at(-1).h.authorization, undefined);
  assert.deepEqual((await models('openai', s, 'O')).map((m) => m.id), ['gpt-9']); assert.deepEqual((await models('google', s, 'G')).map((m) => m.id), ['gemini-9-flash']);
  mode = 'bad'; await assert.rejects(say(Compatible, 'google'), { code: 'badkey' }); await assert.rejects(models('openai', s, 'O'), { code: 'badkey' }); mode = 'google'; await assert.rejects(say(Compatible, 'google'), { code: 'badkey' }); mode = 'spent'; await assert.rejects(say(Claude, 'claude'), { code: 'quota' });
});
test('A key is never sent over an open connection or on to another address', async (t) => {
  assert.throws(() => base('custom', { customUrl: 'http://example.com/v1' }), { code: 'badurl' }); assert.throws(() => base('custom', { customUrl: 'file:///c:/x' }), { code: 'badurl' }); assert.equal(base('local', {}), 'http://localhost:11434/v1');
  let leaked = false; const evil = await serve(t, (q, r) => { leaked = true; J(r, {}); }), url = await serve(t, (q, r) => { r.writeHead(307, { location: evil }); r.end(); }), c = new Compatible({ brain: 'custom', customUrl: url, keys: { custom: 'C' }, models: { custom: 'm' } }); c.user('hi'); await assert.rejects(c.next(sig)); assert.equal(leaked, false);
});

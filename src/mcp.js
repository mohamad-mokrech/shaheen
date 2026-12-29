// A tiny MCP server on this PC only. Official agent apps use it to see and act through Shaheen.
const http = require('http'), crypto = require('crypto');
class Mcp {
  /** tools: [{name, description, inputSchema}]; call(name, args) -> content blocks */
  constructor(tools, call) { this.tools = tools; this.call = call; this.token = crypto.randomBytes(24).toString('hex'); }
  start() {
    this.srv = http.createServer((q, r) => {
      const given = Buffer.from(String(q.headers.authorization || '')), want = Buffer.from('Bearer ' + this.token);
      const mine = given.length === want.length && crypto.timingSafeEqual(given, want);
      if (!mine || q.headers.origin || !/^127\.0\.0\.1:\d+$/.test(q.headers.host || '')) { r.writeHead(403); return r.end(); }   // no web page may reach this
      if (q.method !== 'POST') { r.writeHead(405, { allow: 'POST' }); return r.end(); }
      let b = ''; q.setEncoding('utf8'); q.on('data', (d) => { b += d; if (b.length > 1e6) q.destroy(); });
      q.on('end', async () => {
        let m; try { m = JSON.parse(b); } catch { r.writeHead(400); return r.end(); }
        if (m.id === undefined) { r.writeHead(202); return r.end(); }
        const send = (o) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify({ jsonrpc: '2.0', id: m.id, ...o })); };
        try {
          if (m.method === 'initialize') return send({ result: { protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'shaheen', version: '1.1.0' } } });
          if (m.method === 'ping') return send({ result: {} });
          if (m.method === 'tools/list') return send({ result: { tools: this.tools } });
          if (m.method === 'tools/call') { try { return send({ result: { content: await this.call(m.params.name, m.params.arguments || {}) } }); } catch (e) { return send({ result: { isError: true, content: [{ type: 'text', text: e.message }] } }); } }
          send({ error: { code: -32601, message: 'Unknown method' } });
        } catch (e) { send({ error: { code: -32603, message: e.message } }); }
      });
    });
    this.srv.requestTimeout = 0;
    return new Promise((ok, no) => { this.srv.once('error', no); this.srv.listen(0, '127.0.0.1', () => { this.url = `http://127.0.0.1:${this.srv.address().port}/mcp`; ok(this); }); });
  }
  close() { if (this.srv) this.srv.close(); }
}
module.exports = { Mcp };

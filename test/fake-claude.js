// Stand-in for the Claude Code CLI: checks its flags, uses Shaheen's tools over MCP, prints the documented result event.
const fs = require('fs'), a = process.argv, val = (f) => a[a.indexOf(f) + 1]; const c = JSON.parse(fs.readFileSync(val('--mcp-config'))).mcpServers.shaheen; let n = 0;
const rpc = (method, params) => fetch(c.url, { method: 'POST', headers: { 'content-type': 'application/json', ...c.headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) }).then((r) => r.json());
(async () => { let text = ''; for await (const d of process.stdin) text += d; if (/limit test/.test(text)) return console.log(JSON.stringify({ type: 'result', is_error: true, result: "You've hit your limit" }));
  const id = +text.match(/\[(\d+)\] button "Note"/)[1], ok = val('--tools') === '' && a.includes('--strict-mcp-config') && !Object.keys(process.env).some((k) => /^ANTHROPIC_/.test(k)); await rpc('initialize', {}); const r = await rpc('tools/call', { name: 'act', arguments: { actions: [{ do: 'click', el: id }] } });
  console.log(JSON.stringify({ type: 'result', is_error: false, result: `${ok} ${r.result.content.map((x) => x.type)}` })); })();

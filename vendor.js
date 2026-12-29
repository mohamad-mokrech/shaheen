// Copies the browser libraries the app serves to itself into vendor/.
const fs = require('fs'), path = require('path'); const nm = path.join(__dirname, 'node_modules'), out = path.join(__dirname, 'vendor');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
// The speech process: only what it needs, for 64-bit Windows. It never opens pictures, so the image library is an empty stand-in.
const ear = path.join(out, 'ear/node_modules'), put = (p, f) => fs.cpSync(path.join(nm, p), path.join(ear, p), { recursive: true, filter: f });
fs.mkdirSync(path.join(ear, '@huggingface/transformers/dist'), { recursive: true });
for (const f of ['package.json', 'LICENSE', 'dist/transformers.node.cjs']) fs.copyFileSync(path.join(nm, '@huggingface/transformers', f), path.join(ear, '@huggingface/transformers', f));
const code = (p) => !/\.(map|d\.ts|d\.cts|d\.mts|md)$/.test(p); for (const p of ['@huggingface/jinja', '@huggingface/tokenizers', 'onnxruntime-common', 'onnxruntime-node/dist', 'onnxruntime-node/bin/napi-v6/win32/x64', 'onnxruntime-node/package.json']) put(p, code);
fs.mkdirSync(path.join(ear, 'sharp'), { recursive: true }); fs.writeFileSync(path.join(ear, 'sharp/index.js'), "module.exports = () => { throw new Error('No pictures here'); };");
for (const s of ['arabic', 'latin']) fs.copyFileSync(path.join(nm, `@fontsource-variable/readex-pro/files/readex-pro-${s}-wght-normal.woff2`), path.join(out, `readex-${s}.woff2`));

// What others made and is part of the download, with their licences.
const MIT = (who) => `MIT License\n\n${who}\n\n` + fs.readFileSync(path.join(__dirname, 'LICENSE'), 'utf8').split('\n').slice(4).join('\n'), info = (p) => JSON.parse(fs.readFileSync(path.join(nm, p, 'package.json'), 'utf8'));
const part = (p, what, text) => { const j = info(p); return `${p} ${j.version} (${j.license})\n${what}\n\n${text || fs.readFileSync(path.join(nm, p, 'LICENSE'), 'utf8')}`; }, ms = MIT('Copyright (c) Microsoft Corporation');
fs.writeFileSync(path.join(__dirname, 'THIRD-PARTY-NOTICES.txt'), ['Shaheen includes these parts, made by others. Its own licence is in LICENSE.',
  part('electron', 'The window and app framework. The licences of Chromium and its parts are in LICENSES.chromium.html beside Shaheen.exe.'), part('@huggingface/transformers', 'Runs the speech models.'), part('@huggingface/tokenizers', 'Used by the speech models.'), part('@huggingface/jinja', 'Used by the speech models.'),
  part('onnxruntime-node', 'Runs the speech models. Its Windows files include DirectML.dll (Microsoft, under the DirectML licence: https://www.nuget.org/packages/Microsoft.AI.DirectML) and dxcompiler.dll (DirectX Shader Compiler, University of Illinois/NCSA licence: https://github.com/microsoft/DirectXShaderCompiler/blob/main/LICENSE.TXT).', ms), part('onnxruntime-common', 'Used by onnxruntime-node.', ms),
  part('@fontsource-variable/readex-pro', 'The typeface, Readex Pro.'), 'Whisper speech models by OpenAI (MIT, https://github.com/openai/whisper; large-v3-turbo: https://huggingface.co/openai/whisper-large-v3-turbo)\nNot included. Downloaded from Hugging Face, as converted by onnx-community, only if the person agrees.',
].map((x) => x.replace(/\r/g, '').trim()).join('\n\n' + '='.repeat(78) + '\n\n') + '\n');

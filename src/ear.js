// Runs in its own process, from a short folder: turns speech into text on the graphics card, or on the processor if there is none.
const { pipeline, env } = require('@huggingface/transformers'); const dir = process.argv[2];
env.cacheDir = env.localModelPath = dir; env.allowLocalModels = true;
const MODELS = { base: ['onnx-community/whisper-base', { encoder_model: 'fp32', decoder_model_merged: 'q4' }], small: ['onnx-community/whisper-small', { encoder_model: 'fp32', decoder_model_merged: 'q4' }], turbo: ['onnx-community/whisper-large-v3-turbo', { encoder_model: 'fp16', decoder_model_merged: 'q4' }] };
const post = (m) => process.parentPort.postMessage(m); let asr, pass, q = Promise.resolve();
const run = async (a, lang) => (await asr(a, { language: lang === 'ar' ? 'arabic' : 'english', task: 'transcribe', max_new_tokens: 160 })).text;
async function load(size) {
  const [id, dtype] = MODELS[size], files = {}; let err;
  const progress_callback = (p) => { if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; const v = Object.values(files); post({ progress: v.reduce((s, x) => s + x[0], 0) / v.reduce((s, x) => s + x[1], 0) }); } };
  if (asr) { await asr.dispose(); asr = null; }
  for (const device of ['webgpu', 'dml', 'cpu']) { try { asr = await pipeline('automatic-speech-recognition', id, { device, dtype, progress_callback }); await run(new Float32Array(16000), 'en'); const t = Date.now(); await run(new Float32Array(16000), 'en'); pass = Date.now() - t; return device; } catch (e) { err = e; } } throw err;
}
process.parentPort.on('message', ({ data: m }) => { q = q.then(async () => { try { post(m.load ? { id: m.id, device: await load(m.load), model: m.load, pass } : { id: m.id, text: await run(m.audio, m.lang) }); } catch (e) { post({ id: m.id, error: String(e.message || e) }); } }); });

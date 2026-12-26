// Whisper, running on the visitor's own computer. The recording is never uploaded.
import { pipeline, env } from '@huggingface/transformers';
env.allowLocalModels = false;
const MODEL = 'onnx-community/whisper-base';
let ready, files = {};
const load = () => ready ||= pipeline('automatic-speech-recognition', MODEL, {
  dtype: 'q8', device: 'wasm',
  progress_callback: p => { if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total]; const all = Object.values(files), sum = i => all.reduce((n, f) => n + f[i], 0); postMessage({ type: 'model', loaded: sum(0), total: sum(1) }); },
}).catch(e => { ready = null; throw e; });

onmessage = async ({ data: { audio, rate } }) => {
  try {
    const listen = await load(), CHUNK = 29 * rate, segments = [];
    // Cut near a quiet moment so words aren't split between chunks.
    for (let from = 0; from < audio.length;) {
      let to = Math.min(audio.length, from + CHUNK);
      if (to < audio.length) { let best = Infinity, at = to; const step = rate / 10, wide = rate * .35; for (let i = to - 9 * rate; i < to - wide; i += step) { let e = 0; for (let j = 0; j < wide; j += 4) e += Math.abs(audio[i + j]); if (e < best) { best = e; at = i + wide / 2; } } to = Math.floor(at); }
      postMessage({ type: 'listening', done: from / audio.length });
      const part = audio.subarray(from, to);
      if (part.some(v => Math.abs(v) > .005)) {
        const out = await listen(part, { return_timestamps: true, language: 'english', task: 'transcribe' });
        for (const c of out.chunks || []) { const text = c.text.trim(), [a, b] = c.timestamp; if (text && !(b != null && b <= a) && !/^[[(].*[\])]$/.test(text)) segments.push({ start: from / rate + (c.timestamp[0] ?? 0), end: Math.min(to, from + (c.timestamp[1] ?? (to - from) / rate) * rate) / rate, text }); }
      }
      from = to;
    }
    postMessage({ type: 'done', segments });
  } catch (e) { postMessage({ type: 'error', message: e?.message || String(e) }); }
};

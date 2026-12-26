// The listening pipeline: cut at quiet moments, transcribe, then work out who spoke.
// Shared by the browser worker and scripts/measure.mjs, so what is measured is what runs.
import { attach, group, stretches, unit } from './speakers.js';
export const MODELS = { speech: 'onnx-community/whisper-base', turns: 'onnx-community/pyannote-segmentation-3.0', voice: 'onnx-community/wespeaker-voxceleb-resnet34-LM' }, RATE = 16000;

export async function loadSpeech(T, progress_callback) { return T.pipeline('automatic-speech-recognition', MODELS.speech, { dtype: 'q8', device: T.env.backends?.onnx && typeof window === 'undefined' && typeof process !== 'undefined' ? 'cpu' : 'wasm', progress_callback }); }
export async function loadVoices(T, progress_callback) {
  const o = { dtype: 'q8', progress_callback }, [tp, tm, vp, vm] = await Promise.all([T.AutoProcessor.from_pretrained(MODELS.turns), T.AutoModelForAudioFrameClassification.from_pretrained(MODELS.turns, o), T.AutoProcessor.from_pretrained(MODELS.voice), T.AutoModel.from_pretrained(MODELS.voice, o)]);
  return { tp, tm, vp, vm };
}
export async function transcribe(speech, audio, onPart = () => {}) {
  const chunk = 29 * RATE, out = [];
  for (let from = 0; from < audio.length;) {
    let to = Math.min(audio.length, from + chunk);
    if (to < audio.length) { let best = Infinity, at = to; const step = RATE / 10, wide = RATE * .35; for (let i = to - 9 * RATE; i < to - wide; i += step) { let e = 0; for (let j = 0; j < wide; j += 4) e += Math.abs(audio[i + j]); if (e < best) { best = e; at = i + wide / 2; } } to = Math.floor(at); }
    onPart(from / audio.length); const part = audio.subarray(from, to);
    if (part.some(v => Math.abs(v) > .005)) {
      const r = await speech(part, { return_timestamps: true, language: 'english', task: 'transcribe' });
      for (const c of r.chunks || []) { const text = c.text.trim(), [a, b] = c.timestamp; if (text && !(b != null && b <= a) && !/^[[(].*[\])]$/.test(text)) out.push({ start: from / RATE + (a ?? 0), end: Math.min(to, from + (b ?? (to - from) / RATE) * RATE) / RATE, text }); }
    }
    from = to;
  }
  return out;
}
export async function whoSpoke({ tp, tm, vp, vm }, audio, onPart = () => {}) {
  const wide = 10 * RATE, windows = [];
  for (let from = 0; from < audio.length; from += wide) { const part = audio.subarray(from, from + wide); if (part.length < RATE / 2) break; const { logits } = await tm(await tp(part)); windows.push({ from: from / RATE, runs: tp.post_process_speaker_diarization(logits, part.length)[0] }); onPart(from / audio.length * .5); }
  const turns = stretches(windows), prints = [];
  for (const t of turns) { const o = await vm(await vp(audio.subarray(Math.floor(t.start * RATE), Math.ceil(t.end * RATE)))); prints.push(unit((o.embs ?? o.last_hidden_state ?? Object.values(o)[0]).data)); onPart(.5 + prints.length / turns.length * .5); }
  const label = group(prints, turns.map(t => t.end - t.start)); return turns.map((t, i) => ({ start: t.start, end: t.end, speaker: label[i] }));
}
export const label = (pieces, turns) => turns.length ? attach(pieces, turns) : pieces;

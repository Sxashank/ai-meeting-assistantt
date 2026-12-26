import { decisions, jobs, joinSentences, summarize } from './analyze';
const RATE = 16000, MAX_MINUTES = 60;
let worker, current = null, captions = null;
function listener() {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  const fail = m => { worker?.terminate(); worker = null; const c = current; current = null; c?.reject(new Error(m)); };
  worker.onerror = e => { e.preventDefault(); fail('Speech recognition could not start in this browser. Try a recent Chrome, Edge or Firefox.'); };
  worker.onmessage = ({ data: d }) => {
    if (d.type === 'live') return captions?.text(d.text);
    if (d.type === 'warm') return captions?.ready();
    if (d.type === 'error' && d.job !== 'notes') return captions?.off();
    const say = current?.say; if (d.type === 'model') { const t = `Getting the speech models, first time only (${Math.round(d.loaded / 1e6)} of ${Math.round(d.total / 1e6)} MB)`; return say ? say(t, d.loaded / d.total) : captions?.loading(d.loaded / d.total); }
    if (d.type === 'listening') say?.('Listening to the recording', d.done); else if (d.type === 'voices') say?.('Working out who spoke', d.done);
    else if (d.type === 'error') fail(/fetch|network/i.test(d.message) ? 'The speech model could not be downloaded. Check your connection and try again.' : `Transcription failed: ${d.message}`);
    else if (d.type === 'done') { const c = current; current = null; c?.resolve(d.segments); }
  };
  return worker;
}
/** Rough captions while recording. Pieces are skipped if the computer can't keep up; the final notes use the whole recording. */
export function liveCaptions(on) {
  let waiting = 0, dead = false, up = false; captions = { ready: () => { up = true; on({ ready: true }); }, loading: part => on({ loading: part }), text: text => { waiting--; if (!dead && text) on({ text }); }, off: () => { dead = true; on({ off: true }); } };
  listener().postMessage({ type: 'warm' });
  return { push(audio) { if (dead || !up || waiting > 1) return; waiting++; listener().postMessage({ type: 'live', audio }, [audio.buffer]); }, stop() { dead = true; captions = null; } };
}

async function decode(file) {
  const bytes = await file.arrayBuffer(), ctx = new OfflineAudioContext(1, 1, RATE);
  let sound; try { sound = await ctx.decodeAudioData(bytes); } catch { throw new Error("This browser can't read that file. Try an MP3, WAV or M4A recording."); }
  if (sound.duration > MAX_MINUTES * 60) throw new Error(`This version handles recordings up to ${MAX_MINUTES} minutes. Yours is ${Math.round(sound.duration / 60)}.`);
  const out = new Float32Array(sound.length); for (let c = 0; c < sound.numberOfChannels; c++) { const d = sound.getChannelData(c); for (let i = 0; i < d.length; i++) out[i] += d[i] / sound.numberOfChannels; }
  const bins = 140, step = out.length / bins, raw = Array.from({ length: bins }, (_, k) => { let sum = 0, n = 0; for (let i = Math.floor(k * step); i < (k + 1) * step && i < out.length; i += 8) { sum += out[i] ** 2; n++; } return Math.sqrt(sum / Math.max(1, n)); }), top = Math.max(...raw, 1e-4);
  return { audio: out, duration: sound.duration, peaks: raw.map(v => Math.round((v / top) ** .7 * 100) / 100) };
}

export async function processLocally(file, userName, onProgress) {
  onProgress('Reading the recording');
  const { audio, duration, peaks } = await decode(file);
  const pieces = await new Promise((resolve, reject) => { current = { resolve, reject, say: onProgress }; listener().postMessage({ type: 'notes', audio }, [audio.buffer]); });
  const segments = joinSentences(pieces), text = segments.map(s => s.text).join(' '); if (!text) throw new Error('No speech was found in that recording.');
  return { filename: file.name, duration: Math.max(1, Math.round(duration * 10) / 10), peaks, transcription: { full_text: text, segments, language: 'English' }, summary: summarize(text), action_items: jobs(segments), decisions: decisions(segments) };
}

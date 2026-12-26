// Runs on the visitor's own computer. The recording is never uploaded.
import * as T from '@huggingface/transformers';
import { label, loadSpeech, loadVoices, transcribe, whoSpoke } from './listen.js';
T.env.allowLocalModels = false;
let speech, voices, files = {}, queue = Promise.resolve();
const progress = p => { if (p.status !== 'progress' || !p.total) return; files[p.name + p.file] = [p.loaded, p.total]; const all = Object.values(files), sum = i => all.reduce((n, f) => n + f[i], 0); postMessage({ type: 'model', loaded: sum(0), total: sum(1) }); };
const getSpeech = () => speech ||= loadSpeech(T, progress).catch(e => { speech = null; throw e; }), getVoices = () => voices ||= loadVoices(T, progress).catch(e => { voices = null; throw e; });
const handle = async d => {
  if (d.type === 'warm') { await getSpeech(); return postMessage({ type: 'warm' }); }
  if (d.type === 'live') return postMessage({ type: 'live', text: (await transcribe(await getSpeech(), d.audio)).map(p => p.text).join(' ') });
  const pieces = await transcribe(await getSpeech(), d.audio, done => postMessage({ type: 'listening', done }));
  let turns = []; try { turns = await whoSpoke(await getVoices(), d.audio, done => postMessage({ type: 'voices', done })); } catch (e) { console.warn('Speaker labels are unavailable:', e?.message); } // the notes still work without them
  postMessage({ type: 'done', segments: label(pieces, turns) });
};
onmessage = ({ data }) => { queue = queue.then(() => handle(data)).catch(e => postMessage({ type: 'error', job: data.type, message: e?.message || String(e) })); };

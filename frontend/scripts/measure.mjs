// Measures the listening pipeline on a recording with a known script.
// Usage: node scripts/measure.mjs folder   (folder holds meeting.wav, 16 kHz mono 16-bit, and truth.json: [{start,end,who,text}])
import * as T from '@huggingface/transformers';
import { existsSync, readFileSync } from 'node:fs';
import { RATE, label, loadSpeech, loadVoices, transcribe, whoSpoke } from '../src/services/local/listen.js';
import { decisions, jobs, joinSentences } from '../src/services/local/analyze.js';
const dir = process.argv[2], raw = readFileSync(dir + '/meeting.wav'), audio = Float32Array.from(new Int16Array(raw.buffer.slice(raw.byteOffset + 44)), v => v / 32768), truth = JSON.parse(readFileSync(dir + '/truth.json'));
// Only moments with sound count. A noisy test can ship clean.wav to say where the speech really is.
const c = existsSync(dir + '/clean.wav') ? readFileSync(dir + '/clean.wav') : raw, clean = Float32Array.from(new Int16Array(c.buffer.slice(c.byteOffset + 44)), v => v / 32768);
const words = s => s.toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
function errors(a, b) { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; } return row[b.length]; }
const [speech, voices] = await Promise.all([loadSpeech(T), loadVoices(T)]); let t = Date.now();
const pieces = await transcribe(speech, audio), t1 = Date.now() - t; t = Date.now(); const turns = await whoSpoke(voices, audio), t2 = Date.now() - t, lines = joinSentences(label(pieces, turns));
// Speaker accuracy: share of speaking time given to the right person, under the best matching of labels to people
const people = [...new Set(truth.map(x => x.who))], found = [...new Set(turns.map(x => x.speaker))], at = (l, k, s) => l.find(x => x.start <= s && s < x.end)?.[k], time = {}; let all = 0;
for (let s = 0; s < audio.length / RATE; s += .05) { const w = at(truth, 'who', s), i = Math.floor(s * RATE); if (!w || Math.hypot(...clean.subarray(i, i + 800)) / 28 < .008) continue; all++; const g = at(turns, 'speaker', s); time[w + '|' + g] = (time[w + '|' + g] || 0) + 1; }
const best = (rest, left) => rest.length ? Math.max(best(rest.slice(1), left), ...left.map(g => (time[rest[0] + '|' + g] || 0) + best(rest.slice(1), left.filter(x => x !== g)))) : 0;
const ref = words(truth.map(x => x.text).join(' ')), hyp = words(lines.map(x => x.text).join(' '));
console.log(JSON.stringify({ seconds: Math.round(audio.length / RATE), people: people.length, found: found.length, speakerAccuracy: +(best(people, found) / all).toFixed(3), wordErrorRate: +(errors(ref, hyp) / ref.length).toFixed(3), transcribeSeconds: t1 / 1e3, voicesSeconds: t2 / 1e3 }));
for (const l of lines) console.log(l.start.toFixed(1), 'S' + l.speaker, l.text); console.log(jobs(lines).map(j => [j.assignee, j.speaker, j.task, j.deadline].join(' | ')).join('\n')); console.log('decided:', decisions(lines));

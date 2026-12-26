// Small helpers shared by the interface, kept free of React so they can be tested.
import { nameOf } from './services/local/speakers.js';
import { sentences } from './services/local/analyze.js';
// The backend sends speaker names, the browser version sends numbers
export const speakerOf = (s, m) => typeof s.speaker === 'string' ? s.speaker : nameOf(m.names, s.speaker);
export const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = n => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
const plain = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
/** Where in the recording a sentence was said, or null. */
export function momentOf(sentence, segments) {
  const s = plain(sentence); if (!s) return null;
  for (const seg of segments) { const t = plain(seg.text), i = t.indexOf(s.slice(0, 40)); if (i >= 0) return seg.start + (seg.end - seg.start) * (i / Math.max(1, t.length)); }
  return null;
}
/** Splits text into plain and matching parts, for highlighting. */
export function parts(text, words) {
  const w = words.filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (!w.length) return [{ text, hit: false }];
  return text.split(new RegExp(`(${w.join('|')})`, 'gi')).filter(Boolean).map(t => ({ text: t, hit: w.some(x => new RegExp(`^${x}$`, 'i').test(t)) }));
}
/** Who a task belongs to, using the names given to the speakers. */
export const ownerOf = (t, m) => t.assignee && t.assignee !== 'Unassigned' ? t.assignee : t.speaker != null ? nameOf(m.names, t.speaker) : null;
/** "I will send it" said by Hazel reads "Hazel will send it", unless Hazel is you. */
export function told(t, m) {
  const who = ownerOf(t, m); if (t.speaker == null || !who || who.toLowerCase() === m.me?.trim().toLowerCase()) return t.context;
  return t.context.replace(/\bI(?:['’]ll| will)\b/g, who + ' will').replace(/\bI need to\b/g, who + ' needs to').replace(/\bI have to\b/g, who + ' has to').replace(/\bI must\b/g, who + ' must').replace(/\bI(?:['’]m| am) going to\b/g, who + ' is going to');
}
/** One promise said twice ("I will finish it", then "Hazel will finish the page") counts once. */
export function distinct(tasks, m) { const vague = t => /\b(?:finish|do|send|write|fix|handle|review|complete|share|check) (?:it|that|this|them)\b/i.test(t.context); return tasks.filter(t => !vague(t) || !tasks.some(o => o !== t && !vague(o) && ownerOf(o, m) === ownerOf(t, m) && o.deadline === t.deadline)); }
/** Promises, decisions and the summary as notes Meenmora can bring in. Every "I" is replaced or named, so nobody else's words become yours. */
export function forMeenmora(m) {
  const at = m.when || new Date().toISOString(), me = m.me?.trim().toLowerCase(), segs = m.transcription.segments, note = (id, title, content, tags) => ({ id: `meeting-${m.id}-${id}`, title, content, source: 'Note', url: null, tags: ['meeting', ...tags], created_at: at, pinned: 0 });
  const said = s => { const g = segs.find(x => x.text.includes(s)), who = g && speakerOf(g, m); return /\b(?:I|my|me|mine)\b/.test(s) && who?.toLowerCase() !== me ? `${who || 'Someone'} said: “${s}”` : s; };
  const taken = new Set([...m.action_items.map(t => t.context), ...(m.decisions || []).map(d => d.text)]), rest = sentences(m.summary.summary).filter(s => ![...taken].some(t => t.includes(s) || s.includes(t))).map(said).join(' ');
  return { app: 'meenmora', notes: [note('summary', m.title, rest, []), ...distinct(m.action_items, m).map((t, i) => note('task-' + i, `${m.title}: ${ownerOf(t, m) || 'task'}`, t.speaker == null && /\bI\b/.test(t.context) ? said(t.context) : told(t, m), ['promise'])), ...(m.decisions || []).map((d, i) => note('decision-' + i, `${m.title}: decided`, said(d.text), ['decision']))].filter(n => n.content) };
}
/** Text that is safe inside a link. */
export const pack = t => btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function markdown(m, done = {}) {
  const tasks = m.action_items.map((t, i) => `- [${done[i] ? 'x' : ' '}] ${t.task}${ownerOf(t, m) ? ` (${ownerOf(t, m)})` : ''}${t.deadline && t.deadline !== 'No deadline specified' ? `, ${t.deadline}` : ''}`);
  return [`# ${m.title}`, '', '## Summary', m.summary.summary, '', ...(m.decisions?.length ? ['## Decided', ...m.decisions.map(d => `- ${d.text}`), ''] : []), '## To do', ...(tasks.length ? tasks : ['Nothing found.']), '', '## Transcript', ...m.transcription.segments.map(s => `[${clock(s.start)}] ${speakerOf(s, m) ? speakerOf(s, m) + ': ' : ''}${s.text}`), ''].join('\n');
}
/* Notes are kept in this browser only. The recording itself is never saved. */
const KEY = 'meetings', store = () => globalThis.localStorage;
export function saved() { try { const v = JSON.parse(store().getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } }
export function keep(list) { const l = list.slice(0, 30); while (l.length) { try { store().setItem(KEY, JSON.stringify(l)); return l; } catch { l.pop(); } } try { store().removeItem(KEY); } catch {} return l; }

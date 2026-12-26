// Small helpers shared by the interface, kept free of React so they can be tested.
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
export function markdown(m, done = {}) {
  const tasks = m.action_items.map((t, i) => `- [${done[i] ? 'x' : ' '}] ${t.task}${t.assignee && t.assignee !== 'Unassigned' ? ` (${t.assignee})` : ''}${t.deadline && t.deadline !== 'No deadline specified' ? `, ${t.deadline}` : ''}`);
  return [`# ${m.title}`, '', '## Summary', m.summary.summary, '', '## To do', ...(tasks.length ? tasks : ['Nothing found.']), '', '## Transcript', ...m.transcription.segments.map(s => `[${clock(s.start)}] ${s.speaker ? s.speaker + ': ' : ''}${s.text}`), ''].join('\n');
}
/* Notes are kept in this browser only. The recording itself is never saved. */
const KEY = 'meetings', store = () => globalThis.localStorage;
export function saved() { try { const v = JSON.parse(store().getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } }
export function keep(list) { const l = list.slice(0, 30); while (l.length) { try { store().setItem(KEY, JSON.stringify(l)); return l; } catch { l.pop(); } } try { store().removeItem(KEY); } catch {} return l; }

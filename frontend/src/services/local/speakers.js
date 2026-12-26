// Who spoke when. Pure functions, so they can be tested without any model.
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
export const unit = v => { const n = Math.hypot(...v) || 1; return Float32Array.from(v, x => x / n); };
const SAME = .5; // voices closer than this are one person; see scripts/measure.mjs

/** Turns the segmentation model's windows into stretches where one voice is speaking. */
export function stretches(windows, minimum = .35) {
  const out = [];
  windows.forEach(({ from, runs }) => { let last = null; for (const r of runs) { if (!r.id || r.id > 3) { if (r.end - r.start > .3) last = null; continue; } const s = { start: from + r.start, end: from + r.end, local: r.id }; if (last && last.local === s.local) last.end = s.end; else { out.push(s); last = s; } } });
  return out.filter(s => s.end - s.start >= minimum);
}

/** Groups voice prints by average similarity. Short stretches are noisy, so they only join groups, never start one. */
export function group(prints, seconds, same = SAME) {
  const solid = prints.map((_, i) => i).filter(i => seconds[i] >= 1.2), base = solid.length ? solid : prints.map((_, i) => i); let sets = base.map(i => [i]);
  const near = (a, b) => { let n = 0; for (const i of a) for (const j of b) n += dot(prints[i], prints[j]); return n / a.length / b.length; };
  for (;;) { let best = same, at = null; for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) { const s = near(sets[i], sets[j]); if (s > best) { best = s; at = [i, j]; } } if (!at) break; sets[at[0]] = sets[at[0]].concat(sets[at[1]]); sets.splice(at[1], 1); }
  const label = Array(prints.length).fill(0); sets.forEach((s, k) => s.forEach(i => { label[i] = k; }));
  prints.forEach((_, i) => { if (!base.includes(i)) label[i] = sets.map((s, k) => [near([i], s), k]).sort((a, b) => b[0] - a[0])[0][1]; });
  const order = [...new Set(label)]; return label.map(l => order.indexOf(l)); // numbered in the order people first speak
}

/** Gives every transcript piece a speaker. A piece that runs across a change of voice is cut at the nearest word. */
export function attach(pieces, turns) {
  const who = (a, b) => { const t = {}; for (const s of turns) { const o = Math.min(b, s.end) - Math.max(a, s.start); if (o > 0) t[s.speaker] = (t[s.speaker] || 0) + o; } const l = Object.entries(t).sort((x, y) => y[1] - x[1]); return l.length ? +l[0][0] : null; };
  const out = [];
  for (const p of pieces) {
    const long = p.end - p.start, inside = turns.filter(s => Math.min(p.end, s.end) - Math.max(p.start, s.start) > Math.min(.6, long * .2)).sort((a, b) => a.start - b.start), change = inside.findIndex((s, i) => i && s.speaker !== inside[i - 1].speaker);
    if (change > 0) {
      const at = (inside[change - 1].end + inside[change].start) / 2, aim = p.text.length * (at - p.start) / long, cuts = [...p.text.matchAll(/\s+/g)].map(m => ({ i: m.index, stop: /[.!?]/.test(p.text[m.index - 1]) })), cut = cuts.sort((a, b) => Math.abs(a.i - aim) - (a.stop ? 14 : 0) - Math.abs(b.i - aim) + (b.stop ? 14 : 0))[0];
      if (cut) { out.push({ start: p.start, end: at, text: p.text.slice(0, cut.i).trim(), speaker: who(p.start, at) }, ...attach([{ start: at, end: p.end, text: p.text.slice(cut.i).trim() }], turns)); continue; }
    }
    out.push({ ...p, speaker: who(p.start, p.end) ?? out.at(-1)?.speaker ?? null });
  }
  return out.filter(p => p.text);
}
export const nameOf = (names, i) => i == null ? null : names?.[i]?.trim() || `Speaker ${i + 1}`;
export function talkTime(segments) { const t = {}; for (const s of segments) if (s.speaker != null) t[s.speaker] = (t[s.speaker] || 0) + s.end - s.start; const all = Object.values(t).reduce((a, b) => a + b, 0) || 1; return Object.entries(t).map(([k, v]) => ({ speaker: +k, seconds: v, share: v / all })).sort((a, b) => a.speaker - b.speaker); }

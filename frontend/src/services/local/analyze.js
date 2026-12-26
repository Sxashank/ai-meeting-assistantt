// Browser version of backend/services: action_items.py, mention_tracker.py and an extractive summary.
const VERBS = /\b(will|should|must|needs? to|ha(?:ve|s) to|going to|plans? to|responsible for|assigned to|take care of|handle|complete|finish|deliver|prepare|create|build|develop|design|implement|review|send)\b|'ll\b/i;
const DATES = [
  /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)( (?:morning|afternoon|evening|night))?\b/i,
  /\b(tomorrow|today|tonight|next week|this week|end of (?:the )?(?:day|week|month))\b/i,
  /\b(january|february|march|april|may|june|july|august|september|october|november|december) \d{1,2}(?:st|nd|rd|th)?\b/i,
  /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/,
];
const PRIORITY = { high: /\b(urgent|asap|immediately|critical|high priority)\b/i, low: /\b(when possible|eventually|low priority|nice to have)\b/i };
const NOT_NAMES = new Set('I You He She We They It This That These Those The A An Our My Your His Her Their Who What When Where Why How There Here And But So If Then After Before Everyone Someone Anyone Nobody Next Also Please Thanks Great Perfect Sure Okay Ok Yes No Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Today Tomorrow'.split(' '));
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), capital = s => s && s[0].toUpperCase() + s.slice(1);

export function sentences(text) {
  const held = text.replace(/\s+/g, ' ').replace(/\b([ap])\.m\.(?=\s+[A-Z]|$)/gi, '$1<dot>m<dot>.').replace(/\b([ap])\.m\./gi, '$1<dot>m<dot>').replace(/\b(Mr|Mrs|Ms|Dr|vs|etc)\./g, '$1<dot>');
  return held.split(/(?<=[.!?])\s+/).map(s => s.replace(/<dot>\.$/, '.').replace(/<dot>/g, '.').trim()).filter(Boolean);
}

/** "John will do X and Sara will do Y" is two jobs, not one. */
const split = s => s.split(/,?\s+and\s+(?=[A-Z][a-z]+\s+(?:will|should|must|needs? to|has to|is going to)\b)/);

function assignee(s) {
  const doing = s.match(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)?)(?:'ll|\s+(?:will|should|must|needs? to|has to|can|could|is going to|is responsible|plans? to))\b/);
  const asked = s.match(/^([A-Z][a-z]+),\s*(?:can|could|would|will|please|you)\b/) || s.match(/\b(?:assigned to|give(?:n)? (?:this |it )?to|ask)\s+([A-Z][a-z]+)\b/);
  const name = [doing?.[1], asked?.[1]].find(n => n && !NOT_NAMES.has(n.split(' ')[0]));
  return name || s.match(/\bthe (team|designer|developer|manager|lead|engineer)\b/i)?.[0].replace(/^the/i, 'The') || null;
}

const SELF = /\bI(?:['’]ll| will| need to| have to| must|['’]m going to| am going to)\b/;
export function actionItems(text, speaker = null) {
  const items = [];
  for (const s of sentences(text).flatMap(split)) {
    if (!VERBS.test(s) || /\b(meeting|call) will be\b/i.test(s)) continue;
    const self = speaker != null && SELF.test(s) && !/\bI (?:will )?(?:think|guess|hope|believe)\b/.test(s), who = self ? null : assignee(s), when = DATES.map(d => s.match(d)?.[0]).find(Boolean), words = s.split(' ').length;
    const confidence = .3 + (who || self ? .3 : 0) + (when ? .2 : 0) + (words >= 5 && words <= 30 ? .2 : 0);
    if (confidence < .6) continue;
    const task = capital(s.replace(/^(so|well|um|uh|okay|ok|alright|sure|great),?\s+/i, '').replace(/^[A-Z][a-z]+,\s*/, '').replace(/^(can|could|would|will) you\s+/i, '').trim());
    items.push({ task, assignee: who || 'Unassigned', deadline: when ? when.replace(/\b[a-z]/g, c => c.toUpperCase()) : 'No deadline specified', priority: PRIORITY.high.test(s) ? 'high' : PRIORITY.low.test(s) ? 'low' : 'medium', context: s, ...(self ? { speaker } : {}), confidence: Math.round(confidence * 100) / 100 });
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return items.sort((a, b) => rank[a.priority] - rank[b.priority]);
}

/** Tasks from a labelled transcript: "I will" belongs to whoever is speaking. */
export function jobs(segments) { const rank = { high: 0, medium: 1, low: 2 }; return segments.flatMap(s => actionItems(s.text, s.speaker)).sort((a, b) => rank[a.priority] - rank[b.priority]); }
const DECIDED = /\b(?:we(?:['’]ve| have)? (?:all )?(?:decided|agreed)|(?:it['’]s|that['’]s|it is) (?:decided|agreed)|let['’]s go with|we(?:['’]ll| will) go with|the decision is|final decision)\b/i;
/** Lines where the group settled something, quoted as said. */
export const decisions = segments => segments.flatMap(g => sentences(g.text).filter(s => DECIDED.test(s) && !/\?$/.test(s)).map(text => ({ text, speaker: g.speaker ?? null })));

const COMMON = new Set("a an and are as at be been but by can do for from had has have he her his i if in is it its let's me my no not of on or our she so than that the their them then there these they this to up us was we were what when which who will with would you your i'll we'll please thanks team everyone".split(' '));
/** Picks the most informative sentences and keeps them in order. Nothing is reworded. */
export function summarize(text, max = 4) {
  const all = sentences(text), words = s => s.toLowerCase().match(/[a-z][a-z']+/g)?.filter(w => !COMMON.has(w)) || [], count = {};
  all.flatMap(words).forEach(w => { count[w] = (count[w] || 0) + 1; });
  const keep = Math.max(1, Math.min(max, Math.ceil(all.length * .4)));
  const summary = all.map((s, i) => ({ s, i, score: words(s).length < 3 ? 0 : words(s).reduce((n, w) => n + count[w], 0) / Math.sqrt(words(s).length) + (VERBS.test(s) ? .6 : 0) + (DATES.some(d => d.test(s)) ? .6 : 0) }))
    .sort((a, b) => b.score - a.score).slice(0, keep).sort((a, b) => a.i - b.i).map(x => x.s).join(' ');
  return { summary, original_length: text.length, summary_length: summary.length, compression_ratio: summary ? Math.round(text.length / summary.length * 10) / 10 : 1 };
}

export function trackMentions(username, text) {
  const name = username?.trim(); if (!name || !text) return null;
  const parts = name.split(/\s+/), names = [...new Set([name, ...(parts.length > 1 ? [parts[0]] : [])])].sort((a, b) => b.length - a.length), any = names.map(escape).join('|');
  const find = new RegExp(`\\b(?:${any})\\b`, 'gi'), total = text.match(find)?.length || 0; if (!total) return null;
  const hits = sentences(text).filter(s => s.match(find)).map(s => ({ sentence: s, mention_count: s.match(find).length, mentions: s.match(find).map(t => ({ text: t })) }));
  const rules = [`\\b(?:${any})\\b,?\\s+(?:please\\s+)?(?:needs? to|has to|should|will|can you|could you|must|can|could)\\s+(.+)`, `\\bneeds?\\s+(?:${any})\\s+to\\s+(.+)`, `(?:can|could|would) you,?\\s+(.+?),?\\s+(?:${any})\\b`].map(r => new RegExp(r, 'i')), seen = new Set(), tasks = [];
  for (const h of hits) for (const part of split(h.sentence)) for (const r of rules) {
    const t = part.match(r)?.[1]?.replace(/[.!?]+$/, '').trim(); if (!t || t.length < 6 || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase()); tasks.push({ task: capital(t), assigned_to: name, source_sentence: h.sentence, confidence: 'extracted' }); break;
  }
  return { username: name, highlight_transcript: text.replace(find, m => `[MENTION]${m}[/MENTION]`), mention_count: total, sentences_with_mentions: hits, sentence_count: hits.length, assigned_tasks: tasks, speaker_mentions: [] };
}

/** Whisper cuts lines mid-sentence. Join them up again so each line reads whole. */
export function joinSentences(pieces) {
  const out = [];
  for (const p of pieces) { const last = out.at(-1); if (last && last.speaker === p.speaker && !/[.!?]["')]?$/.test(last.text) && p.start - last.end < 3 && last.text.length < 400) { last.text += ' ' + p.text; last.end = p.end; } else out.push({ ...p }); }
  return out;
}

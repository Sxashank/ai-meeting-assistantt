import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ListChecks, AlignLeft, Sparkles, Search, Copy, Check, Download, Share2, Brain, Gavel } from 'lucide-react';
import Player from './Player';
import { clock, forMeenmora, markdown, momentOf, ownerOf, pack, parts, speakerOf } from '../notes';
import { talkTime } from '../services/local/speakers';
import { sentences, trackMentions } from '../services/local/analyze';

const TABS = [['summary', 'Summary', Sparkles], ['tasks', 'Tasks', ListChecks], ['words', 'Transcript', AlignLeft]];

export default function Results({ meeting: m, audio, onChange, setLevel }) {
  const [tab, setTab] = useState('summary'), [seek, setSeek] = useState(null), [now, setNow] = useState(0), [find, setFind] = useState(''), [who, setWho] = useState(null), [copied, setCopied] = useState(false);
  const lines = useRef(null), segs = m.transcription.segments, done = m.done || {};
  const tasks = useMemo(() => m.action_items.map(t => ({ ...t, who: ownerOf(t, m), at: momentOf(t.context, segs) })), [m]);
  const talk = useMemo(() => typeof segs[0]?.speaker === 'string' ? [] : talkTime(segs), [segs]), decided = useMemo(() => (m.decisions || []).map(d => ({ ...d, at: momentOf(d.text, segs) })), [m]);
  const rename = (i, v) => onChange({ names: { ...m.names, [i]: v } }), hue = i => `var(--v${i % 6})`;
  const points = useMemo(() => sentences(m.summary.summary).map(s => ({ s, at: momentOf(s, segs) })), [m]);
  const mine = useMemo(() => trackMentions(m.me, m.transcription.full_text), [m.me, m]);
  const people = [...new Set(tasks.map(t => t.who))].filter(Boolean), left = tasks.filter((_, i) => !done[i]).length;
  const live = audio ? segs.findIndex((s, i) => now >= s.start && now < (segs[i + 1]?.start ?? Infinity)) : -1, q = find.trim(), shown = q ? segs.filter(s => s.text.toLowerCase().includes(q.toLowerCase())) : segs;
  const jump = at => audio && at != null && setSeek({ at });
  useEffect(() => { if (tab === 'words' && !q && now > 0) { const box = lines.current, el = box?.children[live]; if (el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }, [live, tab]);
  const text = () => markdown(m, done);
  const copy = async () => { try { await navigator.clipboard.writeText(text()); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { save(); } };
  const save = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text()], { type: 'text/markdown' })); a.download = m.title.replace(/[^\w -]/g, '').trim() + ' notes.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); };
  // With Meenmora's address known, its tab opens with the notes. They travel after the # sign, which browsers never send to a server.
  const remember = () => {
    const notes = JSON.stringify(forMeenmora(m)), home = import.meta.env.VITE_MEENMORA_URL;
    if (home) return open(`${home.replace(/\/$/, '')}/#bring=${pack(notes)}`, '_blank', 'noopener');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([notes], { type: 'application/json' })); a.download = m.title.replace(/[^\w -]/g, '').trim() + ' for Meenmora.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
  };
  const When = ({ at }) => at == null ? null : audio ? <button className="when" onClick={() => jump(at)} aria-label={`Play from ${clock(at)}`}>{clock(at)}</button> : <span className="when still">{clock(at)}</span>;
  return (
    <div className="results">
      <div className="head">
        <input className="title" value={m.title} onChange={e => onChange({ title: e.target.value })} aria-label="Meeting name" />
        <div className="tools">
          <button className="icon" onClick={copy} aria-label="Copy notes" title="Copy notes">{copied ? <Check size={20} /> : <Copy size={20} />}</button>
          <button className="icon" onClick={save} aria-label="Download notes" title="Download notes"><Download size={20} /></button>
          <button className="icon" onClick={remember} aria-label="Send the promises to Meenmora" title="Send the promises to Meenmora"><Brain size={20} /></button>
          {navigator.share && <button className="icon" onClick={() => navigator.share({ title: m.title, text: text() }).catch(() => {})} aria-label="Share notes" title="Share notes"><Share2 size={20} /></button>}
        </div>
        <span className="sr" role="status">{copied ? 'Notes copied' : ''}</span>
      </div>
      {audio ? <Player src={audio} peaks={m.peaks} duration={m.duration} pins={tasks.map(t => t.at)} seek={seek} onTime={setNow} setLevel={setLevel} /> : <p className="glass quiet">Saved notes. The audio itself isn't kept.</p>}
      {talk.length > 1 && <section className="glass voices" aria-label="Who spoke"><div className="share" aria-hidden="true">{talk.map(t => <i key={t.speaker} style={{ flexGrow: t.share, background: hue(t.speaker) }} />)}</div>
        <ul>{talk.map(t => <li key={t.speaker}><i style={{ background: hue(t.speaker) }} aria-hidden="true" /><input value={m.names?.[t.speaker] || ''} onChange={e => rename(t.speaker, e.target.value)} placeholder={`Speaker ${t.speaker + 1}`} aria-label={`Name of speaker ${t.speaker + 1}`} /><span>{Math.round(t.share * 100)}%</span></li>)}</ul></section>}
      <div className="tabs glass" role="tablist" aria-label="Notes">{TABS.map(([id, name, Icon]) => <button key={id} role="tab" id={'t-' + id} aria-selected={tab === id} aria-controls={'p-' + id} onClick={() => setTab(id)}><Icon size={20} aria-hidden="true" />{name}{id === 'tasks' && left > 0 && <b>{left}</b>}</button>)}</div>
      <div className="panes">
        <section className={'glass pane' + (tab === 'summary' ? ' open' : '')} id="p-summary" role="tabpanel" aria-labelledby="t-summary">
          <h2>What was said</h2>
          <ul className="points">{points.map((p, i) => <li key={i}><When at={p.at} /><span>{p.s}</span></li>)}</ul>
          {decided.length > 0 && <><h3 className="decided"><Gavel size={20} aria-hidden="true" />Decided</h3><ul className="points">{decided.map((d, i) => <li key={i}><When at={d.at} /><span>{d.text}</span></li>)}</ul></>}
          <label className="me">Your name<input value={m.me || ''} onChange={e => onChange({ me: e.target.value })} placeholder="Type it to find what concerns you" /></label>
          <div aria-live="polite">{m.me?.trim() && (mine ? <><p><b>{mine.username}</b> came up {mine.mention_count} {mine.mention_count === 1 ? 'time' : 'times'}.</p>{mine.assigned_tasks.length > 0 && <ul className="yours">{mine.assigned_tasks.map((t, i) => <li key={i}>{t.task}</li>)}</ul>}</> : <p>Nobody said “{m.me.trim()}”.</p>)}</div>
        </section>
        <section className={'glass pane' + (tab === 'tasks' ? ' open' : '')} id="p-tasks" role="tabpanel" aria-labelledby="t-tasks">
          <h2>{tasks.length ? left ? `${left} to do` : 'All done' : 'No tasks found'}</h2>
          {tasks.length > 0 && <div className="meter" aria-hidden="true"><i style={{ width: `${(1 - left / tasks.length) * 100}%` }} /></div>}
          {people.length > 1 && <div className="chips" role="group" aria-label="Show tasks for">{[null, ...people].map(p => <button key={p || 'all'} aria-pressed={who === p} onClick={() => setWho(p)}>{p || 'Everyone'}</button>)}</div>}
          <ul className="tasks">{tasks.map((t, i) => (!who || t.who === who) && <li key={i} className={done[i] ? 'done' : ''}><label><input type="checkbox" checked={!!done[i]} onChange={e => onChange({ done: { ...done, [i]: e.target.checked } })} /><span>{t.task}<small>{[t.who, t.deadline !== 'No deadline specified' && t.deadline, t.priority === 'high' && 'Urgent'].filter(Boolean).join(', ') || 'No one named yet'}</small></span></label><When at={t.at} /></li>)}</ul>
          {!tasks.length && <p>I look for a person, an action and a date in the same sentence.</p>}
        </section>
        <section className={'glass pane words' + (tab === 'words' ? ' open' : '')} id="p-words" role="tabpanel" aria-labelledby="t-words">
          <label className="find"><Search size={18} aria-hidden="true" /><input type="search" value={find} onChange={e => setFind(e.target.value)} placeholder="Search the transcript" aria-label="Search the transcript" /></label>
          <div className="lines" ref={lines}>{shown.map((s, i) => { const on = segs[live] === s, inner = <><time>{clock(s.start)}</time><span>{speakerOf(s, m) && s.speaker !== shown[i - 1]?.speaker && <b className="who" style={typeof s.speaker === 'number' ? { color: hue(s.speaker) } : undefined}>{speakerOf(s, m)}</b>}{parts(s.text, [q, m.me?.trim()]).map((p, k) => p.hit ? <mark key={k}>{p.text}</mark> : p.text)}</span></>; return audio ? <button key={i} className={on ? 'on' : ''} aria-current={on || undefined} onClick={() => jump(s.start)}>{inner}</button> : <div key={i}>{inner}</div>; })}{!shown.length && <p>No line contains “{q}”.</p>}</div>
        </section>
      </div>
    </div>
  );
}

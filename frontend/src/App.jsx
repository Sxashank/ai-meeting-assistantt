import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Capture from './components/Capture';
import Results from './components/Results';
import { uploadMeeting } from './services/api';
import { clock, keep, saved } from './notes';

export default function App() {
  const [file, setFile] = useState(null), [busy, setBusy] = useState(null), [error, setError] = useState(null), [list, setList] = useState(saved), [open, setOpen] = useState(null), [audio, setAudio] = useState(null);
  const sky = useRef(null), meeting = list.find(m => m.id === open);
  // The lights behind the glass grow with the sound
  const setLevel = v => sky.current?.style.setProperty('--level', v.toFixed(2));
  const pick = f => { setFile(f); setError(null); };
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio.url); }, [audio]);
  const save = l => setList(keep(l));

  async function start(f = file) {
    setError(null); setBusy({ text: 'Starting', part: null });
    try {
      const r = await uploadMeeting(f, '', (text, part = null) => setBusy({ text, part }));
      const m = { ...r, id: Date.now(), when: new Date().toISOString(), title: f.name.replace(/\.\w+$/, ''), me: localStorage.getItem('me') || '', done: {} };
      setAudio({ id: m.id, url: URL.createObjectURL(f) }); save([m, ...list]); setOpen(m.id); setFile(null); scrollTo(0, 0);
    } catch (e) { setError(e.message || 'Something went wrong. Please try again.'); } finally { setBusy(null); setLevel(0); }
  }
  async function sample() {
    try { const r = await fetch('/sample.mp3'); if (!r.ok) throw 0; pick(new File([await r.blob()], 'Project status meeting.mp3', { type: 'audio/mpeg' })); }
    catch { setError('The sample could not be loaded. Check your connection and try again.'); }
  }
  const change = p => { if ('me' in p) try { localStorage.setItem('me', p.me); } catch {} save(list.map(m => m.id === open ? { ...m, ...p } : m)); };
  const remove = m => { if (confirm(`Delete the notes for “${m.title}”?`)) { save(list.filter(x => x.id !== m.id)); if (open === m.id) setOpen(null); } };

  return (
    <>
      <div className="sky" ref={sky} aria-hidden="true"><i /><i /><i /><i /></div>
      <header className="bar glass"><button className="logo" onClick={() => setOpen(null)}>AI Meeting Assistant</button>{meeting ? <button className="ghost" onClick={() => setOpen(null)}><Plus size={18} aria-hidden="true" />New meeting</button> : <a href="https://github.com/Sxashank/ai-meeting-assistantt">Code</a>}</header>
      <main>
        {meeting ? <Results key={meeting.id} meeting={meeting} audio={audio?.id === meeting.id ? audio.url : null} onChange={change} setLevel={setLevel} /> : (
          <div className="home">
            <div className="intro"><h1>Talk now. Read it later.</h1><p>Record or upload a meeting and see who said what, what was decided, and who promised to do it.</p></div>
            <div className="side">
              {busy ? (
                <section className="glass capture" aria-label="Progress">
                  <div className="dial" style={{ '--p': busy.part ?? 0 }} data-busy={busy.part === null || undefined}><b>{busy.part === null ? '' : Math.round(busy.part * 100) + '%'}</b></div>
                  <h2 role="status">{busy.text}</h2><p className="fine">Keep this tab open.</p>
                </section>
              ) : <Capture file={file} onFile={pick} onStart={() => start()} onSample={sample} onError={setError} setLevel={setLevel} />}
              {error && <p className="glass error" role="alert">{error}</p>}
            </div>
            {list.length > 0 && !busy && <section className="past"><h2>Past meetings</h2><ul>{list.map(m => { const left = m.action_items.filter((_, i) => !m.done?.[i]).length; return <li key={m.id} className="glass"><button onClick={() => { setOpen(m.id); scrollTo(0, 0); }}><b>{m.title}</b><span>{new Date(m.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, {clock(m.duration)}, {left ? `${left} to do` : 'nothing left to do'}</span></button><button className="icon" onClick={() => remove(m)} aria-label={`Delete ${m.title}`}><Trash2 size={18} /></button></li>; })}</ul><p className="fine">Kept only in this browser.</p></section>}
          </div>
        )}
      </main>
      <footer><a href="https://shashanks-portfolio-theta.vercel.app/">Made by Sai Shashank</a></footer>
    </>
  );
}

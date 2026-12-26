import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, FileAudio, X } from 'lucide-react';
import { RUNS_LOCALLY } from '../services/api';
import { clock } from '../notes';

const OK = /\.(wav|mp3|m4a|flac|ogg|webm|mp4)$/i;

export default function Capture({ file, onFile, onStart, onSample, onError, setLevel }) {
  const [words, setWords] = useState([]), [cc, setCc] = useState(null); const caps = useRef(null);
  const [over, setOver] = useState(false), [rec, setRec] = useState(null), [secs, setSecs] = useState(0);
  const input = useRef(null), live = useRef(null), wave = useRef(null);
  const take = f => { if (!f) return; if (!OK.test(f.name) && !f.type.startsWith('audio/')) return onError('That is not an audio file. Use MP3, WAV, M4A, FLAC or OGG.'); if (f.size > 100 * 1024 * 1024) return onError('That file is over 100 MB. Try a shorter or more compressed recording.'); onFile(f); };

  // A second, 16 kHz listener feeds the captions. It never touches the recording itself.
  async function startCaptions(stream) {
    try {
      setWords([]); setCc('Captions are starting'); const { liveCaptions } = await import('../services/local'), ctx = new AudioContext({ sampleRate: 16000 });
      const code = 'registerProcessor("tap", class extends AudioWorkletProcessor { process([i]) { if (i[0]) this.port.postMessage(i[0].slice()); return true; } })', url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url); const tap = new AudioWorkletNode(ctx, 'tap'), say = liveCaptions(e => { if (e.text) { setWords(w => [...w, e.text].slice(-4)); setCc(null); } else if (e.ready) setCc('Listening'); else if (e.loading != null) setCc(`Getting captions ready, ${Math.round(e.loading * 100)}%`); else if (e.off) setCc('Captions are off. The recording is fine.'); });
      let bits = [], n = 0, hush = 0; tap.port.onmessage = ({ data }) => { bits.push(data); n += data.length; let e = 0; for (const v of data) e += Math.abs(v); hush = e / data.length < .006 ? hush + data.length : 0; if (n > 160000 || n > 48000 && hush > 4800) { const all = new Float32Array(n); let at = 0; for (const b of bits) { all.set(b, at); at += b.length; } bits = []; n = 0; say.push(all); } };
      ctx.createMediaStreamSource(stream).connect(tap); caps.current = () => { say.stop(); ctx.close(); caps.current = null; };
    } catch { setCc(null); }
  }
  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return onError("This browser can't record. Upload a file instead.");
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return onError('The microphone is blocked. Allow it in your browser settings, or upload a file.'); }
    onError(null);
    const r = new MediaRecorder(stream), bits = [], ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an);
    if (RUNS_LOCALLY) startCaptions(stream);
    r.ondataavailable = e => e.data.size && bits.push(e.data);
    r.onstop = () => { caps.current?.(); stream.getTracks().forEach(t => t.stop()); ctx.close(); live.current = null; setLevel(0); setRec(null); if (bits.length && !r.dropped) { const type = r.mimeType || 'audio/webm', d = new Date(); onFile(new File(bits, `Recording ${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.${/mp4/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm'}`, { type })); } };
    r.start(1000); live.current = { an, t0: performance.now(), past: [], r }; setSecs(0); setRec(r);
  }
  useEffect(() => () => { const l = live.current; if (l && l.r.state !== 'inactive') { l.r.dropped = true; l.r.stop(); } }, []);
  useEffect(() => {
    if (!rec) return; let id; const buf = new Uint8Array(512);
    const draw = () => {
      const l = live.current, c = wave.current; if (!l || !c) return; id = requestAnimationFrame(draw);
      l.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128) / 128); setLevel(m); l.past.push(m); setSecs(Math.floor((performance.now() - l.t0) / 1000));
      const d = devicePixelRatio, w = c.width = c.clientWidth * d, h = c.height = c.clientHeight * d, g = c.getContext('2d'), n = Math.floor(w / (6 * d)); l.past = l.past.slice(-n); g.fillStyle = '#fff';
      l.past.forEach((v, i) => { const b = Math.max(4 * d, v * h * .95); g.beginPath(); g.roundRect(w - (l.past.length - i) * 6 * d, (h - b) / 2, 3.5 * d, b, 2 * d); g.fill(); });
    }; draw(); return () => cancelAnimationFrame(id);
  }, [rec]);

  if (rec) return (
    <section className="glass capture" aria-label="Recording">
      <p className="time" role="timer">{clock(secs)}</p>
      <canvas ref={wave} className="livewave" aria-hidden="true" />
      {(words.length > 0 || cc) && <p className="captions" aria-live="off">{words.length ? words.map((w, i) => <span key={i + w}>{w} </span>) : cc}</p>}
      <button className="round stop" onClick={() => rec.stop()} aria-label="Stop recording"><Square size={30} fill="currentColor" /></button>
      <p>Recording. Press the button to stop.</p>
    </section>
  );
  if (file) return (
    <section className="glass capture ready" aria-label="Chosen recording">
      <div className="file"><FileAudio size={34} aria-hidden="true" /><div><b>{file.name}</b><span>{(file.size / 1048576).toFixed(1)} MB</span></div><button className="icon" onClick={() => onFile(null)} aria-label="Remove this recording"><X size={22} /></button></div>
      <button className="primary" onClick={onStart}>Write my notes</button>
    </section>
  );
  return (
    <section className={'glass capture' + (over ? ' over' : '')} aria-label="Add a recording" onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}>
      <button className="round" onClick={record} aria-label="Record a meeting"><Mic size={44} /></button>
      <h2>{over ? 'Drop it here' : 'Tap to record'}</h2>
      <div className="row"><button className="ghost" onClick={() => input.current.click()}>Upload audio</button><button className="ghost" onClick={onSample}>Try a sample</button></div>
      <input ref={input} type="file" accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg" onChange={e => { take(e.target.files[0]); e.target.value = ''; }} hidden />
      <p className="fine">{RUNS_LOCALLY ? 'English, up to 60 minutes. Your audio never leaves this device.' : 'MP3, WAV, M4A, FLAC or OGG, up to 100 MB.'}</p>
    </section>
  );
}

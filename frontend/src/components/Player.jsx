import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause } from 'lucide-react';
import { clock } from '../notes';

const SPEEDS = [1, 1.5, 2];
/** Waveform you can click or drag. Coloured pins are the moments a task was given. */
export default function Player({ src, peaks, duration, pins, seek, onTime, setLevel }) {
  const audio = useRef(null), box = useRef(null), [t, setT] = useState(0), [on, setOn] = useState(false), [rate, setRate] = useState(0);
  const go = s => { const a = audio.current; a.currentTime = Math.min(duration - .05, Math.max(0, s)); setT(a.currentTime); onTime(a.currentTime); };
  useEffect(() => { if (seek && audio.current) { go(seek.at); audio.current.play().catch(() => {}); } }, [seek]);
  useEffect(() => { if (!on) { setLevel(0); return; } let id; const f = () => { const a = audio.current; if (!a) return; setT(a.currentTime); onTime(a.currentTime); setLevel(peaks?.[Math.floor(a.currentTime / duration * peaks.length)] || 0); id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [on, src]);
  const at = e => { const r = box.current.getBoundingClientRect(); go((e.clientX - r.left) / r.width * duration); };
  const bars = peaks?.length ? peaks : Array(120).fill(.12);
  return (
    <section className="glass player" aria-label="Recording">
      <audio ref={audio} src={src} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => setOn(false)} preload="auto" />
      <button className="play" onClick={() => on ? audio.current.pause() : audio.current.play()} aria-label={on ? 'Pause' : 'Play'}>{on ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}</button>
      <div className="wave" ref={box} role="slider" tabIndex={0} aria-label="Position in the recording" aria-valuemin={0} aria-valuemax={Math.round(duration)} aria-valuenow={Math.round(t)} aria-valuetext={clock(t)}
        onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); at(e); }} onPointerMove={e => e.buttons && at(e)} onKeyDown={e => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d) { e.preventDefault(); go(t + d); } }}>
        <svg viewBox={`0 0 ${bars.length} 40`} preserveAspectRatio="none" aria-hidden="true">{bars.map((p, i) => <rect key={i} x={i + .18} width=".64" y={20 - Math.max(.9, p * 19)} height={Math.max(1.8, p * 38)} rx=".3" className={i / bars.length <= t / duration ? 'past' : ''} />)}</svg>
        {pins.map((p, i) => p != null && <i key={i} className="pin" style={{ left: `${p / duration * 100}%` }} />)}
      </div>
      <span className="clock">{clock(t)} / {clock(duration)}</span>
      <button className="speed" onClick={() => { const n = (rate + 1) % 3; setRate(n); audio.current.playbackRate = SPEEDS[n]; }} aria-label={`Speed, ${SPEEDS[rate]} times`}>{SPEEDS[rate]}×</button>
    </section>
  );
}

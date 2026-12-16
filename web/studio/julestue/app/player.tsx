'use client';

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ChevronDown, Maximize, Minimize, Pause, Play, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { clamp, clips, initial, type Clip, type View } from './options';
import styles from './player.module.css';

type Scene = Awaited<ReturnType<typeof import('./scene').openScene>>;
type Point = { x: number; y: number };
const stamp = (seconds: number) => '0:' + String(Math.floor(seconds)).padStart(2, '0');
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const sliders = [
  ['angle', 'Kameravinkel', -45, 55, '°'],
  ['zoom', 'Zoom', 85, 185, ' %'],
  ['light', 'Lys på plagget', 40, 150, ' %'],
] as const;

export default function Player() {
  const stage = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const scene = useRef<Scene | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const [load, setLoad] = useState<'loading' | 'slow' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [clip, setClip] = useState<Clip>('sofa');
  const [time, setTime] = useState(18);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [view, setView] = useState<View>(initial);
  const duration = clips[clip].duration;
  const ready = load === 'ready';

  useEffect(() => {
    const element = canvas.current!;
    const controller = new AbortController();
    const { signal } = controller;
    const slow = setTimeout(() => setLoad('slow'), 5500);
    const failed = () => {
      clearTimeout(timeout);
      clearTimeout(slow);
      setPlaying(false);
      setLoad('error');
      scene.current = null;
      controller.abort();
    };
    const timeout = setTimeout(failed, 90000);
    element.addEventListener('webglcontextlost', failed, { signal });
    import('./scene').then(async ({ openScene }) => {
      signal.throwIfAborted();
      const instance = await openScene(element, signal);
      signal.throwIfAborted();
      instance.render('sofa', 18, initial);
      scene.current = instance;
      clearTimeout(slow);
      clearTimeout(timeout);
      setLoad('ready');
    }).catch(error => {
      if (!signal.aborted) {
        console.error('Julestuen', error);
        failed();
      }
    });
    return () => {
      clearTimeout(timeout);
      clearTimeout(slow);
      controller.abort();
      scene.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (!ready) return;
    scene.current?.render(clip, time, view);
  }, [ready, clip, time, view]);

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const draw = useEffectEvent(() => scene.current?.render(clip, time, view));
  useEffect(() => {
    const resize = new ResizeObserver(draw);
    resize.observe(canvas.current!);
    return () => resize.disconnect();
  }, [attempt]);

  const advance = useEffectEvent((delta: number) => {
    const next = Math.min(time + delta, duration);
    setTime(next);
    if (next >= duration) setPlaying(false);
  });
  useEffect(() => {
    if (!playing) return;
    let frame: number;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;
      advance(delta);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const stop = () => { if (document.hidden) setPlaying(false); };
    document.addEventListener('visibilitychange', stop);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [playing, duration]);

  function toggle() {
    if (time >= duration) setTime(0);
    setPlaying(!playing);
  }
  function seek(t: number) {
    setPlaying(false);
    setTime(clamp(t, 0, duration));
  }
  async function expand() {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (fullscreen) return setFullscreen(false);
    try {
      await stage.current!.requestFullscreen();
    } catch {
      // iPhone browsers without element fullscreen can still hide the header.
      setFullscreen(true);
    }
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const points = pointers.current;
    const prev = points.get(event.pointerId);
    if (!prev) return;
    const next = { x: event.clientX, y: event.clientY };
    points.set(event.pointerId, next);
    const other = Array.from(points.values()).find(p => p !== next);
    const width = event.currentTarget.clientWidth;
    if (other) {
      const factor = distance(other, next) / Math.max(1, distance(other, prev));
      setView(v => ({ ...v, zoom: clamp(v.zoom * factor, 85, 185) }));
    } else {
      setView(v => ({ ...v, angle: clamp(v.angle - 135 * (next.x - prev.x) / width, -45, 55) }));
    }
  }
  const isPlaying = playing && time < duration;


  return (
    <main ref={stage} className={styles.stage} data-full={fullscreen} data-state={load}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          if (open) { setOpen(false); settings.current?.focus(); }
          else if (!document.fullscreenElement) setFullscreen(false);
        }
        if (!ready || event.target !== canvas.current) return;
        switch (event.key) {
          case ' ': toggle(); break;
          case 'ArrowLeft': seek(time - .5); break;
          case 'ArrowRight': seek(time + .5); break;
          case 'Home': seek(0); break;
          case 'End': seek(duration); break;
          case 'f': void expand(); break;
          default: return;
        }
        event.preventDefault();
      }}>
      <canvas key={attempt} ref={canvas} tabIndex={ready ? 0 : -1}
        aria-label="TechDown i Julestuen. Dra for å dreie, knip for å zoome. Mellomrom spiller og piltastene spoler."
        onPointerDown={e => {
          setOpen(false);
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={move}
        onLostPointerCapture={e => pointers.current.delete(e.pointerId)}
        onWheel={e => setView(v => ({ ...v, zoom: clamp(v.zoom * Math.exp(-e.deltaY * .001), 85, 185) }))}
        onDoubleClick={() => setView(initial)}
      />
      <header className={styles.header}>
        <h1>Julestuen</h1>
        <button ref={settings} className={styles.glass} disabled={!ready} aria-expanded={open}
          aria-label="Kamera og lys" onClick={() => setOpen(!open)}>
          {open ? <X /> : <SlidersHorizontal />}
        </button>
        <button className={styles.glass} aria-label={fullscreen ? 'Avslutt fullskjerm' : 'Fullskjerm'}
          onClick={expand}>{fullscreen ? <Minimize /> : <Maximize />}</button>
      </header>
      {open && ready && <section className={styles.glass + ' ' + styles.settings} aria-label="Kamera og lys">
        {sliders.map(([key, label, min, max, unit]) =>
          <label key={key}>{label}<output>{Math.round(view[key])}{unit}</output>
            <input type="range" min={min} max={max} value={view[key]} aria-label={label}
              onChange={e => setView({ ...view, [key]: e.target.valueAsNumber })} />
          </label>
        )}
        <button onClick={() => setView(initial)}>Nullstill kamera og lys</button>
      </section>}
      {!ready && <div role="status" className={styles.glass + ' ' + styles.notice}>
        {load === 'error' ? <>Kunne ikke åpne 3D-visningen.
          <button onClick={() => {
            pointers.current.clear(); setLoad('loading'); setOpen(false); setClip('sofa'); seek(18); setView(initial);
            setAttempt(n => n + 1);
          }}>Prøv igjen</button></> :
          load === 'slow' ? 'Laster fortsatt 3D-modellen …' : 'Laster Julestuen …'}
      </div>}
      <div className={styles.glass + ' ' + styles.bar} role="group" aria-label="Avspilling">
        <button className={styles.play} disabled={!ready} aria-label={isPlaying ? 'Pause' : 'Spill av'} onClick={toggle}>
          {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <label className={styles.clip}>
          <span>{clips[clip].name}</span><ChevronDown />
          <select aria-label="Velg klipp" value={clip} disabled={!ready}
            onChange={e => { setClip(e.target.value as Clip); seek(0); setView(initial); }}>
            {Object.entries(clips).map(([id, c]) => <option key={id} value={id}>{c.name}</option>)}
          </select>
        </label>
        <input aria-label="Tidslinje" type="range" min={0} max={duration} step={.05}
          className={styles.track} value={time} disabled={!ready} aria-valuetext={stamp(time)}
          style={{ '--progress': time / duration * 100 + '%' } as CSSProperties}
          onChange={e => seek(e.target.valueAsNumber)} />
        <span className={styles.clock}>{stamp(time)} / {stamp(duration)}</span>
        <button className={styles.reset} aria-label="Til starten" title="Til starten" disabled={!ready}
          onClick={() => { seek(0); setView(initial); }}><RotateCcw /></button>
      </div>
    </main>
  );
}

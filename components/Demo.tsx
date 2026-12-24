"use client";

// The demo, as mpv would play it in a terminal: the film in a frame and mpv's
// status line under it. It loads and plays when it scrolls into view and
// stops when it leaves (6 MB nobody pays for at the top of the page, and no
// video decoding behind the text you are reading); it waits for a click when
// the browser asks for less data or less motion. Click the film to pause,
// the bar to seek; with it focused, space pauses, ← → step 5 s, f fills the
// screen.

import { useEffect, useRef, useState } from "react";

const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Demo({ src, poster, full, size }: { src: string; poster: string; full: string; size?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const fill = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const stopped = useRef(false);        // the visitor paused it: scrolling back doesn't start it
  const [on, setOn] = useState(false);
  const [ask, setAsk] = useState(false);       // it won't start by itself: offer to
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);

  useEffect(() => {
    const v = video.current!;
    const careful = matchMedia("(prefers-reduced-motion: reduce)").matches
      || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    stopped.current = careful;
    if (careful) setAsk(true);
    let raf = 0;
    const frame = () => {
      if (fill.current && v.duration) fill.current.style.width = `${(v.currentTime / v.duration) * 100}%`;
      raf = v.paused ? 0 : requestAnimationFrame(frame);
    };
    const onPlay = () => { setOn(true); setAsk(false); if (!raf) raf = requestAnimationFrame(frame); };
    const onPause = () => { setOn(false); frame(); };
    const onTime = () => { setT(v.currentTime); if (v.paused) frame(); };
    const onMeta = () => setDur(v.duration || 0);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("seeked", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("durationchange", onMeta);
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && e.intersectionRatio >= 0.35) { if (!stopped.current) v.play().catch((x: Error) => { if (x?.name === "NotAllowedError") setAsk(true); }); }
      else if (!e.isIntersecting || e.intersectionRatio < 0.1) v.pause();
    }, { threshold: [0, 0.1, 0.35] });
    io.observe(v);
    return () => {
      io.disconnect(); cancelAnimationFrame(raf);
      v.removeEventListener("play", onPlay); v.removeEventListener("pause", onPause); v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("seeked", onTime); v.removeEventListener("loadedmetadata", onMeta); v.removeEventListener("durationchange", onMeta);
    };
  }, []);

  const toggle = () => {
    const v = video.current!;
    if (v.paused) { stopped.current = false; v.play().catch(() => {}); }
    else { stopped.current = true; v.pause(); }
  };
  const seekTo = (x: number) => {
    const v = video.current!, r = bar.current!.getBoundingClientRect();
    if (!v.duration) { v.play().catch(() => {}); return; }
    v.currentTime = Math.min(1, Math.max(0, (x - r.left) / r.width)) * v.duration;
  };
  const step = (d: number) => { const v = video.current!; if (v.duration) v.currentTime = Math.min(v.duration - 0.1, Math.max(0, v.currentTime + d)); };
  const fullscreen = () => {
    const v = video.current! as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (v.requestFullscreen) void v.requestFullscreen().catch(() => {});
    else v.webkitEnterFullscreen?.();   // iOS
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === " " || e.key === "k") toggle();
    else if (e.key === "ArrowLeft") step(-5);
    else if (e.key === "ArrowRight") step(5);
    else if (e.key === "f") fullscreen();
    else return;
    e.preventDefault();
    e.stopPropagation();   // not a letter for the prompt
  };

  return (
    <div className="mpv" onKeyDown={onKey}>
      <div className="frame">
        <video
          ref={video} src={src} poster={poster} muted loop playsInline preload="none" width={1280} height={738}
          onClick={toggle} tabIndex={0} aria-label="hand in motion: 52 seconds, unedited. Space plays and pauses."
        >
          <a href={full}>Watch hand in motion</a>
        </video>
        {ask && !on && (
          <button type="button" className="mpv-play" onClick={toggle} aria-label="play the demo">
            <span>play demo.mp4</span>{size ? <span className="mpv-sz"> {size}</span> : null}
          </button>
        )}
      </div>
      <div className="mpv-osd">
        <span className="mpv-t">
          {on || !t ? "" : "(Paused) "}AV: {clock(t)} / {dur ? clock(dur) : "00:52"} <span className="hide-sm">({dur ? Math.round((t / dur) * 100) : 0}%)</span>
        </span>
        <div
          ref={bar} className="mpv-bar" role="slider" tabIndex={0} aria-label="seek" aria-valuemin={0} aria-valuemax={Math.round(dur) || 52} aria-valuenow={Math.round(t)}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seekTo(e.clientX); }}
          onPointerMove={(e) => { if (e.buttons & 1) seekTo(e.clientX); }}
        >
          <i ref={fill} />
        </div>
        <button type="button" className="mpv-btn" onClick={toggle} title="space">{on ? "pause" : "play"}</button>
        <button type="button" className="mpv-btn" onClick={fullscreen} title="f">fullscreen</button>
      </div>
    </div>
  );
}

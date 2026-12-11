'use client';

import {useEffect, useRef, useState, type RefObject} from 'react';
import {moonfallRenderer} from '../../lib/engine/moonfall';
import {media} from '../../lib/media/asset-url';

const HERO_POSTER = media.video('backgrounds/tfam-hero-poster-4k.webp');
const HERO_4K_WEBM = media.video('backgrounds/tfam-hero-4k.webm');
const HERO_4K_MP4 = media.video('backgrounds/tfam-hero-4k.mp4');
const HERO_1080P_WEBM = media.video('backgrounds/tfam-hero-1080p.webm');
const HERO_1080P_MP4 = media.video('backgrounds/tfam-hero-1080p.mp4');

function Moonfall({poster}: {poster: RefObject<HTMLImageElement | null>}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current, canvas = canvasRef.current;
    if (!video || !canvas || !poster.current) return;
    const field = moonfallRenderer(canvas, poster.current);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & {connection?: EventTarget & {saveData?: boolean}}).connection;
    const resize = () => {
      field?.resize();
      field?.draw(0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    let visible = false, running = false, raf = 0, last = 0, next = 0;
    function tick(now: number) {
      if (!running || !field) return;
      if (now >= next - .8) {
        field.draw(Math.min(.067, (now - last) / 1000));
        last = now;
        const step = field.interval();
        next = Math.max(next + step, now + step * .5);
      }
      raf = requestAnimationFrame(tick);
    }

    // The foreground runs independently of video availability. Reduced motion
    // keeps a fixed frame with a slow CSS change in luminosity.
    const sync = () => {
      const active = visible && !document.hidden;
      const animate = active && !reduce.matches;
      canvas.style.animationPlayState = active ? 'running' : 'paused';
      if (animate && !connection?.saveData) {
        video.muted = true;
        video.play().catch(() => {});
      } else {
        video.pause();
        if (active) setReady(false);
      }
      if (animate === running) return;
      running = animate;
      if (running && field) {
        last = next = performance.now();
        raf = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(raf);
      }
    };
    const move = (event: PointerEvent) => {
      if (running && event.pointerType === 'mouse') field?.point(event.clientX / innerWidth, event.clientY / innerHeight);
    };
    const center = () => field?.point(.5, .5);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    intersection.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', sync);
    connection?.addEventListener('change', sync);
    window.addEventListener('pointermove', move, {passive: true});
    document.documentElement.addEventListener('pointerleave', center);
    return () => {
      observer.disconnect();
      intersection.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener('change', sync);
      connection?.removeEventListener('change', sync);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', center);
      running = false;
      cancelAnimationFrame(raf);
      video.pause();
    };
  }, [poster]);

  return <>
    <video ref={videoRef} className={'opening-hero-video' + (ready ? ' is-ready' : '')}
      muted loop playsInline disablePictureInPicture preload="none" poster={HERO_POSTER}
      onPlaying={() => setReady(true)} onError={() => setReady(false)}>
      <source src={HERO_4K_WEBM} type="video/webm" media="(min-width: 1280px)"/>
      <source src={HERO_4K_MP4} type="video/mp4" media="(min-width: 1280px)"/>
      <source src={HERO_1080P_WEBM} type="video/webm"/>
      <source src={HERO_1080P_MP4} type="video/mp4" onError={() => setReady(false)}/>
    </video>
    <canvas className="opening-weather" ref={canvasRef}/>
  </>;
}

export default function OpeningLivingScene({scene}: {scene: 'opening' | 'court'}) {
  const poster = useRef<HTMLImageElement>(null);
  const court = scene === 'court';
  return <div className={'opening-living-scene' + (court ? ' court-living-scene' : '')} aria-hidden="true">
    <picture key={scene}>
      <img ref={poster} src={court ? '/overview223/imperial-court.webp' : HERO_POSTER}
        alt="" fetchPriority="high" decoding="async"/>
    </picture>
    {!court && <Moonfall poster={poster}/>}
  </div>;
}

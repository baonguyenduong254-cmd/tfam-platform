'use client';

import {useEffect, useRef, useState, type RefObject} from 'react';
import {moonfallRenderer} from '../../lib/engine/moonfall';
import {media} from '../../lib/media/asset-url';

const HERO_POSTER = media.video('backgrounds/tfam-hero-poster-4k.webp');
const HERO_4K_WEBM = media.video('backgrounds/tfam-hero-4k.webm');
const HERO_4K_MP4 = media.video('backgrounds/tfam-hero-4k.mp4');
const HERO_1080P_WEBM = media.video('backgrounds/tfam-hero-1080p.webm');
const HERO_1080P_MP4 = media.video('backgrounds/tfam-hero-1080p.mp4');
const PAUSE_KEY = 'tfam-opening-paused';

type CoverMotion = 'still' | 'playing' | 'paused';

// Start with just the poster. Do not fetch video until preferences are known.
export function useCoverMotion() {
  const [motion, setMotion] = useState<CoverMotion>('still');
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & {connection?: EventTarget & {saveData?: boolean}}).connection;
    function sync() {
      let paused = false;
      try { paused = localStorage.getItem(PAUSE_KEY) === '1'; } catch {}
      setMotion(reduce.matches || connection?.saveData || paused ? 'still' : 'playing');
    }
    sync();
    reduce.addEventListener('change', sync);
    connection?.addEventListener('change', sync);
    return () => {
      reduce.removeEventListener('change', sync);
      connection?.removeEventListener('change', sync);
    };
  }, []);
  function toggle() {
    const pause = motion === 'playing';
    setMotion(pause ? 'paused' : 'playing');
    try {
      if (pause) localStorage.setItem(PAUSE_KEY, '1');
      else localStorage.removeItem(PAUSE_KEY);
    } catch {}
  }
  return {motion, toggle};
}

function Moonfall({paused, poster}: {paused: boolean; poster: RefObject<HTMLImageElement | null>}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof moonfallRenderer>>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !poster.current) return;
    const field = renderer.current ??= moonfallRenderer(canvas, poster.current);
    const resize = () => {
      field?.resize();
      field?.draw(0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => observer.disconnect();
  }, [poster]);

  useEffect(() => {
    const video = videoRef.current, canvas = canvasRef.current;
    if (paused || !video || !canvas) return;
    const field = renderer.current;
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
    const sync = () => {
      const play = visible && !document.hidden;
      if (play === running) return;
      running = play;
      if (play) {
        // A blocked autoplay or unsupported codec still leaves a living poster.
        video.muted = true;
        video.play().catch(() => {});
        last = next = performance.now();
        if (field) raf = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(raf);
        video.pause();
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
    window.addEventListener('pointermove', move, {passive: true});
    document.documentElement.addEventListener('pointerleave', center);
    return () => {
      intersection.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', center);
      visible = false;
      sync();
    };
  }, [paused]);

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

export default function OpeningLivingScene({scene, motion}: {scene: 'opening' | 'court'; motion: CoverMotion}) {
  const poster = useRef<HTMLImageElement>(null);
  const court = scene === 'court';
  return <div className={'opening-living-scene' + (court ? ' court-living-scene' : '')} aria-hidden="true">
    <picture key={scene}>
      <img ref={poster} src={court ? '/overview223/imperial-court.webp' : HERO_POSTER}
        alt="" fetchPriority="high" decoding="async"/>
    </picture>
    {!court && motion !== 'still' && <Moonfall paused={motion === 'paused'} poster={poster}/>}
  </div>;
}

'use client';

import {useEffect, useRef, useState, type RefObject} from 'react';
import {moonfallRenderer, playMoonfall} from '../../lib/engine/moonfall';
import {media} from '../../lib/media/asset-url';

const HERO_POSTER = media.video('backgrounds/tfam-hero-poster-4k.webp');
const HERO_4K_WEBM = media.video('backgrounds/tfam-hero-4k.webm');
const HERO_4K_MP4 = media.video('backgrounds/tfam-hero-4k.mp4');
const HERO_1080P_WEBM = media.video('backgrounds/tfam-hero-1080p.webm');
const HERO_1080P_MP4 = media.video('backgrounds/tfam-hero-1080p.mp4');

function Moonfall({poster,quality}: {poster: RefObject<HTMLImageElement | null>;quality:'low'|'high'}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current, canvas = canvasRef.current;
    if (!video || !canvas || !poster.current) return;
    const field = moonfallRenderer(canvas, poster.current, quality==='low');
    return playMoonfall(canvas, video, field);
  }, [poster,quality]);

  return <>
    <video ref={videoRef} className={'opening-hero-video' + (ready ? ' is-ready' : '')}
      muted loop playsInline disablePictureInPicture preload="none" poster={HERO_POSTER}
      onPlaying={() => setReady(true)} onPause={() => setReady(false)} onError={() => setReady(false)}>
      {quality==='high'&&<><source src={HERO_4K_WEBM} type="video/webm" media="(min-width: 1280px)"/>
      <source src={HERO_4K_MP4} type="video/mp4" media="(min-width: 1280px)"/></>}
      <source src={HERO_1080P_WEBM} type="video/webm"/>
      <source src={HERO_1080P_MP4} type="video/mp4" onError={() => setReady(false)}/>
    </video>
    <canvas className="opening-weather" ref={canvasRef}/>
  </>;
}

export default function OpeningLivingScene({scene,quality='high'}: {scene: 'opening' | 'court';quality?:'low'|'high'}) {
  const poster = useRef<HTMLImageElement>(null);
  const court = scene === 'court';
  return <div className={'opening-living-scene' + (court ? ' court-living-scene' : '')} data-quality={quality} aria-hidden="true">
    <picture key={scene}>
      <img ref={poster} src={court ? '/overview223/imperial-court.webp' : HERO_POSTER}
        alt="" fetchPriority="high" decoding="async"/>
    </picture>
    {!court && <Moonfall key={quality} poster={poster} quality={quality}/>}
  </div>;
}

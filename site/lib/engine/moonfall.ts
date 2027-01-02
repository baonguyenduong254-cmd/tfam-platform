import {seeded} from './quality';

/** Coordinates on the 16:9 Moonfall master. Match object-fit: cover, including
 * cropped phone and ultrawide layouts. The same art is used in both encodes. */
export function coverFrame(width: number, height: number, x: number, y: number) {
  const scale = Math.max(width / 1280, height / 720);
  return {scale, left: (width - 1280 * scale) * x, top: (height - 720 * scale) * y};
}

export function snowBudget(width: number, height: number, dpr: number, modest: boolean) {
  const area = Math.max(1, width * height);
  const pixels = modest ? 900_000 : 1_800_000;
  const density = modest ? 0.00028 : 0.00032;
  return {
    ratio: Math.min(Math.max(1, dpr || 1), modest ? 1.25 : 1.6, Math.sqrt(pixels / area)),
    count: Math.min(modest ? 260 : 490, Math.max(84, Math.round(area * density))),
    fps: modest ? 30 : 60,
  };
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const wrap = (n: number) => n - Math.floor(n);
const tau = 2 * Math.PI;

// Paint soft edges just once. No filters, readbacks or per-flake gradients.
function sprite(color: string, core: number) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const ctx = tile.getContext('2d')!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(core, color);
  glow.addColorStop(core + (1 - core) * .32, color + '50');
  glow.addColorStop(1, color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return tile;
}

// Quadratic paths sampled on the painted ribbon edges. The silver thread
// feeds the junction first, then the light splits into two red filaments.
const threads = [
  [421, 92, 635, 257, 895, 345],
  [895, 345, 767, 365, 646, 427],
  [895, 345, 952, 404, 1019, 457],
] as const;

export function moonfallRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, forceModest = false) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const ctx = context;
  const snow = sprite('#daefff', .46);
  const haze = sprite('#bcdefe', .09);
  const fire = sprite('#ff533b', .18);
  const pearl = sprite('#fff2d7', .15);
  const modest = forceModest || navigator.hardwareConcurrency <= 4 ||
    ((navigator as Navigator & {deviceMemory?: number}).deviceMemory ?? 8) <= 4;
  let width = 1, height = 1, time = 0, drift = 0;
  let px = 0, py = 0, targetX = 0, targetY = 0;
  let breeze = 0;
  let frame = coverFrame(1, 1, .68, .28);
  let budget = snowBudget(1, 1, 1, modest);
  const flakes = Array.from({length: 490}, (_, i) => {
    const seed = i * 9;
    const z = seeded(seed);
    const near = z > .93;
    const depth = near ? 1 : z > .6 ? .52 : .17;
    return {
      x: seeded(seed + 1), y: seeded(seed + 2),
      phase: tau * seeded(seed + 3), depth,
      size: (near ? 14 : z > .6 ? 6 : 3.1) * (.65 + seeded(seed + 4) * .85),
      speed: (18 + depth * 90) * (.72 + seeded(seed + 5) * .63),
      opacity: (near ? .82 : .98) * (.62 + .38 * seeded(seed + 6)),
      tile: near ? haze : snow,
    };
  });
  const sparks = Array.from({length: 56}, (_, i) => {
    const angle = (i % 3 === 0 ? .73 : 3.05) + (seeded(i + 941) - .5) * 1.35;
    const speed = 48 + 158 * seeded(i + 743);
    return {
      dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
      phase: seeded(i + 812), life: 1.4 + seeded(i + 852) * 2.2,
      size: 1.6 + 3.7 * seeded(i + 552),
    };
  });

  function resize() {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const [x, y] = getComputedStyle(image).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    frame = coverFrame(width, height, x, y);
    budget = snowBudget(width, height, window.devicePixelRatio, modest || width < 761);
    canvas.width = Math.round(width * budget.ratio);
    canvas.height = Math.round(height * budget.ratio);
  }

  function light(tile: HTMLCanvasElement, x: number, y: number, w: number, h: number, a: number) {
    if (a <= .006) return;
    ctx.globalAlpha = Math.min(a, 1);
    ctx.drawImage(tile, x - w / 2, y - h / 2, w, h);
  }

  function ribbonLight() {
    ctx.save();
    ctx.translate(frame.left, frame.top);
    ctx.scale(frame.scale, frame.scale);
    ctx.globalCompositeOperation = 'lighter';
    // Warm window light in the citadel under the cold foreground.
    light(pearl, 640, 428, 47, 89, .15 + .07 * Math.sin(time * 1.6));
    light(fire, 862, 547, 33, 64, .13 + .06 * Math.sin(time * 1.8 + 2));
    const beat = (time + 1.38) % 6.5;
    const pulse = Math.exp(-Math.pow((beat - 1.7) * 3, 2));
    const shine = .6 + .14 * Math.sin(time * 2.8) + .24 * pulse;
    light(fire, 895, 345, 202, 129, .19 + .35 * pulse);
    light(pearl, 895, 345, 57 + 50 * pulse, 39, shine);
    ctx.save();
    ctx.translate(895, 345);
    ctx.rotate(-.3);
    light(pearl, 0, 0, 96 + 135 * pulse, 3, shine);
    light(pearl, 0, 0, 3, 37 + 62 * pulse, shine * .9);
    ctx.restore();

    for (const [index, path] of threads.entries()) {
      const t = index === 0 ? beat / 1.7 : (beat - 1.7) / (index === 1 ? 1.55 : 1.2);
      if (t < 0 || t > 1.2) continue;
      const [x0, y0, x1, y1, x2, y2] = path;
      for (let k = 0; k < 17; k++) {
        const u = t - .011 * k;
        if (u < 0 || u > 1) continue;
        const v = 1 - u;
        const x = v*v*x0 + 2*v*u*x1 + u*u*x2;
        const y = v*v*y0 + 2*v*u*y1 + u*u*y2;
        const a = Math.sin(u * Math.PI) * (1 - k / 17);
        light(index ? fire : haze, x, y, 10, 7, a * .8);
        if (!k) light(pearl, x, y, 24, 14, a);
      }
    }
    for (let i = 0; i < (modest || width < 761 ? 28 : sparks.length); i++) {
      const s = sparks[i];
      const u = wrap(s.phase + time / s.life);
      const reach = 1 - (1 - u) ** 2;
      const x = 895 + s.dx * reach + 8 * u * Math.sin(time * 2 + i);
      const y = 345 + s.dy * reach - 66 * u * u;
      const a = Math.sin(Math.PI * u) * (.76 + .21 * Math.sin(time * 5 + i));
      light(fire, x, y, s.size * 2.4, s.size * 1.65, a);
      light(pearl, x, y, s.size * .85, s.size * .75, a);
    }
    ctx.restore();
  }

  function draw(dt: number) {
    time += dt;
    const ease = 1 - Math.exp(-dt * 5);
    const movement = Math.abs(targetX - px) + Math.abs(targetY - py);
    breeze += (clamp(4 * movement) - breeze) * ease;
    px += (targetX - px) * ease;
    py += (targetY - py) * ease;
    drift += dt * (-35 + 19 * Math.sin(time * .82) + 9 * Math.sin(time * .34));
    ctx.setTransform(budget.ratio, 0, 0, budget.ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ribbonLight();
    const pointerX = (px + .5) * width, pointerY = (py + .5) * height;
    for (let i = 0; i < budget.count; i++) {
      const f = flakes[i];
      const sway = Math.sin(f.phase + time * (.64 + f.depth * .7));
      let x = wrap(f.x + (drift * (.24 + f.depth * 1.7) + sway * (5 + 16 * f.depth) - px * f.depth * 32) / (width + 24)) * (width + 24) - 12;
      let y = wrap(f.y + (time * f.speed - py * f.depth * 19 + sway * 3) / (height + 24)) * (height + 24) - 12;
      // A passing pointer disturbs only nearby flakes. Let the eddy
      // dissipate as the pointer slows, without changing the loop's seeds.
      if (breeze > .01) {
        const dx = x - pointerX, dy = y - pointerY;
        const curl = clamp(1 - (dx*dx + dy*dy) / 27000) * breeze * f.depth;
        x += (dx - dy) * curl * .56;
        y += (dy + dx) * curl * .56;
      }
      // Thin the snow over the two faces and the reading column.
      const ax = (x - frame.left) / frame.scale, ay = (y - frame.top) / frame.scale;
      const faces = Math.min(((ax-727)/115)**2 + ((ay-122)/106)**2, ((ax-1064)/108)**2 + ((ay-337)/101)**2);
      const clear = .09 + .91 * clamp(faces - .2);
      const edge = Math.min(x, y, height - y);
      const column = clamp((x - Math.min(510, width * .31)) / 180);
      const margins = width < 761 ? 1 : .48 + .52 * Math.max(column, clamp(1 - edge / 145));
      const alpha = f.opacity * clear * margins * (.78 + .22 * Math.sin(time * 2.2 + f.phase));
      light(f.tile, x, y, f.size, f.size * (1.15 + .26 * sway), alpha);
      if (f.depth === .52 && sway > .86) {
        const glint = alpha * (sway - .86) * 5;
        light(haze, x, y, 4 * f.size, 4 * f.size, glint * .56);
        light(snow, x, y, f.size * 2.5, 1.4, glint);
      }
    }
  }

  return {
    resize, draw,
    interval: () => 1000 / budget.fps,
    point(x: number, y: number) { targetX = clamp(x) - .5; targetY = clamp(y) - .5; },
  };
}

// Start on mount. Intersection updates may arrive after the first visible
// frames, and a browser can block video without blocking the snow.
export function playMoonfall(
  canvas: HTMLCanvasElement, video: HTMLVideoElement, field: ReturnType<typeof moonfallRenderer>,
) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = (navigator as Navigator & {connection?: EventTarget & {saveData?: boolean}}).connection;
  const listeners = new AbortController();
  const {signal} = listeners;
  let visible = true, running = false, gentle = false;
  let raf = 0, last = 0, next = 0;

  function resize() {
    if (!field) return;
    field.resize();
    field.draw(0);
    canvas.dataset.painted = '';
  }

  function tick(now: number) {
    if (!running || !field) return;
    if (now >= next - .8) {
      const dt = Math.min(.067, Math.max(0, now - last) / 1000);
      field.draw(gentle ? dt * .3 : dt);
      last = now;
      const step = gentle ? 1000 / 24 : field.interval();
      next = Math.max(next + step, now + step * .5);
    }
    raf = requestAnimationFrame(tick);
  }

  function tryPlay() {
    if (!video.autoplay || !video.paused || video.error) return;
    video.muted = true;
    // A blocked video gets another chance on a trusted interaction. The
    // poster and the foreground remain usable during the entire wait.
    video.play().catch(() => {});
  }

  function sync() {
    if (signal.aborted) return;
    gentle = reduce.matches;
    const active = visible && !document.hidden;
    if (active !== running) {
      running = active;
      canvas.style.animationPlayState = active ? 'running' : 'paused';
      if (active && field) {
        last = next = performance.now();
        raf = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(raf);
      }
    }
    if (gentle) field?.point(.5, .5);
    video.autoplay = active && !connection?.saveData;
    if (video.autoplay) {
      const rate = gentle ? .5 : 1;
      if (video.defaultPlaybackRate !== rate) video.defaultPlaybackRate = rate;
      if (video.playbackRate !== rate) video.playbackRate = rate;
      tryPlay();
    } else {
      video.pause();
    }
  }

  resize();
  const sizing = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (sizing) sizing.observe(canvas);
  else window.addEventListener('resize', resize, {signal});
  const intersection = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    sync();
  }) : null;
  intersection?.observe(canvas);
  document.addEventListener('visibilitychange', sync, {signal});
  window.addEventListener('pageshow', sync, {signal});
  reduce.addEventListener('change', sync, {signal});
  connection?.addEventListener('change', sync, {signal});
  window.addEventListener('pointerdown', tryPlay, {passive: true, signal});
  window.addEventListener('touchend', tryPlay, {passive: true, signal});
  window.addEventListener('keydown', tryPlay, {signal});
  window.addEventListener('pointermove', event => {
    if (running && !gentle && event.pointerType === 'mouse') {
      field?.point(event.clientX / innerWidth, event.clientY / innerHeight);
    }
  }, {passive: true, signal});
  document.documentElement.addEventListener('pointerleave', () => field?.point(.5, .5), {signal});
  sync();

  return () => {
    listeners.abort();
    sizing?.disconnect();
    intersection?.disconnect();
    running = false;
    cancelAnimationFrame(raf);
    video.autoplay = false;
    video.pause();
  };
}

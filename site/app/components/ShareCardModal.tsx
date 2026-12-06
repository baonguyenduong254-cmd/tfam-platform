'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useModalFocus from '../hooks/useModalFocus';
import './share-card.css';

type Kind = 'quote' | 'character' | 'achievement';
type Format = 'story' | 'square';

type Props = {
  open: boolean;
  onClose: () => void;
  initialKind?: Kind;
  quoteText?: string;
  attribution?: string;
  title?: string;
  subtitle?: string;
  targetUrl?: string;
};

const footer = 'through-frost-and-myth.tfamatlas.workers.dev';
const gold = '#e2c48f';
const serif = 'Georgia, "Times New Roman", serif';

// Original, spoiler-free card copy for Arc I.
const presets = [
  'The frost keeps its own counsel.',
  'A little warmth is worth carrying.',
  'Even a buried road remembers where it leads.',
  'Leave a light where the lost might see it.',
  'The snow can hide a footprint, but never the journey.',
  'Some promises are made quietly enough to outlast winter.',
];

const labels: Record<Kind, string> = {
  quote: 'Arc I · Quote',
  character: 'Character',
  achievement: 'Achievement',
};

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  return text.split(/\r?\n/).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = line ? line + ' ' + word : word;
      if (context.measureText(candidate).width <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const character of word) {
        if (line && context.measureText(line + character).width > width) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line);
    return lines;
  });
}

function drawCard(canvas: HTMLCanvasElement, kind: Kind, heading: string, detail: string) {
  const context = canvas.getContext('2d');
  if (!context) return;

  const { width, height } = canvas;
  const center = width / 2;
  const gradient = context.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#0d0914');
  gradient.addColorStop(0.52, '#6f1a2d');
  gradient.addColorStop(1, '#0d0914');
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = gold;
  context.fillStyle = gold;
  context.lineWidth = 2;
  context.strokeRect(42, 42, width - 84, height - 84);
  context.globalAlpha = 0.55;
  context.strokeRect(58, 58, width - 116, height - 116);
  context.globalAlpha = 1;

  function diamond(x: number, y: number, horizontal: number, vertical: number) {
    if (!context) return;
    context.beginPath();
    context.moveTo(x, y - vertical);
    context.lineTo(x + horizontal, y);
    context.lineTo(x, y + vertical);
    context.lineTo(x - horizontal, y);
    context.closePath();
    context.stroke();
  }

  for (const x of [70, width - 70]) {
    for (const y of [70, height - 70]) diamond(x, y, 13, 13);
  }
  const crestY = Math.round(height * 0.19);
  context.beginPath();
  context.arc(center, crestY, 61, 0, Math.PI * 2);
  context.stroke();
  diamond(center, crestY, 40, 82);
  diamond(center, crestY, 95, 22);
  diamond(center, crestY, 12, 12);

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '24px ' + serif;
  context.fillText(labels[kind].toUpperCase(), center, height * 0.33);

  let size = 76;
  let lines: string[];
  do {
    context.font = (kind === 'quote' ? 'italic ' : '') + size + 'px ' + serif;
    lines = wrap(context, heading, width - 260);
    if (lines.length * size * 1.22 <= height * 0.29 || size <= 30) break;
    size -= 2;
  } while (true);
  const leading = size * 1.22;
  const maxLines = Math.floor(height * 0.29 / leading);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines.length - 1;
    while (context.measureText(lines[last] + '…').width > width - 260) {
      lines[last] = lines[last].slice(0, -1);
    }
    lines[last] += '…';
  }
  lines.forEach((line, index) => {
    context.fillText(line, center, height * 0.51 + (index - (lines.length - 1) / 2) * leading);
  });

  context.font = '32px ' + serif;
  const detailLines = wrap(context, detail, width - 280);
  detailLines.slice(0, 3).forEach((line, index) => {
    context.fillText(index === 2 && detailLines.length > 3 ? line + '…' : line, center, height * 0.72 + index * 38, width - 280);
  });

  diamond(center, height - 142, 14, 7);
  context.globalAlpha = 0.78;
  context.font = '22px ' + serif;
  context.fillText(footer, center, height - 102);
  context.globalAlpha = 1;
}

export default function ShareCardModal({
  open, onClose, initialKind = 'quote', quoteText, attribution, title, subtitle, targetUrl,
}: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const headingId = useId();
  const [format, setFormat] = useState<Format>('story');
  const [selection, setSelection] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useModalFocus(dialog, onClose, open);

  const suppliedQuote = quoteText?.trim();
  const selected = selection ?? (suppliedQuote ? 'provided' : '0');
  const quote = selected === 'provided' ? suppliedQuote ?? presets[0] : presets[Number(selected)];
  const heading = initialKind === 'quote' ? '“' + quote + '”' : title?.trim() || 'Through Frost and Myth';
  const detail = initialKind === 'quote'
    ? (selected === 'provided' && attribution?.trim()) || 'Through Frost and Myth'
    : subtitle?.trim() || attribution?.trim() || 'Through Frost and Myth';

  useEffect(() => {
    if (open && canvas.current) drawCard(canvas.current, initialKind, heading, detail);
  }, [open, format, initialKind, heading, detail]);

  function link() {
    return new URL(targetUrl?.trim() || window.location.href, window.location.href).href;
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link());
      setStatus('Link copied.');
    } catch {
      setStatus('Could not copy the link.');
    }
  }

  function png() {
    const preview = canvas.current;
    return new Promise<Blob>((resolve, reject) => {
      if (!preview) {
        reject(new Error('Card preview unavailable'));
        return;
      }
      preview.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG export failed'));
      }, 'image/png');
    });
  }

  async function download() {
    setBusy(true);
    setStatus('');
    try {
      const url = URL.createObjectURL(await png());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'tfam-' + initialKind + '-' + format + '.png';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('PNG download started.');
    } catch {
      setStatus('Could not download the PNG.');
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    setBusy(true);
    setStatus('');
    try {
      if (navigator.share && navigator.canShare) {
        const file = new File([await png()], 'tfam-card.png', { type: 'image/png' });
        const data = { files: [file], title: 'Through Frost and Myth', url: link() };
        if (navigator.canShare(data)) {
          await navigator.share(data);
          setStatus('Share completed.');
          return;
        }
      }
      await copyLink();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copyLink();
    } finally {
      setBusy(false);
    }
  }

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="tfam-share-backdrop" onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div ref={dialog} className="tfam-share-dialog" role="dialog" aria-modal="true" aria-labelledby={headingId} tabIndex={-1}>
        <header className="tfam-share-header">
          <h2 id={headingId}>Share card</h2>
          <button type="button" onClick={onClose} aria-label="Close share card">×</button>
        </header>
        {initialKind === 'quote' && (
          <label className="tfam-share-quote">
            Quote
            <select value={selected} onChange={(event) => setSelection(event.target.value)}>
              {suppliedQuote && <option value="provided">Selected quote</option>}
              {presets.map((preset, index) => <option key={preset} value={String(index)}>{preset}</option>)}
            </select>
          </label>
        )}
        <fieldset className="tfam-share-formats">
          <legend>Format</legend>
          <button type="button" aria-pressed={format === 'story'} onClick={() => setFormat('story')}>
            Story / TikTok <small>9:16 · 1080×1920</small>
          </button>
          <button type="button" aria-pressed={format === 'square'} onClick={() => setFormat('square')}>
            Square / Feed <small>1:1 · 1080×1080</small>
          </button>
        </fieldset>
        <canvas
          ref={canvas}
          className="tfam-share-preview"
          width={1080}
          height={format === 'story' ? 1920 : 1080}
          role="img"
          aria-label={heading + ' — ' + detail}
        />
        <div className="tfam-share-actions">
          <button type="button" disabled={busy} onClick={download}>Download PNG</button>
          <button type="button" disabled={busy} onClick={share}>Share</button>
          <button type="button" disabled={busy} onClick={copyLink}>Copy Link</button>
        </div>
        <p className="tfam-share-status" role="status" aria-live="polite">{status}</p>
      </div>
    </div>,
    document.body,
  );
}

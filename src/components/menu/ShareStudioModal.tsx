import { addPhoto } from '../../utils/photoStore';
import { getDinerProfile } from '../../utils/dinerProfile';
import { LAUNCH_PARTNERS } from '../../data/partnerGeo';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, Image as ImageIcon, RefreshCw, Share2, X } from 'lucide-react';

/**
 * Share studio: the diner takes (or picks) a photo of their plate, Menuz adds the restaurant's logo
 * (top-left, large) and a tiny Menuz mark (bottom-right), and the diner shares it from the phone's
 * own share sheet or saves it. Works for any restaurant: it needs only a name and, optionally, a
 * logo image (the restaurant provides it when it signs up).
 */
export interface ShareRestaurant {
  name: string;
  slug: string;
  brand_logo_url?: string;
  /** The logo is only an emblem, so print the restaurant's name under it. */
  brand_logo_with_name?: boolean;
}

type Format = 'story' | 'post';
const SIZES: Record<Format, { w: number; h: number; label: string }> = {
  story: { w: 1080, h: 1920, label: 'Story / Reel' },
  post: { w: 1080, h: 1350, label: 'Post' }
};

const BASE = ((import.meta as any).env?.BASE_URL as string | undefined) ?? './';
const asset = (p: string) => (/^(https?:|data:|blob:)/.test(p) ? p : `${BASE}${p}`.replace(/\/\.\//, '/').replace('//', '/'));

function loadImage(src: string, cors = false): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (cors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function compose(photo: HTMLImageElement, restaurant: ShareRestaurant, format: Format): Promise<Blob | null> {
  try { await (document as any).fonts?.load?.('400 40px Anton'); } catch {}
  const { w, h } = SIZES[format];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. The photo, centred and cropped to fill.
  const s = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
  const dw = photo.naturalWidth * s;
  const dh = photo.naturalHeight * s;
  ctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);

  // 2. A soft shade at the bottom so the small Menuz mark is readable on any photo.
  const g = ctx.createLinearGradient(0, h * 0.78, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  // Instagram covers the top and bottom of stories, so keep the marks inside that safe zone.
  const topMargin = format === 'story' ? 110 : 30;
  const bottomMargin = format === 'story' ? 110 : 30;
  const sideMargin = 30;

  // 3. Restaurant logo: top-left, big, on a soft white plate.
  const known = LAUNCH_PARTNERS.find((p) => p.slug === (restaurant as any).slug || p.name === restaurant.name);
  const logoPath = restaurant.brand_logo_url || known?.logo;
  const logo = logoPath
    ? (await loadImage(asset(logoPath), true)) || (await loadImage(asset(logoPath), false))
    : null;
  const maxLogoW = Math.round(w * 0.38);
  const maxLogoH = Math.round(h * (format === 'story' ? 0.15 : 0.21));
  const pad = 24;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  if (logo) {
    const withName = !!(restaurant.brand_logo_with_name ?? known?.logoWithName);
    const lh = withName ? maxLogoH * 0.72 : maxLogoH;
    const sc = Math.min(maxLogoW / logo.naturalWidth, lh / logo.naturalHeight);
    const lw = logo.naturalWidth * sc;
    const lhh = logo.naturalHeight * sc;
    const nameH = withName ? 46 : 0;
    const plateW = Math.max(lw, withName ? 250 : 0) + pad * 2;
    const plateH = lhh + nameH + pad * 2;
    roundRect(ctx, sideMargin, topMargin, plateW, plateH, 28);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(logo, sideMargin + (plateW - lw) / 2, topMargin + pad, lw, lhh);
    if (withName) {
      ctx.fillStyle = '#141414';
      ctx.font = '400 36px Anton, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(restaurant.name.toUpperCase(), sideMargin + plateW / 2, topMargin + pad + lhh + 38, plateW - pad);
    }
  } else {
    // No logo supplied yet: use the restaurant's name as its mark.
    const name = restaurant.name.toUpperCase();
    ctx.font = '400 54px Anton, Impact, sans-serif';
    const words = name.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const wd of words) {
      const t = cur ? `${cur} ${wd}` : wd;
      if (ctx.measureText(t).width > maxLogoW && cur) { lines.push(cur); cur = wd; } else cur = t;
    }
    if (cur) lines.push(cur);
    const shown = lines.slice(0, 3);
    const textW = Math.min(maxLogoW, Math.max(...shown.map((l) => ctx.measureText(l).width)));
    const plateW = textW + pad * 2;
    const plateH = shown.length * 62 + pad * 2 - 8;
    roundRect(ctx, sideMargin, topMargin, plateW, plateH, 28);
    ctx.fill();
    ctx.restore();
    ctx.font = '400 54px Anton, Impact, sans-serif';
    ctx.fillStyle = '#141414';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    shown.forEach((l, i) => ctx.fillText(l, sideMargin + pad, topMargin + pad + 48 + i * 62, textW));
  }

  // 4. Menuz: bottom-right, very small and quiet.
  const mark = await loadImage(asset('brand/menuz-wordmark-cream.png'));
  if (mark) {
    const mw = Math.round(w * 0.15);
    const mh = (mark.naturalHeight / mark.naturalWidth) * mw;
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 10;
    ctx.drawImage(mark, w - sideMargin - mw, h - bottomMargin - mh, mw, mh);
    ctx.restore();
  }

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92));
}

export const ShareStudioModal: React.FC<{ isOpen: boolean; onClose: () => void; restaurant: ShareRestaurant }> = ({ isOpen, onClose, restaurant }) => {
  const [format, setFormat] = useState<Format>('story');
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef<string | null>(null);

  const reset = useCallback(() => {
    setPhoto(null);
    setBlob(null);
    setNote('');
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setResultUrl(null);
  }, []);

  useEffect(() => {
    if (!isOpen) reset();
  }, [isOpen, reset]);

  // Re-draw whenever the photo or the format changes.
  useEffect(() => {
    if (!photo) return;
    let cancelled = false;
    setBusy(true);
    compose(photo, restaurant, format).then((b) => {
      if (cancelled) return;
      setBusy(false);
      if (!b) { setNote('Could not prepare the photo. Please try another one.'); return; }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const u = URL.createObjectURL(b);
      urlRef.current = u;
      setBlob(b);
      setResultUrl(u);
    });
    return () => { cancelled = true; };
  }, [photo, format, restaurant.name, restaurant.brand_logo_url, restaurant.brand_logo_with_name]);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    if (!img) { setNote('That file could not be opened as a photo.'); return; }
    setNote('');
    setPhoto(img);
  };

  const fileName = `${restaurant.slug || 'menuz'}-menuz.jpg`;
  const keptRef = useRef<Blob | null>(null);
  /** Keep each finished photo in the diner's profile (private until they make it public). */
  const keep = () => {
    if (!blob || keptRef.current === blob) return;
    keptRef.current = blob;
    addPhoto({ ownerId: getDinerProfile()?.id || 'guest', restaurantId: (restaurant as any).id || restaurant.slug || '', restaurantName: restaurant.name, blob });
  };

  const save = () => {
    if (!resultUrl) return;
    keep();
    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const share = async () => {
    if (!blob) return;
    keep();
    const file = new File([blob], fileName, { type: 'image/jpeg' });
    try {
      if ((navigator as any).canShare?.({ files: [file] })) {
        await (navigator as any).share({ files: [file], title: restaurant.name, text: `${restaurant.name} · eaten with Menuz` });
        return;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }
    save();
    setNote('Saved to your phone. Open Instagram or WhatsApp and pick it from your photos.');
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] glass-scrim flex items-end justify-center" onClick={onClose} role="dialog" aria-label="Share your plate">
      <div
        className="glass-sheet w-full max-w-xl rounded-t-[28px] flex flex-col"
        style={{ maxHeight: 'calc(100dvh - var(--mz-top) - 8px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#F4511E]">SHARE · {restaurant.name.toUpperCase()}</p>
            <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}>SNAP YOUR PLATE</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-full bg-[#F5F1E8] flex items-center justify-center shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5 overflow-y-auto" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}>
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} data-testid="share-camera" />
          <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={onPick} data-testid="share-gallery" />

          {!photo ? (
            <div className="space-y-3">
              <p className="text-[13px] text-[#6E6E6E]">Take a photo of your dish. Menuz adds {restaurant.name}'s logo and a small Menuz mark, ready to post.</p>
              <button type="button" onClick={() => camRef.current?.click()} className="w-full py-4 rounded-2xl text-white font-semibold text-[16px] flex items-center justify-center gap-2" style={{ background: '#F4511E' }}>
                <Camera className="w-5 h-5" /> Take a photo
              </button>
              <button type="button" onClick={() => galRef.current?.click()} className="w-full py-3.5 rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2 border border-black/10 bg-[#F5F1E8]">
                <ImageIcon className="w-5 h-5" /> Choose from gallery
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex rounded-xl p-1 gap-1" style={{ background: '#F1EEE8' }} role="tablist">
                {(Object.keys(SIZES) as Format[]).map((f) => (
                  <button key={f} type="button" role="tab" aria-selected={format === f} onClick={() => setFormat(f)} className="flex-1 py-2 rounded-lg text-[13px] font-medium" style={format === f ? { background: '#141414', color: '#fff' } : { color: '#6E6E6E' }}>
                    {SIZES[f].label}
                  </button>
                ))}
              </div>
              <div className="relative rounded-2xl overflow-hidden bg-[#F5F1E8] flex items-center justify-center" style={{ maxHeight: '48dvh' }}>
                {resultUrl && <img src={resultUrl} alt="Your photo with logos" className="max-h-[48dvh] w-auto object-contain" data-testid="share-result" />}
                {busy && <div className="absolute inset-0 bg-white/60 flex items-center justify-center text-sm font-medium">Preparing…</div>}
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={share} disabled={!blob || busy} className="flex-1 py-3.5 rounded-2xl text-white font-semibold text-[15px] flex items-center justify-center gap-2 disabled:opacity-50" style={{ background: '#F4511E' }}>
                  <Share2 className="w-5 h-5" /> Share
                </button>
                <button type="button" onClick={save} disabled={!blob || busy} className="px-5 py-3.5 rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2 border border-black/10 bg-[#F5F1E8] disabled:opacity-50">
                  <Download className="w-5 h-5" /> Save
                </button>
                <button type="button" onClick={reset} aria-label="Take another photo" className="px-4 py-3.5 rounded-2xl border border-black/10 bg-white">
                  <RefreshCw className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
          {note && <p className="text-[12px] mt-3" style={{ color: '#6E6E6E' }} role="status">{note}</p>}
        </div>
      </div>
    </div>
  );
};

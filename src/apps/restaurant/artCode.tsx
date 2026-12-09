import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { Download, ImagePlus, Check, AlertCircle } from 'lucide-react';
import { sb, SUPABASE_URL } from './server';

/** Public address of a table's uploaded art code. Staff-only writes; reads are public (same bucket as logos). */
export const artPath = (slug: string, tableId: string) => `${slug}/qr/${tableId}.png`;
export const artUrl = (slug: string, tableId: string, v: number | string = 0) =>
  `${SUPABASE_URL}/storage/v1/object/public/restaurant-media/${artPath(slug, tableId)}?v=${v}`;

/** The plain high-contrast QR to feed into an art tool: big, black on white, widest quiet zone, highest error correction. */
export function plainQrDataUrl(link: string) {
  return QRCode.toDataURL(link, { width: 1200, margin: 4, errorCorrectionLevel: 'H', color: { dark: '#000000', light: '#ffffff' } });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file); const i = new Image();
    i.onload = () => { URL.revokeObjectURL(u); res(i); };
    i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad image')); };
    i.src = u;
  });
}

/** Scale to at most `max` px on the long side and read it back as pixels + a PNG blob. */
async function prepare(file: File, max = 1024) {
  const img = await loadImage(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
  const data = x.getImageData(0, 0, w, h);
  const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b as Blob), 'image/png'));
  return { data, blob, w, h };
}

/** Hook: does this table have an uploaded art code? Returns its address once it has loaded. */
export function useArt(slug: string, tableId: string, bump = 0) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let on = true; const v = Date.now(); const u = artUrl(slug, tableId, v);
    const i = new Image(); i.onload = () => on && setSrc(u); i.onerror = () => on && setSrc(''); i.src = u;
    return () => { on = false; };
  }, [slug, tableId, bump]);
  return src;
}

export function ArtCodeTools({ slug, tableLabel, tableId, link, onSaved }: { slug: string; tableLabel: string; tableId: string; link: string; onSaved: () => void }) {
  const inp = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const download = async () => {
    const u = await plainQrDataUrl(link);
    const a = document.createElement('a'); a.href = u; a.download = `${tableLabel.replace(/[^a-z0-9]+/gi, '-')}-plain-qr.png`; a.click();
  };

  const onFile = async (f?: File | null) => {
    if (!f) return;
    setBusy(true); setMsg(null);
    try {
      const { data, blob } = await prepare(f);
      const r = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
      if (!r) { setMsg({ ok: false, text: 'We could not read a code in this picture. Make it again with the art a little weaker, so the code shows more.' }); return; }
      if (r.data !== link) { setMsg({ ok: false, text: `This code opens a different table or an old link. Use the plain QR downloaded for ${tableLabel}.` }); return; }
      const { error } = await sb.storage.from('restaurant-media').upload(artPath(slug, tableId), blob, { contentType: 'image/png', upsert: true });
      if (error) { setMsg({ ok: false, text: 'It scans correctly, but saving failed. Check your connection and try again.' }); return; }
      setMsg({ ok: true, text: `Scanned and checked: it opens ${tableLabel}. Saved.` }); onSaved();
    } catch { setMsg({ ok: false, text: 'That file could not be opened. Use a PNG or JPG picture.' }); }
    finally { setBusy(false); if (inp.current) inp.current.value = ''; }
  };

  return (
    <div className="mt-4">
      <div className="grid grid-cols-2 gap-3">
        <button onClick={download} className="rs-btn glass-strong text-[14px] flex items-center justify-center gap-2"><Download className="w-4 h-4" /> Plain QR for art tool</button>
        <button onClick={() => inp.current?.click()} disabled={busy} className="rs-btn glass-brand text-[14px] flex items-center justify-center gap-2"><ImagePlus className="w-4 h-4" /> {busy ? 'Checking…' : 'Upload art code'}</button>
      </div>
      <input ref={inp} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Upload art code" onChange={(e) => onFile(e.target.files?.[0])} />
      <p className="mt-2 text-[12px] text-[#555]">Make the artwork around the plain QR in your art tool, then upload it here. We scan it first and only keep it if it opens this table.</p>
      {msg && <p role="status" className={`mt-2 text-[13px] flex items-start gap-1.5 ${msg.ok ? 'text-[#1E6B3A]' : 'text-[#8C1D18]'}`}>{msg.ok ? <Check className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}<span>{msg.text}</span></p>}
    </div>
  );
}

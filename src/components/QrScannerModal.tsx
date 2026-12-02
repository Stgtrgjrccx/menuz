import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import jsQR from 'jsqr';
import { ArrowRight, Keyboard, X } from 'lucide-react';
import { useRestaurantStore } from '../store/restaurantStore';

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultRestaurantSlug?: string;
}

/** Scan a table QR code. Camera fills the screen; one square frame, one line of text, one quiet link. */
export const QrScannerModal: React.FC<QrScannerModalProps> = ({ isOpen, onClose, defaultRestaurantSlug }) => {
  const navigate = useNavigate();
  const restaurants = useRestaurantStore((s) => s.restaurants);
  const tables = useRestaurantStore((s) => s.tables);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const done = useRef(false);
  const [camOk, setCamOk] = useState<boolean | null>(null);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [found, setFound] = useState(false);

  const open = useCallback((raw: string): boolean => {
    let slug = defaultRestaurantSlug || '';
    let token = raw.trim();
    const m = raw.match(/\/r\/([^/]+)\/menu/);
    if (m) slug = m[1];
    const t = raw.match(/[?&]t=([^&#\s]+)/);
    if (t) token = t[1];
    if (!slug) {
      const tb = tables.find((x) => x.public_token === token);
      const r = tb && restaurants.find((x) => x.id === tb.restaurant_id);
      if (r) slug = r.slug;
    }
    if (!slug || !token) return false;
    onClose();
    navigate(`/r/${slug}/menu?t=${encodeURIComponent(token)}`);
    return true;
  }, [defaultRestaurantSlug, navigate, onClose, restaurants, tables]);

  // Camera + QR decoding
  useEffect(() => {
    if (!isOpen) return;
    done.current = false; setFound(false); setMsg(''); setTyping(false); setCode(''); setCamOk(null);
    let stopped = false; let raf = 0; let last = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const v = videoRef.current;
      if (!v || done.current || !ctx || v.readyState < 2 || t - last < 120) return;
      last = t;
      const w = 480; const h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
      canvas.width = w; canvas.height = h;
      ctx.drawImage(v, 0, 0, w, h);
      const res = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (res?.data) {
        done.current = true; setFound(true);
        window.setTimeout(() => { if (!open(res.data)) { done.current = false; setFound(false); setMsg('That QR code is not a Menuz table.'); } }, 350);
      }
    };

    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) { s.getTracks().forEach((x) => x.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play().catch(() => {}); }
        setCamOk(true);
        raf = requestAnimationFrame(tick);
      } catch { if (!stopped) { setCamOk(false); setTyping(true); } }
    })();

    return () => { stopped = true; cancelAnimationFrame(raf); streamRef.current?.getTracks().forEach((x) => x.stop()); streamRef.current = null; };
  }, [isOpen, open]);

  if (!isOpen) return null;

  const corner = (pos: string) => (
    <span className={`absolute w-9 h-9 ${pos}`} style={{ borderColor: found ? '#6CF0B8' : '#fff', borderStyle: 'solid', borderWidth: 0, transition: 'border-color .2s' }} />
  );

  return createPortal(
    <div data-mz-overlay role="dialog" aria-label="Scan table QR code" className="fixed inset-0 z-[99999] bg-black text-white overflow-hidden">
      <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" style={{ opacity: camOk ? 1 : 0, transition: 'opacity .3s' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 46%, rgba(0,0,0,0) 0, rgba(0,0,0,0) 150px, rgba(0,0,0,.55) 260px)' }} aria-hidden />

      <button type="button" onClick={onClose} aria-label="Close" className="glass-dark absolute left-4 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer" style={{ top: 'calc(var(--mz-top) + 12px)' }}>
        <X className="w-5 h-5" />
      </button>

      {/* the frame */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '46%', width: 'min(66vw, 280px)', aspectRatio: '1', transform: 'translate(-50%, -50%)' }} aria-hidden>
        <span className="absolute top-0 left-0 w-9 h-9 rounded-tl-[18px]" style={{ borderTop: `3px solid ${found ? '#6CF0B8' : '#fff'}`, borderLeft: `3px solid ${found ? '#6CF0B8' : '#fff'}` }} />
        <span className="absolute top-0 right-0 w-9 h-9 rounded-tr-[18px]" style={{ borderTop: `3px solid ${found ? '#6CF0B8' : '#fff'}`, borderRight: `3px solid ${found ? '#6CF0B8' : '#fff'}` }} />
        <span className="absolute bottom-0 left-0 w-9 h-9 rounded-bl-[18px]" style={{ borderBottom: `3px solid ${found ? '#6CF0B8' : '#fff'}`, borderLeft: `3px solid ${found ? '#6CF0B8' : '#fff'}` }} />
        <span className="absolute bottom-0 right-0 w-9 h-9 rounded-br-[18px]" style={{ borderBottom: `3px solid ${found ? '#6CF0B8' : '#fff'}`, borderRight: `3px solid ${found ? '#6CF0B8' : '#fff'}` }} />
      </div>

      <div className="absolute left-0 right-0 text-center px-8" style={{ top: 'calc(46% + min(33vw, 140px) + 28px)' }}>
        <p className="text-[19px] font-semibold">{found ? 'Got it' : camOk === false ? 'Camera is off' : 'Scan the QR on your table'}</p>
        {(msg || camOk === false) && <p className="mt-1.5 text-[15px]" style={{ color: 'rgba(255,255,255,.75)' }} role="status">{msg || 'Allow the camera, or type your table code.'}</p>}
      </div>

      <div className="absolute left-0 right-0 flex justify-center px-6" style={{ bottom: 'calc(max(env(safe-area-inset-bottom, 0px), 16px) + 18px)' }}>
        {!typing ? (
          <button type="button" onClick={() => setTyping(true)} className="glass-dark h-12 px-5 rounded-full flex items-center gap-2 text-[16px] font-semibold cursor-pointer">
            <Keyboard className="w-5 h-5" /> Type table code instead
          </button>
        ) : (
          <form className="w-full max-w-sm flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!code.trim()) return; if (!open(code)) setMsg('That table code was not recognised. Please check it.'); }}>
            <input autoFocus value={code} onChange={(e) => { setCode(e.target.value); setMsg(''); }} placeholder="Table code" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="flex-1 min-w-0 h-14 rounded-2xl px-4 text-[17px] text-[#141414] bg-white outline-none" />
            <button type="submit" aria-label="Open table" className="w-14 h-14 rounded-2xl flex items-center justify-center text-white cursor-pointer" style={{ background: '#F4511E' }}><ArrowRight className="w-6 h-6" /></button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default QrScannerModal;

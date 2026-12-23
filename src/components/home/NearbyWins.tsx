import React, { useEffect, useRef, useState } from 'react';
import { PartyPopper, X } from 'lucide-react';
import { sbc } from '../../lib/guestClient';

interface Win { slug: string; restaurant: string; text: string; at: string; km: number }

/**
 * "Trivia is live at X. Table 5 just won a free dessert!" for guests near a restaurant.
 * Uses the phone's location only to ask the server what is happening within 5 km; nothing about the guest is stored.
 * Shows only the table number, never a name.
 */
export const NearbyWins: React.FC<{ loc: { lat: number; lng: number } | null; onOpen?: (slug: string) => void }> = ({ loc, onOpen }) => {
  const [wins, setWins] = useState<Win[]>([]);
  const [dismissed, setDismissed] = useState<string>(() => { try { return localStorage.getItem('menuz_nearby_dismissed') || ''; } catch { return ''; } });
  const locRef = useRef(loc);
  locRef.current = loc;

  useEffect(() => {
    if (!loc) return;
    let alive = true;
    const load = async () => {
      const l = locRef.current; if (!l || document.hidden) return;
      try { const { data } = await sbc.rpc('nearby_wins', { p_lat: l.lat, p_lng: l.lng, p_km: 5 }); if (alive && Array.isArray(data)) setWins(data as Win[]); } catch { /* quiet */ }
    };
    load();
    const t = window.setInterval(load, 45000);
    return () => { alive = false; window.clearInterval(t); };
  }, [!!loc]); // eslint-disable-line react-hooks/exhaustive-deps

  const w = wins[0];
  if (!w || w.at === dismissed) return null;
  return (
    <div className="px-4 max-w-[560px] mx-auto w-full pointer-events-auto" role="status">
      <div className="glass-brand rounded-[22px] p-3 flex items-center gap-3">
        <button type="button" onClick={() => onOpen?.(w.slug)} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[48px]">
          <span className="w-10 h-10 rounded-full bg-white/25 flex items-center justify-center shrink-0"><PartyPopper className="w-5 h-5" /></span>
          <span className="min-w-0"><span className="block text-[14px] font-bold leading-tight break-words">Trivia is live at {w.restaurant}</span><span className="block text-[13px] leading-snug break-words opacity-95">{w.text}</span></span>
        </button>
        <button type="button" aria-label="Dismiss" onClick={() => { setDismissed(w.at); try { localStorage.setItem('menuz_nearby_dismissed', w.at); } catch { /* ignore */ } }} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"><X className="w-4 h-4" /></button>
      </div>
    </div>
  );
};

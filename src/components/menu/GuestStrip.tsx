import React, { useState } from 'react';
import { Gift, UserRound, X } from 'lucide-react';
import { useGuest, useMyPrizes } from '../../lib/guest';
import { AuthCard } from '../home/AuthCard';

/**
 * Sits at the top of a table's menu.
 *  - signed out: an invitation to sign in (so the team can greet you and prizes can be saved)
 *  - signed in: any prize waiting for you at THIS restaurant, ready to show your server
 */
export const GuestStrip: React.FC<{ slug: string; atTable: boolean }> = ({ slug, atTable }) => {
  const guest = useGuest();
  const { prizes } = useMyPrizes();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem('menuz_signin_nudge_off') === '1'; } catch { return false; } });
  const now = Date.now();
  const mine = prizes.filter((p) => p.slug === slug && p.status === 'pending' && new Date(p.expires_at).getTime() > now);

  return (
    <>
      {!guest && atTable && !hidden && (
        <div className="mb-3 glass-strong rounded-[22px] p-3 flex items-center gap-3">
          <span className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ background: '#FDE5DD' }}><UserRound className="w-5 h-5 text-[#F4511E]" /></span>
          <button type="button" onClick={() => setOpen(true)} className="flex-1 min-w-0 text-left min-h-[44px]">
            <span className="block text-[15px] font-semibold leading-tight">Sign in for a warmer welcome</span>
            <span className="block text-[13px] text-[#6E6E6E] leading-snug">Win prizes and keep them for your next visit.</span>
          </button>
          <button type="button" aria-label="Not now" onClick={() => { setHidden(true); try { sessionStorage.setItem('menuz_signin_nudge_off', '1'); } catch { /* ignore */ } }} className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"><X className="w-4 h-4 text-[#6E6E6E]" /></button>
        </div>
      )}
      {guest && mine.length > 0 && (
        <div className="mb-3 rounded-[22px] p-3.5 flex items-center gap-3" style={{ background: '#FDE5DD' }} role="status">
          <span className="w-11 h-11 rounded-full bg-white flex items-center justify-center shrink-0"><Gift className="w-5 h-5 text-[#F4511E]" /></span>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-tight break-words">{mine.length === 1 ? mine[0].title : `${mine.length} prizes waiting for you`}</p>
            <p className="text-[13px] text-[#6E6E6E] leading-snug">Waiting for you here. Show this to your server to enjoy it.</p>
          </div>
        </div>
      )}
      {open && (
        <div data-mz-overlay className="fixed inset-0 z-[75] glass-scrim flex items-end sm:items-center justify-center" onClick={() => setOpen(false)} role="dialog" aria-label="Sign in">
          <div className="glass-sheet w-full max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 overflow-y-auto" style={{ maxHeight: '92dvh', paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end"><button type="button" aria-label="Close" onClick={() => setOpen(false)} className="w-10 h-10 rounded-full bg-white flex items-center justify-center"><X className="w-4 h-4" /></button></div>
            <AuthCard title="Sign in or create an account" onChange={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
};

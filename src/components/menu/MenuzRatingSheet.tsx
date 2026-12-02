import React, { useState } from 'react';
import { Star, X } from 'lucide-react';
import { useRestaurantStore } from '../../store/restaurantStore';
import { getDinerProfile } from '../../utils/dinerProfile';
import { flag } from '../../utils/prizeState';
import { recordActivity } from '../../utils/tiers';

/** The Menuz rating: stars only (1 to 5), no words. Asked after the bill is paid, before the scratch card. */
export const MenuzRatingSheet: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onDone: () => void;
  restaurantId: string;
  restaurantName: string;
}> = ({ isOpen, onClose, onDone, restaurantId, restaurantName }) => {
  const addReview = useRestaurantStore((s) => s.addReview);
  const [stars, setStars] = useState(0);
  if (!isOpen) return null;
  const submit = () => {
    if (!stars) return;
    const p = getDinerProfile();
    addReview({
      id: `menuz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      restaurant_id: restaurantId,
      customer_name: p?.name || 'Diner',
      rating: stars,
      selected_keywords: [],
      review_text: '',
      whatsapp_opt_in: false,
      google_review_clicked: false,
      source: 'menuz',
      diner_id: p?.id,
      created_at: new Date().toISOString()
    });
    flag.setRated(restaurantId);
    recordActivity({ type: 'rating', restaurantId, restaurantName, stars });
    setStars(0);
    onDone();
  };
  return (
    <div className="fixed inset-0 z-[70] glass-scrim flex items-end justify-center" onClick={onClose} role="dialog" aria-label="Rate your visit">
      <div className="glass-sheet w-full max-w-md rounded-t-[28px] p-6 text-center relative" style={{ paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom, 0px))' }} onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 w-9 h-9 rounded-full bg-[#F5F1E8] flex items-center justify-center"><X className="w-4 h-4" /></button>
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#F4511E]">THANK YOU FOR DINING</p>
        <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 30, lineHeight: 1.1 }}>RATE {restaurantName.toUpperCase()}</h2>
        <p className="text-[13px] text-[#6E6E6E] mt-1">Tap a star. Only diners who paid here can rate.</p>
        <div className="flex justify-center gap-2 my-5" role="radiogroup" aria-label="Stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setStars(n)} className="p-1 active:scale-90 transition-transform">
              <Star className="w-11 h-11" strokeWidth={1.6} style={{ color: n <= stars ? '#F4511E' : '#D9D3C5', fill: n <= stars ? '#F4511E' : 'transparent' }} />
            </button>
          ))}
        </div>
        <button type="button" onClick={submit} disabled={!stars} className="w-full py-4 rounded-2xl text-white font-semibold text-[16px] disabled:opacity-40" style={{ background: '#F4511E' }}>
          {stars ? 'Submit and scratch your card' : 'Choose a rating'}
        </button>
      </div>
    </div>
  );
};

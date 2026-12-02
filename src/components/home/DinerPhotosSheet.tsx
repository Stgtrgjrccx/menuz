import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { DinerPhoto, listPhotos } from '../../utils/photoStore';
import { PhotoGrid, GridPhoto } from './PhotoGrid';
import { TierBadge } from '../TierBadge';
import { tierFor } from '../../utils/tiers';
import { usePullDownClose } from '../../hooks/usePullDownClose';
import { publicDinerName } from '../../utils/dinerProfile';

/** Opens when a diner is tapped on the leaderboard: shows only the photos they made public. */
export const DinerPhotosSheet: React.FC<{ diner: { id: string; name: string; visits: number; places: number; reviews?: number } | null; onClose: () => void; samplePhotos?: GridPhoto[] }> = ({ diner, onClose, samplePhotos }) => {
  const [photos, setPhotos] = useState<GridPhoto[]>([]);
  useEffect(() => { if (!diner) setPhotos([]); else if (samplePhotos?.length) setPhotos(samplePhotos); else listPhotos(diner.id, true).then(setPhotos); }, [diner?.id]);
  const pull = usePullDownClose(onClose);
  if (!diner) return null;
  return (
    <div className="fixed inset-0 z-[70] glass-scrim flex items-end justify-center" onClick={onClose} role="dialog" aria-label={`${publicDinerName(diner.name)}'s photos`}>
      <div className="glass-sheet w-full max-w-xl rounded-t-[28px] flex flex-col" style={{ maxHeight: '86dvh', ...pull.sheetStyle }} onClick={(e) => e.stopPropagation()}>
        <div className="pt-2.5 flex flex-col items-center" aria-hidden>
          <span className="w-10 h-1.5 rounded-full" style={{ background: 'rgba(20,20,20,0.22)' }} />
          <span className="text-[11px] mt-1" style={{ color: '#6E6E6E' }}>Pull down to close</span>
        </div>
        <div className="flex items-start justify-between gap-3 px-5 pt-2 pb-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2" style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 28, letterSpacing: 0.5 }}><span className="truncate">{publicDinerName(diner.name).toUpperCase()}</span>{(() => { const t = tierFor(diner.visits, diner.reviews || 0); return t ? <TierBadge tier={t} size={26} /> : null; })()}</h2>
            <p className="text-[14px]" style={{ color: '#6E6E6E' }}>{diner.visits} visit{diner.visits === 1 ? '' : 's'} · {diner.places} restaurant{diner.places === 1 ? '' : 's'} tried</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="glass w-11 h-11 rounded-full flex items-center justify-center shrink-0"><X className="w-5 h-5" /></button>
        </div>
        <div {...pull.scrollProps} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-1 pb-6" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
          <PhotoGrid photos={photos} emptyText="No public photos yet." />
        </div>
      </div>
    </div>
  );
};

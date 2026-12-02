import React, { useEffect, useMemo, useState } from 'react';
import { Globe, Lock, Trash2, X } from 'lucide-react';
import { deletePhoto, setPhotoPublic } from '../../utils/photoStore';

export interface GridPhoto { id: string; restaurantName: string; createdAt: number; isPublic: boolean; blob?: Blob; url?: string }

/** Instagram-style grid: three squares-ish per row with thin gaps; tap a photo to see it big. */
export const PhotoGrid: React.FC<{ photos: GridPhoto[]; editable?: boolean; onChanged?: () => void; emptyText: string }> = ({ photos, editable, onChanged, emptyText }) => {
  const urls = useMemo(() => photos.map((p) => p.url || URL.createObjectURL(p.blob as Blob)), [photos]);
  useEffect(() => () => urls.forEach((u, i) => { if (!photos[i]?.url) URL.revokeObjectURL(u); }), [urls, photos]);
  const [open, setOpen] = useState<number | null>(null);
  const cur = open !== null ? photos[open] : null;

  if (photos.length === 0) return <p className="text-center text-[15px] py-12 px-6" style={{ color: '#6E6E6E' }}>{emptyText}</p>;
  return (
    <>
      <div className="grid grid-cols-3 gap-[3px]" role="list" aria-label="Photos">
        {photos.map((p, i) => (
          <button key={p.id} type="button" role="listitem" onClick={() => setOpen(i)} aria-label={`Photo from ${p.restaurantName}`} className="relative aspect-[9/16] overflow-hidden bg-[#E8DCC8]">
            <img src={urls[i]} alt="" className="w-full h-full object-cover" loading="lazy" />
            {editable && !p.isPublic && <Lock className="absolute top-1.5 right-1.5 w-4 h-4 text-white drop-shadow" aria-label="Private" />}
          </button>
        ))}
      </div>

      {cur && open !== null && (
        <div className="fixed inset-0 z-[80] glass-scrim flex items-center justify-center p-4" onClick={() => setOpen(null)} role="dialog" aria-label="Photo">
          <div className="glass-sheet w-full max-w-sm rounded-[28px] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold truncate">{cur.restaurantName}</p>
                <p className="text-[12px]" style={{ color: '#6E6E6E' }}>{new Date(cur.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
              <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="glass w-10 h-10 rounded-full flex items-center justify-center shrink-0"><X className="w-5 h-5" /></button>
            </div>
            <img src={urls[open]} alt={`Photo from ${cur.restaurantName}`} className="w-full max-h-[60dvh] object-contain bg-black" />
            {editable && (
              <div className="p-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => { await setPhotoPublic(cur.id, !cur.isPublic); setOpen(null); onChanged?.(); }}
                  className="glass flex-1 h-12 rounded-2xl font-semibold text-[15px] flex items-center justify-center gap-2"
                >
                  {cur.isPublic ? <><Globe className="w-4 h-4" /> Public · tap to make private</> : <><Lock className="w-4 h-4" /> Private · tap to make public</>}
                </button>
                <button
                  type="button"
                  onClick={async () => { await deletePhoto(cur.id); setOpen(null); onChanged?.(); }}
                  aria-label="Delete photo"
                  className="glass w-12 h-12 rounded-2xl flex items-center justify-center"
                  style={{ color: '#C23A1C' }}
                ><Trash2 className="w-5 h-5" /></button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

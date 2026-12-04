import { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { inputCls } from './ui';

export function ZoneSheet({ zone, count, onRename, onDelete, onClose }: { zone: string; count: number; onRename: (n: string) => Promise<boolean>; onDelete: () => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState(zone);
  const [del, setDel] = useState(false);
  return (
    <div data-mz-overlay className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
      <div className="absolute inset-0 glass-scrim" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Edit zone" className="rs-sheet glass-sheet relative w-full md:w-[440px] rounded-t-[30px] md:rounded-[30px] p-6">
        <div className="flex items-center justify-between"><h2 className="text-[22px] font-bold tracking-tight">Edit zone</h2>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full glass flex items-center justify-center"><X className="w-5 h-5" /></button></div>
        <label htmlFor="z-name" className="block mt-4 text-[13px] font-semibold">Zone name</label>
        <input id="z-name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        <button disabled={!name.trim() || name.trim() === zone} onClick={async () => { if (await onRename(name.trim())) onClose(); }} className="rs-btn glass-brand w-full mt-5 text-[16px]">Rename zone</button>
        {del
          ? <><button onClick={async () => { if (await onDelete()) onClose(); }} className="rs-btn glass-brand w-full mt-3 text-[15px]">Yes, delete {zone} and its {count} table{count === 1 ? '' : 's'}</button>
              <p role="alert" className="mt-2 text-[12.5px] text-[#8C1D18]">Its tables and their QR codes are removed. Printed QR cards for them stop working. Past orders stay in your history.</p></>
          : <button onClick={() => setDel(true)} className="rs-btn glass w-full mt-3 text-[14px] text-[#B3261E] flex items-center justify-center gap-2"><Trash2 className="w-4 h-4" /> Delete this zone</button>}
      </div>
    </div>
  );
}

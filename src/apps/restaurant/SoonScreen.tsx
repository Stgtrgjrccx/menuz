import { Sparkles } from 'lucide-react';

export interface SoonInfo { title: string; intro: string; items: string[] }

export function SoonScreen({ info }: { info: SoonInfo }) {
  return (
    <div className="mt-2">
      <h2 className="text-[22px] font-bold tracking-tight">{info.title}</h2>
      <p className="text-[15px] text-[#555] mt-1 max-w-[60ch]">{info.intro}</p>
      <div className="glass rounded-[28px] p-5 mt-5 max-w-[640px]">
        <p className="flex items-center gap-2 text-[14px] font-semibold text-[#B33A12]"><Sparkles className="w-4 h-4" /> Coming in the next updates</p>
        <ul className="mt-3 space-y-2.5">
          {info.items.map((it) => <li key={it} className="text-[15px] leading-snug flex gap-2.5"><span className="mt-[7px] w-1.5 h-1.5 rounded-full bg-[#F4511E] shrink-0" />{it}</li>)}
        </ul>
      </div>
    </div>
  );
}

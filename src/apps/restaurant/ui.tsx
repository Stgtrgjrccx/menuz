import { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

export const inputCls = 'mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10';
export const areaCls = 'mt-1.5 w-full rounded-2xl px-4 py-3 text-[16px] bg-white/80 border border-black/10';

export function PageTitle({ title, intro, back }: { title: string; intro?: string; back?: () => void }) {
  return (
    <div className="mt-2">
      {back && <button onClick={back} className="md:hidden -ml-2 mb-1 min-h-[44px] px-2 flex items-center gap-1 text-[15px] font-semibold text-[#B33A12]"><ChevronLeft className="w-5 h-5" /> Profile</button>}
      <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
      {intro && <p className="text-[14px] text-[#555] mt-1 max-w-[60ch]">{intro}</p>}
    </div>
  );
}

export function Card({ title, children, hint }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section className="glass rounded-[26px] p-4 md:p-5 mt-4">
      {title && <h3 className="text-[16px] font-bold">{title}</h3>}
      {hint && <p className="text-[13px] text-[#666] mt-0.5">{hint}</p>}
      <div className={title ? 'mt-3' : ''}>{children}</div>
    </section>
  );
}

export function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className="w-full min-h-[56px] flex items-center gap-3 text-left">
      <span className="flex-1 min-w-0"><span className="block text-[16px] font-semibold">{label}</span>{sub && <span className="block text-[13px] text-[#666]">{sub}</span>}</span>
      <span className={`shrink-0 w-[52px] h-[32px] rounded-full p-[3px] transition-colors ${on ? 'bg-[#2E9B57]' : 'bg-[#C9C9C9]'}`}><span className={`block w-[26px] h-[26px] rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[20px]' : ''}`} /></span>
      <span className="sr-only">{on ? 'On' : 'Off'}</span>
    </button>
  );
}

export function Saved({ state }: { state: '' | 'saving' | 'saved' | 'error' }) {
  if (!state) return null;
  return <p role="status" className={`text-[13px] font-semibold mt-2 ${state === 'error' ? 'text-[#B3261E]' : 'text-[#2E9B57]'}`}>{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved. Diners see this now.' : 'Could not save. Try again.'}</p>;
}

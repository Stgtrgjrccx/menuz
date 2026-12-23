import { useEffect, useState } from 'react';
import { Cake, Loader2, MessageCircle } from 'lucide-react';
import { Card, PageTitle, Saved, Toggle, areaCls, inputCls } from './ui';
import { BirthdayItem, BirthdaySettings, nextToSend, useCustomers } from './useCustomers';
import { DEFAULT_BIRTHDAY_MESSAGE, fillBirthdayMessage, formatBirthday, whatsappLink } from '../../utils/birthday';

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Owner and managers: birthdays to message today, the message itself, and everyone who has dined here. */
export function CustomersScreen({ slug }: { slug: string }) {
  const c = useCustomers(slug, true);
  const [draft, setDraft] = useState<BirthdaySettings | null>(null);
  const [saved, setSaved] = useState<'' | 'saving' | 'saved' | 'error'>('');
  useEffect(() => { if (c.settings && !draft) setDraft(c.settings); }, [c.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!c.loaded) return <div className="flex justify-center py-16" role="status"><Loader2 className="w-6 h-6 animate-spin text-[#F4511E]" /></div>;
  if (c.error === 'setup') return <div><PageTitle title="Customers" intro="Birthdays and everyone who has dined here." /><p className="glass rounded-[22px] p-4 text-[15px]">Customers aren’t switched on yet. Run the part 8 setup in Supabase, then reload.</p></div>;
  if (c.error) return <div><PageTitle title="Customers" /><p role="alert" className="glass rounded-[22px] p-4 text-[15px]">Could not load: {c.error}</p></div>;

  const s = c.settings;
  const msg = (g: BirthdayItem) => fillBirthdayMessage(s?.message || DEFAULT_BIRTHDAY_MESSAGE, g.name);
  const send = (g: BirthdayItem) => {
    window.open(whatsappLink(g.phone, msg(g)), '_blank', 'noopener');
    void c.markSent(g.guest_id);
  };
  const next = nextToSend(c.queue);
  const whenWord = s?.when === 'day_before' ? 'Tomorrow' : 'Today';

  const save = async () => {
    if (!draft) return;
    setSaved('saving');
    setSaved((await c.saveSettings(draft)) ? 'saved' : 'error');
  };

  return (
    <div>
      <PageTitle title="Customers" intro="Birthdays to message, and everyone who has dined here." />

      <Card title={`${whenWord}’s birthdays`} hint={s?.on ? 'Tap Send. WhatsApp opens on your phone with the message ready.' : 'Turn on the birthday message below to see who to message.'}>
        {s?.on && (
          c.queue.length === 0 ? <p className="text-[15px] text-[#555]">No birthdays to message {whenWord.toLowerCase()}.</p> : (
            <>
              <button disabled={!next} onClick={() => next && send(next)} className="rs-btn glass-brand w-full text-[16px] flex items-center justify-center gap-2 mb-3 disabled:opacity-50">
                <MessageCircle className="w-5 h-5" /> {next ? `Send to next guest (${next.name.split(' ')[0]})` : 'All sent'}
              </button>
              <ul className="divide-y divide-black/5">
                {c.queue.map((g) => (
                  <li key={g.guest_id} className="py-3 flex items-center gap-2">
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold break-words">{g.name}</span><span className="block text-[13px] text-[#666]">{formatBirthday(g.birth_day, g.birth_month)}</span></span>
                    {g.sent ? <span className="text-[14px] font-semibold text-[#2E9B57]">Sent ✓</span>
                      : <button onClick={() => send(g)} className="rs-btn glass-brand px-4 text-[14px] shrink-0">Send</button>}
                  </li>
                ))}
              </ul>
            </>
          )
        )}
      </Card>

      {draft && (
        <Card title="Birthday message">
          <Toggle on={draft.on} onChange={(v) => setDraft({ ...draft, on: v })} label="Send birthday messages" sub="Birthday guests show up above" />
          <label className="block mt-2"><span className="text-[15px] font-semibold">Message</span>
            <textarea value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} rows={3} maxLength={600} className={areaCls} />
            <span className="block text-[12px] text-[#666] mt-1">{'{name}'} becomes the guest’s first name.</span>
          </label>
          <label className="block mt-3"><span className="text-[15px] font-semibold">Reward (valid on the birthday only)</span>
            <input value={draft.reward} onChange={(e) => setDraft({ ...draft, reward: e.target.value })} maxLength={120} placeholder="For example: Free dessert" className={inputCls} />
          </label>
          <fieldset className="mt-3"><legend className="text-[15px] font-semibold">Send it</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {([['day_before', 'The day before'], ['day_of', 'On the day']] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={draft.when === k} onClick={() => setDraft({ ...draft, when: k })} className={`min-h-[48px] rounded-2xl text-[15px] font-semibold ${draft.when === k ? 'glass-brand' : 'glass'}`}>{l}</button>
              ))}
            </div>
          </fieldset>
          <button onClick={save} className="rs-btn glass-brand w-full mt-4 text-[16px]">Save</button>
          <Saved state={saved} />
        </Card>
      )}

      <Card title={`Customers (${c.customers.length})`}>
        {c.customers.length === 0 ? <p className="text-[15px] text-[#555]">Guests who scan a table or order will appear here.</p> : (
          <ul className="divide-y divide-black/5">
            {c.customers.map((g) => (
              <li key={g.guest_id} className="py-3 flex items-center gap-2">
                <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold break-words">{g.name}</span>
                  <span className="block text-[13px] text-[#666]">{g.visits} visit{g.visits === 1 ? '' : 's'}{g.last_visit ? ` · last ${day(g.last_visit)}` : ''}</span></span>
                <span className="text-[13px] text-[#555] shrink-0 flex items-center gap-1">{g.birth_day ? <><Cake className="w-4 h-4" />{formatBirthday(g.birth_day, g.birth_month)}</> : '—'}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Loader2, Check, X } from 'lucide-react';
import { sb, MyRestaurant } from './server';
import { PageTitle, Card, Toggle } from './ui';
import { useProfile } from './useProfile';

interface Member { user_id: string; email: string; role: string }
const FEATURES: [string, string, string][] = [['sara_ai', 'Saरा AI', 'Chef AI and AI sommelier on your menu'], ['table_order', 'Table Order', 'Diners order from the table']];

export function TeamScreen({ me, sound, setSound, back }: { me: MyRestaurant; sound: boolean; setSound: (v: boolean) => void; back?: () => void }) {
  const { p } = useProfile(me.slug);
  const [team, setTeam] = useState<Member[] | null>(null);
  const [uid, setUid] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');
  const load = async () => { const { data, error } = await sb.rpc('team_list', { p_slug: me.slug }); if (error) { setErr(/team_list|schema cache/i.test(error.message) ? 'Team list is not switched on for this server yet (Menuz needs to run “part 4”).' : error.message); setTeam([]); } else setTeam((data || []) as Member[]); };
  useEffect(() => { load(); sb.auth.getUser().then(({ data }) => setUid(data.user?.id || '')); }, [me.slug]); // eslint-disable-line
  const owner = me.role === 'owner';
  return (
    <div>
      <PageTitle title="Team & settings" intro="Who can sign in, your plan, and how this app behaves." back={back} />
      <Card title="Alerts"><Toggle on={sound} onChange={setSound} label="Sound when a table calls" sub="A soft chime on this device" /></Card>
      <Card title="Your plan" hint="Paid features are switched on by Menuz.">
        <ul className="divide-y divide-black/5">{FEATURES.map(([k, l, d]) => { const on = !!p?.features?.[k]; return (
          <li key={k} className="py-3 flex items-center gap-3"><span className="flex-1 min-w-0"><span className="block text-[16px] font-semibold">{l}</span><span className="block text-[13px] text-[#666]">{d}</span></span>
            <span className={`shrink-0 inline-flex items-center gap-1 text-[13px] font-semibold px-3 py-1.5 rounded-full ${on ? 'bg-[#E3F3E8] text-[#1F6B3C]' : 'bg-black/5 text-[#666]'}`}>{on ? <><Check className="w-3.5 h-3.5" /> On</> : <><X className="w-3.5 h-3.5" /> Off</>}</span></li>); })}</ul>
        <p className="text-[13px] text-[#666] mt-2">To change your plan, contact Menuz.</p>
      </Card>
      <Card title="People who can sign in">
        {!team ? <div className="flex justify-center py-4" role="status"><Loader2 className="w-5 h-5 animate-spin text-[#F4511E]" /></div> : err ? <p role="alert" className="text-[14px] text-[#6b4a00]">{err}</p> : (
          <ul className="divide-y divide-black/5">{team.map((m) => (
            <li key={m.user_id} className="py-3 flex items-center gap-3 min-h-[56px]">
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-semibold truncate">{m.email}{m.user_id === uid && ' (you)'}</span><span className="block text-[13px] text-[#666] capitalize">{m.role}</span></span>
              {owner && m.user_id !== uid && (confirm === m.user_id
                ? <button onClick={async () => { await sb.rpc('team_remove', { p_slug: me.slug, p_user: m.user_id }); setConfirm(''); load(); }} className="rs-btn glass-brand px-3 text-[13px]">Yes, remove</button>
                : <button onClick={() => setConfirm(m.user_id)} className="rs-btn glass px-3 text-[13px] text-[#B3261E]">Remove</button>)}
            </li>))}</ul>)}
        <p className="text-[13px] text-[#666] mt-2">To add a new person, ask Menuz to create their login.</p>
      </Card>
    </div>
  );
}

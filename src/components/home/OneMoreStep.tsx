import React, { useEffect, useState } from 'react';
import { loadMyContact, saveMyContact } from '../../utils/dinerProfile';
import { ContactFields, ContactValue, emptyContact, toExtra } from './ContactFields';

/** Shown to a signed-in guest who has no mobile number yet (Google/Apple sign-in, or an older account). */
export const OneMoreStep: React.FC<{ signedIn: boolean }> = ({ signedIn }) => {
  const [need, setNeed] = useState(false);
  const [v, setV] = useState<ContactValue>(emptyContact);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!signedIn) { setNeed(false); return; }
    let live = true;
    loadMyContact().then((c) => { if (live && c && !c.phone) setNeed(true); });
    return () => { live = false; };
  }, [signedIn]);
  if (!need) return null;
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const bad = await saveMyContact(toExtra(v));
    setBusy(false);
    if (bad) setErr(bad); else setNeed(false);
  };
  return (
    <form onSubmit={save} className="glass-strong rounded-[24px] p-4 mb-3 space-y-2.5" data-testid="one-more-step">
      <p className="text-[16px] font-semibold">One more step</p>
      <ContactFields value={v} onChange={setV} />
      {err && <p className="text-[13px]" style={{ color: '#C23A1C' }} role="alert">{err}</p>}
      <button type="submit" disabled={busy} className="w-full py-3.5 rounded-2xl text-[16px] font-semibold disabled:opacity-60 text-white" style={{ background: '#F4511E' }}>{busy ? 'Please wait…' : 'Save'}</button>
      <p className="text-[12px]" style={{ color: '#6E6E6E' }}>By continuing you agree to receive offers and birthday wishes from restaurants on Menuz.</p>
    </form>
  );
};

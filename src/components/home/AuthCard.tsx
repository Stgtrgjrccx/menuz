import React, { useState } from 'react';
import { Apple } from 'lucide-react';
import { getDinerProfile, signInDiner, signOutDiner, signUpDiner, DinerProfile } from '../../utils/dinerProfile';
import { adoptGuestPhotos } from '../../utils/photoStore';
import { ContactFields, ContactValue, emptyContact, toExtra } from './ContactFields';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E', line: 'rgba(20,20,20,0.10)' };

/** Sign up / sign in card. Shows nothing but the form when signed out; the parent shows the signed-in view. */
const GoogleG: React.FC = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
    <path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
    <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.2 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.800z" />
    <path fill="#EA4335" d="M12 5.400c1.6 0 3.1.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2.100 7.100l3.600 2.800C6.600 7.700 9.100 5.400 12 5.400z" />
  </svg>
);

export const AuthCard: React.FC<{ title?: string; onChange: (p: DinerProfile | null) => void }> = ({ title = 'Join the leaderboard', onChange }) => {
  const [socialNote, setSocialNote] = useState('');
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [contact, setContact] = useState<ContactValue>(emptyContact);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    const res = mode === 'signup' ? await signUpDiner(name, email, password, toExtra(contact)) : await signInDiner(email, password);
    setBusy(false);
    if ('error' in res) { setFormError(res.error); return; }
    await adoptGuestPhotos(res.profile.id);
    setPassword('');
    onChange(res.profile);
  };

  const input = 'w-full rounded-xl px-3.5 py-3 text-[16px] border bg-white outline-none focus:border-[#2D4A3E]';
  return (
    <form onSubmit={submit} className="glass-strong rounded-[24px] p-4 space-y-2.5">
      <p className="text-[16px] font-semibold">{title}</p>
      <button type="button" onClick={() => setSocialNote('Apple sign-in is coming soon. For now, use email below.')} className="w-full h-12 rounded-2xl text-[16px] font-semibold flex items-center justify-center gap-2 text-white cursor-pointer" style={{ background: '#141414' }}>
        <Apple className="w-5 h-5" fill="#fff" /> Continue with Apple
      </button>
      <button type="button" onClick={() => setSocialNote('Google sign-in is coming soon. For now, use email below.')} className="w-full h-12 rounded-2xl text-[16px] font-semibold flex items-center justify-center gap-2 bg-white cursor-pointer" style={{ border: '1px solid rgba(20,20,20,0.15)' }}>
        <GoogleG /> Continue with Google
      </button>
      {socialNote && <p className="text-[13px]" style={{ color: C.green }} role="status">{socialNote}</p>}
      <div className="flex items-center gap-3 text-[13px] py-0.5" style={{ color: C.grey }}><span className="flex-1 h-px" style={{ background: 'rgba(20,20,20,0.12)' }} />or use email<span className="flex-1 h-px" style={{ background: 'rgba(20,20,20,0.12)' }} /></div>
      <div className="glass rounded-2xl p-1 flex gap-1" role="tablist">
        {([['signup', 'Sign up'], ['signin', 'Sign in']] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => { setMode(id); setFormError(''); }}
            className="flex-1 py-2.5 rounded-xl text-[14px] font-semibold"
            style={mode === id ? { background: 'rgba(20,20,20,0.88)', color: '#fff' } : { color: '#3A3A3A' }}>{label}</button>
        ))}
      </div>
      {mode === 'signup' && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className={input} style={{ borderColor: C.line }} />}
      <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" inputMode="email" autoComplete="email" className={input} style={{ borderColor: C.line }} />
      <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className={input} style={{ borderColor: C.line }} />
      {mode === 'signup' && <ContactFields value={contact} onChange={setContact} />}
      {formError && <p className="text-[13px]" style={{ color: '#C23A1C' }} role="alert">{formError}</p>}
      <button type="submit" disabled={busy} className="w-full py-3.5 rounded-2xl text-[16px] font-semibold disabled:opacity-60 text-white" style={{ background: C.orange }}>
        {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
      </button>
      {mode === 'signup' && <p className="text-[12px]" style={{ color: C.grey }}>By creating an account you agree to receive offers and birthday wishes from restaurants on Menuz.</p>}
      <p className="text-[12px]" style={{ color: C.grey }}>
        Only your first name and last initial are shown to other diners. Your email stays private. Restaurants you dine at can see your name, past visits and what you ordered, so they can look after you, and they give you your prizes.
      </p>
    </form>
  );
};

export const signOutAndNotify = (cb: () => void) => { signOutDiner(); cb(); };
export { getDinerProfile };

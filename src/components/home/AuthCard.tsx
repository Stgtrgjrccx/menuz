import React, { useState } from 'react';
import { getDinerProfile, signInDiner, signOutDiner, signUpDiner, DinerProfile } from '../../utils/dinerProfile';
import { adoptGuestPhotos } from '../../utils/photoStore';

const C = { ink: '#141414', grey: '#6E6E6E', orange: '#F4511E', green: '#2D4A3E', line: 'rgba(20,20,20,0.10)' };

/** Sign up / sign in card. Shows nothing but the form when signed out; the parent shows the signed-in view. */
export const AuthCard: React.FC<{ title?: string; onChange: (p: DinerProfile | null) => void }> = ({ title = 'Join the leaderboard', onChange }) => {
  const [mode, setMode] = useState<'signup' | 'signin'>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError('');
    const res = mode === 'signup' ? await signUpDiner(name, email, password) : await signInDiner(email, password);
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
      {formError && <p className="text-[13px]" style={{ color: '#C23A1C' }} role="alert">{formError}</p>}
      <button type="submit" disabled={busy} className="w-full py-3.5 rounded-2xl text-[16px] font-semibold disabled:opacity-60 text-white" style={{ background: C.orange }}>
        {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
      </button>
      <p className="text-[12px]" style={{ color: C.grey }}>
        Only your first name and last initial are shown. Your email stays private. Accounts are saved on this phone for now.
      </p>
    </form>
  );
};

export const signOutAndNotify = (cb: () => void) => { signOutDiner(); cb(); };
export { getDinerProfile };

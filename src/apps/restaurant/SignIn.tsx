import { useState } from 'react';
import { sb } from './server';
import { Loader2 } from 'lucide-react';

export function SignIn({ note }: { note?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) setErr(error.message.toLowerCase().includes('invalid') ? 'That email and password don’t match. Check them and try again.' : error.message);
    setBusy(false);
  };

  return (
    <div className="rs-bg flex items-center justify-center px-5 py-10">
      <form onSubmit={submit} className="glass-strong rounded-[28px] w-full max-w-[420px] p-7 sm:p-9" aria-labelledby="rs-signin">
        <img src="./brand/menuz-wordmark-green.png" alt="Menuz" className="h-8 w-auto mb-8" />
        <h1 id="rs-signin" className="text-[28px] leading-tight font-bold tracking-tight">Restaurant sign in</h1>
        <p className="mt-2 text-[15px] text-[#4a4a4a]">Run your floor live and control everything your diners see in the Menuz app.</p>

        <label className="block mt-7 text-[13px] font-semibold text-[#333]" htmlFor="rs-email">Email</label>
        <input id="rs-email" type="email" autoComplete="username" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10" />

        <label className="block mt-4 text-[13px] font-semibold text-[#333]" htmlFor="rs-pass">Password</label>
        <input id="rs-pass" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 w-full h-12 rounded-2xl px-4 text-[16px] bg-white/80 border border-black/10" />

        {(err || note) && <p role="alert" className="mt-4 text-[14px] text-[#B3261E] font-medium">{err || note}</p>}

        <button type="submit" disabled={busy} className="rs-btn glass-brand w-full mt-6 text-[16px] flex items-center justify-center gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Sign in
        </button>
        <p className="mt-5 text-[13px] text-[#666]">Your login is created by Menuz. Forgot it? Ask your Menuz contact to reset it.</p>
      </form>
    </div>
  );
}

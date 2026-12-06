'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Loader2, ShieldCheck } from 'lucide-react';
import { LoginShowcase } from '@/components/login-showcase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useUser } from '@/firebase';

/** Troca o login do Firebase pelo cookie de sessão do painel. Só e-mails da lista (e com isAdmin) passam. */
async function openSession(user: User): Promise<'ok' | 'denied' | 'error'> {
  const token = await user.getIdToken(true);
  const res = await fetch('/api/session', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  if (res.ok) return 'ok';
  return res.status === 403 ? 'denied' : 'error';
}

export default function PainelLoginPage() {
  const auth = useAuth();
  const { user, loading } = useUser();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = async (u: User) => {
    const r = await openSession(u);
    if (r === 'ok') { window.location.href = '/'; return; }
    await signOut(auth).catch(() => {});
    setError(r === 'denied' ? 'Este e-mail não tem acesso ao painel.' : 'Não foi possível entrar agora. Tente de novo.');
    setBusy(false);
  };

  // Já logado no Firebase (sessão do painel expirou): renova o cookie sem pedir senha de novo.
  useEffect(() => {
    if (loading || !user) return;
    setBusy(true);
    finish(user).catch(() => { setError('Não foi possível entrar agora. Tente de novo.'); setBusy(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user?.uid]);

  const onEmail = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      await finish(cred.user);
    } catch {
      setError('E-mail ou senha incorretos.');
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    setBusy(true); setError('');
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      await finish(cred.user);
    } catch {
      setError('Não foi possível entrar com o Google.');
      setBusy(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12 xl:px-24">
        <div className="mx-auto w-full max-w-sm">
          <div className="relative mb-10 h-12 w-48">
            <Image src="/logo-proova-white-mode.gif" alt="Proova AI" fill className="object-contain object-left dark:hidden" priority unoptimized />
            <Image src="/logo-proova-dark-mode.gif" alt="Proova AI" fill className="object-contain object-left hidden dark:block" priority unoptimized />
          </div>
          <h1 className="text-3xl font-black tracking-tight">Entrar no painel</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Acesso restrito à equipe Proova AI.</p>

          <div className="mt-8 space-y-5">
            <Button type="button" variant="outline" className="h-12 w-full rounded-xl font-bold" onClick={onGoogle} disabled={busy}>
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h5.9a5.05 5.05 0 0 1-2.19 3.31v2.75h3.54c2.07-1.91 3.25-4.72 3.25-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.54-2.75c-.98.66-2.24 1.05-3.74 1.05-2.88 0-5.31-1.94-6.18-4.55H2.17v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.82 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.17a11 11 0 0 0 0 9.86l3.65-2.84z"/><path fill="#EA4335" d="M12 5.36c1.62 0 3.07.56 4.21 1.65l3.15-3.15C17.46 2.1 14.97 1 12 1A11 11 0 0 0 2.17 7.07l3.65 2.84C6.69 7.3 9.12 5.36 12 5.36z"/></svg>
              Entrar com Google
            </Button>
            <div className="relative text-center text-xs text-muted-foreground"><span className="relative z-10 bg-background px-3">ou</span><div className="absolute inset-x-0 top-1/2 border-t" /></div>
            <form onSubmit={onEmail} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" placeholder="nome@exemplo.com" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} className="h-12 rounded-xl" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Senha</Label>
                <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} className="h-12 rounded-xl" />
              </div>
              <Button type="submit" className="h-12 w-full rounded-xl text-base font-bold" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Entrar'}
              </Button>
            </form>
            {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
          </div>
          <p className="mt-10 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" /> Só e-mails autorizados entram.</p>
        </div>
      </section>
      <LoginShowcase />
    </main>
  );
}

'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Loader2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
    <main className="min-h-screen flex items-center justify-center bg-muted/20 p-4">
      <Card className="w-full max-w-sm rounded-[1.5rem]">
        <CardHeader className="items-center text-center space-y-3">
          <div className="relative h-10 w-40">
            <Image src="/logo-proova-white-mode.gif" alt="Proova AI" fill className="object-contain dark:hidden" priority unoptimized />
            <Image src="/logo-proova-dark-mode.gif" alt="Proova AI" fill className="object-contain hidden dark:block" priority unoptimized />
          </div>
          <CardTitle className="flex items-center gap-2 text-lg"><Lock className="h-4 w-4" /> Painel interno</CardTitle>
          <CardDescription>Acesso restrito à equipe Proova AI.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={onEmail} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            </div>
            <Button type="submit" className="w-full font-bold" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Entrar'}
            </Button>
          </form>
          <div className="relative text-center text-xs text-muted-foreground"><span className="bg-card px-2 relative z-10">ou</span><div className="absolute inset-x-0 top-1/2 border-t" /></div>
          <Button type="button" variant="outline" className="w-full font-bold" onClick={onGoogle} disabled={busy}>Entrar com Google</Button>
          {error && <p role="alert" className="text-sm text-destructive text-center">{error}</p>}
        </CardContent>
      </Card>
    </main>
  );
}

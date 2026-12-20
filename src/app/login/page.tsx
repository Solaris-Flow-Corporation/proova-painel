'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { Loader2, ShieldCheck } from 'lucide-react';
import { LoginShowcase } from '@/components/login-showcase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useAuth, useUser } from '@/firebase';
import { canReuseSession } from '@/lib/panel-login';

export default function PainelLoginPage() {
  const auth = useAuth();
  const { user, loading } = useUser();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [reauth, setReauth] = useState(false);
  const address = email.trim().toLowerCase();
  const needsGoogle = !canReuseSession(user, address, reauth);

  async function onEmail(event: FormEvent) {
    event.preventDefault();
    if (loading || busy) return;
    setBusy(true);
    setError('');
    try {
      let account = user;
      if (needsGoogle) {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ login_hint: address });
        account = (await signInWithPopup(auth, provider)).user;
        setReauth(false);
      }
      if (!account || account.email?.toLowerCase() !== address) {
        setError('Selecione a conta Google que corresponde ao e-mail informado.');
        return;
      }
      const token = await account.getIdToken(true);
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: address }),
      });
      if (response.ok) {
        window.location.replace('/');
        return;
      }
      if (response.status === 401) {
        setReauth(true);
        setError('Sessão expirada. Continue com Google para entrar novamente.');
      } else if (response.status === 403) {
        setError('Acesso negado. Confira se o e-mail corresponde à conta conectada.');
      } else {
        setError('Serviço indisponível. Tente novamente mais tarde.');
      }
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-blocked') {
        setError('Permita pop-ups para este site e tente novamente.');
      } else if (code === 'auth/popup-closed-by-user') {
        setError('Login cancelado. Tente novamente quando quiser.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('O domínio do console precisa ser autorizado no Firebase pela equipe.');
      } else {
        setReauth(true);
        setError('Não foi possível validar a sessão. Tente novamente com Google.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12 xl:px-24">
        <div className="mx-auto w-full max-w-sm">
          <div className="relative mb-10 h-12 w-48">
            <Image src="/logo-proova-white-mode.gif" alt="Proova AI" fill className="object-contain object-left dark:hidden" priority unoptimized />
            <Image src="/logo-proova-dark-mode.gif" alt="Proova AI" fill className="object-contain object-left hidden dark:block" priority unoptimized />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Entrar no painel</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">Acesso restrito à equipe Proova AI.</p>

          <div className="mt-8 space-y-5">
            <form onSubmit={onEmail} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" placeholder="nome@exemplo.com" autoComplete="email"
                  required value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }}
                  disabled={busy} className="h-12 rounded-xl" />
              </div>
              <Button type="submit" className="h-12 w-full rounded-xl text-base font-bold" disabled={loading || busy}>
                {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verificando…</>
                  : loading ? 'Verificando sessão…' : needsGoogle ? 'Continuar com Google' : 'Entrar'}
              </Button>
              {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
            </form>
          </div>
          <p className="mt-10 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" /> Só e-mails autorizados entram.</p>
        </div>
      </section>
      <LoginShowcase />
    </main>
  );
}

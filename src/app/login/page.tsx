'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { Loader2, ShieldCheck } from 'lucide-react';
import { LoginShowcase } from '@/components/login-showcase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUser } from '@/firebase';

export default function PainelLoginPage() {
  const { user, loading } = useUser();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onEmail(event: FormEvent) {
    event.preventDefault();
    if (!user || busy) return;
    setBusy(true);
    setError('');
    try {
      const token = await user.getIdToken(true);
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (response.ok) {
        window.location.replace('/');
        return;
      }
      if (response.status === 401) {
        setError('Sessão inválida ou expirada. Autentique-se novamente no domínio do painel.');
      } else if (response.status === 403) {
        setError('Acesso negado. Confira se o e-mail corresponde à conta conectada.');
      } else {
        setError('Serviço indisponível. Tente novamente mais tarde.');
      }
    } catch {
      setError('Não foi possível validar a sessão. Verifique sua conexão e tente novamente.');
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
            {loading ? (
              <p role="status">Verificando sessão…</p>
            ) : !user ? (
              <div className="space-y-4">
                <p role="status" className="text-sm">Nenhuma sessão ativa neste navegador. Para entrar, é preciso estar autenticado no domínio do painel.</p>
                <Button variant="outline" onClick={() => window.location.reload()}>Verificar novamente</Button>
              </div>
            ) : (
              <form onSubmit={onEmail} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="email">E-mail da conta conectada</Label>
                  <Input id="email" type="email" placeholder="nome@exemplo.com" autoComplete="email"
                    required value={email} onChange={(e) => setEmail(e.target.value)}
                    disabled={busy} className="h-12 rounded-xl" />
                </div>
                <Button type="submit" className="h-12 w-full rounded-xl text-base font-bold" disabled={busy}>
                  {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verificando…</> : 'Entrar'}
                </Button>
                {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
              </form>
            )}
          </div>
          <p className="mt-10 flex items-center gap-1.5 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" /> Só e-mails autorizados entram.</p>
        </div>
      </section>
      <LoginShowcase />
    </main>
  );
}

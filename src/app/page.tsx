'use client';

import { notFound, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { useAdminGate } from '@/hooks/use-admin-gate';
import { NAV_GROUPS } from '@/lib/painel-nav';
import { PainelShell } from '@/components/painel-shell';
import { PageSkeleton } from '@/components/page-skeleton';

/** Endereços antigos (/#payments etc.) agora são páginas próprias. */
const LEGACY_HASH: Record<string, string> = { leads: '/usuarios', payments: '/pagamentos', refunds: '/reembolsos', actions: '/' };

/** Visão geral: só atalhos. Não lê dados do Firestore; cada área carrega o que precisa quando é aberta. */
export default function VisaoGeralPage() {
  const router = useRouter();
  const { loading, denied } = useAdminGate();

  useEffect(() => {
    const target = LEGACY_HASH[window.location.hash.replace('#', '')];
    if (target && target !== '/') router.replace(target);
  }, [router]);

  if (loading) return <PageSkeleton />;
  if (denied) notFound();

  return (
    <PainelShell title="Visão geral" description="Escolha uma área. Os dados são carregados só quando você abre cada página.">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {NAV_GROUPS.flatMap((group) =>
          group.items.filter((i) => i.key !== 'home').map((item) => (
            <Link key={item.key} href={item.href} className="group rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
              <Card className="flex h-full min-h-[168px] flex-col justify-between gap-6 rounded-2xl border border-border/40 p-5 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-md">
                <div className="flex items-start justify-between">
                  <div className="rounded-xl bg-primary/10 p-3 text-primary"><item.icon className="h-6 w-6" /></div>
                  <span className="text-[8px] font-black uppercase tracking-[0.2em] text-muted-foreground">{group.title}</span>
                </div>
                <div>
                  <p className="text-xs font-black uppercase">{item.label}</p>
                  <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{item.description}</p>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </PainelShell>
  );
}

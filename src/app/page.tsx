'use client';

import { notFound, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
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
      <div className="space-y-8">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter((i) => i.key !== 'home');
          if (items.length === 0) return null;
          return (
            <section key={group.title} className="space-y-3">
              <h2 className="px-1 text-[10px] font-black uppercase tracking-[0.28em] text-muted-foreground">{group.title}</h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <Link key={item.key} href={item.href} className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                    <Card className="p-6 hover:bg-muted/10 transition-colors cursor-pointer rounded-2xl border-none shadow-sm flex items-center justify-between h-full">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-primary/10 text-primary"><item.icon className="w-6 h-6" /></div>
                        <div>
                          <p className="font-black text-xs uppercase">{item.label}</p>
                          <p className="text-[10px] text-muted-foreground">{item.description}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 opacity-20" />
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </PainelShell>
  );
}

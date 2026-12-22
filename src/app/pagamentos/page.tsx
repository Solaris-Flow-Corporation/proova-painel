'use client';

import { AcquisitionLabel } from '@/components/acquisition-label';
import { notFound } from 'next/navigation';
import { useMemo } from 'react';
import { collection, limit, orderBy, query } from 'firebase/firestore';
import { CreditCard, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCampaign } from '@/hooks/use-billing';
import { billingIndex, labels, sale } from '@/lib/billing';
import { useCollection } from '@/firebase';
import { useAdminGate } from '@/hooks/use-admin-gate';
import { cn } from '@/lib/utils';
import { PainelShell } from '@/components/painel-shell';
import { PageSkeleton } from '@/components/page-skeleton';

const OUTCOMES: Record<string, { label: string; className: string }> = {
  activated: { label: 'Plano ativado', className: 'bg-green-500/10 text-green-600' },
  deactivated: { label: 'Plano removido', className: 'bg-orange-500/10 text-orange-600' },
  unmatched: { label: 'Cliente não encontrado', className: 'bg-destructive/10 text-destructive' },
  pending_claim: { label: 'Aguardando resgate', className: 'bg-blue-500/10 text-blue-600' },
  claimed: { label: 'Resgatado', className: 'bg-green-500/10 text-green-600' },
  ignored: { label: 'Sem ação', className: 'bg-muted text-muted-foreground' },
};

export default function PagamentosPage() {
  const { db, user, verified, loading, denied } = useAdminGate();

  const paymentEventsQuery = useMemo(() => {
    if (!db || !user || !verified) return null;
    return query(collection(db, 'payment_events'), orderBy('createdAt', 'desc'), limit(50));
  }, [db, user, verified]);
  const { data: paymentEvents, loading: eventsLoading } = useCollection(paymentEventsQuery);

  const { members, error } = useCampaign(db, !!user && verified);
  const index = useMemo(() => billingIndex(members ?? [], []), [members]);

  if (loading) return <PageSkeleton />;
  if (denied) notFound();

  return (
    <PainelShell title="Pagamentos" description="Os 50 eventos de pagamento mais recentes e o que cada um fez na conta do cliente.">
      <Card className="rounded-[2rem] border-none shadow-xl overflow-hidden">
        {error ? <p role="alert">Não foi possível carregar a campanha.</p> : eventsLoading || !verified || !members ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : !paymentEvents || paymentEvents.length === 0 ? (
          <div className="p-6 text-center opacity-40">
            <CreditCard className="w-12 h-12 mx-auto mb-4" />
            <p className="text-xs font-bold uppercase tracking-widest">Nenhuma transação recebida ainda</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead className="text-[9px] font-black uppercase">Data</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Cliente</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Canal de aquisição</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Produto / Evento</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Plano / Valor</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Resultado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentEvents.map((ev: any) => {
                  const item = index.charge(ev);
                  const out = OUTCOMES[ev.outcome];
                  const date = ev.createdAt?.toDate?.();
                  return (
                    <TableRow key={ev.id} className="hover:bg-muted/10">
                      <TableCell className="text-[10px] font-bold whitespace-nowrap">
                        {date ? date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </TableCell>
                      <TableCell className="text-[10px] font-medium break-all">{ev.customerEmail}</TableCell>
                      <TableCell>
                        <AcquisitionLabel value={ev.attribution} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-bold text-xs">{ev.productName}</span>
                          <span className="text-[10px] text-muted-foreground">{ev.eventType}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs">{item.plan ? labels[item.plan] : ev.productName}{item.launch && ' · Lançamento'}</div>
                        <strong>{sale(ev) && item.cents !== null ? (item.cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—'}</strong>
                      </TableCell>
                      <TableCell>
                        {out ? (
                          <div className="flex flex-col gap-1 items-start">
                            <Badge variant="secondary" className={cn('text-[8px] font-black uppercase border-none', out.className)}>{out.label}</Badge>
                            {ev.reason && <span className="text-[9px] text-muted-foreground">{ev.reason}</span>}
                          </div>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">{ev.status || '—'}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </PainelShell>
  );
}

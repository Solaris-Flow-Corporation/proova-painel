'use client';

import { notFound } from 'next/navigation';
import { useMemo } from 'react';
import { collection, doc, limit, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCollection } from '@/firebase';
import { useAdminGate } from '@/hooks/use-admin-gate';
import { toast } from '@/hooks/use-toast';
import { PainelShell } from '@/components/painel-shell';
import { PageSkeleton } from '@/components/page-skeleton';

export default function ReembolsosPage() {
  const { db, user, verified, loading, denied } = useAdminGate();

  const refundsQuery = useMemo(() => {
    if (!db || !user || !verified) return null;
    return query(collection(db, 'refund_requests'), orderBy('createdAt', 'desc'), limit(50));
  }, [db, user, verified]);
  const { data: refundRequests, loading: refundsLoading } = useCollection(refundsQuery);
  const pendingRefunds = (refundRequests || []).filter((r: any) => r.status === 'pending').length;

  const resolveRefund = async (id: string) => {
    if (!db) return;
    try {
      await updateDoc(doc(db, 'refund_requests', id), { status: 'resolved', resolvedAt: serverTimestamp() });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Não foi possível atualizar', description: e?.message });
    }
  };

  if (loading) return <PageSkeleton />;
  if (denied) notFound();

  return (
    <PainelShell
      title="Reembolsos"
      description={pendingRefunds > 0 ? `${pendingRefunds} pedido${pendingRefunds > 1 ? 's' : ''} pendente${pendingRefunds > 1 ? 's' : ''} entre os 50 mais recentes.` : 'Os 50 pedidos de reembolso mais recentes.'}
    >
      <Card className="rounded-[2rem] border-none shadow-xl overflow-hidden">
        {refundsLoading || !verified ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : !refundRequests || refundRequests.length === 0 ? (
          <div className="p-6 text-center opacity-40"><p className="text-xs font-bold uppercase tracking-widest">Nenhum pedido de reembolso</p></div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead className="text-[9px] font-black uppercase">Data</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Cliente</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Motivo</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {refundRequests.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-[10px] font-bold whitespace-nowrap">{r.createdAt?.toDate?.().toLocaleDateString('pt-BR') || '—'}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-bold text-xs">{r.companyName || '—'}</span>
                        <span className="text-[10px] text-muted-foreground break-all">{r.email}</span>
                        <span className="text-[9px] text-muted-foreground uppercase">{r.plan === 'enterprise' ? 'Anual' : r.plan === 'gold' ? 'Mensal' : r.plan}{r.windowUnknown ? ' • conferir prazo' : ''}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-[10px] max-w-[220px] break-words">{r.reason || '—'}</TableCell>
                    <TableCell>
                      {r.status === 'pending' ? (
                        <div className="flex flex-col gap-1 items-start">
                          <Badge variant="secondary" className="text-[8px] font-black uppercase border-none bg-orange-500/10 text-orange-600">Pendente</Badge>
                          <Button size="sm" variant="outline" onClick={() => resolveRefund(r.id)} className="h-7 rounded-lg text-[9px] font-black uppercase">Marcar resolvido</Button>
                        </div>
                      ) : (
                        <Badge variant="secondary" className="text-[8px] font-black uppercase border-none">{r.status === 'refunded' ? 'Reembolsado' : 'Resolvido'}</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </PainelShell>
  );
}

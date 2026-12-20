'use client';

import { notFound, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { collection, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { useCollection } from '@/firebase';
import { useAdminGate } from '@/hooks/use-admin-gate';
import { computeDashboard } from '@/lib/painel-metrics';
import { DashboardView } from '@/components/dashboard-view';
import { PainelShell } from '@/components/painel-shell';
import { PageSkeleton } from '@/components/page-skeleton';

/** Endereços antigos (/#payments etc.) agora são páginas próprias. */
const LEGACY_HASH: Record<string, string> = { leads: '/usuarios', payments: '/pagamentos', refunds: '/reembolsos' };
const MAX_DAYS = 90;

export default function VisaoGeralPage() {
  const router = useRouter();
  const { db, user, verified, loading, denied } = useAdminGate();
  const [days, setDays] = useState<number>(30);

  useEffect(() => {
    const target = LEGACY_HASH[window.location.hash.replace('#', '')];
    if (target) router.replace(target);
  }, [router]);

  // Uma leitura só dos últimos 90 dias; trocar 7/30/90 filtra na memória, sem novas leituras.
  const sinceTs = useMemo(() => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (MAX_DAYS - 1));
    return Timestamp.fromDate(d);
  }, []);

  const usersQuery = useMemo(() => (db && user && verified ? query(collection(db, 'users'), where('isAdmin', '==', false)) : null), [db, user, verified]);
  const eventsQuery = useMemo(() => (db && user && verified ? query(collection(db, 'payment_events'), where('createdAt', '>=', sinceTs), orderBy('createdAt', 'desc'), limit(1000)) : null), [db, user, verified, sinceTs]);
  const refundsQuery = useMemo(() => (db && user && verified ? query(collection(db, 'refund_requests'), where('createdAt', '>=', sinceTs), orderBy('createdAt', 'desc'), limit(1000)) : null), [db, user, verified, sinceTs]);

  const { data: users, loading: usersLoading } = useCollection<any>(usersQuery);
  const { data: events, loading: eventsLoading } = useCollection<any>(eventsQuery);
  const { data: refunds, loading: refundsLoading } = useCollection<any>(refundsQuery);

  const ready = verified && !usersLoading && !eventsLoading && !refundsLoading && !!users;
  const m = useMemo(() => (users ? computeDashboard(users, events || [], refunds || [], days) : null), [users, events, refunds, days]);

  if (loading) return <PageSkeleton />;
  if (denied) notFound();

  return (
    <PainelShell title="Visão geral" description="Números do negócio em tempo real. Os valores de MRR usam o preço de tabela de cada plano.">
      <DashboardView m={m} ready={ready} days={days} onDaysChange={setDays} />
    </PainelShell>
  );
}

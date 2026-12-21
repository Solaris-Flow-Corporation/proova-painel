'use client';

import { useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, or, query, where, type Firestore } from 'firebase/firestore';
import { useCollection } from '@/firebase';
import { billingIndex, type Charge, type Subscriber } from '@/lib/billing';

type Members = Parameters<typeof billingIndex>[0];

export function useCampaign(db: Firestore, enabled: boolean) {
  const [members, setMembers] = useState<Members | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    setMembers(null);
    setError(false);
    if (!enabled) return;
    return onSnapshot(doc(db, 'billing_campaigns', 'founders_v1'), snap => {
      const list = snap.data()?.members ?? [];
      setError(!Array.isArray(list));
      setMembers(Array.isArray(list) ? list : null);
    }, () => setError(true));
  }, [db, enabled]);
  return { members, error };
}

export function useBilling(db: Firestore, enabled: boolean, users: Subscriber[] | null, includeChurn = false) {
  const campaign = useCampaign(db, enabled);
  // O último pagamento anual pode estar fora do período selecionado na Visão geral.
  const payments = useMemo(() => enabled ? query(collection(db, 'payment_events'),
    or(
      where('outcome', 'in', includeChurn ? ['activated', 'claimed', 'deactivated'] : ['activated', 'claimed']),
      // O reembolso pode ser registrado sem desativar a conta.
      where('eventType', '==', 'refund'),
      where('status', 'in', ['refund', 'refunded']),
      where('payload.data.status', '==', 'refunded'),
    )) : null, [db, enabled, includeChurn]);
  const { data, error } = useCollection(payments);
  const index = useMemo(() => data && campaign.members ? billingIndex(campaign.members, data) : null, [campaign.members, data]);
  const [charges, setCharges] = useState<Map<string, Charge | null> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setCharges(null);
    setFailed(false);
    if (!users || !index) return;
    Promise.all(users.map(async u => [u.id!, await index.current(u)] as const))
      .then(entries => { if (!cancelled) setCharges(new Map(entries)); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [users, index]);
  return { charges, index, history: data, error: error || campaign.error || failed };
}

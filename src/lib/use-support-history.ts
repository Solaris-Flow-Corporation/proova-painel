'use client';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { collection, onSnapshot, query, where, type Firestore } from 'firebase/firestore';
import { activeTickets, type Ticket } from './support-ticket';
import { DAY, historyQuery, PAGE } from './support-history';

// O componente consumidor é remontado por UID. A janela cresce sob demanda e permanece ao vivo.
export function useSupportHistory(
  db: Firestore,
  uid: string | undefined,
  root: RefObject<HTMLDivElement | null>,
  customer = false,
) {
  const [size, setSize] = useState(PAGE);
  const [ticket, setTicket] = useState<Ticket | null>();
  const [history, setHistory] = useState<{
    rows: Array<{ id: string; createdAt?: { toMillis(): number }; sender?: string; text?: string }>;
    more: boolean;
    size: number;
  }>();
  const [error, setError] = useState(false);
  const [since, setSince] = useState(() => (customer ? Date.now() - DAY : undefined));
  const anchor = useRef<{ id: string; y: number } | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collection(db, 'support_tickets'), where('userId', '==', uid)),
      (snap) => {
        setTicket(activeTickets(snap.docs.map((d) => ({ ...d.data(), id: d.id })))[0] ?? null);
      },
      () => setError(true),
    );
  }, [db, uid]);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      historyQuery(db, uid, size, since),
      { includeMetadataChanges: true },
      (snap) => {
        if (anchor.current && snap.metadata.fromCache && snap.size < size) return;
        const rows = snap.docs
          .slice(-size)
          .map((d) => ({ ...d.data({ serverTimestamps: 'estimate' }), id: d.id }));
        setHistory({ rows, more: snap.size > size, size });
      },
      () => setError(true),
    );
  }, [db, uid, size, since]);
  const oldest = history?.rows[0]?.createdAt?.toMillis?.();
  useEffect(() => {
    if (!customer || !oldest) return;
    const timer = setTimeout(() => setSince(Date.now() - DAY), Math.max(1, oldest + DAY - Date.now() + 1));
    return () => clearTimeout(timer);
  }, [oldest, customer]);
  const viewport = () =>
    root.current?.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]') ?? root.current;
  function loadMore() {
    const first = viewport()?.querySelector<HTMLElement>('[data-message]');
    if (first) anchor.current = { id: first.dataset.message!, y: first.getBoundingClientRect().top };
    if (customer) setSince(Date.now() - DAY);
    setSize((n) => n + PAGE);
  }
  useLayoutEffect(() => {
    const el = root.current?.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]') ?? root.current;
    const saved = anchor.current;
    if (!el || !saved || history?.size !== size) return;
    const first = Array.from(el.querySelectorAll<HTMLElement>('[data-message]')).find(
      (item) => item.dataset.message === saved.id,
    );
    if (first) el.scrollTop += first.getBoundingClientRect().top - saved.y;
    anchor.current = null;
  }, [history, size, root]);
  return {
    ticket,
    messages: history?.rows ?? [],
    loading: !history || ticket === undefined,
    error,
    more: history?.more,
    expanding: history?.size !== size,
    loadMore,
  };
}

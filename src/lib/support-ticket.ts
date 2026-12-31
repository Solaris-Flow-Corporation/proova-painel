export type Ticket = {
  id: string;
  userId?: string;
  status?: string;
  createdAt?: { seconds: number; nanoseconds: number; toMillis(): number };
  isSupportInChat?: boolean;
  isUserTyping?: boolean;
  isSupportTyping?: boolean;
  [key: string]: any;
};

export function activeTickets(rows: Ticket[]) {
  const sorted = rows
    .filter(
      (t) => t.userId && !['resolved', 'closed', 'cancelled', 'canceled', 'finished'].includes(t.status || ''),
    )
    .sort(
      (a, b) =>
        (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0) ||
        (b.createdAt?.nanoseconds ?? 0) - (a.createdAt?.nanoseconds ?? 0) ||
        (a.id < b.id ? 1 : a.id === b.id ? 0 : -1),
    );
  const seen = new Set<string>();
  return sorted.filter((t) => {
    if (seen.has(t.userId!)) return false;
    seen.add(t.userId!);
    return true;
  });
}

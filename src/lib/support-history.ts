import { collection, limitToLast, orderBy, query, Timestamp, where, type Firestore } from 'firebase/firestore';

export const PAGE = 100;
export const DAY = 86400000;
export function historyQuery(db: Firestore, uid: string, size: number, since?: number) {
  return query(
    collection(db, 'users', uid, 'support_messages'),
    ...(since === undefined ? [] : [where('createdAt', '>=', Timestamp.fromMillis(since))]),
    orderBy('createdAt', 'asc'),
    limitToLast(size + 1),
  );
}

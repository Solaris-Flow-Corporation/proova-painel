import { collection, doc, runTransaction, serverTimestamp, type Firestore } from 'firebase/firestore';
import { activeTickets } from './support-ticket';

export async function closeSupportTicket(db: Firestore, userId: string, ticketId: string) {
  const ticket = doc(db, 'support_tickets', ticketId);
  const message = doc(collection(db, 'users', userId, 'support_messages'));
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ticket);
    if (
      !snap.exists() ||
      snap.get('userId') !== userId ||
      !activeTickets([{ ...snap.data(), id: snap.id }]).length
    )
      throw new Error('Chamado indisponível');
    tx.delete(ticket);
    tx.set(message, {
      text: 'O atendimento humano foi concluído. ✅ Se precisar de ajuda, é só escrever aqui.',
      sender: 'support',
      createdAt: serverTimestamp(),
      isSystem: true,
    });
  });
}

export async function supportPresence(
  db: Firestore,
  userId: string,
  ticketId: string,
  session: string,
  entering: boolean,
) {
  const ticket = doc(db, 'support_tickets', ticketId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ticket);
    if (!snap.exists() || snap.get('userId') !== userId) return false;
    if (!entering) {
      if (snap.get('supportSession') === session)
        tx.update(ticket, { isSupportInChat: false, isSupportTyping: false, supportSession: null });
      return false;
    }
    const first = !snap.get('supportEnteredAt');
    tx.update(ticket, {
      isSupportInChat: true,
      supportSession: session,
      ...(first ? { supportEnteredAt: serverTimestamp() } : {}),
    });
    if (first)
      tx.set(doc(collection(db, 'users', userId, 'support_messages')), {
        text: 'Um consultor humano acaba de entrar no chat para te atender. 🎧',
        sender: 'support',
        createdAt: serverTimestamp(),
        isSystem: true,
      });
    return first;
  });
}

export async function replyToTicket(db: Firestore, userId: string, ticketId: string, text: string) {
  const ticket = doc(db, 'support_tickets', ticketId);
  const reply = doc(collection(db, 'users', userId, 'support_messages'));
  await runTransaction(db, async (tx) => {
    const current = await tx.get(ticket);
    if (
      !current.exists() ||
      current.get('userId') !== userId ||
      !activeTickets([{ ...current.data(), id: ticketId }]).length
    )
      throw new Error('Chamado indisponível');
    tx.update(ticket, { isSupportTyping: false });
    tx.set(reply, { text, sender: 'support', createdAt: serverTimestamp() });
  });
}

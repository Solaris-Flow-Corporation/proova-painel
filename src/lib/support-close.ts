import { collection, doc, getDocs, limit, query, serverTimestamp, where, writeBatch, type Firestore } from 'firebase/firestore';

/**
 * Conclui o atendimento de um usuário: avisa no chat dele e apaga o ticket (o app do usuário volta ao assistente).
 * Mesma regra usada na tela do chat e na fila.
 */
export async function closeSupportTicket(db: Firestore, userId: string) {
  const snap = await getDocs(query(collection(db, 'support_tickets'), where('userId', '==', userId), limit(1)));
  const batch = writeBatch(db);
  batch.set(doc(collection(db, 'users', userId, 'support_messages')), {
    text: 'O atendimento humano foi concluído. ✅\nO assistente do Proova AI foi reativado para te ajudar. Se precisar de uma pessoa de novo, é só pedir um atendente.',
    sender: 'support',
    createdAt: serverTimestamp(),
    isSystem: true,
  });
  if (!snap.empty) batch.delete(snap.docs[0].ref);
  await batch.commit();
}

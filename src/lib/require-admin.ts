import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { isAllowedEmail } from '@/lib/allowlist';

export type AdminCaller = { uid: string; email: string };

/**
 * Porta de entrada das rotas /api/blog/*: confere o ID token do Firebase, o e-mail na lista permitida e isAdmin
 * (mesma regra de /api/plan). O middleware já exige o cookie de sessão antes de chegar aqui.
 * Devolve quem chamou, ou uma resposta de erro pronta para devolver.
 */
export async function requireAdmin(req: Request): Promise<AdminCaller | NextResponse> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!isAllowedEmail(email)) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    if ((await adminDb().doc(`users/${decoded.uid}`).get()).data()?.isAdmin !== true) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    return { uid: decoded.uid, email };
  } catch {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
}

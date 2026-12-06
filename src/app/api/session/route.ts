import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { isAllowedEmail } from '@/lib/allowlist';
import { SESSION_COOKIE, SESSION_MAX_AGE, sessionSecret, signSession } from '@/lib/admin-cookie';

export const runtime = 'nodejs';

const deny = (status = 403, error = 'forbidden') => NextResponse.json({ error }, { status });

/** Login do painel: confere o ID token do Firebase, o e-mail na lista e o isAdmin; então emite o cookie de sessão. */
export async function POST(req: Request) {
  const secret = sessionSecret();
  if (!secret) return deny(500, 'SESSION_SECRET não configurado');
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) return deny(401, 'unauthorized');
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!isAllowedEmail(email)) return deny();
    const snap = await adminDb().doc(`users/${decoded.uid}`).get();
    if (snap.data()?.isAdmin !== true) return deny();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, await signSession(email, secret), {
      httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: SESSION_MAX_AGE,
    });
    return res;
  } catch {
    return deny(401, 'unauthorized');
  }
}

/** Sair: apaga o cookie. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 });
  return res;
}

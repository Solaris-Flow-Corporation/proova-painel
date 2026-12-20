import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { authorizePanel } from '@/lib/panel-access';
import { SESSION_COOKIE, SESSION_MAX_AGE, sessionSecret, signSession } from '@/lib/admin-cookie';

export const runtime = 'nodejs';

const deny = (status = 403, error = 'forbidden') => NextResponse.json({ error }, { status });

/** Login do painel: confere o ID token do Firebase, o e-mail na lista e o isAdmin; então emite o cookie de sessão. */
export async function POST(req: Request) {
  const secret = sessionSecret();
  if (!secret) return deny(500, 'SESSION_SECRET não configurado');
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return deny(401, 'unauthorized');
  const body = await req.json().catch(() => null);
  if (typeof body?.email !== 'string') return deny(400, 'invalid_email');

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(token, true);
  } catch {
    return deny(401, 'unauthorized');
  }
  try {
    const email = await authorizePanel(body.email, decoded, async uid => {
      const snap = await adminDb().doc(`users/${uid}`).get();
      return snap.data()?.isAdmin;
    });
    if (!email) return deny();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, await signSession(email, secret), {
      httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: SESSION_MAX_AGE,
    });
    return res;
  } catch {
    return deny(503, 'unavailable');
  }
}

/** Sair: apaga o cookie. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 });
  return res;
}

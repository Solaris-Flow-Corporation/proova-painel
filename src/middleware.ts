import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, sessionSecret, verifySession } from '@/lib/admin-cookie';
import { isAllowedEmail } from '@/lib/allowlist';

/**
 * Tudo exige a sessão do painel (cookie assinado + e-mail ainda na lista), exceto /login e /api/session.
 * Sem sessão: páginas vão para /login e o resto recebe 401. Sem SESSION_SECRET ou ALLOWED_EMAILS, ninguém entra.
 * A proteção real dos dados continua sendo as regras do Firestore (isAdmin); isto é a porta de entrada.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === '/login' || pathname === '/api/session') return withHeaders(NextResponse.next());

  const email = await verifySession(req.cookies.get(SESSION_COOKIE)?.value, sessionSecret());
  if (email && isAllowedEmail(email)) return withHeaders(NextResponse.next());

  if (pathname.startsWith('/api/')) return withHeaders(NextResponse.json({ error: 'unauthorized' }, { status: 401 }));
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = '';
  return withHeaders(NextResponse.redirect(url));
}

function withHeaders(res: NextResponse) {
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export const config = { matcher: ['/((?!_next/|firebase-messaging-sw\\.js|.*\\.(?:png|gif|ico|webp|jpg|svg|txt|json)$).*)'] };

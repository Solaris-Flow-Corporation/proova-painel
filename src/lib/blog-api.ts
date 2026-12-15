import { NextResponse } from 'next/server';
import { BlogConfigError } from '@/lib/blog-admin';
import { BlogHttpError } from '@/lib/blog-service';

/** Traduz erros esperados para respostas HTTP. Erros inesperados não vazam detalhes. */
export function blogErrorResponse(e: unknown) {
  if (e instanceof BlogHttpError) return NextResponse.json({ error: 'request_error', message: e.message, details: e.details }, { status: e.status });
  if (e instanceof BlogConfigError) return NextResponse.json({ error: 'not_configured', message: e.message }, { status: 503 });
  console.error('[blog-api]', e);
  return NextResponse.json({ error: 'server_error', message: 'Erro inesperado. Tente novamente.' }, { status: 500 });
}
